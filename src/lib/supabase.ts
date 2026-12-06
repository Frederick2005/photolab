import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/**
 * Supabase client for the browser. It is used for sign-in only (Supabase Auth); the site's data
 * goes through our own `/api/*` routes, never straight to the database. The publishable key is
 * designed to be public. Only constructed in the browser.
 */
export const supabase: SupabaseClient | null =
  typeof window !== 'undefined' && url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
      })
    : null

/** Current access token for calling our API. supabase-js refreshes it automatically when it is about to expire. */
export async function getAccessToken(): Promise<string | null> {
  if (!supabase) return null
  try {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token ?? null
  } catch {
    return null
  }
}

/** Kept so existing callers keep working: supabase-js manages its own session cache. */
export function clearTokenCache() {}
