import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AppHeader } from '@/components/app-header'
import { PROJECT_DETAIL_QUERY_KEY, PROJECTS_QUERY_KEY } from '@/api/query-keys'
import { deleteProject, getProject, updateProject } from '@/api/projects'
import { errorMessage } from '@/api/client'
import { MembersCard } from './members-card'
import { ProjectAuthForm } from '@/features/project-auth/project-auth-form'
import { ProjectVariableProvider } from '@/features/variables/project-variable-provider'
import { cn } from '@/lib/utils'
import type { ProjectDetail } from '@shared/types'

const ErrorText = ({ error }: { error: unknown }) => (
  <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
    {errorMessage(error)}
  </p>
)

const GeneralForm = ({ project }: { project: ProjectDetail }) => {
  const queryClient = useQueryClient()
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description ?? '')

  const mutation = useMutation({
    mutationFn: () => updateProject(project.id, { name, description: description.trim() || null }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROJECT_DETAIL_QUERY_KEY, project.id] })
      queryClient.invalidateQueries({ queryKey: [PROJECTS_QUERY_KEY] })
    }
  })

  const changed = name !== project.name || description !== (project.description ?? '')

  return (
    <Card>
      <CardHeader>
        <CardTitle>Umum</CardTitle>
        <CardDescription>Nama dan deskripsi project</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate()
          }}
        >
          {mutation.error && <ErrorText error={mutation.error} />}
          {mutation.isSuccess && !changed && (
            <p role="status" className="text-sm text-method-get">
              Perubahan tersimpan
            </p>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="settings-name">Nama</Label>
            <Input
              id="settings-name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="settings-description">Deskripsi</Label>
            <Input
              id="settings-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={mutation.isPending || !changed || !name.trim()}>
              {mutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

const DangerZone = ({ project }: { project: ProjectDetail }) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirmName, setConfirmName] = useState('')

  const mutation = useMutation({
    mutationFn: () => deleteProject(project.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [PROJECTS_QUERY_KEY] })
      navigate('/projects', { replace: true })
    }
  })

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="text-destructive">Hapus project</CardTitle>
        <CardDescription>
          Project hanya bisa dihapus jika sudah tidak berisi folder atau request. Ketik{' '}
          <span className="font-mono font-medium text-foreground">{project.name}</span> untuk
          konfirmasi.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate()
          }}
        >
          {mutation.error && <ErrorText error={mutation.error} />}
          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm-name">Nama project</Label>
            <Input
              id="confirm-name"
              autoComplete="off"
              value={confirmName}
              onChange={(event) => setConfirmName(event.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={mutation.isPending || confirmName !== project.name}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {mutation.isPending ? 'Menghapus...' : 'Hapus Project'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

const SETTINGS_TABS = [
  { value: 'general', label: 'Umum' },
  { value: 'members', label: 'Anggota' },
  { value: 'auth', label: 'Authorization' }
] as const

type SettingsTab = (typeof SETTINGS_TABS)[number]['value']

const isSettingsTab = (value: string | null): value is SettingsTab =>
  SETTINGS_TABS.some((tab) => tab.value === value)

export const ProjectSettingsPage = () => {
  const { projectId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const activeTab: SettingsTab = isSettingsTab(requestedTab) ? requestedTab : 'general'

  const query = useQuery({
    queryKey: [PROJECT_DETAIL_QUERY_KEY, projectId],
    queryFn: () => getProject(projectId)
  })

  return (
    <div className="flex h-screen flex-col">
      <AppHeader
        title={
          <>
            <Link
              to={`/projects/${projectId}`}
              className="text-muted-foreground hover:text-foreground"
            >
              ← Kembali
            </Link>
            <span>Pengaturan {query.data?.name ?? 'Project'}</span>
          </>
        }
      />
      <main className="flex-1 overflow-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
          {query.isPending && <p className="text-sm text-muted-foreground">Memuat project...</p>}
          {query.error && <ErrorText error={query.error} />}
          <div
            role="tablist"
            aria-label="Bagian pengaturan"
            className="flex gap-1 border-b border-border"
          >
            {SETTINGS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.value}
                onClick={() => setSearchParams({ tab: tab.value }, { replace: true })}
                className={cn(
                  'relative h-9 cursor-pointer px-3 text-sm transition-colors',
                  activeTab === tab.value
                    ? 'font-medium text-foreground after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-primary'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {query.data && (
            <div role="tabpanel" className="flex flex-col gap-6">
              {activeTab === 'general' && (
                <>
                  <GeneralForm project={query.data} />
                  <DangerZone project={query.data} />
                </>
              )}
              {activeTab === 'members' && <MembersCard project={query.data} />}
              {activeTab === 'auth' && (
                <ProjectVariableProvider projectId={query.data.id}>
                  <Card>
                    <CardHeader>
                      <CardTitle>Authorization</CardTitle>
                      <CardDescription>
                        Satu auth untuk semua request di project ini
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ProjectAuthForm projectId={query.data.id} />
                    </CardContent>
                  </Card>
                </ProjectVariableProvider>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
