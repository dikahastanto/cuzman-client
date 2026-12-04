import type { ComponentProps } from 'react'
import * as ContextMenuPrimitive from '@radix-ui/react-context-menu'
import { cn } from '@/lib/utils'

export const menuContentClass =
  'z-50 min-w-52 overflow-hidden rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-xl'

export const menuItemClass =
  'flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground'

export const ContextMenu = ContextMenuPrimitive.Root

export const ContextMenuTrigger = ContextMenuPrimitive.Trigger

export const ContextMenuContent = ({
  className,
  ...props
}: ComponentProps<typeof ContextMenuPrimitive.Content>) => (
  <ContextMenuPrimitive.Portal>
    <ContextMenuPrimitive.Content className={cn(menuContentClass, className)} {...props} />
  </ContextMenuPrimitive.Portal>
)

export const ContextMenuItem = ({
  className,
  ...props
}: ComponentProps<typeof ContextMenuPrimitive.Item>) => (
  <ContextMenuPrimitive.Item className={cn(menuItemClass, className)} {...props} />
)

export const ContextMenuSeparator = ({
  className,
  ...props
}: ComponentProps<typeof ContextMenuPrimitive.Separator>) => (
  <ContextMenuPrimitive.Separator className={cn('my-1 h-px bg-border', className)} {...props} />
)

export const MenuShortcut = ({ className, ...props }: ComponentProps<'span'>) => (
  <span className={cn('ml-auto pl-4 text-xs text-muted-foreground', className)} {...props} />
)
