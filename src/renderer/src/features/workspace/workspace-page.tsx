import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Braces, FilePlus, PanelLeftClose, PanelLeftOpen, Settings } from 'lucide-react'
import { useDefaultLayout, usePanelRef } from 'react-resizable-panels'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Button } from '@/components/ui/button'
import { AppHeader } from '@/components/app-header'
import { PROJECT_DETAIL_QUERY_KEY, PROJECT_TREE_QUERY_KEY } from '@/api/query-keys'
import { getProject } from '@/api/projects'
import { getTree } from '@/api/tree'
import { errorMessage } from '@/api/client'
import { useSessionStore } from '@/stores/session-store'
import { EMPTY_PROJECT_TABS, tabIdsToClose, useTabStore } from '@/stores/tab-store'
import { TabBar, type CloseKind } from '@/features/tabs/tab-bar'
import { TabView } from '@/features/tabs/tab-view'
import { useTabDialogs } from '@/features/tabs/tab-dialogs'
import { useTabSave } from '@/features/tabs/use-tab-save'
import { VariableProvider } from '@/features/variables/variable-context'
import { toVariableMap } from '@shared/variables'
import type { TreeRequest } from '@shared/types'
import { ProjectTree } from '@/features/tree/project-tree'
import { ProjectAuthChip } from '@/features/project-auth/project-auth-chip'
import { VariablesPanel } from './variables-panel'
import { useProjectVariables } from './use-project-variables'

const LAYOUT_ID = 'cuzman-workspace-layout'
const IS_MAC = navigator.userAgent.includes('Mac')
const SHORTCUT_PREFIX = IS_MAC ? '⌘' : 'Ctrl+'
const NON_TEXT_INPUTS = ['checkbox', 'radio', 'button', 'submit', 'reset', 'range', 'color', 'file']
const EMPTY_FOLDERS: never[] = []

const isTextTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target.closest('.cm-editor')) return true
  if (target instanceof HTMLInputElement) return !NON_TEXT_INPUTS.includes(target.type)
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement
}

const isInsideOverlay = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest('dialog[open], [role="menu"]')

export const WorkspacePage = () => {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const userId = useSessionStore((state) => state.user?.id ?? '')
  const scope = `${userId}:${projectId}`
  const [variablesOpen, setVariablesOpen] = useState(false)
  const sidebarRef = usePanelRef()
  const panelIds = useMemo(
    () => (variablesOpen ? ['sidebar', 'editor', 'variables'] : ['sidebar', 'editor']),
    [variablesOpen]
  )
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id: LAYOUT_ID, panelIds })
  const [sidebarCollapsed, setSidebarCollapsed] = useState(defaultLayout?.sidebar === 0)

  const projectTabs = useTabStore((state) => state.projects[scope] ?? EMPTY_PROJECT_TABS)
  const tabStore = useTabStore.getState
  const activeTab = projectTabs.tabs.find((tab) => tab.id === projectTabs.activeTabId) ?? null
  const openAuth = useMemo(
    () =>
      Object.fromEntries(
        projectTabs.tabs.flatMap((tab) =>
          tab.requestId && tab.draft ? [[tab.requestId, tab.draft.auth.type]] : []
        )
      ),
    [projectTabs.tabs]
  )

  const project = useQuery({
    queryKey: [PROJECT_DETAIL_QUERY_KEY, projectId],
    queryFn: () => getProject(projectId)
  })

  const tree = useQuery({
    queryKey: [PROJECT_TREE_QUERY_KEY, projectId],
    queryFn: () => getTree(projectId)
  })

  const { confirmClose, askSaveAs, dialogs } = useTabDialogs(tree.data?.folders ?? EMPTY_FOLDERS)
  const saveTab = useTabSave(scope, projectId, askSaveAs)

  useEffect(() => {
    if (!tree.data) return
    const existing = new Set(tree.data.requests.map((request) => request.id))
    const store = useTabStore.getState()
    for (const tab of store.projects[scope]?.tabs ?? []) {
      if (tab.requestId && !existing.has(tab.requestId)) store.markMissing(scope, tab.id, true)
    }
  }, [tree.data, scope])

  const toggleSidebar = () => {
    const panel = sidebarRef.current
    if (!panel) return
    if (panel.isCollapsed()) panel.expand()
    else panel.collapse()
  }

  const requestClose = async (tabIds: string[]) => {
    for (const tabId of tabIds) {
      const tab = tabStore().projects[scope]?.tabs.find((item) => item.id === tabId)
      if (!tab?.isDirty) continue
      tabStore().setActive(scope, tabId)
      const choice = await confirmClose(tab.title)
      if (choice === 'cancel') return
      if (choice === 'save' && !(await saveTab(tabId))) return
    }
    tabStore().closeTabs(scope, tabIds)
  }

  const handleClose = (kind: CloseKind, tabId: string | null) => {
    const current = tabStore().projects[scope] ?? EMPTY_PROJECT_TABS
    requestClose(tabIdsToClose(current, kind, tabId))
  }

  const openNewTab = () => tabStore().openNewTab(scope)

  const openFromTree = (request: TreeRequest, preview: boolean) =>
    tabStore().openTab(scope, {
      requestId: request.id,
      title: request.name,
      method: request.method,
      preview
    })

  const cycleTab = (step: number) => {
    const { tabs, activeTabId } = tabStore().projects[scope] ?? EMPTY_PROJECT_TABS
    if (tabs.length === 0) return
    const index = tabs.findIndex((tab) => tab.id === activeTabId)
    tabStore().setActive(scope, tabs[(index + step + tabs.length) % tabs.length].id)
  }

  const jumpToTab = (position: number) => {
    const tab = (tabStore().projects[scope] ?? EMPTY_PROJECT_TABS).tabs[position - 1]
    if (tab) tabStore().setActive(scope, tab.id)
  }

  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (isInsideOverlay(event.target)) return
    const key = event.key.toLowerCase()

    if (event.ctrlKey && !event.altKey && !event.metaKey && key === 'tab') {
      event.preventDefault()
      cycleTab(event.shiftKey ? -1 : 1)
      return
    }

    const modifier = IS_MAC ? event.metaKey : event.ctrlKey
    if (!modifier || event.altKey || event.shiftKey) return
    const activeId = tabStore().projects[scope]?.activeTabId ?? null

    if (key === 'b') {
      if (isTextTarget(event.target)) return
      event.preventDefault()
      toggleSidebar()
    } else if (key === 't') {
      event.preventDefault()
      openNewTab()
    } else if (key === 'w') {
      event.preventDefault()
      if (activeId) handleClose('one', activeId)
    } else if (key === 's') {
      event.preventDefault()
      if (activeId) saveTab(activeId)
    } else if (/^[1-9]$/.test(key)) {
      event.preventDefault()
      jumpToTab(Number(key))
    }
  })

  useEffect(() => {
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  const sidebarLabel = sidebarCollapsed ? 'Buka sidebar' : 'Tutup sidebar'
  const variables = useProjectVariables(projectId)
  const variableData = variables.query.data
  const variableMap = useMemo(
    () => (variableData ? toVariableMap(variableData) : null),
    [variableData]
  )

  const addVariable = (name: string) => {
    variables.addVariable(name)
    setVariablesOpen(true)
  }

  const addVariableRef = useRef(addVariable)
  useEffect(() => {
    addVariableRef.current = addVariable
  })
  const onAddVariable = useCallback((name: string) => addVariableRef.current(name), [])
  const variableState = useMemo(
    () => ({ variables: variableMap, onAddVariable }),
    [variableMap, onAddVariable]
  )

  return (
    <VariableProvider value={variableState}>
      <div className="flex h-screen flex-col bg-background">
        <AppHeader
          leading={
            <Button
              variant="ghost"
              size="sm"
              onClick={toggleSidebar}
              aria-label={sidebarLabel}
              aria-expanded={!sidebarCollapsed}
              title={`${sidebarLabel} (${SHORTCUT_PREFIX}B)`}
              className="px-2"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="size-4" aria-hidden />
              ) : (
                <PanelLeftClose className="size-4" aria-hidden />
              )}
            </Button>
          }
          title={
            <>
              <Link to="/projects" className="text-muted-foreground hover:text-foreground">
                ← Project
              </Link>
              <span className="truncate">{project.data?.name ?? '...'}</span>
              <ProjectAuthChip projectId={projectId} />
            </>
          }
          actions={
            <>
              <Button
                variant={variablesOpen ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={variablesOpen}
                onClick={() => setVariablesOpen((open) => !open)}
              >
                <Braces className="size-3.5" aria-hidden />
                Variabel
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => navigate(`/projects/${projectId}/settings`)}
              >
                <Settings className="size-3.5" aria-hidden />
                Pengaturan
              </Button>
            </>
          }
        />
        {project.error ? (
          <div
            role="alert"
            className="m-6 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {errorMessage(project.error)}
          </div>
        ) : (
          <ResizablePanelGroup
            id={LAYOUT_ID}
            orientation="horizontal"
            defaultLayout={defaultLayout}
            onLayoutChanged={onLayoutChanged}
            className="min-h-0 flex-1"
          >
            <ResizablePanel
              id="sidebar"
              panelRef={sidebarRef}
              collapsible
              defaultSize="20%"
              minSize="14%"
              maxSize="35%"
              onResize={(size) => setSidebarCollapsed(size.asPercentage === 0)}
              className="flex"
            >
              <ProjectTree
                projectId={projectId}
                scope={scope}
                selectedId={activeTab?.requestId ?? null}
                openAuth={openAuth}
                onPreview={(request) => openFromTree(request, false)}
                onOpen={(request) => openFromTree(request, false)}
              />
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="editor" minSize="30%" className="flex">
              <div className="flex min-w-0 flex-1 flex-col">
                {projectTabs.tabs.length > 0 && (
                  <TabBar
                    tabs={projectTabs.tabs}
                    activeTabId={projectTabs.activeTabId}
                    shortcutPrefix={SHORTCUT_PREFIX}
                    onActivate={(tabId) => tabStore().setActive(scope, tabId)}
                    onPin={(tabId) => tabStore().pinTab(scope, tabId)}
                    onClose={handleClose}
                    onDuplicate={(tabId) => tabStore().duplicateTab(scope, tabId)}
                    onNew={openNewTab}
                    onReorder={(fromId, toId) => tabStore().reorder(scope, fromId, toId)}
                  />
                )}
                {activeTab ? (
                  <TabView
                    key={activeTab.id}
                    scope={scope}
                    projectId={projectId}
                    tab={activeTab}
                    shortcutPrefix={SHORTCUT_PREFIX}
                    onSave={saveTab}
                    onForceClose={(tabId) => tabStore().closeTab(scope, tabId)}
                  />
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                    <p className="text-sm text-muted-foreground">
                      Buka request dari sidebar atau buat yang baru
                    </p>
                    <Button onClick={openNewTab}>
                      <FilePlus className="size-4" aria-hidden />
                      Request baru
                    </Button>
                    <p className="text-xs text-muted-foreground">{SHORTCUT_PREFIX}T</p>
                  </div>
                )}
              </div>
            </ResizablePanel>
            {variablesOpen && (
              <>
                <ResizableHandle withHandle />
                <ResizablePanel
                  id="variables"
                  defaultSize="28%"
                  minSize="20%"
                  maxSize="50%"
                  className="flex"
                >
                  <VariablesPanel variables={variables} onClose={() => setVariablesOpen(false)} />
                </ResizablePanel>
              </>
            )}
          </ResizablePanelGroup>
        )}
        {dialogs}
      </div>
    </VariableProvider>
  )
}
