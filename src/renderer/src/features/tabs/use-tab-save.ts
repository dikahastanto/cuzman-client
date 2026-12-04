import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { PROJECT_TREE_QUERY_KEY, REQUEST_QUERY_KEY } from '@/api/query-keys'
import { createRequest, updateRequest } from '@/api/tree'
import { ApiError, errorMessage } from '@/api/client'
import { useTabStore } from '@/stores/tab-store'
import { bodyFromDraft, UNTITLED_REQUEST, type TabDraft } from '@/features/workspace/build-request'
import type { ApiRequest } from '@shared/types'
import type { SaveAsTarget } from './tab-dialogs'

export const toUpdateInput = (draft: TabDraft, name: string, updatedAt: string) => ({
  name,
  method: draft.method,
  url: draft.url,
  params: draft.params,
  headers: draft.headers,
  body: bodyFromDraft(draft),
  auth: draft.auth,
  postScript: draft.postScript,
  updatedAt
})

export const useTabSave = (
  scope: string,
  projectId: string,
  askSaveAs: (name: string) => Promise<SaveAsTarget | null>
) => {
  const queryClient = useQueryClient()

  return useCallback(
    async (tabId: string, baseVersion?: string): Promise<boolean> => {
      const store = useTabStore.getState()
      const tab = store.projects[scope]?.tabs.find((item) => item.id === tabId)
      if (!tab?.draft || tab.isSaving) return false
      const draft = tab.draft

      const finish = (saved: ApiRequest) => {
        useTabStore.getState().markSaved(scope, tabId, saved, draft)
        queryClient.setQueryData([REQUEST_QUERY_KEY, projectId, saved.id], saved)
        queryClient.invalidateQueries({ queryKey: [PROJECT_TREE_QUERY_KEY, projectId] })
        return true
      }

      const isNew = !tab.requestId || tab.missing
      const target = isNew ? await askSaveAs(draft.name.trim() || UNTITLED_REQUEST) : null
      if (isNew && !target) return false

      const name = target?.name ?? draft.name.trim()
      if (!name) {
        store.setSaveError(scope, tabId, 'Nama request wajib diisi')
        return false
      }

      store.setSaving(scope, tabId, true)
      try {
        if (target) {
          const created = await createRequest(projectId, target.name, target.folderId)
          return finish(
            await updateRequest(
              projectId,
              created.id,
              toUpdateInput(draft, name, created.updatedAt)
            )
          )
        }
        return finish(
          await updateRequest(
            projectId,
            tab.requestId!,
            toUpdateInput(draft, name, baseVersion ?? tab.updatedAt ?? '')
          )
        )
      } catch (error) {
        const latest = useTabStore.getState()
        if (error instanceof ApiError && error.status === 409 && error.data) {
          latest.setConflict(scope, tabId, error.data as ApiRequest)
        } else if (error instanceof ApiError && error.status === 404) {
          latest.markMissing(scope, tabId, true)
        } else {
          latest.setSaveError(scope, tabId, errorMessage(error))
        }
        return false
      } finally {
        useTabStore.getState().setSaving(scope, tabId, false)
      }
    },
    [scope, projectId, askSaveAs, queryClient]
  )
}
