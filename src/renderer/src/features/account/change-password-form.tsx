import { useId, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { changePassword } from '@/api/auth'
import { errorMessage } from '@/api/client'
import { startSession } from '@/features/auth/session'
import { showToast } from '@/stores/toast-store'
import { PasswordInput } from './password-input'

export const MIN_PASSWORD_LENGTH = 8

interface ChangePasswordFormProps {
  onDone?: () => void
  onCancel?: () => void
}

export const ChangePasswordForm = ({ onDone, onCancel }: ChangePasswordFormProps) => {
  const id = useId()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const tooShort = newPassword.length < MIN_PASSWORD_LENGTH
  const mismatch = confirmation !== newPassword
  const missingCurrent = !currentPassword

  const mutation = useMutation({
    mutationFn: () => changePassword(currentPassword, newPassword),
    onSuccess: async ({ user, token }) => {
      await startSession(user, token)
      showToast('Password diperbarui')
      onDone?.()
    }
  })

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setSubmitted(true)
        if (!missingCurrent && !tooShort && !mismatch) mutation.mutate()
      }}
    >
      {mutation.error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errorMessage(mutation.error)}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-current`}>Password lama</Label>
        <PasswordInput
          id={`${id}-current`}
          label="Password lama"
          autoComplete="current-password"
          autoFocus
          value={currentPassword}
          invalid={submitted && missingCurrent}
          aria-describedby={submitted && missingCurrent ? `${id}-current-error` : undefined}
          onChange={(event) => setCurrentPassword(event.target.value)}
        />
        {submitted && missingCurrent && (
          <p id={`${id}-current-error`} className="text-xs text-destructive">
            Password lama wajib diisi
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-new`}>Password baru</Label>
        <PasswordInput
          id={`${id}-new`}
          label="Password baru"
          autoComplete="new-password"
          value={newPassword}
          invalid={submitted && tooShort}
          aria-describedby={`${id}-new-hint`}
          onChange={(event) => setNewPassword(event.target.value)}
        />
        <p
          id={`${id}-new-hint`}
          className={
            submitted && tooShort ? 'text-xs text-destructive' : 'text-xs text-muted-foreground'
          }
        >
          Minimal {MIN_PASSWORD_LENGTH} karakter
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-confirm`}>Konfirmasi password baru</Label>
        <PasswordInput
          id={`${id}-confirm`}
          label="Konfirmasi password baru"
          autoComplete="new-password"
          value={confirmation}
          invalid={submitted && mismatch}
          aria-describedby={submitted && mismatch ? `${id}-confirm-error` : undefined}
          onChange={(event) => setConfirmation(event.target.value)}
        />
        {submitted && mismatch && (
          <p id={`${id}-confirm-error`} className="text-xs text-destructive">
            Konfirmasi password tidak sama
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Batal
          </Button>
        )}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Menyimpan...' : 'Ganti password'}
        </Button>
      </div>
    </form>
  )
}
