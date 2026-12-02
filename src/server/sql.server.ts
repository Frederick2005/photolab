import type { TxQuery } from './db.server'

const IDENT = /^[a-z_][a-z0-9_]*$/

/**
 * Builds a parameterised INSERT from an object. Column names come from our own
 * zod schemas (never from raw user input) and are additionally checked against
 * a strict identifier pattern.
 */
export function buildInsert(table: string, data: Record<string, unknown>) {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined)
  keys.forEach((k) => {
    if (!IDENT.test(k)) throw new Error(`unsafe column name: ${k}`)
  })
  return {
    text: `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`,
    values: keys.map((k) => data[k]),
  }
}

export function buildUpdate(table: string, id: string, data: Record<string, unknown>) {
  const keys = Object.keys(data).filter((k) => data[k] !== undefined)
  keys.forEach((k) => {
    if (!IDENT.test(k)) throw new Error(`unsafe column name: ${k}`)
  })
  if (keys.length === 0) return null
  return {
    text: `UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1} RETURNING id`,
    values: [...keys.map((k) => data[k]), id],
  }
}

export async function audit(q: TxQuery, actorId: string, action: string, entity: string, entityId: string | null, details?: unknown) {
  await q(`INSERT INTO admin_audit_log (actor_id, action, entity, entity_id, details) VALUES ($1,$2,$3,$4,$5::jsonb)`, [
    actorId, action, entity, entityId, details ? JSON.stringify(details) : null,
  ])
}
