import { useState } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { Link } from '@tanstack/react-router';
import { useAuth } from '@/lib/auth-context';
import { Loader2, Mail, Lock, ArrowRight, Check } from 'lucide-react';

function SignUpPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<'signed-in' | 'confirm-email' | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    setError('');
    const { error, needsConfirmation } = await signUp(email, password);
    if (error) {
      setError(error);
      setLoading(false);
    } else if (needsConfirmation) {
      // Supabase emailed a confirmation link; there is no session until it is opened.
      setSuccess('confirm-email');
    } else {
      setSuccess('signed-in');
      setTimeout(() => navigate({ to: '/account' }), 1500);
    }
  }

  if (success) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
        <div className="text-center space-y-4 max-w-sm">
          <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
            <Check size={24} className="text-green-600 dark:text-green-400" />
          </div>
          {success === 'confirm-email' ? (
            <>
              <h1 className="font-playfair text-2xl font-bold">Check your email</h1>
              <p className="text-sm text-muted-foreground">
                We sent a confirmation link to <span className="font-medium text-foreground">{email}</span>. Open it to
                activate your account, then{' '}
                <Link to="/signin" className="font-medium text-foreground underline underline-offset-4">sign in</Link>.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-playfair text-2xl font-bold">Account created!</h1>
              <p className="text-sm text-muted-foreground">Redirecting you to your dashboard…</p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-playfair text-3xl font-bold">Create your account</h1>
          <p className="text-sm text-muted-foreground">Join Oscar&apos;s PhotoHub to purchase and download photography.</p>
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
            <label className="text-sm font-medium">Password</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                placeholder="At least 8 characters"
                className="w-full pl-9 pr-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center gap-2 bg-foreground text-background font-semibold text-sm py-3 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <>Create Account <ArrowRight size={14} /></>}
          </button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link to="/signin" className="font-medium text-foreground underline underline-offset-4 hover:opacity-70">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/signup')({
  component: SignUpPage,
});
