import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ApiRequest, HttpMethod, HttpResult } from '@shared/types'
import {
  EMPTY_TAB_DRAFT,
  tabDraftFromRequest,
  UNTITLED_REQUEST,
  type TabDraft
} from '@/features/workspace/build-request'

export interface RequestTab {
  id: string
  requestId: string | null
  title: string
  method: HttpMethod
  draft: TabDraft | null
  updatedAt: string | null
  lastResult: HttpResult | null
  isDirty: boolean
  isPreview: boolean
  missing: boolean
  conflict: ApiRequest | null
  saveError: string | null
  isSaving: boolean
}

export interface ProjectTabs {
  tabs: RequestTab[]
  activeTabId: string | null
}

export interface OpenTabInput {
  requestId: string
  title: string
  method: HttpMethod
  preview: boolean
}

type PersistedTab = Omit<RequestTab, 'lastResult' | 'conflict' | 'saveError' | 'isSaving'>

interface TabState {
  projects: Record<string, ProjectTabs>
  openTab: (scope: string, input: OpenTabInput) => string
  openNewTab: (scope: string) => string
  duplicateTab: (scope: string, tabId: string) => void
  closeTabs: (scope: string, tabIds: string[]) => void
  closeTab: (scope: string, tabId: string) => void
  closeOthers: (scope: string, tabId: string) => void
  closeToRight: (scope: string, tabId: string) => void
  closeAll: (scope: string) => void
  setActive: (scope: string, tabId: string) => void
  updateDraft: (scope: string, tabId: string, patch: Partial<TabDraft>) => void
  loadFromServer: (scope: string, tabId: string, request: ApiRequest) => void
  replaceDraft: (scope: string, tabId: string, request: ApiRequest) => void
  markSaved: (scope: string, tabId: string, request: ApiRequest, savedDraft: TabDraft) => void
  markMissing: (scope: string, tabId: string, missing: boolean) => void
  setConflict: (scope: string, tabId: string, conflict: ApiRequest | null) => void
  setSaveError: (scope: string, tabId: string, message: string | null) => void
  setSaving: (scope: string, tabId: string, isSaving: boolean) => void
  setResult: (scope: string, tabId: string, result: HttpResult) => void
  reorder: (scope: string, fromId: string, toId: string) => void
  pinTab: (scope: string, tabId: string) => void
  closeByRequestIds: (scope: string, requestIds: string[]) => void
  applyServerPatch: (
    scope: string,
    request: ApiRequest,
    previousUpdatedAt: string,
    patch: Partial<TabDraft>
  ) => void
}

export const EMPTY_PROJECT_TABS: ProjectTabs = { tabs: [], activeTabId: null }

const createTab = (fields: Partial<RequestTab>): RequestTab => ({
  id: crypto.randomUUID(),
  requestId: null,
  title: UNTITLED_REQUEST,
  method: 'GET',
  draft: null,
  updatedAt: null,
  lastResult: null,
  isDirty: false,
  isPreview: false,
  missing: false,
  conflict: null,
  saveError: null,
  isSaving: false,
  ...fields
})

export const tabIdsToClose = (
  project: ProjectTabs,
  kind: 'one' | 'others' | 'right' | 'all',
  tabId: string | null
) => {
  const ids = project.tabs.map((tab) => tab.id)
  if (kind === 'all') return ids
  if (!tabId) return []
  if (kind === 'one') return ids.includes(tabId) ? [tabId] : []
  if (kind === 'others') return ids.filter((id) => id !== tabId)
  return ids.slice(ids.indexOf(tabId) + 1)
}

const nextActiveId = (project: ProjectTabs, closing: string[]) => {
  const { activeTabId, tabs } = project
  if (!activeTabId || !closing.includes(activeTabId)) return activeTabId
  const index = tabs.findIndex((tab) => tab.id === activeTabId)
  const isOpen = (tab: RequestTab) => !closing.includes(tab.id)
  const next = tabs.slice(index + 1).find(isOpen) ?? tabs.slice(0, index).reverse().find(isOpen)
  return next?.id ?? null
}

const restoreTab = (tab: PersistedTab): RequestTab =>
  createTab({
    ...tab,
    draft: tab.draft ? { ...EMPTY_TAB_DRAFT, ...tab.draft } : null,
    isSaving: false,
    conflict: null,
    saveError: null,
    lastResult: null
  })

export const useTabStore = create<TabState>()(
  persist(
    (set, get) => {
      const update = (scope: string, change: (project: ProjectTabs) => ProjectTabs) =>
        set((state) => ({
          projects: {
            ...state.projects,
            [scope]: change(state.projects[scope] ?? EMPTY_PROJECT_TABS)
          }
        }))

      const updateTab = (scope: string, tabId: string, change: (tab: RequestTab) => RequestTab) =>
        update(scope, (project) => ({
          ...project,
          tabs: project.tabs.map((tab) => (tab.id === tabId ? change(tab) : tab))
        }))

      const closeTabs = (scope: string, tabIds: string[]) =>
        update(scope, (project) => ({
          tabs: project.tabs.filter((tab) => !tabIds.includes(tab.id)),
          activeTabId: nextActiveId(project, tabIds)
        }))

      const projectOf = (scope: string) => get().projects[scope] ?? EMPTY_PROJECT_TABS

      return {
        projects: {},

        openTab: (scope, input) => {
          const project = projectOf(scope)
          const existing = project.tabs.find((tab) => tab.requestId === input.requestId)
          if (existing) {
            update(scope, (current) => ({
              tabs: input.preview
                ? current.tabs
                : current.tabs.map((tab) =>
                    tab.id === existing.id ? { ...tab, isPreview: false } : tab
                  ),
              activeTabId: existing.id
            }))
            return existing.id
          }

          const tab = createTab({
            requestId: input.requestId,
            title: input.title,
            method: input.method,
            isPreview: input.preview
          })
          update(scope, (current) => {
            const previewIndex = input.preview
              ? current.tabs.findIndex((item) => item.isPreview && !item.isDirty)
              : -1
            const tabs =
              previewIndex >= 0
                ? current.tabs.map((item, index) => (index === previewIndex ? tab : item))
                : [...current.tabs, tab]
            return { tabs, activeTabId: tab.id }
          })
          return tab.id
        },

        openNewTab: (scope) => {
          const tab = createTab({ draft: EMPTY_TAB_DRAFT })
          update(scope, (project) => ({ tabs: [...project.tabs, tab], activeTabId: tab.id }))
          return tab.id
        },

        duplicateTab: (scope, tabId) => {
          const source = projectOf(scope).tabs.find((tab) => tab.id === tabId)
          if (!source?.draft) return
          const name = `${source.draft.name} (salinan)`
          const tab = createTab({
            title: name,
            method: source.method,
            draft: { ...source.draft, name, auth: { type: 'inherit' } },
            isDirty: true
          })
          update(scope, (project) => {
            const index = project.tabs.findIndex((item) => item.id === tabId)
            const tabs = [...project.tabs]
            tabs.splice(index + 1, 0, tab)
            return { tabs, activeTabId: tab.id }
          })
        },

        closeTabs,
        closeTab: (scope, tabId) => closeTabs(scope, [tabId]),
        closeOthers: (scope, tabId) =>
          closeTabs(scope, tabIdsToClose(projectOf(scope), 'others', tabId)),
        closeToRight: (scope, tabId) =>
          closeTabs(scope, tabIdsToClose(projectOf(scope), 'right', tabId)),
        closeAll: (scope) => closeTabs(scope, tabIdsToClose(projectOf(scope), 'all', null)),

        setActive: (scope, tabId) =>
          update(scope, (project) => ({ ...project, activeTabId: tabId })),

        updateDraft: (scope, tabId, patch) =>
          updateTab(scope, tabId, (tab) => {
            if (!tab.draft) return tab
            const draft = { ...tab.draft, ...patch }
            return {
              ...tab,
              draft,
              title: draft.name.trim() || UNTITLED_REQUEST,
              method: draft.method,
              isDirty: true,
              isPreview: false,
              saveError: null
            }
          }),

        loadFromServer: (scope, tabId, request) =>
          updateTab(scope, tabId, (tab) =>
            tab.isDirty && tab.draft
              ? tab
              : {
                  ...tab,
                  draft: tabDraftFromRequest(request),
                  title: request.name,
                  method: request.method,
                  updatedAt: request.updatedAt,
                  missing: false
                }
          ),

        replaceDraft: (scope, tabId, request) =>
          updateTab(scope, tabId, (tab) => ({
            ...tab,
            draft: tabDraftFromRequest(request),
            title: request.name,
            method: request.method,
            updatedAt: request.updatedAt,
            isDirty: false,
            missing: false,
            conflict: null,
            saveError: null
          })),

        markSaved: (scope, tabId, request, savedDraft) =>
          updateTab(scope, tabId, (tab) => {
            const unchanged = tab.draft === savedDraft
            return {
              ...tab,
              requestId: request.id,
              updatedAt: request.updatedAt,
              title: unchanged ? request.name : tab.title,
              draft: unchanged && tab.draft ? { ...tab.draft, name: request.name } : tab.draft,
              isDirty: !unchanged,
              isPreview: false,
              missing: false,
              conflict: null,
              saveError: null
            }
          }),

        markMissing: (scope, tabId, missing) =>
          updateTab(scope, tabId, (tab) => (tab.missing === missing ? tab : { ...tab, missing })),

        setConflict: (scope, tabId, conflict) =>
          updateTab(scope, tabId, (tab) => ({ ...tab, conflict })),

        setSaveError: (scope, tabId, saveError) =>
          updateTab(scope, tabId, (tab) => ({ ...tab, saveError })),

        setSaving: (scope, tabId, isSaving) =>
          updateTab(scope, tabId, (tab) => ({ ...tab, isSaving })),

        setResult: (scope, tabId, lastResult) =>
          updateTab(scope, tabId, (tab) => ({ ...tab, lastResult })),

        reorder: (scope, fromId, toId) =>
          update(scope, (project) => {
            const from = project.tabs.findIndex((tab) => tab.id === fromId)
            const to = project.tabs.findIndex((tab) => tab.id === toId)
            if (from < 0 || to < 0 || from === to) return project
            const tabs = [...project.tabs]
            const [moved] = tabs.splice(from, 1)
            tabs.splice(to, 0, moved)
            return { ...project, tabs }
          }),

        pinTab: (scope, tabId) => updateTab(scope, tabId, (tab) => ({ ...tab, isPreview: false })),

        closeByRequestIds: (scope, requestIds) =>
          closeTabs(
            scope,
            projectOf(scope)
              .tabs.filter((tab) => tab.requestId && requestIds.includes(tab.requestId))
              .map((tab) => tab.id)
          ),

        applyServerPatch: (scope, request, previousUpdatedAt, patch) =>
          update(scope, (project) => ({
            ...project,
            tabs: project.tabs.map((tab) =>
              tab.requestId === request.id
                ? {
                    ...tab,
                    title: patch.name ?? tab.title,
                    draft: tab.draft ? { ...tab.draft, ...patch } : tab.draft,
                    updatedAt:
                      tab.updatedAt === previousUpdatedAt ? request.updatedAt : tab.updatedAt
                  }
                : tab
            )
          }))
      }
    },
    {
      name: 'cuzman-tabs',
      version: 1,
      partialize: (state) => ({
        projects: Object.fromEntries(
          Object.entries(state.projects).map(([scope, project]) => [
            scope,
            {
              activeTabId: project.activeTabId,
              tabs: project.tabs.map(
                ({
                  lastResult: _result,
                  conflict: _conflict,
                  saveError: _error,
                  isSaving: _saving,
                  ...tab
                }) => tab
              )
            }
          ])
        )
      }),
      merge: (persisted, current) => {
        const stored = (
          persisted as
            | { projects?: Record<string, { tabs?: PersistedTab[]; activeTabId?: string | null }> }
            | undefined
        )?.projects
        if (!stored) return current
        return {
          ...current,
          projects: Object.fromEntries(
            Object.entries(stored).map(([scope, project]) => [
              scope,
              {
                tabs: (project.tabs ?? []).map(restoreTab),
                activeTabId: project.activeTabId ?? null
              }
            ])
          )
        }
      }
    }
  )
)
