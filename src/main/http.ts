import { ipcMain } from 'electron'
import type { HttpRequestPayload, HttpResult, ScriptResult } from '@shared/types'
import { interpolate, toVariableMap } from '@shared/variables'
import { applyAuth, resolveAuth } from '@shared/auth'
import { applyActiveUserVariableUpdates, getActiveUserVariables } from './variables'
import { runPostScript } from './script-runner'

const METHODS_WITHOUT_BODY = ['GET', 'HEAD']

const describeError = (error: Error) => {
  const code = (error as Error & { code?: unknown }).code
  const detail =
    error.message ||
    (error instanceof AggregateError && error.errors[0] instanceof Error
      ? describeError(error.errors[0])
      : '')
  return typeof code === 'string' && !detail.includes(code) ? `${detail} (${code})`.trim() : detail
}

const toErrorMessage = (error: unknown) => {
  if (!(error instanceof Error)) return String(error)
  const cause = error.cause instanceof Error ? describeError(error.cause) : ''
  return cause || error.message
}

const prepareRequest = (payload: HttpRequestPayload, vars: Record<string, string>) => {
  const headers = Object.fromEntries(
    Object.entries(payload.headers).map(([key, value]) => [key, interpolate(value, vars)])
  )
  const auth = applyAuth(
    interpolate(payload.url, vars),
    headers,
    resolveAuth(payload.auth, payload.projectAuth),
    vars
  )
  return {
    method: payload.method,
    url: auth.url,
    headers: auth.headers,
    body: payload.body === undefined ? undefined : interpolate(payload.body, vars),
    sent: auth.sent
  }
}

const runScript = async (
  payload: HttpRequestPayload,
  vars: Record<string, string>,
  request: { url: string; method: string },
  response: { status: number; time: number; body: string; headers: Record<string, string> }
): Promise<ScriptResult | undefined> => {
  const script = payload.postScript?.trim()
  if (!script || !payload.projectId) return undefined
  try {
    const run = await runPostScript({ script, request, response, variables: vars })
    applyActiveUserVariableUpdates(payload.projectId, run.updates)
    return run.result
  } catch (error) {
    return { logs: [], changes: [], error: { message: toErrorMessage(error), line: null } }
  }
}

const sendRequest = async (payload: HttpRequestPayload): Promise<HttpResult> => {
  const start = performance.now()
  const elapsed = () => Math.round(performance.now() - start)

  try {
    const vars = payload.projectId ? toVariableMap(getActiveUserVariables(payload.projectId)) : {}
    const request = prepareRequest(payload, vars)
    const response = await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: METHODS_WITHOUT_BODY.includes(request.method) ? undefined : request.body
    })
    const buffer = Buffer.from(await response.arrayBuffer())
    const time = elapsed()
    const headers = Object.fromEntries(response.headers)
    const body = buffer.toString('utf8')
    const script = await runScript(
      payload,
      vars,
      { url: request.url, method: request.method },
      { status: response.status, time, body, headers }
    )

    return {
      ok: true,
      status: response.status,
      statusText: response.statusText,
      headers,
      body,
      size: buffer.byteLength,
      time,
      sent: request.sent,
      script
    }
  } catch (error) {
    return { ok: false, error: toErrorMessage(error), time: elapsed() }
  }
}

export const registerHttpHandlers = () => {
  ipcMain.handle('http:send', (_event, payload: HttpRequestPayload) => sendRequest(payload))
}
