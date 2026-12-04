import { useState, type ComponentProps } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'

type PasswordInputProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: string
  invalid?: boolean
}

export const PasswordInput = ({ label, invalid, className, ...props }: PasswordInputProps) => {
  const [visible, setVisible] = useState(false)
  const toggleLabel = visible
    ? `Sembunyikan ${label.toLowerCase()}`
    : `Tampilkan ${label.toLowerCase()}`

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        aria-invalid={invalid}
        className={cn(
          'flex h-9 w-full rounded-md border bg-background py-1 pr-10 pl-3 text-sm placeholder:text-muted-foreground focus-visible:outline-2 disabled:opacity-50',
          invalid ? 'border-destructive' : 'border-input',
          className
        )}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((value) => !value)}
        aria-label={toggleLabel}
        aria-pressed={visible}
        title={toggleLabel}
        className="absolute top-1/2 right-1 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {visible ? (
          <EyeOff className="size-4" aria-hidden />
        ) : (
          <Eye className="size-4" aria-hidden />
        )}
      </button>
    </div>
  )
}
