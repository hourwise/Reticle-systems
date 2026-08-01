import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import VerifyEmailNotice from '@/components/VerifyEmailNotice'

interface AuthGuardProps {
  children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const { user, emailVerified, loading } = useAuthStore()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="hal-text tracking-widest text-muted-foreground animate-pulse">
          LOADING...
        </p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />
  }

  // Email confirmation is required before protected pages can be used.
  // If the Supabase project has email confirmation disabled, email_confirmed_at
  // is populated on sign-up and this branch is never taken.
  if (!emailVerified) {
    return <VerifyEmailNotice />
  }

  return <>{children}</>
}
