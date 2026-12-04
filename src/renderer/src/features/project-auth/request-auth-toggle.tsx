import { useId } from 'react'
import { useProjectAuthUi } from '@/stores/project-auth-ui-store'
import type { RequestAuth } from '@shared/types'
import { summarizeAuth } from './auth-summary'
import { useProjectDetail } from './use-project-auth'

interface RequestAuthToggleProps {
  projectId: string
  auth: RequestAuth
  onChange: (auth: RequestAuth) => void
  manualAuthorization: boolean
}

export const RequestAuthToggle = ({
  projectId,
  auth,
  onChange,
  manualAuthorization
}: RequestAuthToggleProps) => {
  const checkboxId = useId()
  const detail = useProjectDetail(projectId)
  const openPopover = useProjectAuthUi((state) => state.openPopover)
  const projectAuth = detail.data?.auth
  const inherit = auth.type === 'inherit'
  const overridden =
    inherit &&
    manualAuthorization &&
    (projectAuth?.type === 'bearer' || projectAuth?.type === 'basic')

  return (
    <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-2 text-xs">
      <label htmlFor={checkboxId} className="flex cursor-pointer items-center gap-2 font-medium">
        <input
          id={checkboxId}
          type="checkbox"
          checked={inherit}
          onChange={(event) => onChange({ type: event.target.checked ? 'inherit' : 'none' })}
          className="size-3.5 cursor-pointer accent-primary"
        />
        Pakai auth project
      </label>
      {inherit && projectAuth && projectAuth.type !== 'none' && (
        <span
          className={
            overridden
              ? 'font-mono text-muted-foreground line-through'
              : 'font-mono text-muted-foreground'
          }
        >
          {summarizeAuth(projectAuth)}
        </span>
      )}
      {inherit && projectAuth?.type === 'none' && (
        <span className="text-muted-foreground">Project ini belum memakai auth</span>
      )}
      {!inherit && (
        <span className="text-muted-foreground">Request ini dikirim tanpa auth project</span>
      )}
      {overridden && <span className="text-method-post">Ditimpa header Authorization manual</span>}
      <button
        type="button"
        onClick={openPopover}
        className="cursor-pointer text-primary hover:underline focus-visible:underline focus-visible:outline-none"
      >
        Atur
      </button>
    </div>
  )
}
