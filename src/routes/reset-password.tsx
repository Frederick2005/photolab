import { useState } from 'react';
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useAuth } from '@/lib/auth-context';
import { Loader2, Lock, Check } from 'lucide-react';

function ResetPasswordPage() {
  const { user, loading, recovering, updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Password must be at least 8 characters.');
    if (password !== confirm) return setError('The two passwords do not match.');
    setSaving(true);
    setError('');
    const { error } = await updatePassword(password);
    setSaving(false);
    if (error) return setError(error);
    setDone(true);
    setTimeout(() => navigate({ to: '/account' }), 1500);
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Opening the emailed link signs the visitor in with a short-lived recovery session.
  if (!user && !recovering) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
        <div className="text-center space-y-3 max-w-sm">
          <h1 className="font-playfair text-2xl font-bold">This link has expired</h1>
          <p className="text-sm text-muted-foreground">
            Password reset links work once, in the same browser you requested them from. Request a new one from the sign-in page.
          </p>
          <Link to="/signin" className="inline-block text-sm font-medium underline underline-offset-4">Back to sign in</Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
            <Check size={24} className="text-green-600 dark:text-green-400" />
          </div>
          <h1 className="font-playfair text-2xl font-bold">Password updated</h1>
          <p className="text-sm text-muted-foreground">Redirecting you to your account…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="font-playfair text-3xl font-bold">Choose a new password</h1>
          <p className="text-sm text-muted-foreground">Use at least 8 characters.</p>
        </div>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-lg px-4 py-3">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {[
            { label: 'New password', value: password, set: setPassword },
            { label: 'Confirm password', value: confirm, set: setConfirm },
          ].map(({ label, value, set }) => (
            <div key={label} className="space-y-1.5">
              <label className="text-sm font-medium">{label}</label>
              <div className="relative">
                <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="password"
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="w-full pl-9 pr-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
          ))}
          <button
            type="submit"
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 bg-foreground text-background font-semibold text-sm py-3 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/reset-password')({
  component: ResetPasswordPage,
});
