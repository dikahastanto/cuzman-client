import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AppHeader } from '@/components/app-header'
import { PROJECTS_QUERY_KEY } from '@/api/query-keys'
import { createProject, listProjects } from '@/api/projects'
import { errorMessage } from '@/api/client'
import { useDebounced } from '@/lib/use-debounced'

const CreateProjectForm = ({ onClose }: { onClose: () => void }) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')

  const mutation = useMutation({
    mutationFn: () => createProject({ name, description: description.trim() || null }),
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: [PROJECTS_QUERY_KEY] })
      navigate(`/projects/${project.id}`)
    }
  })

  return (
    <Card className="mx-6 mt-6">
      <CardHeader>
        <CardTitle>Project baru</CardTitle>
        <CardDescription>Anda akan menjadi owner project ini</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            mutation.mutate()
          }}
        >
          {mutation.error && (
            <p
              role="alert"
              className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {errorMessage(mutation.error)}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="project-name">Nama</Label>
              <Input
                id="project-name"
                autoFocus
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="project-description">Deskripsi (opsional)</Label>
              <Input
                id="project-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {mutation.isPending ? 'Membuat...' : 'Buat Project'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export const ProjectsPage = () => {
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const debouncedSearch = useDebounced(search.trim(), 300)

  const query = useQuery({
    queryKey: [PROJECTS_QUERY_KEY, debouncedSearch],
    queryFn: () => listProjects(debouncedSearch)
  })

  const projects = query.data?.data ?? []
  const total = query.data?.pagination?.total ?? projects.length

  return (
    <div className="flex h-screen flex-col">
      <AppHeader
        title="Project Saya"
        actions={
          !creating && (
            <Button size="sm" onClick={() => setCreating(true)}>
              Buat Project
            </Button>
          )
        }
      />
      <div className="flex-1 overflow-auto">
        {creating && <CreateProjectForm onClose={() => setCreating(false)} />}
        <div className="flex items-center gap-3 px-6 pt-6">
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari project..."
            aria-label="Cari project"
            className="max-w-sm"
          />
          {query.isFetching && <span className="text-xs text-muted-foreground">Memuat...</span>}
        </div>
        {query.error && (
          <div
            role="alert"
            className="m-6 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <p>{errorMessage(query.error)}</p>
            <Button size="sm" variant="outline" className="mt-2" onClick={() => query.refetch()}>
              Coba lagi
            </Button>
          </div>
        )}
        {query.isSuccess && projects.length === 0 && (
          <div className="flex flex-col items-center gap-1 p-12 text-center">
            <p className="text-sm font-medium">
              {debouncedSearch ? 'Project tidak ditemukan' : 'Belum ada project'}
            </p>
            <p className="text-xs text-muted-foreground">
              {debouncedSearch ? 'Coba kata kunci lain' : 'Buat project pertama Anda'}
            </p>
          </div>
        )}
        <main className="grid auto-rows-min grid-cols-1 gap-4 p-6 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <Link key={project.id} to={`/projects/${project.id}`}>
              <Card className="h-full transition-colors hover:bg-muted/50">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>{project.name}</CardTitle>
                    <Badge variant={project.myRole === 'owner' ? 'default' : 'secondary'}>
                      {project.myRole === 'owner' ? 'Owner' : 'Member'}
                    </Badge>
                  </div>
                  <CardDescription>{project.description ?? 'Tanpa deskripsi'}</CardDescription>
                  <p className="text-xs text-muted-foreground">
                    {project.memberCount} anggota · diperbarui{' '}
                    {new Date(project.updatedAt).toLocaleDateString('id-ID')}
                  </p>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </main>
        {total > projects.length && (
          <p className="px-6 pb-6 text-xs text-muted-foreground">
            Menampilkan {projects.length} dari {total} project. Gunakan pencarian untuk menemukan
            yang lain.
          </p>
        )}
      </div>
    </div>
  )
}
