import { useRef } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { javascript, javascriptLanguage } from '@codemirror/lang-javascript'
import { EditorView } from '@codemirror/view'
import { codeHighlight, editorTheme } from '@/features/variables/editor-theme'
import { scriptCompletions } from './script-completions'

interface Snippet {
  label: string
  code: string
}

const SNIPPETS: Snippet[] = [
  {
    label: 'Simpan token dari response',
    code: "cz.variables.set('token', cz.response.json().data.token)"
  },
  {
    label: 'Set variabel dari header',
    code: "cz.variables.set('request_id', cz.response.headers.get('x-request-id'))"
  },
  { label: 'Hapus variabel', code: "cz.variables.unset('token')" },
  { label: 'Log response', code: 'console.log(cz.response.status, cz.response.json())' }
]

const EXTENSIONS = [
  javascript(),
  javascriptLanguage.data.of({ autocomplete: scriptCompletions }),
  editorTheme,
  codeHighlight,
  EditorView.contentAttributes.of({ 'aria-label': 'Post-response script' })
]

const BASIC_SETUP = { syntaxHighlighting: false, foldGutter: false }

const PLACEHOLDER =
  "// Jalan setelah response diterima, contoh:\n// cz.variables.set('token', cz.response.json().data.token)"

interface ScriptEditorProps {
  value: string
  onChange: (value: string) => void
}

export const ScriptEditor = ({ value, onChange }: ScriptEditorProps) => {
  const viewRef = useRef<EditorView | null>(null)

  const insertSnippet = (code: string) => {
    const view = viewRef.current
    if (!view) return
    const { head } = view.state.selection.main
    const line = view.state.doc.lineAt(head)
    const prefix = line.text.trim() ? '\n' : ''
    const insert = `${prefix}${code}\n`
    view.dispatch({
      changes: { from: line.text.trim() ? line.to : head, insert },
      selection: { anchor: (line.text.trim() ? line.to : head) + insert.length },
      scrollIntoView: true
    })
    view.focus()
  }

  return (
    <div className="flex h-full min-h-40 gap-3">
      <CodeMirror
        value={value}
        onChange={onChange}
        onCreateEditor={(view) => {
          viewRef.current = view
        }}
        extensions={EXTENSIONS}
        basicSetup={BASIC_SETUP}
        theme="none"
        height="100%"
        placeholder={PLACEHOLDER}
        className="min-w-0 flex-1 overflow-hidden rounded-lg border border-border bg-muted/20 text-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25"
      />
      <aside aria-label="Snippet script" className="flex w-56 shrink-0 flex-col gap-1">
        <span className="px-2 pb-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Snippet
        </span>
        {SNIPPETS.map((snippet) => (
          <button
            key={snippet.label}
            type="button"
            onClick={() => insertSnippet(snippet.code)}
            title={snippet.code}
            className="cursor-pointer rounded-md px-2 py-1.5 text-left text-xs text-primary hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring/50"
          >
            {snippet.label}
          </button>
        ))}
        <p className="mt-auto px-2 text-[11px] text-muted-foreground">
          Script berjalan terisolasi, maksimal 1 detik, tanpa akses jaringan atau file.
        </p>
      </aside>
    </div>
  )
}
