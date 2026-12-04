import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  PROJECT_DETAIL_QUERY_KEY,
  PROJECT_TREE_QUERY_KEY,
  REQUEST_QUERY_KEY,
  VARIABLES_QUERY_KEY
} from '@/api/query-keys'
import {
  createFolder,
  createRequest,
  deleteFolder,
  deleteRequest,
  duplicateRequest,
  getRequest,
  moveFolder,
  moveRequest,
  renameFolder,
  updateRequest
} from '@/api/tree'
import { getProject } from '@/api/projects'
import { errorMessage } from '@/api/client'
import { showToast } from '@/stores/toast-store'
import { useTabStore } from '@/stores/tab-store'
import {
  buildRequest,
  tabDraftFromRequest,
  type TabDraft
} from '@/features/workspace/build-request'
import { applyAuth, resolveAuth } from '@shared/auth'
import { interpolate, toVariableMap } from '@shared/variables'
import type { ApiRequest, RequestAuth, TreeRequest } from '@shared/types'
import { toCurl } from './curl'
import {
  applyMove,
  folderContents,
  type MoveChange,
  type NodeRef,
  type Placement,
  type TreeData
} from './tree-model'

interface MoveInput {
  changes: MoveChange[]
  previous: TreeData
  next: TreeData
}

export const toTreeRequest = (request: ApiRequest): TreeRequest => ({
  id: request.id,
  folderId: request.folderId,
  name: request.name,
  method: request.method,
  sortOrder: request.sortOrder,
  auth: request.auth
})

export const useTreeActions = (
  projectId: string,
  scope: string,
  onOpen: (request: TreeRequest) => void
) => {
  const queryClient = useQueryClient()
  const treeKey = [PROJECT_TREE_QUERY_KEY, projectId]
  const refreshTree = () => queryClient.invalidateQueries({ queryKey: treeKey })
  const tree = () => queryClient.getQueryData<TreeData>(treeKey)

  const fail = (error: unknown) => showToast(errorMessage(error), 'error')

  const fetchRequest = (requestId: string) =>
    queryClient.fetchQuery({
      queryKey: [REQUEST_QUERY_KEY, projectId, requestId],
      queryFn: () => getRequest(projectId, requestId),
      staleTime: 0
    })

  const openDraft = (requestId: string) =>
    useTabStore
      .getState()
      .projects[scope]?.tabs.find((tab) => tab.requestId === requestId && tab.draft)?.draft ?? null

  const currentDraft = async (requestId: string): Promise<TabDraft> =>
    openDraft(requestId) ?? tabDraftFromRequest(await fetchRequest(requestId))

  const patchRequest = async (requestId: string, patch: { name?: string; auth?: RequestAuth }) => {
    const latest = await fetchRequest(requestId)
    const saved = await updateRequest(projectId, requestId, {
      name: patch.name ?? latest.name,
      method: latest.method,
      url: latest.url,
      params: latest.params,
      headers: latest.headers,
      body: latest.body,
      auth: patch.auth ?? latest.auth,
      postScript: latest.postScript ?? '',
      updatedAt: latest.updatedAt
    })
    queryClient.setQueryData([REQUEST_QUERY_KEY, projectId, requestId], saved)
    useTabStore.getState().applyServerPatch(scope, saved, latest.updatedAt, patch)
    return saved
  }

  const run = async (action: () => Promise<unknown>, success?: string) => {
    try {
      await action()
      if (success) showToast(success)
    } catch (error) {
      fail(error)
    } finally {
      refreshTree()
    }
  }

  const moveMutation = useMutation({
    mutationFn: ({ changes }: MoveInput) =>
      Promise.all(
        changes.map((change) =>
          change.kind === 'folder'
            ? moveFolder(projectId, change.id, change.parentId, change.sortOrder)
            : moveRequest(projectId, change.id, change.parentId, change.sortOrder)
        )
      ),
    onMutate: async ({ next }) => {
      await queryClient.cancelQueries({ queryKey: treeKey })
      queryClient.setQueryData(treeKey, next)
    },
    onError: (error, { previous }) => {
      queryClient.setQueryData(treeKey, previous)
      showToast(`Gagal memindahkan: ${errorMessage(error)}`, 'error')
    },
    onSettled: refreshTree
  })

  return {
    createFolder: (name: string, parentId: string | null) =>
      run(() => createFolder(projectId, name, parentId)),

    createRequest: (name: string, folderId: string | null) =>
      run(async () => onOpen(toTreeRequest(await createRequest(projectId, name, folderId)))),

    renameFolder: (folderId: string, name: string) =>
      run(() => renameFolder(projectId, folderId, name)),

    renameRequest: (requestId: string, name: string) =>
      run(() => patchRequest(requestId, { name })),

    setRequestAuth: (requestId: string, auth: RequestAuth) =>
      run(
        () => patchRequest(requestId, { auth }),
        auth.type === 'inherit'
          ? 'Request memakai auth project'
          : 'Request tidak memakai auth project'
      ),

    duplicateRequest: (requestId: string) =>
      run(async () => onOpen(toTreeRequest(await duplicateRequest(projectId, requestId)))),

    deleteRequest: (requestId: string) =>
      run(async () => {
        await deleteRequest(projectId, requestId)
        useTabStore.getState().closeByRequestIds(scope, [requestId])
      }, 'Request dihapus'),

    deleteFolder: (folderId: string) =>
      run(async () => {
        const current = tree()
        const { requestIds } = current ? folderContents(current, folderId) : { requestIds: [] }
        await deleteFolder(projectId, folderId)
        useTabStore.getState().closeByRequestIds(scope, requestIds)
      }, 'Folder dihapus'),

    copyUrl: (requestId: string) =>
      run(async () => {
        await navigator.clipboard.writeText((await currentDraft(requestId)).url)
      }, 'URL disalin'),

    copyCurl: (requestId: string) =>
      run(async () => {
        const [draft, project, variables] = await Promise.all([
          currentDraft(requestId),
          queryClient.fetchQuery({
            queryKey: [PROJECT_DETAIL_QUERY_KEY, projectId],
            queryFn: () => getProject(projectId)
          }),
          queryClient.fetchQuery({
            queryKey: [VARIABLES_QUERY_KEY, projectId],
            queryFn: () => window.api.getVariables(projectId),
            staleTime: Infinity
          })
        ])
        const vars = toVariableMap(variables)
        const request = buildRequest(draft)
        const headers = Object.fromEntries(
          Object.entries(request.headers).map(([key, value]) => [key, interpolate(value, vars)])
        )
        const withAuth = applyAuth(
          interpolate(request.url, vars),
          headers,
          resolveAuth(draft.auth, project.auth),
          vars
        )
        await navigator.clipboard.writeText(
          toCurl({
            method: request.method,
            url: withAuth.url,
            headers: withAuth.headers,
            body: request.body === undefined ? undefined : interpolate(request.body, vars)
          })
        )
      }, 'cURL disalin'),

    move: (dragged: NodeRef, placement: Placement) => {
      const previous = tree()
      if (!previous) return
      const { tree: next, changes } = applyMove(previous, dragged, placement)
      if (changes.length > 0) moveMutation.mutate({ changes, previous, next })
    }
  }
}

export type TreeActions = ReturnType<typeof useTreeActions>
