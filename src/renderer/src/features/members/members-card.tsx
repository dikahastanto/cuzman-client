import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Crown, LogOut, UserMinus, UserPlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  PROJECT_MEMBERS_QUERY_KEY,
  PROJECT_DETAIL_QUERY_KEY,
  PROJECTS_QUERY_KEY
} from '@/api/query-keys'
import { inviteMember, leaveProject, listMembers, removeMember, transferOwner } from '@/api/members'
import { errorMessage } from '@/api/client'
import { useSessionStore } from '@/stores/session-store'
import type { ProjectDetail, ProjectMember } from '@shared/types'

const ErrorText = ({ error }: { error: unknown }) => (
  <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
    {errorMessage(error)}
  </p>
)

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

export const MembersCard = ({ project }: { project: ProjectDetail }) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const currentUserId = useSessionStore((state) => state.user?.id)
  const [email, setEmail] = useState('')
  const isOwner = project.myRole === 'owner'

  const members = useQuery({
    queryKey: [PROJECT_MEMBERS_QUERY_KEY, project.id],
    queryFn: () => listMembers(project.id)
  })

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: [PROJECT_MEMBERS_QUERY_KEY, project.id] })
    queryClient.invalidateQueries({ queryKey: [PROJECT_DETAIL_QUERY_KEY, project.id] })
    queryClient.invalidateQueries({ queryKey: [PROJECTS_QUERY_KEY] })
  }

  const invite = useMutation({
    mutationFn: () => inviteMember(project.id, email),
    onSuccess: () => {
      setEmail('')
      refresh()
    }
  })

  const action = useMutation({
    mutationFn: async (run: () => Promise<void>) => run(),
    onSuccess: refresh
  })

  const leave = useMutation({
    mutationFn: () => leaveProject(project.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROJECTS_QUERY_KEY] })
      navigate('/projects', { replace: true })
    }
  })

  const handleRemove = (member: ProjectMember) => {
    if (!window.confirm(`Keluarkan ${member.user.name} dari project?`)) return
    action.mutate(() => removeMember(project.id, member.user.id))
  }

  const handleTransfer = (member: ProjectMember) => {
    const message = `Jadikan ${member.user.name} owner project "${project.name}"? Anda akan menjadi member biasa dan tidak bisa membatalkannya sendiri.`
    if (!window.confirm(message)) return
    action.mutate(() => transferOwner(project.id, member.user.id))
  }

  const handleLeave = () => {
    if (!window.confirm(`Keluar dari project "${project.name}"?`)) return
    leave.mutate()
  }

  const error = invite.error ?? action.error ?? leave.error ?? members.error

  return (
    <Card>
      <CardHeader>
        <CardTitle>Anggota</CardTitle>
        <CardDescription>
          {isOwner
            ? 'Undang, keluarkan, atau transfer kepemilikan ke anggota lain'
            : 'Hanya owner yang dapat mengundang atau mengeluarkan anggota'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {error && <ErrorText error={error} />}

        {isOwner && (
          <form
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              invite.mutate()
            }}
          >
            <div className="flex flex-1 flex-col gap-2">
              <Label htmlFor="invite-email">Undang lewat email</Label>
              <Input
                id="invite-email"
                type="email"
                required
                placeholder="nama@kantor.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={invite.isPending || !email.trim()}>
              <UserPlus className="size-4" aria-hidden />
              {invite.isPending ? 'Mengundang...' : 'Undang'}
            </Button>
          </form>
        )}

        {members.isPending && <p className="text-sm text-muted-foreground">Memuat anggota...</p>}

        {members.data && (
          <ul className="divide-y divide-border rounded-lg border border-border">
            {members.data.map((member) => {
              const isSelf = member.user.id === currentUserId
              const isMemberRow = member.role === 'member'
              return (
                <li key={member.user.id} className="flex items-center gap-3 px-3 py-2.5">
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
                  >
                    {initials(member.user.name)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {member.user.name}
                      {isSelf && <span className="font-normal text-muted-foreground"> (Anda)</span>}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{member.user.email}</p>
                  </div>
                  <Badge variant={isMemberRow ? 'secondary' : 'default'}>
                    {isMemberRow ? 'Member' : 'Owner'}
                  </Badge>
                  {isOwner && isMemberRow && (
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={action.isPending}
                        onClick={() => handleTransfer(member)}
                        aria-label={`Jadikan ${member.user.name} owner`}
                        title="Jadikan owner"
                      >
                        <Crown className="size-4" aria-hidden />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={action.isPending}
                        onClick={() => handleRemove(member)}
                        aria-label={`Keluarkan ${member.user.name}`}
                        title="Keluarkan"
                        className="hover:bg-destructive/10 hover:text-destructive"
                      >
                        <UserMinus className="size-4" aria-hidden />
                      </Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            {isOwner
              ? 'Owner harus transfer kepemilikan sebelum bisa keluar dari project.'
              : 'Anda tidak akan bisa mengakses project ini lagi setelah keluar.'}
          </p>
          <Button
            variant="outline"
            disabled={isOwner || leave.isPending}
            onClick={handleLeave}
            className="shrink-0"
          >
            <LogOut className="size-4" aria-hidden />
            {leave.isPending ? 'Keluar...' : 'Keluar dari project'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
