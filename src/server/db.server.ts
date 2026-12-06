import { Client, type ClientConfig } from 'pg'
import { env } from './env.server'

export type Row = Record<string, any>

/**
 * Connection settings for Supabase's pooler (Supavisor, transaction mode, port 6543).
 * `sslmode` is stripped from the URL so it cannot override the explicit `ssl` option below:
 * the connection is encrypted, but the certificate chain is not verified because Supabase
 * signs with its own CA, which Workers do not trust by default.
 */
function config(): ClientConfig {
  const url = new URL(env.databaseUrl)
  url.searchParams.delete('sslmode')
  return { connectionString: url.toString(), ssl: { rejectUnauthorized: false }, connectionTimeoutMillis: 8000 }
}

/**
 * Workers cannot share a TCP connection between requests, so every call opens a short-lived
 * connection through the pooler and closes it again. The pooler makes this cheap.
 */
async function withClient<R>(fn: (client: Client) => Promise<R>): Promise<R> {
  const client = new Client(config())
  client.on('error', (err) => console.error('[db] connection error', err.message))
  await client.connect()
  try {
    return await fn(client)
  } finally {
    await client.end().catch(() => {})
  }
}

/** Single parameterised query. */
export async function query<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return withClient(async (client) => (await client.query(text, params as any[])).rows as T[])
}

export async function queryOne<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] ?? null
}

export type TxQuery = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>

/**
 * Interactive transaction (BEGIN … COMMIT) for multi-step writes such as
 * creating an order with its items, or marking an order paid and updating
 * edition counts together. Rolls back on any error.
 */
export async function transaction<R>(fn: (q: TxQuery) => Promise<R>): Promise<R> {
  return withClient(async (client) => {
    await client.query('BEGIN')
    try {
      const result = await fn(async (text, params = []) => (await client.query(text, params as any[])).rows as any)
      await client.query('COMMIT')
      return result
    } catch (err) {
      try {
        await client.query('ROLLBACK')
      } catch {
        /* connection already gone */
      }
      throw err
    }
  })
}

/**
 * Columns safe to send to browsers. NEVER use `select *` on photos —
 * `original_key` points at the private full-resolution file.
 * numeric columns are cast to float8 so JSON carries numbers, not strings.
 */
export const PHOTO_COLS = `id, slug, title, description, photographer, image_url, thumb_url, medium_url,
  watermark_url, width, height, orientation, dominant_color, camera, lens, iso, shutter_speed, aperture,
  focal_length, taken_at, location, country, latitude::float8 AS latitude, longitude::float8 AS longitude,
  price_digital::float8 AS price_digital, price_print::float8 AS price_print, is_featured, is_bestseller,
  is_limited, edition_size, edition_sold, print_available, download_available, alt_text, tags, keywords,
  copyright, license, view_count, like_count, created_at`

export const FRAME_COLS = `id, slug, name, description, preview_url, price_modifier::float8 AS price_modifier, sort_order`
export const SIZE_COLS = `id, label, width_cm::float8 AS width_cm, height_cm::float8 AS height_cm,
  width_in::float8 AS width_in, height_in::float8 AS height_in, price_modifier::float8 AS price_modifier, sort_order`
