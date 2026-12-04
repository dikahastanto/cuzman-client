import { app, ipcMain, safeStorage } from 'electron'
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'

const sessionPath = () => join(app.getPath('userData'), 'session.bin')

export const clearToken = () => {
  try {
    rmSync(sessionPath(), { force: true })
  } catch (error) {
    console.error('Gagal menghapus session', error)
  }
}

export const getToken = (): string | null => {
  const path = sessionPath()
  if (!existsSync(path)) return null
  try {
    if (!safeStorage.isEncryptionAvailable()) throw new Error('safeStorage tidak tersedia')
    const token = safeStorage.decryptString(readFileSync(path)).trim()
    if (!token) throw new Error('Session kosong')
    return token
  } catch (error) {
    console.warn('Session tidak bisa dibaca, dihapus', error)
    clearToken()
    return null
  }
}

export const saveToken = (token: string) => {
  if (!safeStorage.isEncryptionAvailable()) return false
  const path = sessionPath()
  const tempPath = `${path}.tmp`
  try {
    writeFileSync(tempPath, safeStorage.encryptString(token))
    renameSync(tempPath, path)
    return true
  } catch (error) {
    console.error('Gagal menyimpan session', error)
    rmSync(tempPath, { force: true })
    return false
  }
}

export const registerSessionHandlers = () => {
  ipcMain.handle('session:get-token', () => getToken())
  ipcMain.handle('session:save-token', (_event, token: unknown) =>
    saveToken(z.string().min(1).parse(token))
  )
  ipcMain.handle('session:clear-token', () => clearToken())
}
