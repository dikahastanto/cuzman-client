import { useId, useState } from 'react'
import { Check, Copy, Dices } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { errorMessage } from '@/api/client'
import type { AdminUserInput } from '@/api/admin-users'
import { MIN_PASSWORD_LENGTH } from '@/features/account/change-password-form'
import { showToast } from '@/stores/toast-store'
import type { AdminUser, UserRole } from '@shared/types'
import { credentialMessage, generatePassword } from './random-password'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPERADMIN: 'Superadmin',
  USER: 'User'
}

const copyText = async (text: string, message: string) => {
  try {
    await navigator.clipboard.writeText(text)
    showToast(message)
    return true
  } catch {
    showToast('Gagal menyalin ke clipboard', 'error')
    return false
  }
}

const ErrorText = ({ error }: { error: unknown }) =>
  error ? (
    <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {errorMessage(error)}
    </p>
  ) : null

const TemporaryPasswordField = ({
  id,
  value,
  onChange,
  invalid
}: {
  id: string
  value: string
  onChange: (value: string) => void
  invalid: boolean
}) => (
  <div className="flex flex-col gap-2">
    <Label htmlFor={id}>Password sementara</Label>
    <div className="flex gap-2">
      <Input
        id={id}
        value={value}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={invalid}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
        className="font-mono"
      />
      <Button type="button" variant="outline" onClick={() => onChange(generatePassword())}>
        <Dices className="size-4" aria-hidden />
        Buat acak
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={!value}
        aria-label="Salin password sementara"
        title="Salin password sementara"
        onClick={() => copyText(value, 'Password disalin')}
        className="px-2.5"
      >
        <Copy className="size-4" aria-hidden />
      </Button>
    </div>
    <p
      id={`${id}-hint`}
      className={invalid ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'}
    >
      Minimal {MIN_PASSWORD_LENGTH} karakter. User wajib menggantinya saat login pertama.
    </p>
  </div>
)

interface UserFormDialogProps {
  open: boolean
  user: AdminUser | null
  isSelf: boolean
  pending: boolean
  error: unknown
  onClose: () => void
  onSubmit: (input: AdminUserInput & { password?: string }) => void
}

export const UserFormDialog = ({
  open,
  user,
  isSelf,
  pending,
  error,
  onClose,
  onSubmit
}: UserFormDialogProps) => (
  <Dialog
    open={open}
    onClose={onClose}
    title={user ? 'Edit user' : 'Tambah user'}
    description={
      user ? undefined : 'User baru wajib mengganti password sementara saat login pertama.'
    }
  >
    {open && (
      <UserForm
        key={user?.id ?? 'new'}
        user={user}
        isSelf={isSelf}
        pending={pending}
        error={error}
        onCancel={onClose}
        onSubmit={onSubmit}
      />
    )}
  </Dialog>
)

const UserForm = ({
  user,
  isSelf,
  pending,
  error,
  onCancel,
  onSubmit
}: Omit<UserFormDialogProps, 'open' | 'onClose'> & { onCancel: () => void }) => {
  const id = useId()
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [role, setRole] = useState<UserRole>(user?.role ?? 'USER')
  const [password, setPassword] = useState(() => (user ? '' : generatePassword()))
  const [submitted, setSubmitted] = useState(false)

  const nameInvalid = !name.trim()
  const emailInvalid = !EMAIL_PATTERN.test(email.trim())
  const passwordInvalid = !user && password.length < MIN_PASSWORD_LENGTH

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setSubmitted(true)
        if (nameInvalid || emailInvalid || passwordInvalid) return
        onSubmit({
          name: name.trim(),
          email: email.trim(),
          role,
          ...(user ? {} : { password })
        })
      }}
    >
      <ErrorText error={error} />
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-name`}>Nama</Label>
        <Input
          id={`${id}-name`}
          autoFocus
          value={name}
          aria-invalid={submitted && nameInvalid}
          onChange={(event) => setName(event.target.value)}
        />
        {submitted && nameInvalid && <p className="text-xs text-destructive">Nama wajib diisi</p>}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-email`}>Email</Label>
        <Input
          id={`${id}-email`}
          type="email"
          value={email}
          aria-invalid={submitted && emailInvalid}
          onChange={(event) => setEmail(event.target.value)}
        />
        {submitted && emailInvalid && (
          <p className="text-xs text-destructive">Format email tidak valid</p>
        )}
      </div>
      {!isSelf && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-role`}>Role</Label>
          <select
            id={`${id}-role`}
            value={role}
            onChange={(event) => setRole(event.target.value as UserRole)}
            className="h-9 cursor-pointer rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            <option value="USER">{ROLE_LABELS.USER}</option>
            <option value="SUPERADMIN">{ROLE_LABELS.SUPERADMIN}</option>
          </select>
        </div>
      )}
      {!user && (
        <TemporaryPasswordField
          id={`${id}-password`}
          value={password}
          onChange={setPassword}
          invalid={submitted && passwordInvalid}
        />
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Menyimpan...' : user ? 'Simpan' : 'Tambah user'}
        </Button>
      </div>
    </form>
  )
}

interface ResetPasswordDialogProps {
  user: AdminUser | null
  pending: boolean
  error: unknown
  onClose: () => void
  onSubmit: (password: string) => void
}

export const ResetPasswordDialog = ({
  user,
  pending,
  error,
  onClose,
  onSubmit
}: ResetPasswordDialogProps) => (
  <Dialog
    open={!!user}
    onClose={onClose}
    title="Reset password"
    description={
      user ? (
        <>
          Password <span className="font-medium text-foreground">{user.name}</span> diganti dengan
          password sementara, dan semua sesinya langsung berakhir.
        </>
      ) : null
    }
  >
    {user && (
      <ResetPasswordForm
        key={user.id}
        pending={pending}
        error={error}
        onCancel={onClose}
        onSubmit={onSubmit}
      />
    )}
  </Dialog>
)

const ResetPasswordForm = ({
  pending,
  error,
  onCancel,
  onSubmit
}: Omit<ResetPasswordDialogProps, 'user' | 'onClose'> & { onCancel: () => void }) => {
  const id = useId()
  const [password, setPassword] = useState(() => generatePassword())
  const [submitted, setSubmitted] = useState(false)
  const invalid = password.length < MIN_PASSWORD_LENGTH

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setSubmitted(true)
        if (!invalid) onSubmit(password)
      }}
    >
      <ErrorText error={error} />
      <TemporaryPasswordField
        id={`${id}-password`}
        value={password}
        onChange={setPassword}
        invalid={submitted && invalid}
      />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Batal
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? 'Menyimpan...' : 'Reset password'}
        </Button>
      </div>
    </form>
  )
}

export interface Credentials {
  email: string
  password: string
}

export const CredentialsDialog = ({
  credentials,
  onClose
}: {
  credentials: Credentials | null
  onClose: () => void
}) => {
  const [copied, setCopied] = useState(false)

  const close = () => {
    setCopied(false)
    onClose()
  }

  return (
    <Dialog
      open={!!credentials}
      onClose={close}
      title="Kirim akun ke user"
      description="Password sementara hanya ditampilkan sekali ini. Salin dan kirim ke user sekarang."
    >
      {credentials && (
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-md border border-border bg-muted/40 p-3 text-sm">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="font-mono [overflow-wrap:anywhere]">{credentials.email}</dd>
            <dt className="text-muted-foreground">Password</dt>
            <dd className="font-mono [overflow-wrap:anywhere]">{credentials.password}</dd>
          </dl>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={async () => {
                const ok = await copyText(
                  credentialMessage(credentials.email, credentials.password),
                  'Akun disalin'
                )
                if (ok) setCopied(true)
              }}
            >
              {copied ? (
                <Check className="size-4" aria-hidden />
              ) : (
                <Copy className="size-4" aria-hidden />
              )}
              {copied ? 'Tersalin' : 'Salin'}
            </Button>
            <Button onClick={close}>Selesai</Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
