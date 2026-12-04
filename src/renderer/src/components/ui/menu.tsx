import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

export interface MenuItem {
  id: string
  label: ReactNode
  onSelect: () => void
  disabled?: boolean
  shortcut?: string
  separatorBefore?: boolean
}

export interface MenuAnchor {
  x: number
  y: number
  align?: 'start' | 'end'
}

interface MenuProps {
  anchor: MenuAnchor | null
  items: MenuItem[]
  onClose: () => void
  label: string
}

const VIEWPORT_MARGIN = 8

const focusableItems = (menu: HTMLElement) => [
  ...menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
]

export const Menu = ({ anchor, items, onClose, label }: MenuProps) => {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const menu = ref.current
    if (!menu || !anchor) return
    const { width, height } = menu.getBoundingClientRect()
    const preferredLeft = anchor.align === 'end' ? anchor.x - width : anchor.x
    const left = Math.min(
      Math.max(VIEWPORT_MARGIN, preferredLeft),
      window.innerWidth - width - VIEWPORT_MARGIN
    )
    const top = Math.min(anchor.y, window.innerHeight - height - VIEWPORT_MARGIN)
    menu.style.left = `${left}px`
    menu.style.top = `${Math.max(VIEWPORT_MARGIN, top)}px`
    focusableItems(menu)[0]?.focus()
  }, [anchor])

  useEffect(() => {
    if (!anchor) return
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) onClose()
    }
    const onBlur = () => onClose()
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('blur', onBlur)
    window.addEventListener('resize', onBlur)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('resize', onBlur)
    }
  }, [anchor, onClose])

  if (!anchor) return null

  const moveFocus = (step: number) => {
    const menu = ref.current
    if (!menu) return
    const buttons = focusableItems(menu)
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[(index + step + buttons.length) % buttons.length]?.focus()
  }

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === 'Escape' || event.key === 'Tab') {
          event.preventDefault()
          onClose()
        } else if (event.key === 'ArrowDown') {
          event.preventDefault()
          moveFocus(1)
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          moveFocus(-1)
        }
      }}
      onContextMenu={(event) => event.preventDefault()}
      className="fixed z-50 flex max-h-[60vh] min-w-52 flex-col overflow-y-auto rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-xl"
      style={{ left: anchor.x, top: anchor.y }}
    >
      {items.map((item) => (
        <div key={item.id} className="contents">
          {item.separatorBefore && <div role="separator" className="my-1 h-px bg-border" />}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              onClose()
              item.onSelect()
            }}
            className={cn(
              'flex h-8 w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left outline-none',
              'hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground',
              'disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-popover-foreground'
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-2">{item.label}</span>
            {item.shortcut && (
              <span className="text-xs text-muted-foreground">{item.shortcut}</span>
            )}
          </button>
        </div>
      ))}
    </div>,
    document.body
  )
}
