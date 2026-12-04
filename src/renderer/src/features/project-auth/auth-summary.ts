import { maskSecret } from '@shared/auth'
import { extractVariables } from '@shared/variables'
import type { ProjectAuth } from '@shared/types'

const secretPreview = (value: string) => {
  if (!value.trim()) return '(kosong)'
  return value.includes('{{') ? value : maskSecret(value)
}

export const summarizeAuth = (auth: ProjectAuth) => {
  if (auth.type === 'bearer') return `Bearer · ${secretPreview(auth.token)}`
  if (auth.type === 'basic') return `Basic · ${auth.username.trim() || '(kosong)'}`
  if (auth.type === 'apikey') return `API Key · ${auth.key.trim() || '(tanpa nama)'} (${auth.in})`
  return 'No Auth'
}

const authValues = (auth: ProjectAuth) => {
  if (auth.type === 'bearer') return [auth.token]
  if (auth.type === 'basic') return [auth.username, auth.password]
  if (auth.type === 'apikey') return [auth.key, auth.value]
  return []
}

export const authVariables = (auth: ProjectAuth) => [
  ...new Set(authValues(auth).flatMap(extractVariables))
]
