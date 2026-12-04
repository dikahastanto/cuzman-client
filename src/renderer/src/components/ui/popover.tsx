import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/lib/utils'

interface PopoverProps {
  open: boolean
  onClose: () => void
  anchorRef: RefObject<HTMLElement | null>
  label: string
  children: ReactNode
  className?: string
}

const OFFSET = 6
const VIEWPORT_MARGIN = 8

export const Popover = ({ open, onClose, anchorRef, label, children, className }: PopoverProps) => {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const popover = ref.current
    const anchor = anchorRef.current
    if (!open || !popover || !anchor) return
    const rect = anchor.getBoundingClientRect()
    const { width } = popover.getBoundingClientRect()
    const left = Math.min(
      Math.max(VIEWPORT_MARGIN, rect.left),
      window.innerWidth - width - VIEWPORT_MARGIN
    )
    popover.style.left = `${left}px`
    popover.style.top = `${rect.bottom + OFFSET}px`
    popover.querySelector<HTMLElement>('select, input, [contenteditable="true"], button')?.focus()
  }, [open, anchorRef])

  useEffect(() => {
    if (!open) return
    const anchor = anchorRef.current
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (ref.current?.contains(target) || anchor?.contains(target)) return
      if (target instanceof Element && target.closest('dialog[open], .cm-tooltip')) return
      onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.target instanceof Element && event.target.closest('dialog[open]')) return
      onClose()
      anchor?.focus()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose, anchorRef])

  if (!open) return null

  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-label={label}
      className={cn(
        'fixed z-40 max-h-[80vh] overflow-y-auto rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-xl',
        className
      )}
    >
      {children}
    </div>,
    document.body
  )
}
