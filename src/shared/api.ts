import type { HttpRequestPayload, HttpResult, Variable } from './types'

export interface Api {
  sendRequest: (payload: HttpRequestPayload) => Promise<HttpResult>
  setSessionUser: (userId: string | null) => Promise<void>
  getVariables: (projectId: string) => Promise<Variable[]>
  saveVariables: (projectId: string, variables: Variable[]) => Promise<void>
  getToken: () => Promise<string | null>
  saveToken: (token: string) => Promise<boolean>
  clearToken: () => Promise<void>
}
