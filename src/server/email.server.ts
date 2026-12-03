import { env } from './env.server'

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Sends via Resend when RESEND_API_KEY is set; otherwise just logs (so dev works without email). */
export async function sendEmail(opts: { to: string; subject: string; html: string; replyTo?: string }): Promise<boolean> {
  if (!env.resendApiKey) {
    console.info(`[email] (not sent — RESEND_API_KEY unset) to=${opts.to} subject="${opts.subject}"`)
    return false
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.emailFrom, to: [opts.to], subject: opts.subject, html: opts.html, reply_to: opts.replyTo }),
      signal: AbortSignal.timeout(15_000),
    })
    if (!res.ok) console.error('[email] provider rejected message', res.status, await res.text().catch(() => ''))
    return res.ok
  } catch (err) {
    console.error('[email] failed to send', err)
    return false
  }
}

export type ReceiptItem = { title: string; photographer: string | null; product_type: string; license: string | null; quantity: number; total_price: number }

export function orderReceiptHtml(order: { id: string; order_number: number | string; total: number }, items: ReceiptItem[]): string {
  const rows = items
    .map(
      (i) => `<tr>
        <td style="padding:8px;border-bottom:1px solid #eee">${esc(i.title)}${i.photographer ? ' — ' + esc(i.photographer) : ''}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-transform:capitalize">${esc(i.product_type)}${i.license ? ' · ' + esc(i.license) : ''}</td>
        <td style="padding:8px;border-bottom:1px solid #eee">${i.quantity}</td>
        <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">$${Number(i.total_price).toFixed(2)}</td>
      </tr>`,
    )
    .join('')
  const account = env.siteUrl ? `${env.siteUrl}/account` : '/account'
  return `<!DOCTYPE html><html><body style="font-family:Helvetica,Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333">
    <h1 style="font-size:24px;margin-bottom:8px">Payment confirmed</h1>
    <p style="color:#666;font-size:14px">Thank you for your purchase from Oscar's PhotoHub. Order <strong>#${esc(order.order_number)}</strong> is paid.</p>
    <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px">
      <thead><tr style="text-align:left;color:#999;font-size:12px;text-transform:uppercase">
        <th style="padding:8px;border-bottom:2px solid #eee">Item</th><th style="padding:8px;border-bottom:2px solid #eee">Type</th>
        <th style="padding:8px;border-bottom:2px solid #eee">Qty</th><th style="padding:8px;border-bottom:2px solid #eee;text-align:right">Price</th>
      </tr></thead><tbody>${rows}</tbody>
    </table>
    <div style="text-align:right;font-size:18px;font-weight:bold">Total: $${Number(order.total).toFixed(2)}</div>
    <p style="color:#666;font-size:14px;margin-top:24px">Digital downloads are in your account under Downloads. Prints ship to the address you provided.</p>
    <a href="${esc(account)}" style="display:inline-block;margin-top:16px;padding:12px 28px;background:#111;color:#fff;text-decoration:none;border-radius:8px;font-weight:600">View your orders</a>
    <p style="color:#999;font-size:12px;margin-top:32px">Oscar's PhotoHub — Fine Art Photography</p>
  </body></html>`
}
