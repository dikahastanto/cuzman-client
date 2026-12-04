import type { Project, ProjectAuth, ProjectDetail } from '@shared/types'
import { apiRequest } from './client'

export interface ProjectInput {
  name: string
  description: string | null
}

export const PROJECT_LIST_LIMIT = 100

export const listProjects = async (search: string) => {
  const query = new URLSearchParams({ limit: String(PROJECT_LIST_LIMIT) })
  if (search) query.set('search', search)
  return apiRequest<Project[]>('GET', `/projects?${query}`)
}

export const getProject = async (projectId: string) =>
  (await apiRequest<ProjectDetail>('GET', `/projects/${projectId}`)).data

export const createProject = async (input: ProjectInput) =>
  (await apiRequest<ProjectDetail>('POST', '/projects/create', input)).data

export const updateProject = async (projectId: string, input: ProjectInput) =>
  (await apiRequest<ProjectDetail>('PUT', `/projects/${projectId}/edit`, input)).data

export const deleteProject = async (projectId: string) => {
  await apiRequest<undefined>('DELETE', `/projects/${projectId}/delete`)
}

export const updateProjectAuth = async (projectId: string, auth: ProjectAuth, updatedAt: string) =>
  (await apiRequest<ProjectDetail>('PUT', `/projects/${projectId}/auth`, { auth, updatedAt })).data
