import { RangeSetBuilder } from '@codemirror/state'
import {
  Decoration,
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  type ViewUpdate
} from '@codemirror/view'

const LINE_PADDING = '6px'
const cache = new Map<number, Decoration>()

const indentDecoration = (width: number) => {
  const cached = cache.get(width)
  if (cached) return cached
  const decoration = Decoration.line({
    attributes: {
      style: `padding-left: calc(${width}ch + ${LINE_PADDING}); text-indent: -${width}ch`
    }
  })
  cache.set(width, decoration)
  return decoration
}

const buildDecorations = (view: EditorView): DecorationSet => {
  const builder = new RangeSetBuilder<Decoration>()
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to;) {
      const line = view.state.doc.lineAt(pos)
      const width = /^[ \t]*/.exec(line.text)?.[0].length ?? 0
      if (width > 0) builder.add(line.from, line.from, indentDecoration(width))
      pos = line.to + 1
    }
  }
  return builder.finish()
}

export const hangingIndent = ViewPlugin.define(
  (view) => {
    const plugin = {
      decorations: buildDecorations(view),
      update: (update: ViewUpdate) => {
        if (update.docChanged || update.viewportChanged) {
          plugin.decorations = buildDecorations(update.view)
        }
      }
    }
    return plugin
  },
  { decorations: (plugin) => plugin.decorations }
)
