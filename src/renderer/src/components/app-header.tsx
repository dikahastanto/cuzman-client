import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ChevronDown, KeyRound, LogOut, Users } from 'lucide-react'
import { AppLogo } from '@/components/app-logo'
import { Dialog } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useSessionStore } from '@/stores/session-store'
import { endSession } from '@/features/auth/session'
import { ChangePasswordForm } from '@/features/account/change-password-form'

interface AppHeaderProps {
  title: ReactNode
  actions?: ReactNode
  leading?: ReactNode
}

export const AppHeader = ({ title, actions, leading }: AppHeaderProps) => {
  const navigate = useNavigate()
  const user = useSessionStore((state) => state.user)
  const [changingPassword, setChangingPassword] = useState(false)

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
      <div className="flex min-w-0 items-center gap-3 font-semibold">
        {leading}
        <AppLogo showName={false} />
        <span aria-hidden className="h-5 w-px bg-border" />
        {title}
      </div>
      <div className="flex items-center gap-3">
        {actions}
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={`Menu akun ${user?.name ?? ''}`}
            className="flex h-8 max-w-56 cursor-pointer items-center gap-2 rounded-md border border-border px-2.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring/50 data-[state=open]:bg-muted"
          >
            <span className="truncate">{user?.name ?? user?.email}</span>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <div className="px-2 py-1.5">
              <p className="truncate text-sm font-medium">{user?.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => setChangingPassword(true)}>
              <KeyRound className="size-4" aria-hidden />
              Ganti password
            </DropdownMenuItem>
            {user?.role === 'SUPERADMIN' && (
              <DropdownMenuItem onSelect={() => navigate('/admin/users')}>
                <Users className="size-4" aria-hidden />
                Kelola user
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => endSession().then(() => navigate('/login', { replace: true }))}
            >
              <LogOut className="size-4" aria-hidden />
              Keluar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Dialog
        open={changingPassword}
        onClose={() => setChangingPassword(false)}
        title="Ganti password"
        description="Semua perangkat lain akan otomatis keluar setelah password diganti."
      >
        <ChangePasswordForm
          onDone={() => setChangingPassword(false)}
          onCancel={() => setChangingPassword(false)}
        />
      </Dialog>
    </header>
  )
}
