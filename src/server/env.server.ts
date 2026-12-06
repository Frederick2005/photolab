import { HttpError } from './http.server'

/**
 * Server configuration. On Cloudflare Workers (nodejs_compat) `process.env` is
 * populated from wrangler `vars` and secrets; locally it comes from `.dev.vars`
 * / `.env`. Nothing here is ever sent to the browser.
 */
function required(name: string): string {
  const value = process.env[name]
  if (!value) {
    console.error(`[config] missing required environment variable ${name}`)
    throw new HttpError(503, 'The server is not fully configured yet.')
  }
  return value
}

export const env = {
  /** Postgres connection string for the restricted `photolab_app` role (Supabase pooler, port 6543). */
  get databaseUrl() {
    return required('DATABASE_URL')
  },
  /** Supabase project URL, e.g. https://<ref>.supabase.co (a public value; used to verify sign-in tokens). */
  get supabaseUrl() {
    return required('SUPABASE_URL').replace(/\/$/, '')
  },
  /**
   * Only for projects still signing tokens with the legacy HS256 "JWT secret".
   * Leave unset when the project uses JWT signing keys (the default for new projects).
   */
  get supabaseJwtSecret() {
    return process.env.SUPABASE_JWT_SECRET || ''
  },
  /**
   * Server-only Supabase secret key (Dashboard → Project Settings → API Keys → Secret keys; the older
   * "service_role" key also works). Used only to read and write the private photo bucket. NEVER expose it.
   */
  get supabaseSecretKey() {
    return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  },
  /** Name of the private Supabase Storage bucket that holds photo files. */
  get storageBucket() {
    return process.env.STORAGE_BUCKET || 'photos'
  },
  get flutterwaveSecretKey() {
    return required('FLUTTERWAVE_SECRET_KEY')
  },
  get flutterwaveWebhookHash() {
    return required('FLUTTERWAVE_WEBHOOK_HASH')
  },
  get siteUrl() {
    return (process.env.SITE_URL || process.env.VITE_SITE_URL || '').replace(/\/$/, '')
  },
  /** Optional: transactional email via Resend. Without it, emails are logged only. */
  get resendApiKey() {
    return process.env.RESEND_API_KEY || ''
  },
  get emailFrom() {
    return process.env.EMAIL_FROM || "Oscar's PhotoHub <orders@example.com>"
  },
  get contactInbox() {
    return process.env.CONTACT_INBOX || ''
  },
}
