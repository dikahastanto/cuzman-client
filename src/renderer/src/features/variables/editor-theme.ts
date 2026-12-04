import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'

const MONO_FONT = 'var(--font-mono, ui-monospace, monospace)'

export const editorTheme = EditorView.theme({
  '&': { backgroundColor: 'transparent', color: 'inherit' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: MONO_FONT, lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--foreground)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--foreground)' },
  '.cm-placeholder': { color: 'var(--muted-foreground)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
    { backgroundColor: 'color-mix(in oklab, var(--primary) 30%, transparent)' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--muted-foreground)',
    borderRight: '1px solid var(--border)'
  },
  '.cm-activeLine': { backgroundColor: 'color-mix(in oklab, var(--muted) 60%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--foreground)' },
  '.cm-matchingBracket': {
    backgroundColor: 'color-mix(in oklab, var(--primary) 20%, transparent)',
    outline: 'none'
  }
})

export const singleLineTheme = EditorView.theme({
  '&': { flex: '1', minWidth: '0' },
  '.cm-scroller': {
    alignItems: 'center',
    lineHeight: 'inherit',
    overflowX: 'auto',
    overflowY: 'hidden',
    scrollbarWidth: 'none'
  },
  '.cm-content': { padding: '0' },
  '.cm-line': { padding: '0' }
})

export const codeHighlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.propertyName, color: 'var(--variable)' },
    { tag: [tags.string, tags.attributeValue], color: 'var(--method-get)' },
    { tag: tags.number, color: 'var(--method-post)' },
    { tag: [tags.bool, tags.null], color: 'var(--method-patch)' },
    { tag: tags.tagName, color: 'var(--variable)' },
    { tag: tags.attributeName, color: 'var(--method-post)' },
    { tag: [tags.comment, tags.meta, tags.documentMeta], color: 'var(--muted-foreground)' },
    {
      tag: [tags.keyword, tags.controlKeyword, tags.definitionKeyword],
      color: 'var(--method-patch)'
    },
    {
      tag: [tags.function(tags.variableName), tags.function(tags.propertyName)],
      color: 'var(--method-put)'
    },
    {
      tag: [tags.punctuation, tags.brace, tags.squareBracket, tags.angleBracket, tags.separator],
      color: 'var(--muted-foreground)'
    }
  ])
)
