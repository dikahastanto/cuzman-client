import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { AppLogo } from '@/components/app-logo'
import { endSession } from '@/features/auth/session'
import { ChangePasswordForm } from './change-password-form'

export const ChangePasswordPage = () => {
  const navigate = useNavigate()

  return (
    <div className="flex h-screen flex-col items-center justify-center gap-8 bg-muted/40 p-6">
      <AppLogo size="lg" />
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Ganti password</CardTitle>
          <CardDescription>
            Demi keamanan, ganti password sementara Anda sebelum memakai aplikasi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm onDone={() => navigate('/projects', { replace: true })} />
        </CardContent>
      </Card>
      <Button
        variant="ghost"
        onClick={() => endSession().then(() => navigate('/login', { replace: true }))}
      >
        Logout
      </Button>
    </div>
  )
}
