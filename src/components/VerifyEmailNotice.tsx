import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

interface VerifyEmailNoticeProps {
  /** Email address the verification link was sent to. Defaults to the signed-in user's email. */
  email?: string;
  /** When true, navigate to the dashboard once verification is detected. */
  redirectAfterVerify?: boolean;
}

/**
 * Shown when a signed-up user has not yet confirmed their email address.
 * Used both on the auth page (after sign-up) and inside AuthGuard (for
 * sessions whose email is still unconfirmed).
 */
export default function VerifyEmailNotice({
  email,
  redirectAfterVerify = false,
}: VerifyEmailNoticeProps) {
  const navigate = useNavigate();
  const { user, emailVerified, resendVerification, refreshSession } = useAuthStore();
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const targetEmail = email ?? user?.email ?? '';

  const handleResend = async () => {
    if (!targetEmail) return;
    setResending(true);
    setMessage(null);
    try {
      await resendVerification(targetEmail);
      setMessage('Verification email sent. Please check your inbox and spam folder.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to resend verification email.');
    } finally {
      setResending(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    setMessage(null);
    try {
      await refreshSession();
      if (emailVerified) {
        if (redirectAfterVerify) navigate('/dashboard');
        return;
      }
      // No verified session found — the user likely needs to complete the
      // verification link (which logs them in) or sign in again.
      setMessage('Verification not detected yet. Click the link in the email, then sign in below.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not check verification status.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4">
      <div className="max-w-md w-full space-y-6 text-center">
        <h1 className="text-3xl font-bold hal-text tracking-widest">CHECK YOUR EMAIL.</h1>

        <p className="text-sm text-muted-foreground leading-relaxed">
          We sent a verification link to{' '}
          <span className="text-foreground">{targetEmail || 'your email address'}</span>. Click the
          link to verify your account, then return here to continue.
        </p>

        <div className="space-y-3 pt-2">
          <button
            onClick={handleCheck}
            disabled={checking}
            className="hal-button w-full disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {checking ? '[ CHECKING... ]' : "[ I'VE VERIFIED — CONTINUE ]"}
          </button>

          <button
            onClick={handleResend}
            disabled={resending}
            className="hal-button w-full disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {resending ? '[ SENDING... ]' : '[ RESEND VERIFICATION EMAIL ]'}
          </button>

          <Link
            to="/auth"
            className="block text-xs text-muted-foreground hover:text-foreground transition-colors tracking-wider pt-2"
          >
            SIGN IN INSTEAD
          </Link>
        </div>

        {message && (
          <p className="text-xs text-muted-foreground border border-border p-3">{message}</p>
        )}
      </div>
    </div>
  );
}
