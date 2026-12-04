import { z } from 'zod'
import { ApiError, apiRequest } from './client'

const authUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(['SUPERADMIN', 'USER']),
  mustChangePassword: z.boolean()
})

const sessionSchema = z.object({
  user: authUserSchema,
  token: z.string().min(1)
})

const meDataSchema = z.object({
  user: authUserSchema,
  token: z.string().min(1).nullable().optional()
})

const parseSession = (data: unknown, label: string) => {
  const parsed = sessionSchema.safeParse(data)
  if (!parsed.success) throw new ApiError(`Response ${label} dari server tidak valid`, 200)
  return parsed.data
}

export const login = async (email: string, password: string) =>
  parseSession(
    (await apiRequest<unknown>('POST', '/auth/login', { email, password })).data,
    'login'
  )

export const changePassword = async (currentPassword: string, newPassword: string) =>
  parseSession(
    (await apiRequest<unknown>('PUT', '/auth/password', { currentPassword, newPassword })).data,
    'ganti password'
  )

export const fetchMe = async (token: string) => {
  const { data } = await apiRequest<unknown>('GET', '/auth/me', undefined, { token })
  const parsed = meDataSchema.safeParse(data)
  if (!parsed.success) throw new ApiError('Response /auth/me dari server tidak valid', 200)
  return { user: parsed.data.user, token: parsed.data.token ?? null }
}
