import { X } from 'lucide-react'
import { errorMessage } from '@/api/client'
import type { KeyValue, Variable } from '@shared/types'
import { KeyValueEditor } from './key-value-editor'
import type { useProjectVariables } from './use-project-variables'

interface VariablesPanelProps {
  variables: ReturnType<typeof useProjectVariables>
  onClose: () => void
}

const withIds = (rows: KeyValue[]): Variable[] =>
  rows.map((row) => ({ ...row, id: (row as Partial<Variable>).id ?? crypto.randomUUID() }))

export const VariablesPanel = ({ variables, onClose }: VariablesPanelProps) => {
  const { query, save, update } = variables
  const error = query.error ?? save.error

  return (
    <aside
      aria-label="Variabel"
      className="flex w-full min-w-0 flex-col bg-sidebar text-sidebar-foreground"
    >
      <div className="flex h-10 items-center justify-between border-b border-sidebar-border pr-2 pl-4">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Variabel
        </span>
        <span className="flex items-center gap-2">
          <span role="status" className="text-xs text-muted-foreground">
            {save.isPending ? 'Menyimpan...' : save.isSuccess ? 'Tersimpan' : ''}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel variabel"
            className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        </span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4">
        <p className="text-xs text-muted-foreground">
          Pakai sebagai{' '}
          <code className="rounded-sm bg-variable-bg px-1 text-variable">{'{{nama}}'}</code> di URL,
          header, atau body. Disimpan terenkripsi di komputer ini dan tidak dikirim ke server.
        </p>
        {error && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            {errorMessage(error)}
          </p>
        )}
        {query.isPending && <p className="text-sm text-muted-foreground">Memuat variabel...</p>}
        {query.isSuccess && (
          <KeyValueEditor
            rows={query.data}
            onChange={(rows) => update(withIds(rows))}
            keyPlaceholder="Nama"
            valuePlaceholder="Nilai"
            wideValue
          />
        )}
      </div>
    </aside>
  )
}
