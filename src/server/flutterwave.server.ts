import { env } from './env.server'

const BASE = 'https://api.flutterwave.com/v3'
const FALLBACK_USD_UGX = 3800

async function flw(path: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env.flutterwaveSecretKey}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(20_000),
  })
  return (await res.json().catch(() => ({}))) as any
}

/** Live USD→UGX rate from Flutterwave, falling back to a static rate if unreachable. */
export async function getUsdToUgxRate(): Promise<number> {
  try {
    const data = await flw('/rates?from=USD&to=UGX&amount=1')
    const rate = Math.round(Number(data?.data?.rate))
    // Sanity bounds: a wildly wrong rate would under- or over-charge every customer.
    if (data.status === 'success' && rate >= FALLBACK_USD_UGX * 0.8 && rate <= FALLBACK_USD_UGX * 1.2) return rate
    console.error('[flutterwave] rate missing or outside expected range, using fallback:', data?.data?.rate)
  } catch (err) {
    console.error('[flutterwave] rate lookup failed, using fallback', err)
  }
  return FALLBACK_USD_UGX
}

export type MobileMoneyCharge = {
  amount: number
  currency: 'UGX'
  tx_ref: string
  email: string
  phone_number: string
  network: 'MTN' | 'AIRTEL'
  fullname: string
  redirect_url: string
  customizations: { title: string; description: string }
  meta: Record<string, unknown>
}

export async function chargeMobileMoney(payload: MobileMoneyCharge) {
  return flw('/charges?type=mobile_money_uganda', { method: 'POST', body: JSON.stringify(payload) })
}

/** Ask Flutterwave directly whether a transaction really succeeded (never trust the webhook body alone). */
export async function verifyTransaction(id: string | number) {
  return flw(`/transactions/${encodeURIComponent(String(id))}/verify`)
}

/** Constant-time string comparison for the webhook secret hash. */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder()
  const x = enc.encode(a)
  const y = enc.encode(b)
  if (x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i]
  return diff === 0
}
