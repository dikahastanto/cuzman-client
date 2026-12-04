import type {
  ApiRequest,
  Folder,
  HttpMethod,
  KeyValue,
  RequestAuth,
  RequestBody,
  TreeRequest
} from '@shared/types'
import { apiRequest } from './client'

export interface ProjectTree {
  folders: Folder[]
  requests: TreeRequest[]
}

export interface RequestUpdateInput {
  name: string
  method: HttpMethod
  url: string
  params: KeyValue[]
  headers: KeyValue[]
  body: RequestBody
  auth: RequestAuth
  postScript: string
  updatedAt: string
}

const base = (projectId: string) => `/projects/${projectId}`

export const getTree = async (projectId: string) =>
  (await apiRequest<ProjectTree>('GET', `${base(projectId)}/tree`)).data

export const createFolder = async (projectId: string, name: string, parentId: string | null) =>
  (await apiRequest<Folder>('POST', `${base(projectId)}/folders/create`, { name, parentId })).data

export const renameFolder = async (projectId: string, folderId: string, name: string) =>
  (await apiRequest<Folder>('PUT', `${base(projectId)}/folders/edit/${folderId}`, { name })).data

export const deleteFolder = async (projectId: string, folderId: string) => {
  await apiRequest<undefined>('DELETE', `${base(projectId)}/folders/delete/${folderId}`)
}

export const createRequest = async (projectId: string, name: string, folderId: string | null) =>
  (
    await apiRequest<ApiRequest>('POST', `${base(projectId)}/requests/create`, {
      name,
      folderId,
      method: 'GET',
      url: ''
    })
  ).data

export const getRequest = async (projectId: string, requestId: string) =>
  (await apiRequest<ApiRequest>('GET', `${base(projectId)}/requests/${requestId}`)).data

export const updateRequest = async (
  projectId: string,
  requestId: string,
  input: RequestUpdateInput
) =>
  (await apiRequest<ApiRequest>('PUT', `${base(projectId)}/requests/edit/${requestId}`, input)).data

export const deleteRequest = async (projectId: string, requestId: string) => {
  await apiRequest<undefined>('DELETE', `${base(projectId)}/requests/delete/${requestId}`)
}

export const duplicateRequest = async (projectId: string, requestId: string) =>
  (await apiRequest<ApiRequest>('POST', `${base(projectId)}/requests/duplicate/${requestId}`)).data

export const moveFolder = async (
  projectId: string,
  folderId: string,
  parentId: string | null,
  sortOrder: number
) =>
  (
    await apiRequest<Folder>('PATCH', `${base(projectId)}/folders/move/${folderId}`, {
      parentId,
      sortOrder
    })
  ).data

export const moveRequest = async (
  projectId: string,
  requestId: string,
  folderId: string | null,
  sortOrder: number
) =>
  (
    await apiRequest<TreeRequest>('PATCH', `${base(projectId)}/requests/move/${requestId}`, {
      folderId,
      sortOrder
    })
  ).data
