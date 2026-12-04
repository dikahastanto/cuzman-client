import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useSessionStore } from '@/stores/session-store'
import { AppLogo } from '@/components/app-logo'
import { login } from '@/api/auth'
import { startSession } from './session'
import { CHANGE_PASSWORD_PATH } from './require-auth'

export const LoginPage = () => {
  const navigate = useNavigate()
  const notice = useSessionStore((state) => state.notice)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-8 bg-muted/40 p-6">
      <AppLogo size="lg" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Masuk</CardTitle>
          <CardDescription>Gunakan akun kantor Anda untuk melanjutkan</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-col gap-4"
            onSubmit={async (event) => {
              event.preventDefault()
              setError(null)
              setLoading(true)
              try {
                const { user, token } = await login(email, password)
                await startSession(user, token)
                navigate(user.mustChangePassword ? CHANGE_PASSWORD_PATH : '/projects', {
                  replace: true
                })
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err))
              } finally {
                setLoading(false)
              }
            }}
          >
            {notice && !error && (
              <p
                role="status"
                className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
              >
                {notice}
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoFocus
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Memproses...' : 'Masuk'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
