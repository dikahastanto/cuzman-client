import { useId, useState } from 'react'
import { Eye, EyeOff, Info, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { errorMessage } from '@/api/client'
import { SingleLineEditor } from '@/features/variables/single-line-editor'
import { useProjectVariables } from '@/features/workspace/use-project-variables'
import type { ApiKeyLocation, ProjectAuth } from '@shared/types'
import { summarizeAuth } from './auth-summary'
import { useProjectAuth } from './use-project-auth'

type AuthType = ProjectAuth['type']

export interface IAuthFormDraft {
  type: AuthType
  bearer: { token: string }
  basic: { username: string; password: string }
  apikey: { key: string; value: string; in: ApiKeyLocation }
}

const NO_AUTH: ProjectAuth = { type: 'none' }
const LITERAL_SECRET_LENGTH = 20

const AUTH_TYPES: { value: AuthType; label: string }[] = [
  { value: 'none', label: 'No Auth' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'basic', label: 'Basic Auth' },
  { value: 'apikey', label: 'API Key' }
]

const EMPTY_FORM: IAuthFormDraft = {
  type: 'none',
  bearer: { token: '' },
  basic: { username: '', password: '' },
  apikey: { key: '', value: '', in: 'header' }
}

export const toFormDraft = (auth: ProjectAuth): IAuthFormDraft => ({
  ...EMPTY_FORM,
  type: auth.type,
  bearer: auth.type === 'bearer' ? { token: auth.token } : EMPTY_FORM.bearer,
  basic:
    auth.type === 'basic' ? { username: auth.username, password: auth.password } : EMPTY_FORM.basic,
  apikey:
    auth.type === 'apikey' ? { key: auth.key, value: auth.value, in: auth.in } : EMPTY_FORM.apikey
})

export const toProjectAuth = (draft: IAuthFormDraft): ProjectAuth => {
  if (draft.type === 'bearer') return { type: 'bearer', ...draft.bearer }
  if (draft.type === 'basic') return { type: 'basic', ...draft.basic }
  if (draft.type === 'apikey') return { type: 'apikey', ...draft.apikey }
  return NO_AUTH
}

export const looksLikeLiteralSecret = (value: string) =>
  !value.includes('{{') && value.trim().length > LITERAL_SECRET_LENGTH

export const uniqueVariableName = (base: string, taken: string[]) => {
  if (!taken.includes(base)) return base
  let index = 2
  while (taken.includes(`${base}${index}`)) index++
  return `${base}${index}`
}

const inputClass =
  'h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25'

const selectClass =
  'h-9 cursor-pointer rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25'

interface AuthFieldProps {
  label: string
  value: string
  placeholder: string
  variableName?: string
  masked?: boolean
  onToggleMask?: () => void
  onChange: (value: string) => void
  onMakeVariable?: () => void
}

const AuthField = ({
  label,
  value,
  placeholder,
  variableName,
  masked,
  onToggleMask,
  onChange,
  onMakeVariable
}: AuthFieldProps) => {
  const showWarning = !!variableName && looksLikeLiteralSecret(value)
  const maskLabel = masked
    ? `Tampilkan ${label.toLowerCase()}`
    : `Sembunyikan ${label.toLowerCase()}`

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2">
        <SingleLineEditor
          value={value}
          onChange={onChange}
          ariaLabel={label}
          placeholder={placeholder}
          className={cn(inputClass, masked && '[&_.cm-content]:[-webkit-text-security:disc]')}
        />
        {onToggleMask && (
          <button
            type="button"
            onClick={onToggleMask}
            aria-label={maskLabel}
            aria-pressed={!masked}
            title={maskLabel}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-input text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {masked ? (
              <Eye className="size-4" aria-hidden />
            ) : (
              <EyeOff className="size-4" aria-hidden />
            )}
          </button>
        )}
      </div>
      {showWarning && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-method-post">
          <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
          <span className="flex-1">
            Nilai ini akan terlihat oleh semua anggota. Gunakan variabel seperti{' '}
            {`{{${variableName}}}`}.
          </span>
          <Button type="button" size="sm" variant="outline" onClick={onMakeVariable}>
            Jadikan variabel
          </Button>
        </div>
      )}
    </div>
  )
}

interface ProjectAuthFormProps {
  projectId: string
  onSaved?: () => void
}

export const ProjectAuthForm = ({ projectId, onSaved }: ProjectAuthFormProps) => {
  const { detail, save, conflict, reloadFromServer, dismissConflict, saveError } =
    useProjectAuth(projectId)
  const variables = useProjectVariables(projectId)
  const [draft, setDraft] = useState<IAuthFormDraft | null>(null)
  const [passwordMasked, setPasswordMasked] = useState(true)
  const typeId = useId()
  const locationId = useId()

  const project = detail.data
  if (!project) {
    return detail.error ? (
      <p role="alert" className="text-sm text-destructive">
        {errorMessage(detail.error)}
      </p>
    ) : (
      <p className="text-sm text-muted-foreground">Memuat auth project...</p>
    )
  }

  const savedAuth = project.auth ?? NO_AUTH
  const form = draft ?? toFormDraft(savedAuth)
  const nextAuth = toProjectAuth(form)
  const changed = JSON.stringify(nextAuth) !== JSON.stringify(savedAuth)

  const update = (change: (current: IAuthFormDraft) => IAuthFormDraft) => setDraft(change(form))

  const submit = (updatedAt: string) =>
    save.mutate(
      { auth: nextAuth, updatedAt },
      {
        onSuccess: () => {
          setDraft(null)
          onSaved?.()
        }
      }
    )

  const makeVariable = (base: string, value: string, apply: (reference: string) => void) => {
    const name = uniqueVariableName(
      base,
      variables.current().map((variable) => variable.key)
    )
    variables.addVariable(name, value)
    apply(`{{${name}}}`)
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (changed) submit(project.updatedAt)
      }}
    >
      {saveError && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errorMessage(saveError)}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={typeId} className="text-sm font-medium">
          Tipe
        </label>
        <select
          id={typeId}
          value={form.type}
          onChange={(event) =>
            update((current) => ({ ...current, type: event.target.value as AuthType }))
          }
          className={cn(selectClass, 'max-w-64')}
        >
          {AUTH_TYPES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {form.type === 'none' && (
        <p className="text-sm text-muted-foreground">Request dikirim tanpa authorization.</p>
      )}

      {form.type === 'bearer' && (
        <AuthField
          label="Token"
          value={form.bearer.token}
          placeholder="{{token}}"
          variableName="token"
          onChange={(token) => update((current) => ({ ...current, bearer: { token } }))}
          onMakeVariable={() =>
            makeVariable('token', form.bearer.token, (token) =>
              update((current) => ({ ...current, bearer: { token } }))
            )
          }
        />
      )}

      {form.type === 'basic' && (
        <div className="flex flex-col gap-4">
          <AuthField
            label="Username"
            value={form.basic.username}
            placeholder="{{username}}"
            variableName="username"
            onChange={(username) =>
              update((current) => ({ ...current, basic: { ...current.basic, username } }))
            }
            onMakeVariable={() =>
              makeVariable('username', form.basic.username, (username) =>
                update((current) => ({ ...current, basic: { ...current.basic, username } }))
              )
            }
          />
          <AuthField
            label="Password"
            value={form.basic.password}
            placeholder="{{password}}"
            variableName="password"
            masked={passwordMasked}
            onToggleMask={() => setPasswordMasked((masked) => !masked)}
            onChange={(password) =>
              update((current) => ({ ...current, basic: { ...current.basic, password } }))
            }
            onMakeVariable={() =>
              makeVariable('password', form.basic.password, (password) =>
                update((current) => ({ ...current, basic: { ...current.basic, password } }))
              )
            }
          />
        </div>
      )}

      {form.type === 'apikey' && (
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
            <AuthField
              label="Nama key"
              value={form.apikey.key}
              placeholder="X-API-Key"
              onChange={(key) =>
                update((current) => ({ ...current, apikey: { ...current.apikey, key } }))
              }
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor={locationId} className="text-sm font-medium">
                Dikirim lewat
              </label>
              <select
                id={locationId}
                value={form.apikey.in}
                onChange={(event) =>
                  update((current) => ({
                    ...current,
                    apikey: { ...current.apikey, in: event.target.value as ApiKeyLocation }
                  }))
                }
                className={selectClass}
              >
                <option value="header">Header</option>
                <option value="query">Query params</option>
              </select>
            </div>
          </div>
          <AuthField
            label="Nilai"
            value={form.apikey.value}
            placeholder="{{api_key}}"
            variableName="api_key"
            onChange={(value) =>
              update((current) => ({ ...current, apikey: { ...current.apikey, value } }))
            }
            onMakeVariable={() =>
              makeVariable('api_key', form.apikey.value, (value) =>
                update((current) => ({ ...current, apikey: { ...current.apikey, value } }))
              )
            }
          />
        </div>
      )}

      <p className="flex items-start gap-2 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-px size-3.5 shrink-0" aria-hidden />
        <span>
          Auth ini dipakai semua request di project, kecuali request yang mematikan &quot;Pakai auth
          project&quot;. Variabel disimpan pribadi di komputer masing-masing anggota.
        </span>
      </p>

      <div className="flex justify-end gap-2">
        {draft && changed && (
          <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
            Batalkan perubahan
          </Button>
        )}
        <Button type="submit" disabled={!changed || save.isPending}>
          {save.isPending ? 'Menyimpan...' : 'Simpan'}
        </Button>
      </div>

      <Dialog
        open={!!conflict}
        onClose={dismissConflict}
        title="Auth project diubah oleh anggota lain"
        description={
          conflict ? (
            <>
              Versi di server sekarang:{' '}
              <span className="font-mono text-foreground">
                {summarizeAuth(conflict.auth ?? NO_AUTH)}
              </span>
            </>
          ) : null
        }
      >
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDraft(null)
              reloadFromServer()
            }}
          >
            Muat ulang
          </Button>
          <Button type="button" onClick={() => conflict && submit(conflict.updatedAt)}>
            Timpa
          </Button>
        </div>
      </Dialog>
    </form>
  )
}
