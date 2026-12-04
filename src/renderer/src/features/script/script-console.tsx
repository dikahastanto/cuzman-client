import { CircleAlert, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ScriptLogLevel, ScriptResult } from '@shared/types'

const LEVEL_CLASS: Record<ScriptLogLevel, string> = {
  log: 'text-foreground',
  warn: 'text-method-post',
  error: 'text-destructive'
}

interface ScriptConsoleProps {
  script: ScriptResult | undefined
  hostChanges: string[]
}

export const ScriptConsole = ({ script, hostChanges }: ScriptConsoleProps) => {
  if (!script) {
    return (
      <p className="p-4 text-sm text-muted-foreground">
        Request ini tidak punya post-response script.
      </p>
    )
  }

  const isEmpty = !script.error && script.logs.length === 0 && script.changes.length === 0

  return (
    <div className="flex flex-col gap-4 p-4 text-xs">
      {script.error && (
        <p role="alert" className="flex items-start gap-2 font-mono text-destructive">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          <span className="[overflow-wrap:anywhere]">
            {script.error.line ? `Baris ${script.error.line}: ` : ''}
            {script.error.message}
          </span>
        </p>
      )}

      {hostChanges.map((name) => (
        <p key={name} className="flex items-start gap-2 text-method-post">
          <TriangleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            Script mengubah <code className="font-mono">{`{{${name}}}`}</code>, request berikutnya
            akan dikirim ke alamat lain
          </span>
        </p>
      ))}

      {script.changes.length > 0 && (
        <section>
          <h3 className="mb-1.5 font-medium tracking-wide text-muted-foreground uppercase">
            Perubahan variabel
          </h3>
          <ul className="flex flex-col gap-1 font-mono">
            {script.changes.map((change) => (
              <li key={change.key}>
                <span className="text-variable">{change.key}</span>{' '}
                <span className="text-muted-foreground">
                  {change.action === 'set' ? 'diperbarui' : 'dihapus'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {script.logs.length > 0 && (
        <section>
          <h3 className="mb-1.5 font-medium tracking-wide text-muted-foreground uppercase">Log</h3>
          <ol className="flex flex-col divide-y divide-border rounded-md border border-border font-mono">
            {script.logs.map((log, index) => (
              <li
                key={index}
                className={cn(
                  'px-3 py-1.5 whitespace-pre-wrap [overflow-wrap:anywhere]',
                  LEVEL_CLASS[log.level]
                )}
              >
                {log.message}
              </li>
            ))}
          </ol>
        </section>
      )}

      {isEmpty && <p className="text-muted-foreground">Script selesai tanpa log.</p>}
    </div>
  )
}
