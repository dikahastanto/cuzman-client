import type { KeyValue } from '@shared/types'
import { SingleLineEditor } from '@/features/variables/single-line-editor'

interface KeyValueEditorProps {
  rows: KeyValue[]
  onChange: (rows: KeyValue[]) => void
  keyPlaceholder?: string
  valuePlaceholder?: string
  variableValues?: boolean
  wideValue?: boolean
}

const EMPTY_ROW: KeyValue = { key: '', value: '', enabled: true }

const cellClass =
  'h-8 w-full min-w-0 truncate bg-transparent px-3 font-mono text-xs outline-none placeholder:text-muted-foreground/70 focus:bg-muted/60'

export const KeyValueEditor = ({
  rows,
  onChange,
  keyPlaceholder = 'Key',
  valuePlaceholder = 'Value',
  variableValues = false,
  wideValue = false
}: KeyValueEditorProps) => {
  const columns = wideValue
    ? 'grid-cols-[2.25rem_minmax(6rem,35%)_minmax(0,1fr)_2.25rem]'
    : 'grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_2.25rem]'
  const displayRows = [...rows, EMPTY_ROW]

  const update = (index: number, patch: Partial<KeyValue>) => {
    const next =
      index === rows.length
        ? [...rows, { ...EMPTY_ROW, ...patch }]
        : rows.map((row, i) => (i === index ? { ...row, ...patch } : row))
    onChange(next)
  }

  const remove = (index: number) => onChange(rows.filter((_, i) => i !== index))

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div
        className={`grid ${columns} border-b border-border bg-muted/60 text-[11px] font-medium uppercase tracking-wide text-muted-foreground`}
      >
        <span />
        <span className="px-3 py-1.5">{keyPlaceholder}</span>
        <span className="border-l border-border px-3 py-1.5">{valuePlaceholder}</span>
        <span />
      </div>
      {displayRows.map((row, index) => {
        const isDraftRow = index === rows.length
        return (
          <div
            key={index}
            className={`group grid ${columns} items-center border-b border-border last:border-b-0`}
          >
            <span className="flex justify-center">
              {!isDraftRow && (
                <input
                  type="checkbox"
                  checked={row.enabled}
                  onChange={(event) => update(index, { enabled: event.target.checked })}
                  aria-label={`Aktifkan ${row.key || 'baris'}`}
                  className="size-3.5 cursor-pointer accent-primary"
                />
              )}
            </span>
            <input
              value={row.key}
              onChange={(event) => update(index, { key: event.target.value })}
              title={row.key || undefined}
              placeholder={keyPlaceholder}
              aria-label={keyPlaceholder}
              className={`${cellClass} ${row.enabled ? '' : 'text-muted-foreground line-through'}`}
            />
            {variableValues ? (
              <SingleLineEditor
                value={row.value}
                onChange={(value) => update(index, { value })}
                placeholder={valuePlaceholder}
                ariaLabel={valuePlaceholder}
                className={`h-8 min-w-0 border-l border-border px-3 text-xs focus-within:bg-muted/60 ${row.enabled ? '' : 'text-muted-foreground'}`}
              />
            ) : (
              <input
                value={row.value}
                onChange={(event) => update(index, { value: event.target.value })}
                title={row.value || undefined}
                placeholder={valuePlaceholder}
                aria-label={valuePlaceholder}
                className={`${cellClass} border-l border-border ${row.enabled ? '' : 'text-muted-foreground'}`}
              />
            )}
            <span className="flex justify-center">
              {!isDraftRow && (
                <button
                  type="button"
                  onClick={() => remove(index)}
                  aria-label={`Hapus ${row.key || 'baris'}`}
                  className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                >
                  ×
                </button>
              )}
            </span>
          </div>
        )
      })}
    </div>
  )
}
