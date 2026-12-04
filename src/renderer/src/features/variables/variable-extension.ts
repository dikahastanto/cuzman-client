import {
  autocompletion,
  type CompletionContext,
  type CompletionResult
} from '@codemirror/autocomplete'
import {
  Prec,
  RangeSetBuilder,
  StateEffect,
  StateField,
  type EditorState,
  type Extension
} from '@codemirror/state'
import {
  Decoration,
  EditorView,
  hoverTooltip,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate
} from '@codemirror/view'

export interface VariableState {
  variables: Record<string, string> | null
  onAddVariable: (name: string) => void
}

const VARIABLE_PATTERN = /\{\{\s*([\w.-]+)\s*\}\}/g
const DETAIL_LIMIT = 30

export const setVariables = StateEffect.define<VariableState>()

const variableField = StateField.define<VariableState>({
  create: () => ({ variables: null, onAddVariable: () => {} }),
  update: (value, transaction) =>
    transaction.effects.reduce(
      (current, effect) => (effect.is(setVariables) ? effect.value : current),
      value
    )
})

const truncate = (value: string) => {
  if (!value) return '(kosong)'
  return value.length > DETAIL_LIMIT ? `${value.slice(0, DETAIL_LIMIT)}…` : value
}

const tokenAt = (state: EditorState, pos: number) => {
  const line = state.doc.lineAt(pos)
  for (const match of line.text.matchAll(VARIABLE_PATTERN)) {
    const from = line.from + match.index
    const to = from + match[0].length
    if (pos >= from && pos <= to) return { from, to, name: match[1] }
  }
  return null
}

const definedMark = Decoration.mark({ class: 'rounded-sm bg-variable-bg text-variable' })
const undefinedMark = Decoration.mark({
  class: 'text-destructive underline decoration-destructive decoration-wavy underline-offset-2'
})

const buildDecorations = (view: EditorView): DecorationSet => {
  const { variables } = view.state.field(variableField)
  const builder = new RangeSetBuilder<Decoration>()
  for (const { from, to } of view.visibleRanges) {
    for (const match of view.state.sliceDoc(from, to).matchAll(VARIABLE_PATTERN)) {
      const start = from + match.index
      const defined = variables === null || match[1] in variables
      builder.add(start, start + match[0].length, defined ? definedMark : undefinedMark)
    }
  }
  return builder.finish()
}

const decorationPlugin = ViewPlugin.define(
  (view) => {
    const plugin = {
      decorations: buildDecorations(view),
      update: (update: ViewUpdate) => {
        const variablesChanged =
          update.startState.field(variableField) !== update.state.field(variableField)
        if (update.docChanged || update.viewportChanged || variablesChanged) {
          plugin.decorations = buildDecorations(update.view)
        }
      }
    }
    return plugin
  },
  { decorations: (plugin) => plugin.decorations }
)

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text: string
) => {
  const node = document.createElement(tag)
  node.className = className
  node.textContent = text
  return node
}

const tooltipContent = (view: EditorView, name: string) => {
  const { variables, onAddVariable } = view.state.field(variableField)
  const dom = element('div', 'flex max-w-80 flex-col gap-1 px-2.5 py-2 text-xs', '')
  dom.append(element('span', 'font-mono font-semibold text-variable', name))

  if (variables === null) {
    dom.append(element('span', 'text-muted-foreground', 'Memuat variabel...'))
  } else if (name in variables) {
    dom.append(element('span', 'font-mono break-all', variables[name] || '(kosong)'))
  } else {
    dom.append(element('span', 'text-destructive', 'Variabel belum ada'))
    const button = element(
      'button',
      'mt-1 h-6 cursor-pointer self-start rounded-md bg-primary px-2 font-medium text-primary-foreground hover:bg-primary/90',
      'Tambah variabel'
    )
    button.type = 'button'
    button.addEventListener('click', () => onAddVariable(name))
    dom.append(button)
  }

  return dom
}

const variableTooltip = hoverTooltip((view, pos) => {
  const token = tokenAt(view.state, pos)
  if (!token) return null
  return {
    pos: token.from,
    end: token.to,
    above: true,
    create: () => ({ dom: tooltipContent(view, token.name) })
  }
})

export const variableCompletion = (context: CompletionContext): CompletionResult | null => {
  const before = context.matchBefore(/\{\{\s*[\w.-]*$/)
  if (!before) return null

  const { variables } = context.state.field(variableField)
  if (!variables) return null

  const lineEnd = context.state.doc.lineAt(context.pos).to
  const rest = context.state.sliceDoc(context.pos, lineEnd)
  const tail = /^[\w.-]*/.exec(rest)?.[0] ?? ''
  const hasClosing = /^\s*\}\}/.test(rest.slice(tail.length))

  return {
    from: before.from + before.text.search(/[\w.-]*$/),
    to: context.pos + tail.length,
    options: Object.entries(variables).map(([name, value]) => ({
      label: name,
      detail: truncate(value),
      type: 'variable',
      apply: hasClosing ? name : `${name}}}`
    })),
    validFor: /^[\w.-]*$/
  }
}

const variableTheme = EditorView.theme({
  '.cm-tooltip': {
    backgroundColor: 'var(--popover)',
    color: 'var(--popover-foreground)',
    border: '1px solid var(--border)',
    borderRadius: 'calc(var(--radius) - 2px)',
    overflow: 'hidden',
    boxShadow: '0 8px 24px oklch(0 0 0 / 25%)'
  },
  '.cm-tooltip-autocomplete > ul': {
    fontFamily: 'var(--font-mono, ui-monospace, monospace)',
    fontSize: '12px',
    maxHeight: '16em'
  },
  '.cm-tooltip-autocomplete > ul > li': { padding: '4px 10px' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--accent)',
    color: 'var(--accent-foreground)'
  },
  '.cm-completionDetail': {
    color: 'var(--muted-foreground)',
    fontStyle: 'normal',
    marginLeft: '12px'
  },
  '.cm-completionMatchedText': {
    textDecoration: 'none',
    color: 'var(--primary)',
    fontWeight: '600'
  }
})

export const variableExtension = (initial: VariableState): Extension => [
  variableField.init(() => initial),
  Prec.lowest(decorationPlugin),
  variableTooltip,
  autocompletion({ override: [variableCompletion], icons: false }),
  variableTheme
]
