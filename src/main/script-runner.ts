import {
  getQuickJS,
  shouldInterruptAfterDeadline,
  type QuickJSContext,
  type QuickJSHandle
} from 'quickjs-emscripten'
import type { ScriptError, ScriptLog, ScriptLogLevel, ScriptResult } from '@shared/types'

export interface ScriptInput {
  script: string
  request: { url: string; method: string }
  response: { status: number; time: number; body: string; headers: Record<string, string> }
  variables: Record<string, string>
}

export interface ScriptRun {
  result: ScriptResult
  updates: Map<string, string | null>
}

const TIME_LIMIT_MS = 1000
const MEMORY_LIMIT_BYTES = 32 * 1024 * 1024
const STACK_LIMIT_BYTES = 1024 * 1024
const SCRIPT_FILE = 'post-script.js'
const MAX_LOGS = 200
const MAX_LOG_LENGTH = 5000
const LOG_LEVELS: ScriptLogLevel[] = ['log', 'warn', 'error']

const PRELUDE = `
(() => {
  const host = { log: __cz_log, get: __cz_get, set: __cz_set, unset: __cz_unset }
  const data = JSON.parse(__cz_data)
  for (const name of ['__cz_log', '__cz_get', '__cz_set', '__cz_unset', '__cz_data']) {
    delete globalThis[name]
  }
  const headers = {}
  for (const key of Object.keys(data.headers)) headers[key.toLowerCase()] = data.headers[key]
  const stringify = (value) => {
    if (typeof value === 'string') return value
    try {
      const json = JSON.stringify(value, null, 2)
      return json === undefined ? String(value) : json
    } catch (error) {
      return String(value)
    }
  }
  const write = (level) => (...args) => host.log(level, args.map(stringify).join(' '))
  globalThis.console = Object.freeze({ log: write('log'), info: write('log'), warn: write('warn'), error: write('error') })
  globalThis.cz = Object.freeze({
    response: Object.freeze({
      status: data.status,
      time: data.time,
      text: () => data.body,
      json: () => JSON.parse(data.body),
      headers: Object.freeze({
        get: (name) => {
          const value = headers[String(name).toLowerCase()]
          return value === undefined ? null : value
        }
      })
    }),
    request: Object.freeze({ url: data.url, method: data.method }),
    variables: Object.freeze({
      get: (key) => host.get(String(key)),
      set: (key, value) => host.set(String(key), String(value)),
      unset: (key) => host.unset(String(key))
    })
  })
})()
`

const lineOf = (stack: unknown) => {
  if (typeof stack !== 'string') return null
  const match = new RegExp(`${SCRIPT_FILE.replace('.', '\\.')}:(\\d+)`).exec(stack)
  return match ? Number(match[1]) : null
}

const toScriptError = (dumped: unknown): ScriptError => {
  if (dumped && typeof dumped === 'object') {
    const { name, message, stack } = dumped as {
      name?: unknown
      message?: unknown
      stack?: unknown
    }
    const text = String(message ?? dumped)
    if (text.includes('interrupted')) {
      return {
        message: `Script dihentikan karena melebihi batas waktu ${TIME_LIMIT_MS / 1000} detik`,
        line: null
      }
    }
    if (text.includes('out of memory')) {
      return { message: 'Script dihentikan karena melebihi batas memori 32 MB', line: null }
    }
    return { message: name ? `${String(name)}: ${text}` : text, line: lineOf(stack) }
  }
  return { message: String(dumped), line: null }
}

const defineFunction = (
  vm: QuickJSContext,
  name: string,
  implementation: (...args: QuickJSHandle[]) => QuickJSHandle | void
) => {
  const handle = vm.newFunction(name, implementation)
  vm.setProp(vm.global, name, handle)
  handle.dispose()
}

export const runPostScript = async (input: ScriptInput): Promise<ScriptRun> => {
  const logs: ScriptLog[] = []
  const updates = new Map<string, string | null>()
  const values = new Map(Object.entries(input.variables))

  const QuickJS = await getQuickJS()
  const runtime = QuickJS.newRuntime({
    memoryLimitBytes: MEMORY_LIMIT_BYTES,
    maxStackSizeBytes: STACK_LIMIT_BYTES,
    interruptHandler: shouldInterruptAfterDeadline(Date.now() + TIME_LIMIT_MS)
  })
  const vm = runtime.newContext()
  let error: ScriptError | null = null

  try {
    defineFunction(vm, '__cz_log', (level, message) => {
      if (logs.length >= MAX_LOGS) return
      const levelName = vm.getString(level) as ScriptLogLevel
      logs.push({
        level: LOG_LEVELS.includes(levelName) ? levelName : 'log',
        message: vm.getString(message).slice(0, MAX_LOG_LENGTH)
      })
    })
    defineFunction(vm, '__cz_get', (key) => {
      const value = values.get(vm.getString(key))
      return value === undefined ? vm.undefined : vm.newString(value)
    })
    defineFunction(vm, '__cz_set', (key, value) => {
      const name = vm.getString(key)
      const text = vm.getString(value)
      values.set(name, text)
      updates.set(name, text)
    })
    defineFunction(vm, '__cz_unset', (key) => {
      const name = vm.getString(key)
      values.delete(name)
      updates.set(name, null)
    })

    const data = vm.newString(
      JSON.stringify({
        url: input.request.url,
        method: input.request.method,
        status: input.response.status,
        time: input.response.time,
        body: input.response.body,
        headers: input.response.headers
      })
    )
    vm.setProp(vm.global, '__cz_data', data)
    data.dispose()

    const prelude = vm.evalCode(PRELUDE, 'prelude.js')
    if (prelude.error) {
      error = toScriptError(vm.dump(prelude.error))
      prelude.error.dispose()
    } else {
      prelude.value.dispose()
      const result = vm.evalCode(input.script, SCRIPT_FILE)
      if (result.error) {
        error = toScriptError(vm.dump(result.error))
        result.error.dispose()
      } else {
        result.value.dispose()
        const pending = runtime.executePendingJobs()
        if (pending.error) {
          error = toScriptError(vm.dump(pending.error))
          pending.error.dispose()
        }
      }
    }
  } catch (caught) {
    error = { message: caught instanceof Error ? caught.message : String(caught), line: null }
  } finally {
    vm.dispose()
    runtime.dispose()
  }

  return {
    result: {
      logs,
      changes: [...updates].map(([key, value]) => ({
        key,
        action: value === null ? 'unset' : 'set'
      })),
      error
    },
    updates
  }
}
