import { useCallback, useEffect, useState } from 'react'
import { RouterProvider } from 'react-router/dom'
import { WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppLogo } from '@/components/app-logo'
import { router } from '@/router'
import { lastPath, rememberPath } from '@/features/auth/session'
import { restoreSession, type RestoreResult } from '@/features/auth/restore-session'

type BootState =
  { status: 'loading' } | { status: 'ready' } | { status: 'unreachable'; message: string }

const settle = async (result: RestoreResult): Promise<BootState> => {
  if (result.status === 'unreachable') return result
  await router.navigate(result.status === 'authenticated' ? lastPath() : '/login', {
    replace: true
  })
  return { status: 'ready' }
}

const SplashScreen = () => (
  <div
    role="status"
    aria-label="Memuat Cuzman"
    className="flex h-screen items-center justify-center bg-background"
  >
    <AppLogo size="lg" className="animate-pulse motion-reduce:animate-none" />
  </div>
)

const UnreachableScreen = ({
  message,
  onRetry,
  onRelogin
}: {
  message: string
  onRetry: () => void
  onRelogin: () => void
}) => (
  <div className="flex h-screen flex-col items-center justify-center gap-6 bg-background p-6 text-center">
    <AppLogo size="lg" />
    <div role="alert" className="flex max-w-sm flex-col items-center gap-2">
      <WifiOff className="size-6 text-muted-foreground" aria-hidden />
      <p className="text-base font-semibold">Tidak bisa terhubung ke server</p>
      <p className="text-sm text-muted-foreground">
        {message}. Sesi Anda tetap tersimpan, coba lagi setelah server bisa dihubungi.
      </p>
    </div>
    <div className="flex gap-2">
      <Button variant="ghost" onClick={onRelogin}>
        Masuk ulang
      </Button>
      <Button autoFocus onClick={onRetry}>
        Coba lagi
      </Button>
    </div>
  </div>
)

export const App = () => {
  const [boot, setBoot] = useState<BootState>({ status: 'loading' })

  const runBoot = useCallback(() => {
    restoreSession()
      .then(settle)
      .then(setBoot)
      .catch((error: unknown) =>
        setBoot({
          status: 'unreachable',
          message: error instanceof Error ? error.message : String(error)
        })
      )
  }, [])

  useEffect(() => {
    runBoot()
  }, [runBoot])

  useEffect(
    () =>
      router.subscribe((state) =>
        rememberPath(`${state.location.pathname}${state.location.search}`)
      ),
    []
  )

  if (boot.status === 'loading') return <SplashScreen />

  if (boot.status === 'unreachable') {
    return (
      <UnreachableScreen
        message={boot.message}
        onRetry={() => {
          setBoot({ status: 'loading' })
          runBoot()
        }}
        onRelogin={() => {
          window.api
            .clearToken()
            .then(() => router.navigate('/login', { replace: true }))
            .then(() => setBoot({ status: 'ready' }))
        }}
      />
    )
  }

  return <RouterProvider router={router} />
}
