import { app, ipcMain, safeStorage } from 'electron'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { Variable } from '@shared/types'

const variableSchema = z.object({
  id: z.string(),
  key: z.string(),
  value: z.string(),
  enabled: z.boolean()
})

const storeSchema = z.record(z.string(), z.record(z.string(), z.array(variableSchema)))

type VariableStore = z.infer<typeof storeSchema>

let currentUserId: string | null = null

const storePath = () => join(app.getPath('userData'), 'variables.bin')

const ensureEncryption = () => {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('Enkripsi safeStorage tidak tersedia di sistem ini')
  }
}

const readStore = (): VariableStore => {
  const path = storePath()
  if (!existsSync(path)) return {}
  ensureEncryption()
  return storeSchema.parse(JSON.parse(safeStorage.decryptString(readFileSync(path))))
}

const writeStore = (store: VariableStore) => {
  ensureEncryption()
  const path = storePath()
  const tempPath = `${path}.tmp`
  writeFileSync(tempPath, safeStorage.encryptString(JSON.stringify(store)))
  renameSync(tempPath, path)
}

const requireUserId = () => {
  if (!currentUserId) throw new Error('Belum login')
  return currentUserId
}

export const getVariables = (userId: string, projectId: string): Variable[] =>
  readStore()[userId]?.[projectId] ?? []

export const saveVariables = (userId: string, projectId: string, variables: Variable[]) => {
  const store = readStore()
  store[userId] = { ...store[userId], [projectId]: variables }
  writeStore(store)
}

export const getActiveUserVariables = (projectId: string) =>
  currentUserId ? getVariables(currentUserId, projectId) : []

export const applyActiveUserVariableUpdates = (
  projectId: string,
  updates: Map<string, string | null>
) => {
  if (!currentUserId || updates.size === 0) return
  let variables = getVariables(currentUserId, projectId)
  for (const [key, value] of updates) {
    if (value === null) {
      variables = variables.filter((variable) => variable.key !== key)
    } else if (variables.some((variable) => variable.key === key)) {
      variables = variables.map((variable) =>
        variable.key === key ? { ...variable, value, enabled: true } : variable
      )
    } else {
      variables = [...variables, { id: randomUUID(), key, value, enabled: true }]
    }
  }
  saveVariables(currentUserId, projectId, variables)
}

export const registerVariableHandlers = () => {
  ipcMain.handle('session:set-user', (_event, userId: unknown) => {
    currentUserId = z.string().min(1).nullable().parse(userId)
  })

  ipcMain.handle('variables:get', (_event, projectId: unknown) =>
    getVariables(requireUserId(), z.string().min(1).parse(projectId))
  )

  ipcMain.handle('variables:save', (_event, projectId: unknown, variables: unknown) => {
    saveVariables(
      requireUserId(),
      z.string().min(1).parse(projectId),
      z.array(variableSchema).parse(variables)
    )
  })
}
