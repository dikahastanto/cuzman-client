import { useEffect, useMemo, useRef } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { json } from '@codemirror/lang-json'
import { Prec } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { cn } from '@/lib/utils'
import { useVariableExtension } from '@/features/variables/variable-context'
import { codeHighlight, editorTheme } from '@/features/variables/editor-theme'

interface BodyEditorProps {
  value: string
  onChange: (value: string) => void
  onFormat?: () => void
  language: 'json' | 'text'
  invalid?: boolean
}

const BASIC_SETUP = {
  autocompletion: false,
  completionKeymap: false,
  syntaxHighlighting: false,
  highlightSelectionMatches: false,
  foldGutter: false
}

const jsonLanguage = json()

export const BodyEditor = ({ value, onChange, onFormat, language, invalid }: BodyEditorProps) => {
  const { extension, onCreateEditor } = useVariableExtension()
  const formatRef = useRef(onFormat)

  useEffect(() => {
    formatRef.current = onFormat
  })

  const extensions = useMemo(
    () => [
      extension,
      Prec.high(
        keymap.of([
          {
            key: 'Shift-Alt-f',
            run: () => {
              if (!formatRef.current) return false
              formatRef.current()
              return true
            }
          }
        ])
      ),
      editorTheme,
      codeHighlight,
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'Isi body' }),
      ...(language === 'json' ? [jsonLanguage] : [])
    ],
    [extension, language]
  )

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      onCreateEditor={onCreateEditor}
      extensions={extensions}
      basicSetup={BASIC_SETUP}
      theme="none"
      height="100%"
      placeholder={language === 'json' ? '{\n  "key": "value"\n}' : 'Isi body'}
      className={cn(
        'min-h-32 flex-1 overflow-hidden rounded-lg border bg-muted/20 text-xs transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25',
        invalid ? 'border-destructive/50' : 'border-border'
      )}
    />
  )
}
