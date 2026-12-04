import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult
} from '@codemirror/autocomplete'

const property = (label: string, detail: string, info: string): Completion => ({
  label,
  detail,
  info,
  type: 'property'
})

const method = (template: string, label: string, detail: string, info: string): Completion =>
  snippetCompletion(template, { label, detail, info, type: 'method' })

const MEMBERS: Record<string, Completion[]> = {
  cz: [
    property('response', 'object', 'Response yang diterima'),
    property('request', 'object', 'Request yang dikirim'),
    property('variables', 'object', 'Variabel pribadi Anda di project ini')
  ],
  'cz.response': [
    method('json()', 'json', '(): any', 'Parse body response sebagai JSON'),
    method('text()', 'text', '(): string', 'Body response sebagai teks'),
    property('status', 'number', 'Kode status HTTP'),
    property('time', 'number', 'Waktu response dalam milidetik'),
    property('headers', 'object', 'Header response')
  ],
  'cz.response.headers': [
    method(
      "get('${name}')",
      'get',
      '(name): string | null',
      'Ambil header, tidak peka huruf besar/kecil'
    )
  ],
  'cz.request': [
    property('url', 'string', 'URL yang dikirim'),
    property('method', 'string', 'Method HTTP')
  ],
  'cz.variables': [
    method("get('${key}')", 'get', '(key): string | undefined', 'Baca nilai variabel'),
    method(
      "set('${key}', ${value})",
      'set',
      '(key, value): void',
      'Simpan variabel, nilai diubah ke string'
    ),
    method("unset('${key}')", 'unset', '(key): void', 'Hapus variabel')
  ],
  console: [
    method('log(${})', 'log', '(...args)', 'Tulis ke tab Console'),
    method('warn(${})', 'warn', '(...args)', 'Tulis peringatan ke tab Console'),
    method('error(${})', 'error', '(...args)', 'Tulis error ke tab Console')
  ]
}

const GLOBALS: Completion[] = [
  { label: 'cz', type: 'variable', info: 'API Cuzman untuk post-response script' },
  { label: 'console', type: 'variable', info: 'Log ke tab Console' }
]

export const scriptCompletions = (context: CompletionContext): CompletionResult | null => {
  const member = context.matchBefore(/(?:cz|console)(?:\.\w*)+$/)
  if (member) {
    const dot = member.text.lastIndexOf('.')
    const options = MEMBERS[member.text.slice(0, dot)]
    return options ? { from: member.from + dot + 1, options, validFor: /^\w*$/ } : null
  }

  const word = context.matchBefore(/\w+$/)
  if (!word && !context.explicit) return null
  const from = word?.from ?? context.pos
  if (context.state.sliceDoc(from - 1, from) === '.') return null
  return { from, options: GLOBALS, validFor: /^\w*$/ }
}
