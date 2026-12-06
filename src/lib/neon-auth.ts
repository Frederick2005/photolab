// Deprecated: sign-in moved from Neon Auth to Supabase Auth. This file only re-exports the helpers that
// older pages still import (`getAccessToken`, `clearTokenCache`). Import from '@/lib/supabase' in new code.
export { getAccessToken, clearTokenCache } from './supabase'
