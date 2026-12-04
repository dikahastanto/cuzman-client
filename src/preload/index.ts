import { contextBridge, ipcRenderer } from 'electron'
import type { Api } from '@shared/api'

const api: Api = {
  sendRequest: (payload) => ipcRenderer.invoke('http:send', payload),
  setSessionUser: (userId) => ipcRenderer.invoke('session:set-user', userId),
  getVariables: (projectId) => ipcRenderer.invoke('variables:get', projectId),
  saveVariables: (projectId, variables) =>
    ipcRenderer.invoke('variables:save', projectId, variables),
  getToken: () => ipcRenderer.invoke('session:get-token'),
  saveToken: (token) => ipcRenderer.invoke('session:save-token', token),
  clearToken: () => ipcRenderer.invoke('session:clear-token')
}

contextBridge.exposeInMainWorld('api', api)
