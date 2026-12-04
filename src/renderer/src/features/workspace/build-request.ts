import type {
  ApiRequest,
  HttpMethod,
  HttpRequestPayload,
  KeyValue,
  RequestAuth,
  RequestBody
} from '@shared/types'

export type BodyType = 'none' | 'json' | 'text' | 'form-urlencoded'

export interface RequestDraft {
  method: HttpMethod
  url: string
  params: KeyValue[]
  headers: KeyValue[]
  bodyType: BodyType
  bodyText: string
  bodyFields: KeyValue[]
}

const CONTENT_TYPES: Record<Exclude<BodyType, 'none'>, string> = {
  json: 'application/json',
  text: 'text/plain',
  'form-urlencoded': 'application/x-www-form-urlencoded'
}

const activeRows = (rows: KeyValue[]) => rows.filter((row) => row.enabled && row.key.trim())

const ENCODED_VARIABLE = /%7B%7B(.*?)%7D%7D/gi

const encodeKeepingVariables = (text: string) =>
  encodeURIComponent(text).replace(
    ENCODED_VARIABLE,
    (_match, name: string) => `{{${decodeURIComponent(name)}}}`
  )

export const encodeQuery = (rows: KeyValue[]) =>
  activeRows(rows)
    .map((row) => `${encodeKeepingVariables(row.key)}=${encodeKeepingVariables(row.value)}`)
    .join('&')

export const METHODS_WITHOUT_BODY: HttpMethod[] = ['GET', 'HEAD']

export const buildRequest = (draft: RequestDraft): HttpRequestPayload => {
  const query = encodeQuery(draft.params)
  const url = query ? `${draft.url}${draft.url.includes('?') ? '&' : '?'}${query}` : draft.url

  const headers = Object.fromEntries(activeRows(draft.headers).map((row) => [row.key, row.value]))

  if (draft.bodyType === 'none' || METHODS_WITHOUT_BODY.includes(draft.method)) {
    return { method: draft.method, url, headers }
  }

  const body = draft.bodyType === 'form-urlencoded' ? encodeQuery(draft.bodyFields) : draft.bodyText

  const hasContentType = Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')
  if (!hasContentType) headers['Content-Type'] = CONTENT_TYPES[draft.bodyType]

  return { method: draft.method, url, headers, body }
}

export const EMPTY_DRAFT: RequestDraft = {
  method: 'GET',
  url: '',
  params: [],
  headers: [],
  bodyType: 'none',
  bodyText: '',
  bodyFields: []
}

export const draftFromRequest = (request: ApiRequest): RequestDraft => {
  const { body } = request
  return {
    method: request.method,
    url: request.url,
    params: request.params,
    headers: request.headers,
    bodyType: body.type === 'form-data' ? 'form-urlencoded' : body.type,
    bodyText: body.type === 'json' || body.type === 'text' ? body.content : '',
    bodyFields: body.type === 'form-urlencoded' || body.type === 'form-data' ? body.fields : []
  }
}

export const bodyFromDraft = (draft: RequestDraft): RequestBody => {
  if (draft.bodyType === 'none') return { type: 'none' }
  if (draft.bodyType === 'form-urlencoded')
    return { type: 'form-urlencoded', fields: draft.bodyFields }
  return { type: draft.bodyType, content: draft.bodyText }
}

export const UNTITLED_REQUEST = 'Untitled request'

export interface TabDraft extends RequestDraft {
  name: string
  auth: RequestAuth
  postScript: string
}

export const normalizeRequestAuth = (auth: { type: string } | undefined): RequestAuth =>
  auth?.type === 'none' ? { type: 'none' } : { type: 'inherit' }

export const tabDraftFromRequest = (request: ApiRequest): TabDraft => ({
  ...draftFromRequest(request),
  name: request.name,
  auth: normalizeRequestAuth(request.auth),
  postScript: request.postScript ?? ''
})

export const EMPTY_TAB_DRAFT: TabDraft = {
  ...EMPTY_DRAFT,
  name: UNTITLED_REQUEST,
  auth: { type: 'inherit' },
  postScript: ''
}
