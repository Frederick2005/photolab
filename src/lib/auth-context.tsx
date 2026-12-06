import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { api } from '@/lib/api'

export type AuthUser = { id: string; email: string; name?: string | null }

type AuthResult = { error: string | null }

type AuthContextType = {
  user: AuthUser | null
  loading: boolean
  isAdmin: boolean
  adminLoading: boolean
  /** True when the visitor arrived from a password-reset email and may choose a new password. */
  recovering: boolean
  signIn: (email: string, password: string) => Promise<AuthResult>
  /** `needsConfirmation` is true when Supabase sent a confirmation email and no session exists yet. */
  signUp: (email: string, password: string) => Promise<AuthResult & { needsConfirmation?: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<AuthResult>
  updatePassword: (password: string) => Promise<AuthResult>
}

const AuthContext = createContext<AuthContextType | null>(null)

const NOT_CONFIGURED = 'Sign-in is not available right now. Please try again later.'

function toUser(raw: any): AuthUser | null {
  return raw?.id && raw?.email ? { id: raw.id, email: raw.email, name: raw.user_metadata?.name ?? null } : null
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [adminLoading, setAdminLoading] = useState(true)
  const [recovering, setRecovering] = useState(false)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    // The listener fires once with the stored session, then on every sign-in / sign-out / refresh.
    // Keep it free of other Supabase calls (they can deadlock inside the callback): state updates only.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(toUser(session?.user))
      setLoading(false)
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      if (event === 'SIGNED_OUT') setRecovering(false)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Admin flag comes from the server (which reads the role from the database); the API re-checks on every admin call.
  useEffect(() => {
    if (!user) {
      setIsAdmin(false)
      setAdminLoading(false)
      return
    }
    let cancelled = false
    setAdminLoading(true)
    api<{ user: { isAdmin: boolean } | null }>('/api/me', { auth: true })
      .then((r) => !cancelled && setIsAdmin(Boolean(r.user?.isAdmin)))
      .catch(() => !cancelled && setIsAdmin(false))
      .finally(() => !cancelled && setAdminLoading(false))
    return () => {
      cancelled = true
    }
  }, [user?.id])

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) return { error: NOT_CONFIGURED }
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return { error: error ? error.message || 'Sign-in failed.' : null }
    } catch (e: any) {
      return { error: e?.message ?? 'Sign-in failed.' }
    }
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: NOT_CONFIGURED }
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name: email.split('@')[0] }, emailRedirectTo: `${window.location.origin}/signin` },
      })
      if (error) return { error: error.message || 'Sign-up failed.' }
      return { error: null, needsConfirmation: !data.session }
    } catch (e: any) {
      return { error: e?.message ?? 'Sign-up failed.' }
    }
  }, [])

  const signOut = useCallback(async () => {
    try {
      await supabase?.auth.signOut()
    } catch {}
    setUser(null)
    setIsAdmin(false)
  }, [])

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) return { error: NOT_CONFIGURED }
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      return { error: error?.message ?? null }
    } catch (e: any) {
      return { error: e?.message ?? 'Could not send reset link.' }
    }
  }, [])

  const updatePassword = useCallback(async (password: string): Promise<AuthResult> => {
    if (!supabase) return { error: NOT_CONFIGURED }
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (!error) setRecovering(false)
      return { error: error?.message ?? null }
    } catch (e: any) {
      return { error: e?.message ?? 'Could not update your password.' }
    }
  }, [])

  return (
    <AuthContext.Provider
      value={{ user, loading, isAdmin, adminLoading, recovering, signIn, signUp, signOut, resetPassword, updatePassword }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
