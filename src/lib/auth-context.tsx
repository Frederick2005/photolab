import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { authClient, clearTokenCache } from '@/lib/neon-auth'
import { api } from '@/lib/api'

export type AuthUser = { id: string; email: string; name?: string | null }

type AuthContextType = {
  user: AuthUser | null
  loading: boolean
  isAdmin: boolean
  adminLoading: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signUp: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<{ error: string | null }>
}

const AuthContext = createContext<AuthContextType | null>(null)

const NOT_CONFIGURED = 'Sign-in is not available right now. Please try again later.'

function toUser(raw: any): AuthUser | null {
  const u = raw?.user ?? raw
  return u?.id && u?.email ? { id: u.id, email: u.email, name: u.name ?? null } : null
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [adminLoading, setAdminLoading] = useState(true)

  const refreshSession = useCallback(async () => {
    if (!authClient) {
      setLoading(false)
      return
    }
    try {
      const res: any = await authClient.getSession()
      setUser(toUser(res?.data))
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshSession()
  }, [refreshSession])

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
  }, [user])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!authClient) return { error: NOT_CONFIGURED }
    try {
      const res: any = await authClient.signIn.email({ email, password })
      if (res?.error) return { error: res.error.message ?? 'Sign-in failed.' }
      clearTokenCache()
      await refreshSession()
      return { error: null }
    } catch (e: any) {
      return { error: e?.message ?? 'Sign-in failed.' }
    }
  }, [refreshSession])

  const signUp = useCallback(async (email: string, password: string) => {
    if (!authClient) return { error: NOT_CONFIGURED }
    try {
      const res: any = await authClient.signUp.email({ email, password, name: email.split('@')[0] })
      if (res?.error) return { error: res.error.message ?? 'Sign-up failed.' }
      clearTokenCache()
      await refreshSession()
      return { error: null }
    } catch (e: any) {
      return { error: e?.message ?? 'Sign-up failed.' }
    }
  }, [refreshSession])

  const signOut = useCallback(async () => {
    try {
      await authClient?.signOut()
    } catch {}
    clearTokenCache()
    setUser(null)
    setIsAdmin(false)
  }, [])

  const resetPassword = useCallback(async (email: string) => {
    if (!authClient) return { error: NOT_CONFIGURED }
    try {
      const res: any = await (authClient as any).requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/signin?reset=true`,
      })
      return { error: res?.error?.message ?? null }
    } catch (e: any) {
      return { error: e?.message ?? 'Could not send reset link.' }
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin, adminLoading, signIn, signUp, signOut, resetPassword }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
