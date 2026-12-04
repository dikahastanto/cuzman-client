import { GripVertical } from 'lucide-react'
import {
  Group,
  Panel,
  Separator,
  type GroupProps,
  type PanelProps,
  type SeparatorProps
} from 'react-resizable-panels'
import { cn } from '@/lib/utils'

const RESIZE_TARGET = { coarse: 20, fine: 10 }

export const ResizablePanelGroup = ({ className, ...props }: GroupProps) => (
  <Group
    resizeTargetMinimumSize={RESIZE_TARGET}
    className={cn('h-full w-full', className)}
    {...props}
  />
)

export const ResizablePanel = (props: PanelProps) => <Panel {...props} />

type ResizableHandleProps = SeparatorProps & { withHandle?: boolean }

export const ResizableHandle = ({ withHandle, className, ...props }: ResizableHandleProps) => (
  <Separator
    className={cn(
      'group/handle relative flex items-center justify-center bg-border transition-colors outline-none focus-visible:bg-primary data-[separator=active]:bg-primary data-[separator=hover]:bg-primary aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:cursor-row-resize aria-[orientation=vertical]:w-px aria-[orientation=vertical]:cursor-col-resize',
      className
    )}
    {...props}
  >
    {withHandle && (
      <div className="z-10 flex h-6 w-3 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground transition-colors group-data-[separator=active]/handle:border-primary group-data-[separator=active]/handle:text-primary group-data-[separator=hover]/handle:border-primary group-data-[separator=hover]/handle:text-primary group-aria-[orientation=horizontal]/handle:rotate-90">
        <GripVertical className="size-2.5" aria-hidden />
      </div>
    )}
  </Separator>
)
