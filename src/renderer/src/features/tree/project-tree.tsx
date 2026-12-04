import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode
} from 'react'
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  pointerWithin,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragMoveEvent,
  type KeyboardCoordinateGetter
} from '@dnd-kit/core'
import { useQuery } from '@tanstack/react-query'
import {
  ChevronRight,
  Copy,
  Ellipsis,
  ExternalLink,
  FilePlus,
  Folder,
  FolderClosed,
  FolderOpen,
  FolderPlus,
  Link,
  Lock,
  LockOpen,
  Pencil,
  SquareTerminal,
  Trash2,
  type LucideIcon
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { PROJECT_TREE_QUERY_KEY } from '@/api/query-keys'
import { getTree } from '@/api/tree'
import { errorMessage } from '@/api/client'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  MenuShortcut
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { METHOD_COLORS, METHOD_SHORT } from '@/features/workspace/method-style'
import type { HttpMethod, RequestAuth, TreeRequest } from '@shared/types'
import {
  folderContents,
  nodeKey,
  resolveDrop,
  type DropTarget,
  type NodeKind,
  type NodeRef,
  type Placement,
  type TreeData
} from './tree-model'
import { useTreeActions } from './use-tree-actions'

const IS_MAC = navigator.userAgent.includes('Mac')
const MOD = IS_MAC ? '⌘' : 'Ctrl+'
const ROOT_DROP_ID = 'tree-root'
const AUTO_EXPAND_DELAY = 600
const KEYBOARD_STEP = 12
const EMPTY_TREE: TreeData = { folders: [], requests: [] }

interface Row {
  node: NodeRef
  key: string
  depth: number
  name: string
  method?: HttpMethod
  expanded?: boolean
  request?: TreeRequest
}

type Editing =
  | { mode: 'create'; kind: NodeKind; parentId: string | null }
  | { mode: 'rename'; node: NodeRef }
  | null

type DropZone = 'before' | 'after' | 'inside' | 'root'

interface DropState {
  key: string
  zone: DropZone
  depth: number
  placement: Placement | null
}

interface TreeAction {
  id: string
  label: string
  icon: LucideIcon
  shortcut?: string
  destructive?: boolean
  separatorBefore?: boolean
  focusesInput?: boolean
  onSelect: () => void
}

interface ProjectTreeProps {
  projectId: string
  scope: string
  selectedId: string | null
  openAuth: Record<string, RequestAuth['type']>
  onPreview: (request: TreeRequest) => void
  onOpen: (request: TreeRequest) => void
}

const indentPx = (depth: number) => depth * 14 + 8

const buildRows = (tree: TreeData, collapsed: Set<string>) => {
  const rows: Row[] = []
  const walk = (parentId: string | null, depth: number) => {
    for (const folder of tree.folders.filter((item) => item.parentId === parentId)) {
      const node: NodeRef = { kind: 'folder', id: folder.id }
      const expanded = !collapsed.has(folder.id)
      rows.push({ node, key: nodeKey(node), depth, name: folder.name, expanded })
      if (expanded) walk(folder.id, depth + 1)
    }
    for (const request of tree.requests.filter((item) => item.folderId === parentId)) {
      const node: NodeRef = { kind: 'request', id: request.id }
      rows.push({
        node,
        key: nodeKey(node),
        depth,
        name: request.name,
        method: request.method,
        request
      })
    }
  }
  walk(null, 0)
  return rows
}

const keyboardCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates }) => {
  if (event.code === 'ArrowDown')
    return { ...currentCoordinates, y: currentCoordinates.y + KEYBOARD_STEP }
  if (event.code === 'ArrowUp')
    return { ...currentCoordinates, y: currentCoordinates.y - KEYBOARD_STEP }
  return undefined
}

const collisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args)

const dragPointerY = (event: DragMoveEvent) => {
  const activator = event.activatorEvent
  if (activator instanceof MouseEvent) return activator.clientY + event.delta.y
  const rect = event.active.rect.current.translated
  return rect ? rect.top + rect.height / 2 : null
}

const NameInput = ({
  initial,
  placeholder,
  depth,
  onSubmit,
  onCancel
}: {
  initial: string
  placeholder: string
  depth: number
  onSubmit: (name: string) => void
  onCancel: () => void
}) => {
  const [value, setValue] = useState(initial)
  const [invalid, setInvalid] = useState(false)
  const done = useRef(false)

  const finish = (save: boolean) => {
    if (done.current) return
    const name = value.trim()
    if (save && !name) {
      setInvalid(true)
      return
    }
    done.current = true
    if (save && name !== initial.trim()) onSubmit(name)
    else onCancel()
  }

  return (
    <div className="py-0.5 pr-2" style={{ paddingLeft: indentPx(depth) }}>
      <input
        autoFocus
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        aria-invalid={invalid}
        onChange={(event) => {
          setValue(event.target.value)
          setInvalid(false)
        }}
        onFocus={(event) => event.target.select()}
        onBlur={() => (value.trim() ? finish(true) : finish(false))}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') finish(false)
          if (event.key === 'Enter') finish(true)
        }}
        className={cn(
          'h-7 w-full rounded-md border bg-background px-2 text-sm outline-none',
          invalid ? 'border-destructive' : 'border-ring'
        )}
      />
      {invalid && <p className="mt-1 text-[11px] text-destructive">Nama tidak boleh kosong</p>}
    </div>
  )
}

const renderMenuItems = (
  actions: TreeAction[],
  Item: typeof ContextMenuItem | typeof DropdownMenuItem,
  Separator: typeof ContextMenuSeparator | typeof DropdownMenuSeparator,
  onBeforeSelect: (action: TreeAction) => void
) =>
  actions.map((action) => (
    <Fragment key={action.id}>
      {action.separatorBefore && <Separator />}
      <Item
        onSelect={() => {
          onBeforeSelect(action)
          action.onSelect()
        }}
        className={
          action.destructive ? 'text-destructive data-[highlighted]:text-destructive' : undefined
        }
      >
        <action.icon className="size-4 shrink-0" aria-hidden />
        <span className="flex-1">{action.label}</span>
        {action.shortcut && <MenuShortcut>{action.shortcut}</MenuShortcut>}
      </Item>
    </Fragment>
  ))

interface TreeRowProps {
  row: Row
  selected: boolean
  tabStop: boolean
  noAuth: boolean
  isDragSource: boolean
  dropZone: DropZone | null
  dropValid: boolean
  actions: TreeAction[]
  onBeforeSelect: (action: TreeAction) => void
  onCloseAutoFocus: (event: Event) => void
  onFocus: () => void
  onClick: () => void
  onDoubleClick: () => void
}

const TreeRow = ({
  row,
  selected,
  tabStop,
  noAuth,
  isDragSource,
  dropZone,
  dropValid,
  actions,
  onBeforeSelect,
  onCloseAutoFocus,
  onFocus,
  onClick,
  onDoubleClick
}: TreeRowProps) => {
  const draggable = useDraggable({ id: row.key })
  const droppable = useDroppable({ id: row.key, disabled: isDragSource })
  const isFolder = row.node.kind === 'folder'
  const showLine = dropValid && (dropZone === 'before' || dropZone === 'after')

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={(element) => {
            draggable.setNodeRef(element)
            droppable.setNodeRef(element)
          }}
          {...draggable.listeners}
          aria-describedby={draggable.attributes['aria-describedby']}
          role="treeitem"
          data-key={row.key}
          aria-level={row.depth + 1}
          aria-selected={selected}
          aria-expanded={isFolder ? row.expanded : undefined}
          tabIndex={tabStop ? 0 : -1}
          onFocus={onFocus}
          onClick={onClick}
          onDoubleClick={onDoubleClick}
          style={{ paddingLeft: indentPx(row.depth) }}
          className={cn(
            'group relative flex h-8 cursor-pointer items-center gap-1.5 rounded-md pr-1 text-sm outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/40',
            selected ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'hover:bg-muted',
            isDragSource && 'opacity-40',
            dropZone === 'inside' && dropValid && 'bg-primary/10 ring-1 ring-primary ring-inset'
          )}
        >
          {showLine && (
            <span
              aria-hidden
              style={{ left: indentPx(row.depth) }}
              className={cn(
                'pointer-events-none absolute right-1 z-10 h-0.5 rounded-full bg-primary',
                dropZone === 'before' ? 'top-0 -translate-y-1/2' : 'bottom-0 translate-y-1/2'
              )}
            />
          )}
          {isFolder ? (
            <>
              <ChevronRight
                aria-hidden
                className={cn(
                  'size-3.5 shrink-0 text-muted-foreground transition-transform',
                  row.expanded && 'rotate-90'
                )}
              />
              <Folder aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </>
          ) : (
            <span
              className={cn(
                'w-9 shrink-0 font-mono text-[10px] font-bold',
                row.method && METHOD_COLORS[row.method]
              )}
            >
              {row.method && METHOD_SHORT[row.method]}
            </span>
          )}
          <span
            className={cn('min-w-0 flex-1 truncate', isFolder && 'font-medium')}
            title={row.name}
          >
            {row.name}
          </span>
          {noAuth && (
            <span title="Tidak memakai auth project" className="flex shrink-0">
              <LockOpen className="size-3 text-muted-foreground" aria-hidden />
              <span className="sr-only">Tidak memakai auth project</span>
            </span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              tabIndex={-1}
              aria-label={`Aksi untuk ${row.name}`}
              title="Aksi lainnya"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => event.stopPropagation()}
              className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-background hover:text-foreground focus-visible:opacity-100 data-[state=open]:opacity-100"
            >
              <Ellipsis className="size-4" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" onCloseAutoFocus={onCloseAutoFocus}>
              {renderMenuItems(actions, DropdownMenuItem, DropdownMenuSeparator, onBeforeSelect)}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent onCloseAutoFocus={onCloseAutoFocus}>
        {renderMenuItems(actions, ContextMenuItem, ContextMenuSeparator, onBeforeSelect)}
      </ContextMenuContent>
    </ContextMenu>
  )
}

const RootDropZone = ({ active, highlighted }: { active: boolean; highlighted: boolean }) => {
  const { setNodeRef } = useDroppable({ id: ROOT_DROP_ID })
  return (
    <div
      ref={setNodeRef}
      role="none"
      className={cn(
        'mt-1 flex min-h-16 flex-1 items-start justify-center rounded-md pt-3 text-xs text-muted-foreground transition-colors',
        highlighted && 'bg-primary/10 ring-1 ring-primary ring-inset'
      )}
    >
      {active && 'Lepas di sini untuk pindah ke root project'}
    </div>
  )
}

export const ProjectTree = ({
  projectId,
  scope,
  selectedId,
  openAuth,
  onPreview,
  onOpen
}: ProjectTreeProps) => {
  const treeRef = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef(true)
  const justDragged = useRef(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<Editing>(null)
  const [focusedKey, setFocusedKey] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Row | null>(null)
  const [dragRow, setDragRow] = useState<Row | null>(null)
  const [drop, setDrop] = useState<DropState | null>(null)
  const actions = useTreeActions(projectId, scope, onOpen)

  const tree = useQuery({
    queryKey: [PROJECT_TREE_QUERY_KEY, projectId],
    queryFn: () => getTree(projectId)
  })
  const data = tree.data ?? EMPTY_TREE
  const rows = useMemo(() => buildRows(data, collapsed), [data, collapsed])
  const rowsByKey = useMemo(() => new Map(rows.map((row) => [row.key, row])), [rows])
  const tabStopKey = focusedKey && rowsByKey.has(focusedKey) ? focusedKey : (rows[0]?.key ?? null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] }
    })
  )

  const dropFolderId = drop?.zone === 'inside' ? rowsByKey.get(drop.key)?.node.id : undefined
  const shouldAutoExpand = !!dropFolderId && collapsed.has(dropFolderId)

  useEffect(() => {
    if (!shouldAutoExpand || !dropFolderId) return
    const timer = setTimeout(() => {
      setCollapsed((previous) => {
        const next = new Set(previous)
        next.delete(dropFolderId)
        return next
      })
    }, AUTO_EXPAND_DELAY)
    return () => clearTimeout(timer)
  }, [shouldAutoExpand, dropFolderId])

  const dropInvalid = !!drop && !drop.placement
  useEffect(() => {
    if (!dragRow) return
    document.body.style.cursor = dropInvalid ? 'not-allowed' : 'grabbing'
    return () => {
      document.body.style.cursor = ''
    }
  }, [dragRow, dropInvalid])

  const focusRow = (key: string) => {
    setFocusedKey(key)
    requestAnimationFrame(() =>
      treeRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus()
    )
  }

  const setFolders = (ids: string[], open: boolean) =>
    setCollapsed((previous) => {
      const next = new Set(previous)
      for (const id of ids) {
        if (open) next.delete(id)
        else next.add(id)
      }
      return next
    })

  const toggleFolder = (folderId: string) => setFolders([folderId], collapsed.has(folderId))

  const startCreate = (kind: NodeKind, parentId: string | null) => {
    if (parentId) setFolders([parentId], true)
    setEditing({ mode: 'create', kind, parentId })
  }

  const requestAuthType = (request: TreeRequest) =>
    openAuth[request.id] ?? request.auth?.type ?? 'inherit'

  const actionsFor = (row: Row): TreeAction[] => {
    if (row.node.kind === 'folder') {
      const folderId = row.node.id
      const { folderIds } = folderContents(data, folderId)
      return [
        {
          id: 'new-request',
          label: 'Request baru di folder ini',
          icon: FilePlus,
          focusesInput: true,
          onSelect: () => startCreate('request', folderId)
        },
        {
          id: 'new-folder',
          label: 'Folder baru di dalamnya',
          icon: FolderPlus,
          focusesInput: true,
          onSelect: () => startCreate('folder', folderId)
        },
        {
          id: 'rename',
          label: 'Rename',
          icon: Pencil,
          shortcut: 'F2',
          separatorBefore: true,
          focusesInput: true,
          onSelect: () => setEditing({ mode: 'rename', node: row.node })
        },
        {
          id: 'expand-all',
          label: 'Buka semua sub-folder',
          icon: FolderOpen,
          separatorBefore: true,
          onSelect: () => setFolders([folderId, ...folderIds], true)
        },
        {
          id: 'collapse-all',
          label: 'Tutup semua sub-folder',
          icon: FolderClosed,
          onSelect: () => setFolders(folderIds, false)
        },
        {
          id: 'delete',
          label: 'Hapus',
          icon: Trash2,
          shortcut: 'Delete',
          destructive: true,
          separatorBefore: true,
          onSelect: () => setPendingDelete(row)
        }
      ]
    }

    const request = row.request!
    const usesProjectAuth = requestAuthType(request) !== 'none'
    return [
      { id: 'open', label: 'Buka', icon: ExternalLink, onSelect: () => onPreview(request) },
      {
        id: 'open-tab',
        label: 'Buka di tab baru',
        icon: ExternalLink,
        onSelect: () => onOpen(request)
      },
      {
        id: 'rename',
        label: 'Rename',
        icon: Pencil,
        shortcut: 'F2',
        separatorBefore: true,
        focusesInput: true,
        onSelect: () => setEditing({ mode: 'rename', node: row.node })
      },
      {
        id: 'duplicate',
        label: 'Duplikat',
        icon: Copy,
        shortcut: `${MOD}D`,
        onSelect: () => actions.duplicateRequest(request.id)
      },
      {
        id: 'copy-url',
        label: 'Salin URL',
        icon: Link,
        separatorBefore: true,
        onSelect: () => actions.copyUrl(request.id)
      },
      {
        id: 'copy-curl',
        label: 'Salin sebagai cURL',
        icon: SquareTerminal,
        onSelect: () => actions.copyCurl(request.id)
      },
      {
        id: 'toggle-auth',
        label: usesProjectAuth ? 'Jangan pakai auth project' : 'Pakai auth project',
        icon: usesProjectAuth ? LockOpen : Lock,
        separatorBefore: true,
        onSelect: () =>
          actions.setRequestAuth(request.id, { type: usesProjectAuth ? 'none' : 'inherit' })
      },
      {
        id: 'delete',
        label: 'Hapus',
        icon: Trash2,
        shortcut: 'Delete',
        destructive: true,
        separatorBefore: true,
        onSelect: () => setPendingDelete(row)
      }
    ]
  }

  const rootActions: TreeAction[] = [
    {
      id: 'new-request',
      label: 'Request baru',
      icon: FilePlus,
      focusesInput: true,
      onSelect: () => startCreate('request', null)
    },
    {
      id: 'new-folder',
      label: 'Folder baru',
      icon: FolderPlus,
      focusesInput: true,
      onSelect: () => startCreate('folder', null)
    }
  ]

  const beforeSelect = (action: TreeAction) => {
    restoreFocus.current = !action.focusesInput
  }

  const closeAutoFocus = (event: Event) => {
    if (!restoreFocus.current) event.preventDefault()
    restoreFocus.current = true
  }

  const openContextMenu = (key: string) => {
    const element = treeRef.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)
    if (!element) return
    const rect = element.getBoundingClientRect()
    element.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: rect.left + 24,
        clientY: rect.bottom
      })
    )
  }

  const handleTreeKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (dragRow) return
    const target = event.target as HTMLElement
    if (target.getAttribute('role') !== 'treeitem') return
    const key = target.dataset.key
    const index = rows.findIndex((row) => row.key === key)
    const row = rows[index]
    if (!row) return

    const handled = () => {
      event.preventDefault()
      event.stopPropagation()
    }
    const parentKey = () => {
      for (let i = index - 1; i >= 0; i--) if (rows[i].depth < row.depth) return rows[i].key
      return null
    }

    if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') {
      handled()
      openContextMenu(row.key)
    } else if (event.key === 'ArrowDown') {
      handled()
      if (rows[index + 1]) focusRow(rows[index + 1].key)
    } else if (event.key === 'ArrowUp') {
      handled()
      if (rows[index - 1]) focusRow(rows[index - 1].key)
    } else if (event.key === 'Home') {
      handled()
      focusRow(rows[0].key)
    } else if (event.key === 'End') {
      handled()
      focusRow(rows[rows.length - 1].key)
    } else if (event.key === 'ArrowRight' && row.node.kind === 'folder') {
      handled()
      if (!row.expanded) toggleFolder(row.node.id)
      else if (rows[index + 1]?.depth === row.depth + 1) focusRow(rows[index + 1].key)
    } else if (event.key === 'ArrowLeft') {
      handled()
      if (row.node.kind === 'folder' && row.expanded) toggleFolder(row.node.id)
      else {
        const parent = parentKey()
        if (parent) focusRow(parent)
      }
    } else if (event.key === 'Enter') {
      handled()
      if (row.request) onOpen(row.request)
      else toggleFolder(row.node.id)
    } else if (event.key === 'F2') {
      handled()
      setEditing({ mode: 'rename', node: row.node })
    } else if (event.key === 'Delete' || (IS_MAC && event.metaKey && event.key === 'Backspace')) {
      handled()
      setPendingDelete(row)
    } else if (
      row.request &&
      (IS_MAC ? event.metaKey : event.ctrlKey) &&
      event.key.toLowerCase() === 'd'
    ) {
      handled()
      actions.duplicateRequest(row.request.id)
    }
  }

  const computeDrop = (event: DragMoveEvent): DropState | null => {
    const { over } = event
    if (!dragRow || !over) return null
    if (over.id === ROOT_DROP_ID) {
      return {
        key: ROOT_DROP_ID,
        zone: 'root',
        depth: 0,
        placement: resolveDrop(data, dragRow.node, { kind: 'root' })
      }
    }
    const row = rowsByKey.get(String(over.id))
    const y = dragPointerY(event)
    if (!row || y === null) return null
    const ratio = (y - over.rect.top) / over.rect.height
    const zone: DropZone =
      row.node.kind === 'folder'
        ? ratio < 0.25
          ? 'before'
          : !row.expanded && ratio > 0.75
            ? 'after'
            : 'inside'
        : ratio < 0.5
          ? 'before'
          : 'after'
    const target: DropTarget =
      zone === 'inside'
        ? { kind: 'inside', folderId: row.node.id }
        : { kind: zone === 'before' ? 'before' : 'after', node: row.node }
    return {
      key: row.key,
      zone,
      depth: row.depth,
      placement: resolveDrop(data, dragRow.node, target)
    }
  }

  const updateDrop = (event: DragMoveEvent) => {
    const next = computeDrop(event)
    setDrop((current) =>
      current?.key === next?.key &&
      current?.zone === next?.zone &&
      !!current?.placement === !!next?.placement
        ? current
        : next
    )
  }

  const endDrag = () => {
    setDragRow(null)
    setDrop(null)
    justDragged.current = true
    setTimeout(() => {
      justDragged.current = false
    }, 0)
  }

  const renderCreateInput = (parentId: string | null, depth: number) =>
    editing?.mode === 'create' && editing.parentId === parentId ? (
      <NameInput
        key={`create-${editing.kind}-${parentId}`}
        initial=""
        depth={depth}
        placeholder={editing.kind === 'folder' ? 'Nama folder' : 'Nama request'}
        onCancel={() => setEditing(null)}
        onSubmit={(name) => {
          setEditing(null)
          if (editing.kind === 'folder') actions.createFolder(name, parentId)
          else actions.createRequest(name, parentId)
        }}
      />
    ) : null

  const renderRow = (row: Row) => {
    const isRenaming =
      editing?.mode === 'rename' &&
      editing.node.kind === row.node.kind &&
      editing.node.id === row.node.id
    const rowElement = isRenaming ? (
      <NameInput
        initial={row.name}
        depth={row.depth}
        placeholder={row.node.kind === 'folder' ? 'Nama folder' : 'Nama request'}
        onCancel={() => {
          setEditing(null)
          focusRow(row.key)
        }}
        onSubmit={(name) => {
          setEditing(null)
          focusRow(row.key)
          if (row.node.kind === 'folder') actions.renameFolder(row.node.id, name)
          else actions.renameRequest(row.node.id, name)
        }}
      />
    ) : (
      <TreeRow
        row={row}
        selected={row.node.kind === 'request' && row.node.id === selectedId}
        tabStop={row.key === tabStopKey}
        noAuth={!!row.request && requestAuthType(row.request) === 'none'}
        isDragSource={dragRow?.key === row.key}
        dropZone={drop?.key === row.key ? drop.zone : null}
        dropValid={!!drop?.placement}
        actions={actionsFor(row)}
        onBeforeSelect={beforeSelect}
        onCloseAutoFocus={closeAutoFocus}
        onFocus={() => setFocusedKey(row.key)}
        onClick={() => {
          if (justDragged.current) return
          if (row.request) onPreview(row.request)
          else toggleFolder(row.node.id)
        }}
        onDoubleClick={() => row.request && onOpen(row.request)}
      />
    )
    return (
      <Fragment key={row.key}>
        {rowElement}
        {row.node.kind === 'folder' &&
          row.expanded &&
          renderCreateInput(row.node.id, row.depth + 1)}
      </Fragment>
    )
  }

  const deleteDescription = (row: Row): ReactNode => {
    if (row.node.kind === 'request') {
      return (
        <>
          Request <strong className="text-foreground">{row.name}</strong> akan dihapus dan tidak
          bisa dikembalikan.
        </>
      )
    }
    const { folderIds, requestIds } = folderContents(data, row.node.id)
    if (folderIds.length + requestIds.length === 0) {
      return (
        <>
          Folder <strong className="text-foreground">{row.name}</strong> kosong dan akan dihapus.
        </>
      )
    }
    return (
      <>
        Folder <strong className="text-foreground">{row.name}</strong> berisi {folderIds.length}{' '}
        folder dan {requestIds.length} request. Semua akan dihapus dan tidak bisa dikembalikan.
      </>
    )
  }

  const isEmpty = tree.isSuccess && rows.length === 0 && !editing

  return (
    <aside className="flex w-full min-w-0 flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-10 items-center justify-between border-b border-sidebar-border pr-2 pl-4">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Koleksi
        </span>
        <span className="flex">
          {rootActions.map((action) => (
            <button
              key={action.id}
              type="button"
              title={action.label}
              aria-label={action.label}
              onClick={action.onSelect}
              className="flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <action.icon className="size-4" aria-hidden />
            </button>
          ))}
        </span>
      </div>
      {tree.error && (
        <p
          role="alert"
          className="m-2 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage(tree.error)}
        </p>
      )}
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Tekan Spasi untuk mengangkat item, panah atas/bawah untuk memindahkan, Spasi untuk menaruh, atau Escape untuk batal.'
          },
          announcements: {
            onDragStart: ({ active }) =>
              `Mengangkat ${rowsByKey.get(String(active.id))?.name ?? 'item'}`,
            onDragOver: ({ over }) =>
              over
                ? `Di atas ${rowsByKey.get(String(over.id))?.name ?? 'root project'}`
                : undefined,
            onDragEnd: ({ over }) => (over ? 'Item ditaruh' : 'Item dikembalikan'),
            onDragCancel: () => 'Pemindahan dibatalkan'
          }
        }}
        onDragStart={({ active }) => {
          setEditing(null)
          setDragRow(rowsByKey.get(String(active.id)) ?? null)
          setDrop(null)
        }}
        onDragMove={updateDrop}
        onDragOver={updateDrop}
        onDragEnd={() => {
          if (dragRow && drop?.placement) actions.move(dragRow.node, drop.placement)
          endDrag()
        }}
        onDragCancel={endDrag}
      >
        <ContextMenu>
          <ContextMenuTrigger asChild>
            <div
              ref={treeRef}
              role="tree"
              aria-label="Folder dan request"
              onKeyDown={handleTreeKeyDown}
              className="flex min-h-0 flex-1 flex-col overflow-auto p-2"
            >
              {tree.isPending && <p className="p-2 text-sm text-muted-foreground">Memuat...</p>}
              {renderCreateInput(null, 0)}
              {rows.map(renderRow)}
              {isEmpty && (
                <div className="flex flex-col items-center gap-1 p-6 text-center">
                  <p className="text-sm font-medium">Koleksi masih kosong</p>
                  <p className="text-xs text-muted-foreground">
                    Klik kanan atau pakai tombol di atas untuk membuat folder atau request
                  </p>
                </div>
              )}
              {tree.isSuccess && (
                <RootDropZone
                  active={!!dragRow}
                  highlighted={drop?.zone === 'root' && !!drop.placement}
                />
              )}
            </div>
          </ContextMenuTrigger>
          <ContextMenuContent onCloseAutoFocus={closeAutoFocus}>
            {renderMenuItems(rootActions, ContextMenuItem, ContextMenuSeparator, beforeSelect)}
          </ContextMenuContent>
        </ContextMenu>
        <DragOverlay dropAnimation={null}>
          {dragRow && (
            <div className="flex h-8 max-w-64 items-center gap-2 rounded-md border border-border bg-popover px-2 text-sm text-popover-foreground shadow-lg">
              {dragRow.node.kind === 'folder' ? (
                <Folder className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              ) : (
                <span
                  className={cn(
                    'font-mono text-[10px] font-bold',
                    dragRow.method && METHOD_COLORS[dragRow.method]
                  )}
                >
                  {dragRow.method && METHOD_SHORT[dragRow.method]}
                </span>
              )}
              <span className="truncate">{dragRow.name}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>
            Hapus {pendingDelete?.node.kind === 'folder' ? 'folder' : 'request'}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            {pendingDelete && deleteDescription(pendingDelete)}
          </AlertDialogDescription>
          <div className="flex justify-end gap-2">
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              destructive
              onClick={() => {
                if (!pendingDelete) return
                if (pendingDelete.node.kind === 'folder')
                  actions.deleteFolder(pendingDelete.node.id)
                else actions.deleteRequest(pendingDelete.node.id)
              }}
            >
              Hapus
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </aside>
  )
}
