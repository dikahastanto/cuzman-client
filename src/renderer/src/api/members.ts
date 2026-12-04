import type { ProjectMember } from '@shared/types'
import { apiRequest } from './client'

const base = (projectId: string) => `/projects/${projectId}`

export const listMembers = async (projectId: string) =>
  (await apiRequest<ProjectMember[]>('GET', `${base(projectId)}/members`)).data

export const inviteMember = async (projectId: string, email: string) =>
  (await apiRequest<ProjectMember>('POST', `${base(projectId)}/members/invite`, { email })).data

export const removeMember = async (projectId: string, userId: string) => {
  await apiRequest<undefined>('DELETE', `${base(projectId)}/members/remove/${userId}`)
}

export const leaveProject = async (projectId: string) => {
  await apiRequest<undefined>('POST', `${base(projectId)}/leave`)
}

export const transferOwner = async (projectId: string, userId: string) => {
  await apiRequest<undefined>('PATCH', `${base(projectId)}/transfer-owner`, { userId })
}
