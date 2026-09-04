import { useState } from 'react';
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { z } from 'zod';
import { useAuth } from '@/lib/auth-context';
import { Loader2, Mail, Lock, ArrowRight, Check } from 'lucide-react';

const signInSearchSchema = z.object({
  redirect: z.string().optional(),
});

function SignInPage() {
  const { signIn, resetPassword } = useAuth();
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showReset, setShowReset] = useState(false);
  const [resetStatus, setResetStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await signIn(email, password);
    if (error) {
      setError(error);
      setLoading(false);
    } else {
      navigate({ to: redirect === 'checkout' ? '/checkout' : redirect === 'wishlist' ? '/wishlist' : '/account' });
    }
  }

  async function handleReset() {
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    setResetStatus('loading');
    const { error } = await resetPassword(email.trim());
    if (error) {
      setResetStatus('error');
    } else {
      setResetStatus('success');
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-playfair text-3xl font-bold">Welcome back</h1>
          <p className="text-sm text-muted-foreground">Sign in to your account to continue.</p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-lg px-4 py-3">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Email</label>
            <div className="relative">
              <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Password</label>
              <button
                type="button"
                onClick={() => setShowReset((v) => !v)}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>

          {showReset && (
            <div className="bg-secondary rounded-lg p-4 space-y-3">
              <p className="text-xs text-muted-foreground">
                Enter your email above and click below to receive a password reset link.
              </p>
              {resetStatus === 'success' ? (
                <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                  <Check size={14} /> Reset link sent to your email.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={resetStatus === 'loading'}
                  className="flex items-center justify-center gap-2 w-full px-4 py-2 text-xs font-semibold bg-foreground text-background rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
                >
                  {resetStatus === 'loading' ? <Loader2 size={13} className="animate-spin" /> : 'Send Reset Link'}
                </button>
              )}
              {resetStatus === 'error' && (
                <p className="text-xs text-red-600 dark:text-red-400">Failed to send reset link. Please try again.</p>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-foreground text-background font-semibold text-sm py-3 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <>Sign In <ArrowRight size={14} /></>}
          </button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link to="/signup" className="font-medium text-foreground underline underline-offset-4 hover:opacity-70">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/signin')({
  validateSearch: signInSearchSchema,
  component: SignInPage,
});
