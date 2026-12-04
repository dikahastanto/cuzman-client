import { useEffect, useMemo, useRef } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { completionStatus } from '@codemirror/autocomplete'
import { EditorState, Prec, Transaction } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { cn } from '@/lib/utils'
import { useVariableExtension } from './variable-context'
import { editorTheme, singleLineTheme } from './editor-theme'

interface SingleLineEditorProps {
  value: string
  onChange: (value: string) => void
  onSubmit?: () => void
  ariaLabel: string
  placeholder?: string
  className?: string
}

const BASIC_SETUP = {
  lineNumbers: false,
  foldGutter: false,
  highlightActiveLine: false,
  highlightActiveLineGutter: false,
  highlightSelectionMatches: false,
  autocompletion: false,
  completionKeymap: false,
  searchKeymap: false,
  foldKeymap: false,
  lintKeymap: false,
  syntaxHighlighting: false,
  indentOnInput: false,
  allowMultipleSelections: false,
  rectangularSelection: false,
  crosshairCursor: false
}

const joinLines = (text: string) => text.replace(/\s*[\r\n]+\s*/g, '')

const singleLine = [
  EditorView.clipboardInputFilter.of(joinLines),
  EditorState.transactionFilter.of((transaction) =>
    transaction.docChanged &&
    transaction.newDoc.lines > 1 &&
    transaction.annotation(Transaction.userEvent) !== undefined
      ? []
      : transaction
  )
]

export const SingleLineEditor = ({
  value,
  onChange,
  onSubmit,
  ariaLabel,
  placeholder,
  className
}: SingleLineEditorProps) => {
  const { extension, onCreateEditor } = useVariableExtension()
  const submitRef = useRef(onSubmit)

  useEffect(() => {
    submitRef.current = onSubmit
  })

  const extensions = useMemo(
    () => [
      singleLine,
      extension,
      Prec.highest(
        keymap.of([
          {
            key: 'Enter',
            run: (view) => {
              if (completionStatus(view.state) === 'active') return false
              submitRef.current?.()
              return true
            }
          }
        ])
      ),
      EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
      editorTheme,
      singleLineTheme
    ],
    [extension, ariaLabel]
  )

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      onCreateEditor={onCreateEditor}
      extensions={extensions}
      basicSetup={BASIC_SETUP}
      theme="none"
      placeholder={placeholder}
      indentWithTab={false}
      className={cn('flex items-center', className)}
    />
  )
}
