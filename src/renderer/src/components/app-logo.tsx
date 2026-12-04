import iconUrl from '@/assets/cuzman-icon.svg'
import iconSmallUrl from '@/assets/cuzman-icon-small.svg'
import { cn } from '@/lib/utils'

interface AppLogoProps {
  size?: 'sm' | 'lg'
  showName?: boolean
  className?: string
}

export const AppLogo = ({ size = 'sm', showName = true, className }: AppLogoProps) => (
  <span className={cn('inline-flex items-center', size === 'lg' ? 'gap-3' : 'gap-2', className)}>
    <img
      src={size === 'lg' ? iconUrl : iconSmallUrl}
      alt={showName ? '' : 'Cuzman'}
      className={size === 'lg' ? 'size-12' : 'size-6'}
      draggable={false}
    />
    {showName && (
      <span
        className={cn(
          'font-bold tracking-tight text-foreground',
          size === 'lg' ? 'text-3xl' : 'text-base'
        )}
      >
        Cuzman
      </span>
    )}
  </span>
)
