import { useMemo } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { html } from '@codemirror/lang-html'
import { json } from '@codemirror/lang-json'
import { xml } from '@codemirror/lang-xml'
import { EditorView } from '@codemirror/view'
import type { Extension } from '@codemirror/state'
import { codeHighlight, editorTheme } from '@/features/variables/editor-theme'
import { hangingIndent } from './hanging-indent'
import type { ResponseFormat } from './json-format'

interface ResponseViewerProps {
  text: string
  format: ResponseFormat
  wrap: boolean
}

const LANGUAGES: Record<ResponseFormat, Extension[]> = {
  json: [json()],
  xml: [xml()],
  html: [html()],
  text: []
}

const BASIC_SETUP = {
  lineNumbers: true,
  foldGutter: true,
  highlightActiveLine: false,
  highlightActiveLineGutter: false,
  autocompletion: false,
  completionKeymap: false,
  closeBrackets: false,
  syntaxHighlighting: false,
  searchKeymap: true,
  highlightSelectionMatches: true
}

const viewerTheme = EditorView.theme({
  '&': { backgroundColor: 'var(--background)', fontSize: '12px' },
  '.cm-gutters': {
    backgroundColor: 'var(--background)',
    color: 'var(--muted-foreground)',
    borderRight: '1px solid var(--border)'
  },
  '.cm-foldGutter .cm-gutterElement': { color: 'var(--muted-foreground)', cursor: 'pointer' },
  '.cm-foldPlaceholder': {
    backgroundColor: 'var(--muted)',
    border: '1px solid var(--border)',
    color: 'var(--muted-foreground)',
    padding: '0 4px'
  },
  '.cm-searchMatch': {
    backgroundColor: 'var(--variable-bg)',
    outline: '1px solid color-mix(in oklab, var(--variable) 40%, transparent)'
  },
  '.cm-searchMatch.cm-searchMatch-selected': {
    backgroundColor: 'color-mix(in oklab, var(--primary) 35%, transparent)'
  },
  '.cm-selectionMatch': { backgroundColor: 'color-mix(in oklab, var(--primary) 15%, transparent)' },
  '.cm-panels': {
    backgroundColor: 'var(--card)',
    color: 'var(--card-foreground)'
  },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--border)' },
  '.cm-panels.cm-panels-bottom': { borderTop: '1px solid var(--border)' },
  '.cm-search': { fontFamily: 'inherit', fontSize: '12px', padding: '6px 8px' },
  '.cm-textfield': {
    backgroundColor: 'var(--background)',
    color: 'var(--foreground)',
    border: '1px solid var(--input)',
    borderRadius: 'calc(var(--radius) - 4px)',
    padding: '2px 6px'
  },
  '.cm-button': {
    backgroundColor: 'var(--secondary)',
    backgroundImage: 'none',
    color: 'var(--secondary-foreground)',
    border: '1px solid var(--border)',
    borderRadius: 'calc(var(--radius) - 4px)'
  },
  '.cm-panel.cm-search [name=close]': { color: 'var(--muted-foreground)' }
})

export const ResponseViewer = ({ text, format, wrap }: ResponseViewerProps) => {
  const extensions = useMemo(
    () => [
      editorTheme,
      viewerTheme,
      codeHighlight,
      EditorView.contentAttributes.of({ 'aria-label': 'Isi response' }),
      ...LANGUAGES[format],
      ...(wrap ? [EditorView.lineWrapping, hangingIndent] : [])
    ],
    [format, wrap]
  )

  return (
    <CodeMirror
      value={text}
      readOnly
      extensions={extensions}
      basicSetup={BASIC_SETUP}
      theme="none"
      height="100%"
      className="h-full min-h-0"
    />
  )
}
