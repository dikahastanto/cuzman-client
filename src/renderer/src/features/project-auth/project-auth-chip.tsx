import { useEffect, useRef } from 'react'
import { Lock, LockOpen, TriangleAlert } from 'lucide-react'
import { Popover } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useProjectAuthUi } from '@/stores/project-auth-ui-store'
import { useVariableState } from '@/features/variables/variable-context'
import { authVariables, summarizeAuth } from './auth-summary'
import { ProjectAuthForm } from './project-auth-form'
import { useProjectDetail } from './use-project-auth'

export const ProjectAuthChip = ({ projectId }: { projectId: string }) => {
  const anchorRef = useRef<HTMLButtonElement>(null)
  const detail = useProjectDetail(projectId)
  const { variables, onAddVariable } = useVariableState()
  const popoverOpen = useProjectAuthUi((state) => state.popoverOpen)
  const togglePopover = useProjectAuthUi((state) => state.togglePopover)
  const closePopover = useProjectAuthUi((state) => state.closePopover)

  useEffect(() => () => closePopover(), [projectId, closePopover])

  const auth = detail.data?.auth
  if (!auth) return null

  const missing = variables ? authVariables(auth).filter((name) => !(name in variables)) : []
  const hasMissing = missing.length > 0
  const summary = summarizeAuth(auth)
  const label = hasMissing
    ? `{{${missing[0]}}} belum diisi${missing.length > 1 ? ` +${missing.length - 1}` : ''}`
    : summary
  const Icon = hasMissing ? TriangleAlert : auth.type === 'none' ? LockOpen : Lock
  const description = hasMissing
    ? `Auth project memakai variabel yang belum diisi: ${missing.join(', ')}. Klik untuk menambahkannya di panel Variabel.`
    : `Auth project: ${summary}. Klik untuk mengubah.`

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        aria-label={description}
        title={description}
        aria-haspopup={hasMissing ? undefined : 'dialog'}
        aria-expanded={hasMissing ? undefined : popoverOpen}
        onClick={() => (hasMissing ? missing.forEach(onAddVariable) : togglePopover())}
        className={cn(
          'flex h-7 max-w-72 min-w-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 font-mono text-xs font-normal transition-colors',
          hasMissing
            ? 'border-destructive/40 bg-destructive/10 text-destructive hover:bg-destructive/15'
            : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
          popoverOpen && !hasMissing && 'bg-muted text-foreground'
        )}
      >
        <Icon className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{label}</span>
      </button>
      <Popover
        open={popoverOpen}
        onClose={closePopover}
        anchorRef={anchorRef}
        label="Auth project"
        className="w-[28rem]"
      >
        <h2 className="mb-3 text-sm font-semibold">Auth project</h2>
        <ProjectAuthForm projectId={projectId} onSaved={closePopover} />
      </Popover>
    </>
  )
}
