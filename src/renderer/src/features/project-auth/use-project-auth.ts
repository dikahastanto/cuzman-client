import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PROJECT_DETAIL_QUERY_KEY } from '@/api/query-keys'
import { getProject, updateProjectAuth } from '@/api/projects'
import { ApiError } from '@/api/client'
import { showToast } from '@/stores/toast-store'
import type { ProjectAuth, ProjectDetail } from '@shared/types'

interface SaveInput {
  auth: ProjectAuth
  updatedAt: string
}

export const useProjectDetail = (projectId: string) =>
  useQuery({
    queryKey: [PROJECT_DETAIL_QUERY_KEY, projectId],
    queryFn: () => getProject(projectId),
    enabled: !!projectId
  })

export const useProjectAuth = (projectId: string) => {
  const queryClient = useQueryClient()
  const detail = useProjectDetail(projectId)
  const [conflict, setConflict] = useState<ProjectDetail | null>(null)

  const save = useMutation({
    mutationFn: ({ auth, updatedAt }: SaveInput) => updateProjectAuth(projectId, auth, updatedAt),
    onSuccess: (project) => {
      setConflict(null)
      queryClient.setQueryData([PROJECT_DETAIL_QUERY_KEY, projectId], project)
      queryClient.invalidateQueries({ queryKey: [PROJECT_DETAIL_QUERY_KEY, projectId] })
      showToast('Auth project disimpan')
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409 && error.data) {
        setConflict(error.data as ProjectDetail)
      }
    }
  })

  const reloadFromServer = () => {
    if (conflict) queryClient.setQueryData([PROJECT_DETAIL_QUERY_KEY, projectId], conflict)
    setConflict(null)
    save.reset()
  }

  const isConflictError = save.error instanceof ApiError && save.error.status === 409

  return {
    detail,
    save,
    conflict,
    reloadFromServer,
    dismissConflict: () => setConflict(null),
    saveError: isConflictError ? null : save.error
  }
}
