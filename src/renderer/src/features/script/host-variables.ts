import type { QueryClient } from '@tanstack/react-query'
import { REQUEST_QUERY_KEY } from '@/api/query-keys'
import { useTabStore } from '@/stores/tab-store'
import { extractVariables } from '@shared/variables'
import type { ApiRequest } from '@shared/types'

const HOST_PATTERN = /^\s*(?:[a-z][\w+.-]*:\/\/)?([^/?#]*)/i

export const hostVariables = (url: string) => extractVariables(HOST_PATTERN.exec(url)?.[1] ?? '')

const knownUrls = (projectId: string, queryClient: QueryClient) => {
  const cached = queryClient
    .getQueriesData<ApiRequest>({ queryKey: [REQUEST_QUERY_KEY, projectId] })
    .flatMap(([, request]) => (request ? [request.url] : []))
  const drafts = Object.entries(useTabStore.getState().projects)
    .filter(([scope]) => scope.endsWith(`:${projectId}`))
    .flatMap(([, project]) => project.tabs.flatMap((tab) => (tab.draft ? [tab.draft.url] : [])))
  return [...cached, ...drafts]
}

export const projectHostVariables = (projectId: string, queryClient: QueryClient) =>
  new Set(knownUrls(projectId, queryClient).flatMap(hostVariables))
