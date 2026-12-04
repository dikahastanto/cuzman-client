import type { ProjectAuth, RequestAuth, SentRequest } from './types'
import { interpolate } from './variables'

const MASK = '••••'
const AUTHORIZATION = 'authorization'

export interface AppliedAuth {
  url: string
  headers: Record<string, string>
  sent: SentRequest
}

export const maskSecret = (value: string) =>
  value.length > 8 ? `${value.slice(0, 4)}${MASK}${value.slice(-3)}` : MASK

export const maskAuthorization = (value: string) => {
  const match = /^(\S+)\s+(.+)$/.exec(value)
  return match ? `${match[1]} ${maskSecret(match[2])}` : maskSecret(value)
}

export const resolveAuth = (
  auth: RequestAuth | undefined,
  projectAuth: ProjectAuth | undefined
): ProjectAuth => (auth?.type === 'inherit' && projectAuth ? projectAuth : { type: 'none' })

export const hasHeader = (headers: Record<string, string>, name: string) =>
  Object.keys(headers).some((key) => key.toLowerCase() === name.toLowerCase())

const toBase64 = (text: string) =>
  btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''))

const appendQuery = (url: string, key: string, value: string) =>
  `${url}${url.includes('?') ? '&' : '?'}${encodeURIComponent(key)}=${encodeURIComponent(value)}`

const maskHeaders = (headers: Record<string, string>, secretNames: string[]) =>
  Object.fromEntries(
    Object.entries(headers).map(([key, value]) => {
      const name = key.toLowerCase()
      if (name === AUTHORIZATION) return [key, maskAuthorization(value)]
      return [key, secretNames.includes(name) ? maskSecret(value) : value]
    })
  )

export const applyAuth = (
  url: string,
  headers: Record<string, string>,
  auth: ProjectAuth,
  vars: Record<string, string>
): AppliedAuth => {
  const resolve = (text: string) => interpolate(text, vars)
  const next = { ...headers }
  const secretNames = [AUTHORIZATION]
  let finalUrl = url
  let sentUrl = url

  if (auth.type === 'bearer') {
    const token = resolve(auth.token).trim()
    if (token && !hasHeader(next, AUTHORIZATION)) next.Authorization = `Bearer ${token}`
  } else if (auth.type === 'basic') {
    const credentials = `${resolve(auth.username)}:${resolve(auth.password)}`
    if (credentials !== ':' && !hasHeader(next, AUTHORIZATION)) {
      next.Authorization = `Basic ${toBase64(credentials)}`
    }
  } else if (auth.type === 'apikey') {
    const key = resolve(auth.key).trim()
    const value = resolve(auth.value)
    if (key && auth.in === 'header') {
      secretNames.push(key.toLowerCase())
      if (!hasHeader(next, key)) next[key] = value
    } else if (key) {
      finalUrl = appendQuery(url, key, value)
      sentUrl = appendQuery(url, key, maskSecret(value))
    }
  }

  return {
    url: finalUrl,
    headers: next,
    sent: { url: sentUrl, headers: maskHeaders(next, secretNames) }
  }
}
