import { z } from 'zod'
import { useSessionStore } from '@/stores/session-store'
import { endSession, SESSION_EXPIRED_NOTICE } from '@/features/auth/session'
import type { HttpMethod } from '@shared/types'

export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  data: unknown

  constructor(message: string, status: number, data?: unknown) {
    super(message)
    this.status = status
    this.data = data
  }
}

const paginationSchema = z.object({
  page: z.number(),
  limit: z.number(),
  total: z.number(),
  totalPages: z.number()
})

const envelopeSchema = z.object({
  message: z.string(),
  data: z.unknown().optional(),
  pagination: paginationSchema.optional()
})

export type Pagination = z.infer<typeof paginationSchema>

export interface ApiResponse<T> {
  message: string
  data: T
  pagination?: Pagination
}

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

interface RequestOptions {
  token?: string
}

export const apiRequest = async <T>(
  method: HttpMethod,
  path: string,
  body?: unknown,
  options: RequestOptions = {}
): Promise<ApiResponse<T>> => {
  const sessionToken = useSessionStore.getState().accessToken
  const token = options.token ?? sessionToken
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  const result = await window.api.sendRequest({
    method,
    url: `${API_URL}${path}`,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  })

  if (!result.ok) throw new ApiError(`Tidak bisa terhubung ke server: ${result.error}`, 0)

  const envelope = envelopeSchema.safeParse(parseJson(result.body))
  const success = result.status >= 200 && result.status < 300

  if (!success) {
    const stillCurrent = !!token && useSessionStore.getState().accessToken === token
    if (result.status === 401 && !options.token && stillCurrent) {
      endSession(SESSION_EXPIRED_NOTICE)
    }
    throw new ApiError(
      envelope.success ? envelope.data.message : `Request gagal (${result.status})`,
      result.status,
      envelope.success ? envelope.data.data : undefined
    )
  }

  if (!envelope.success) throw new ApiError('Response server tidak valid', result.status)

  return envelope.data as ApiResponse<T>
}

export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error)
