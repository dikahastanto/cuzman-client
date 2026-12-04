export type Role = 'owner' | 'member'

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS'

export type UserRole = 'SUPERADMIN' | 'USER'

export interface User {
  id: string
  name: string
  email: string
  role?: UserRole
  isActive?: boolean
  mustChangePassword?: boolean
}

export interface AuthUser extends User {
  role: UserRole
  mustChangePassword: boolean
}

export interface AdminUser extends User {
  role: UserRole
  isActive: boolean
  mustChangePassword: boolean
  createdAt: string
}

export interface Project {
  id: string
  name: string
  description: string | null
  myRole: Role
  memberCount: number
  updatedAt: string
}

export interface ProjectDetail extends Project {
  ownerId: string
  createdAt: string
  auth: ProjectAuth
}

export interface ProjectMember {
  user: User
  role: Role
  joinedAt: string
}

export interface Folder {
  id: string
  projectId: string
  parentId: string | null
  name: string
  sortOrder: number
}

export interface KeyValue {
  key: string
  value: string
  enabled: boolean
}

export type RequestBody =
  | { type: 'none' }
  | { type: 'json'; content: string }
  | { type: 'text'; content: string }
  | { type: 'form-urlencoded'; fields: KeyValue[] }
  | { type: 'form-data'; fields: KeyValue[] }

export type ApiKeyLocation = 'header' | 'query'

export type RequestAuth = { type: 'inherit' } | { type: 'none' }

export type ProjectAuth =
  | { type: 'none' }
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'apikey'; key: string; value: string; in: ApiKeyLocation }

export interface ApiRequest {
  id: string
  projectId: string
  folderId: string | null
  name: string
  method: HttpMethod
  url: string
  params: KeyValue[]
  headers: KeyValue[]
  body: RequestBody
  auth: RequestAuth
  postScript: string
  sortOrder: number
  updatedAt: string
  updatedBy: User | null
}

export type TreeRequest = Pick<ApiRequest, 'id' | 'folderId' | 'name' | 'method' | 'sortOrder'> & {
  auth?: RequestAuth
}

export interface Variable {
  id: string
  key: string
  value: string
  enabled: boolean
}

export interface HttpRequestPayload {
  method: HttpMethod
  url: string
  headers: Record<string, string>
  body?: string
  projectId?: string
  auth?: RequestAuth
  projectAuth?: ProjectAuth
  postScript?: string
}

export type ScriptLogLevel = 'log' | 'warn' | 'error'

export interface ScriptLog {
  level: ScriptLogLevel
  message: string
}

export interface VariableChange {
  key: string
  action: 'set' | 'unset'
}

export interface ScriptError {
  message: string
  line: number | null
}

export interface ScriptResult {
  logs: ScriptLog[]
  changes: VariableChange[]
  error: ScriptError | null
}

export interface SentRequest {
  url: string
  headers: Record<string, string>
}

export type HttpResult =
  | {
      ok: true
      status: number
      statusText: string
      headers: Record<string, string>
      body: string
      size: number
      time: number
      sent: SentRequest
      script?: ScriptResult
    }
  | {
      ok: false
      error: string
      time: number
    }
