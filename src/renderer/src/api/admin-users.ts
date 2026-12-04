import type { AdminUser, UserRole } from '@shared/types'
import { apiRequest } from './client'

export type UserStatusFilter = 'active' | 'inactive'

export interface AdminUserQuery {
  page: number
  limit: number
  search: string
  role: UserRole | ''
  status: UserStatusFilter | ''
}

export interface AdminUserInput {
  name: string
  email: string
  role: UserRole
}

const BASE = '/admin/users'

export const listAdminUsers = async (query: AdminUserQuery) => {
  const params = new URLSearchParams({ page: String(query.page), limit: String(query.limit) })
  if (query.search) params.set('search', query.search)
  if (query.role) params.set('role', query.role)
  if (query.status) params.set('status', query.status)
  return apiRequest<AdminUser[]>('GET', `${BASE}?${params}`)
}

export const createAdminUser = async (input: AdminUserInput & { password: string }) =>
  (await apiRequest<AdminUser>('POST', `${BASE}/create`, input)).data

export const editAdminUser = async (userId: string, input: AdminUserInput) =>
  (await apiRequest<AdminUser>('PUT', `${BASE}/edit/${userId}`, input)).data

export const resetAdminUserPassword = async (userId: string, password: string) =>
  (await apiRequest<AdminUser>('PATCH', `${BASE}/reset-password/${userId}`, { password })).data

export const setAdminUserStatus = async (userId: string, isActive: boolean) =>
  (await apiRequest<AdminUser>('PATCH', `${BASE}/status/${userId}`, { isActive })).data
