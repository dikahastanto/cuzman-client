import { useEffect, useRef, useState } from 'react'
import { Check, Copy, WrapText } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ViewMode } from './use-response-view'

interface ResponseToolbarProps {
  mode: ViewMode
  onModeChange: (mode: ViewMode) => void
  wrap: boolean
  onWrapChange: (wrap: boolean) => void
  copyText: string
}

const MODES: { value: ViewMode; label: string }[] = [
  { value: 'pretty', label: 'Pretty' },
  { value: 'raw', label: 'Raw' }
]

const COPIED_DURATION = 1500

const iconButton =
  'flex size-7 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring/50'

export const ResponseToolbar = ({
  mode,
  onModeChange,
  wrap,
  onWrapChange,
  copyText
}: ResponseToolbarProps) => {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const handleCopy = async () => {
    await navigator.clipboard.writeText(copyText)
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), COPIED_DURATION)
  }

  const wrapLabel = wrap ? 'Matikan word wrap' : 'Aktifkan word wrap'
  const copyLabel = copied ? 'Tersalin' : 'Salin response'

  return (
    <div className="flex items-center gap-1">
      <div
        role="radiogroup"
        aria-label="Mode tampilan response"
        className="flex h-7 items-center rounded-md border border-border bg-muted/40 p-0.5"
      >
        {MODES.map((item) => (
          <button
            key={item.value}
            type="button"
            role="radio"
            aria-checked={mode === item.value}
            onClick={() => onModeChange(item.value)}
            className={cn(
              'h-full cursor-pointer rounded-sm px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring/50',
              mode === item.value
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onWrapChange(!wrap)}
        aria-pressed={wrap}
        aria-label={wrapLabel}
        title={wrapLabel}
        className={cn(iconButton, wrap && 'bg-muted text-foreground')}
      >
        <WrapText className="size-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copyLabel}
        title={copyLabel}
        className={cn(iconButton, copied && 'text-method-get hover:text-method-get')}
      >
        {copied ? (
          <Check className="size-3.5" aria-hidden />
        ) : (
          <Copy className="size-3.5" aria-hidden />
        )}
      </button>
      <span role="status" className="sr-only">
        {copied ? 'Response tersalin' : ''}
      </span>
    </div>
  )
}
