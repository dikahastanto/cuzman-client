import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ellipsis, KeyRound, Pencil, Plus, UserCheck, UserX } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { useDebounced } from '@/lib/use-debounced'
import { ADMIN_USERS_QUERY_KEY } from '@/api/query-keys'
import {
  createAdminUser,
  editAdminUser,
  listAdminUsers,
  resetAdminUserPassword,
  setAdminUserStatus,
  type AdminUserInput,
  type UserStatusFilter
} from '@/api/admin-users'
import { ApiError, errorMessage } from '@/api/client'
import { showToast } from '@/stores/toast-store'
import { useSessionStore } from '@/stores/session-store'
import type { AdminUser, UserRole } from '@shared/types'
import {
  CredentialsDialog,
  ResetPasswordDialog,
  ROLE_LABELS,
  UserFormDialog,
  type Credentials
} from './user-dialogs'

const PAGE_SIZE = 20

const selectClass =
  'h-9 cursor-pointer rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25'

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

type FormState = { mode: 'create' } | { mode: 'edit'; user: AdminUser } | null

export const AdminUsersPage = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const currentUserId = useSessionStore((state) => state.user?.id)
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<UserRole | ''>('')
  const [status, setStatus] = useState<UserStatusFilter | ''>('')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<FormState>(null)
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null)
  const [statusTarget, setStatusTarget] = useState<AdminUser | null>(null)
  const [credentials, setCredentials] = useState<Credentials | null>(null)
  const debouncedSearch = useDebounced(search.trim(), 300)

  const query = useQuery({
    queryKey: [ADMIN_USERS_QUERY_KEY, { page, search: debouncedSearch, role, status }],
    queryFn: () =>
      listAdminUsers({ page, limit: PAGE_SIZE, search: debouncedSearch, role, status }),
    placeholderData: keepPreviousData
  })

  const leaveIfForbidden = (error: unknown) => {
    if (!(error instanceof ApiError) || error.status !== 403) return false
    showToast(error.message, 'error')
    navigate('/projects', { replace: true })
    return true
  }

  const queryError = query.error
  useEffect(() => {
    if (queryError instanceof ApiError && queryError.status === 403) {
      showToast(queryError.message, 'error')
      navigate('/projects', { replace: true })
    }
  }, [queryError, navigate])

  const refresh = () => queryClient.invalidateQueries({ queryKey: [ADMIN_USERS_QUERY_KEY] })

  const saveUser = useMutation({
    mutationFn: (input: AdminUserInput & { password?: string }) =>
      form?.mode === 'edit'
        ? editAdminUser(form.user.id, input)
        : createAdminUser({ ...input, password: input.password ?? '' }),
    onSuccess: (user, input) => {
      if (form?.mode === 'create' && input.password) {
        setCredentials({ email: user.email, password: input.password })
        showToast('User dibuat')
      } else {
        showToast('User diperbarui')
      }
      if (user.id === currentUserId) {
        useSessionStore.setState((state) => ({
          user: state.user && { ...state.user, name: user.name, email: user.email }
        }))
      }
      setForm(null)
      refresh()
    },
    onError: leaveIfForbidden
  })

  const resetPassword = useMutation({
    mutationFn: ({ user, password }: { user: AdminUser; password: string }) =>
      resetAdminUserPassword(user.id, password),
    onSuccess: (user, { password }) => {
      setResetTarget(null)
      setCredentials({ email: user.email, password })
      showToast('Password di-reset')
      refresh()
    },
    onError: leaveIfForbidden
  })

  const toggleStatus = useMutation({
    mutationFn: (user: AdminUser) => setAdminUserStatus(user.id, !user.isActive),
    onSuccess: (user) => {
      showToast(user.isActive ? 'User diaktifkan' : 'User dinonaktifkan')
      refresh()
    },
    onError: (error) => {
      if (!leaveIfForbidden(error)) showToast(errorMessage(error), 'error')
    },
    onSettled: () => setStatusTarget(null)
  })

  const users = query.data?.data ?? []
  const pagination = query.data?.pagination
  const total = pagination?.total ?? 0
  const totalPages = Math.max(1, pagination?.totalPages ?? 1)
  const firstIndex = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastIndex = Math.min(page * PAGE_SIZE, total)
  const hasFilter = !!debouncedSearch || !!role || !!status

  return (
    <div className="flex h-screen flex-col">
      <AppHeader
        title={
          <>
            <Link to="/projects" className="text-muted-foreground hover:text-foreground">
              ← Project
            </Link>
            <span>Kelola user</span>
          </>
        }
      />
      <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="search"
            value={search}
            placeholder="Cari nama atau email..."
            aria-label="Cari nama atau email"
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
            className="max-w-xs"
          />
          <select
            aria-label="Filter role"
            value={role}
            onChange={(event) => {
              setRole(event.target.value as UserRole | '')
              setPage(1)
            }}
            className={selectClass}
          >
            <option value="">Semua role</option>
            <option value="SUPERADMIN">{ROLE_LABELS.SUPERADMIN}</option>
            <option value="USER">{ROLE_LABELS.USER}</option>
          </select>
          <select
            aria-label="Filter status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as UserStatusFilter | '')
              setPage(1)
            }}
            className={selectClass}
          >
            <option value="">Semua status</option>
            <option value="active">Aktif</option>
            <option value="inactive">Nonaktif</option>
          </select>
          {query.isFetching && <span className="text-xs text-muted-foreground">Memuat...</span>}
          <Button
            className="ml-auto"
            onClick={() => {
              saveUser.reset()
              setForm({ mode: 'create' })
            }}
          >
            <Plus className="size-4" aria-hidden />
            Tambah user
          </Button>
        </div>

        {query.error && !(query.error instanceof ApiError && query.error.status === 403) && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {errorMessage(query.error)}
            <Button size="sm" variant="outline" className="ml-3" onClick={() => query.refetch()}>
              Coba lagi
            </Button>
          </div>
        )}

        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Nama
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Email
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Role
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Dibuat
                </th>
                <th scope="col" className="w-12 px-4 py-2.5">
                  <span className="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((user) => {
                const isSelf = user.id === currentUserId
                return (
                  <tr key={user.id} className={cn(!user.isActive && 'text-muted-foreground')}>
                    <td className="px-4 py-2.5">
                      <span className="font-medium">{user.name}</span>
                      {isSelf && <span className="text-muted-foreground"> (Anda)</span>}
                      {user.mustChangePassword && (
                        <span className="block text-xs text-muted-foreground">
                          Belum ganti password sementara
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 [overflow-wrap:anywhere]">{user.email}</td>
                    <td className="px-4 py-2.5">
                      <Badge variant={user.role === 'SUPERADMIN' ? 'default' : 'secondary'}>
                        {ROLE_LABELS[user.role]}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5',
                          user.isActive ? 'text-method-get' : 'text-muted-foreground'
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'size-1.5 rounded-full',
                            user.isActive ? 'bg-method-get' : 'bg-muted-foreground'
                          )}
                        />
                        {user.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">
                      {formatDate(user.createdAt)}
                    </td>
                    <td className="px-4 py-2.5">
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          aria-label={`Aksi untuk ${user.name}`}
                          title="Aksi"
                          className="flex size-8 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring/50 data-[state=open]:bg-muted"
                        >
                          <Ellipsis className="size-4" aria-hidden />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onSelect={() => {
                              saveUser.reset()
                              setForm({ mode: 'edit', user })
                            }}
                          >
                            <Pencil className="size-4" aria-hidden />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => {
                              resetPassword.reset()
                              setResetTarget(user)
                            }}
                          >
                            <KeyRound className="size-4" aria-hidden />
                            Reset password
                          </DropdownMenuItem>
                          {!isSelf && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => setStatusTarget(user)}
                                className={
                                  user.isActive
                                    ? 'text-destructive data-[highlighted]:text-destructive'
                                    : undefined
                                }
                              >
                                {user.isActive ? (
                                  <UserX className="size-4" aria-hidden />
                                ) : (
                                  <UserCheck className="size-4" aria-hidden />
                                )}
                                {user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                )
              })}
              {query.isSuccess && users.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    {hasFilter ? 'Tidak ada user yang cocok dengan filter' : 'Belum ada user'}
                  </td>
                </tr>
              )}
              {query.isPending && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Memuat user...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <nav
          aria-label="Halaman daftar user"
          className="flex items-center justify-between gap-4 text-sm"
        >
          <span className="text-muted-foreground tabular-nums">
            {total > 0 ? `${firstIndex}–${lastIndex} dari ${total} user` : ''}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Sebelumnya
            </Button>
            <span className="text-muted-foreground tabular-nums">
              Halaman {page} dari {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              Berikutnya
            </Button>
          </div>
        </nav>
      </main>

      <UserFormDialog
        open={!!form}
        user={form?.mode === 'edit' ? form.user : null}
        isSelf={form?.mode === 'edit' && form.user.id === currentUserId}
        pending={saveUser.isPending}
        error={saveUser.error}
        onClose={() => setForm(null)}
        onSubmit={(input) => saveUser.mutate(input)}
      />
      <ResetPasswordDialog
        user={resetTarget}
        pending={resetPassword.isPending}
        error={resetPassword.error}
        onClose={() => setResetTarget(null)}
        onSubmit={(password) =>
          resetTarget && resetPassword.mutate({ user: resetTarget, password })
        }
      />
      <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />
      <AlertDialog open={!!statusTarget} onOpenChange={(open) => !open && setStatusTarget(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {statusTarget?.isActive ? 'Nonaktifkan user?' : 'Aktifkan user?'}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {statusTarget?.isActive ? (
              <>
                <strong className="text-foreground">{statusTarget.name}</strong> tidak bisa login
                lagi dan langsung keluar dari semua perangkat.
              </>
            ) : (
              <>
                <strong className="text-foreground">{statusTarget?.name}</strong> bisa login lagi
                dengan password yang sama.
              </>
            )}
          </AlertDialogDescription>
          <div className="flex justify-end gap-2">
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              destructive={!!statusTarget?.isActive}
              disabled={toggleStatus.isPending}
              onClick={(event) => {
                event.preventDefault()
                if (statusTarget) toggleStatus.mutate(statusTarget)
              }}
            >
              {statusTarget?.isActive ? 'Nonaktifkan' : 'Aktifkan'}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
