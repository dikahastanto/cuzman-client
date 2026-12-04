import { useCallback, useEffect, useRef, useState } from 'react'
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { ChevronDown, Plus, X } from 'lucide-react'
import { Menu, type MenuAnchor, type MenuItem } from '@/components/ui/menu'
import { cn } from '@/lib/utils'
import { METHOD_COLORS, METHOD_SHORT } from '@/features/workspace/method-style'
import type { RequestTab } from '@/stores/tab-store'

export type CloseKind = 'one' | 'others' | 'right' | 'all'

interface TabBarProps {
  tabs: RequestTab[]
  activeTabId: string | null
  shortcutPrefix: string
  onActivate: (tabId: string) => void
  onPin: (tabId: string) => void
  onClose: (kind: CloseKind, tabId: string) => void
  onDuplicate: (tabId: string) => void
  onNew: () => void
  onReorder: (fromId: string, toId: string) => void
}

interface SortableTabProps {
  tab: RequestTab
  active: boolean
  onActivate: () => void
  onPin: () => void
  onClose: () => void
  onContextMenu: (x: number, y: number) => void
  onMoveFocus: (step: number) => void
}

const SortableTab = ({
  tab,
  active,
  onActivate,
  onPin,
  onClose,
  onContextMenu,
  onMoveFocus
}: SortableTabProps) => {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: tab.id })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      role="tab"
      data-tab-id={tab.id}
      aria-selected={active}
      tabIndex={active ? 0 : -1}
      title={tab.title}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={onActivate}
      onDoubleClick={onPin}
      onMouseDown={(event) => {
        if (event.button === 1) event.preventDefault()
      }}
      onAuxClick={(event) => {
        if (event.button !== 1) return
        event.preventDefault()
        onClose()
      }}
      onContextMenu={(event) => {
        event.preventDefault()
        onActivate()
        onContextMenu(event.clientX, event.clientY)
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowRight') onMoveFocus(1)
        if (event.key === 'ArrowLeft') onMoveFocus(-1)
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onActivate()
        }
        if (event.key === 'Delete') onClose()
      }}
      className={cn(
        'group relative flex h-9 max-w-56 min-w-28 shrink-0 cursor-pointer items-center gap-2 border-r border-border pr-1 pl-3 text-xs outline-none select-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset',
        active
          ? 'bg-background text-foreground after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary'
          : 'bg-muted/30 text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        isDragging && 'z-10 opacity-80 shadow-lg'
      )}
    >
      <span className={cn('shrink-0 font-mono text-[10px] font-bold', METHOD_COLORS[tab.method])}>
        {METHOD_SHORT[tab.method]}
      </span>
      <span
        className={cn(
          'min-w-0 flex-1 truncate',
          tab.isPreview && 'italic',
          tab.missing && 'text-destructive line-through'
        )}
      >
        {tab.title}
        {tab.isDirty && <span className="sr-only"> (belum disimpan)</span>}
      </span>
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Tutup ${tab.title}`}
        title="Tutup"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation()
          onClose()
        }}
        className={cn(
          'group/close flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground',
          !tab.isDirty && !active && 'opacity-0 group-hover:opacity-100'
        )}
      >
        {tab.isDirty ? (
          <>
            <span
              aria-hidden
              className="size-2 rounded-full bg-foreground group-hover/close:hidden"
            />
            <X aria-hidden className="hidden size-3 group-hover/close:block" />
          </>
        ) : (
          <X aria-hidden className="size-3" />
        )}
      </button>
    </div>
  )
}

export const TabBar = ({
  tabs,
  activeTabId,
  shortcutPrefix,
  onActivate,
  onPin,
  onClose,
  onDuplicate,
  onNew,
  onReorder
}: TabBarProps) => {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [overflowing, setOverflowing] = useState(false)
  const [contextMenu, setContextMenu] = useState<{ anchor: MenuAnchor; tabId: string } | null>(null)
  const [listAnchor, setListAnchor] = useState<MenuAnchor | null>(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))

  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    const observer = new ResizeObserver(() =>
      setOverflowing(element.scrollWidth > element.clientWidth + 1)
    )
    observer.observe(element)
    for (const child of element.children) observer.observe(child)
    return () => observer.disconnect()
  }, [tabs.length])

  useEffect(() => {
    if (!activeTabId) return
    scrollRef.current
      ?.querySelector(`[data-tab-id="${activeTabId}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activeTabId])

  const moveFocus = (tabId: string, step: number) => {
    const index = tabs.findIndex((tab) => tab.id === tabId)
    const next = tabs[(index + step + tabs.length) % tabs.length]
    if (!next) return
    onActivate(next.id)
    scrollRef.current?.querySelector<HTMLElement>(`[data-tab-id="${next.id}"]`)?.focus()
  }

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onReorder(String(active.id), String(over.id))
  }

  const closeContextMenu = useCallback(() => setContextMenu(null), [])
  const closeList = useCallback(() => setListAnchor(null), [])

  const contextTabIndex = contextMenu ? tabs.findIndex((tab) => tab.id === contextMenu.tabId) : -1
  const contextTab = tabs[contextTabIndex]

  const contextItems: MenuItem[] = contextTab
    ? [
        {
          id: 'close',
          label: 'Tutup',
          shortcut: `${shortcutPrefix}W`,
          onSelect: () => onClose('one', contextTab.id)
        },
        {
          id: 'others',
          label: 'Tutup tab lain',
          disabled: tabs.length < 2,
          onSelect: () => onClose('others', contextTab.id)
        },
        {
          id: 'right',
          label: 'Tutup tab di kanan',
          disabled: contextTabIndex === tabs.length - 1,
          onSelect: () => onClose('right', contextTab.id)
        },
        { id: 'all', label: 'Tutup semua', onSelect: () => onClose('all', contextTab.id) },
        {
          id: 'duplicate',
          label: 'Duplikat',
          separatorBefore: true,
          disabled: !contextTab.draft,
          onSelect: () => onDuplicate(contextTab.id)
        }
      ]
    : []

  const listItems: MenuItem[] = tabs.map((tab) => ({
    id: tab.id,
    onSelect: () => onActivate(tab.id),
    label: (
      <>
        <span
          className={cn('w-9 shrink-0 font-mono text-[10px] font-bold', METHOD_COLORS[tab.method])}
        >
          {METHOD_SHORT[tab.method]}
        </span>
        <span
          className={cn(
            'truncate',
            tab.isPreview && 'italic',
            tab.id === activeTabId && 'font-semibold'
          )}
        >
          {tab.title}
        </span>
        {tab.isDirty && (
          <>
            <span aria-hidden className="ml-auto size-2 shrink-0 rounded-full bg-foreground" />
            <span className="sr-only">(belum disimpan)</span>
          </>
        )}
      </>
    )
  }))

  return (
    <div className="flex h-9 shrink-0 items-stretch border-b border-border bg-muted/20">
      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <SortableContext items={tabs.map((tab) => tab.id)} strategy={horizontalListSortingStrategy}>
          <div
            ref={scrollRef}
            role="tablist"
            aria-label="Request yang terbuka"
            onWheel={(event) => {
              if (scrollRef.current && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
                scrollRef.current.scrollLeft += event.deltaY
              }
            }}
            className="flex min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:thin]"
          >
            {tabs.map((tab) => (
              <SortableTab
                key={tab.id}
                tab={tab}
                active={tab.id === activeTabId}
                onActivate={() => onActivate(tab.id)}
                onPin={() => onPin(tab.id)}
                onClose={() => onClose('one', tab.id)}
                onContextMenu={(x, y) => setContextMenu({ anchor: { x, y }, tabId: tab.id })}
                onMoveFocus={(step) => moveFocus(tab.id, step)}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {overflowing && (
        <button
          type="button"
          aria-label="Daftar semua tab"
          title="Daftar semua tab"
          aria-haspopup="menu"
          aria-expanded={!!listAnchor}
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            setListAnchor(listAnchor ? null : { x: rect.right, y: rect.bottom + 4, align: 'end' })
          }}
          className="flex w-9 shrink-0 cursor-pointer items-center justify-center border-l border-border text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronDown className="size-4" aria-hidden />
        </button>
      )}
      <button
        type="button"
        aria-label="Request baru"
        title={`Request baru (${shortcutPrefix}T)`}
        onClick={onNew}
        className="flex w-9 shrink-0 cursor-pointer items-center justify-center border-l border-border text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Plus className="size-4" aria-hidden />
      </button>
      <Menu
        anchor={contextMenu?.anchor ?? null}
        items={contextItems}
        onClose={closeContextMenu}
        label="Aksi tab"
      />
      <Menu anchor={listAnchor} items={listItems} onClose={closeList} label="Semua tab" />
    </div>
  )
}
