import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'

type Order = {
  id: string; order_number: string; status: string; total: number; currency: string; payment_provider: string | null
  customer_email: string; customer_name: string | null; customer_phone: string | null; shipping_address: Record<string, string> | null
  paid_at: string | null; created_at: string; item_count: number; has_prints: boolean
}
type Message = { id: string; name: string; email: string; subject: string | null; message: string; status: string; created_at: string }

const NEXT: Record<string, { to: string; label: string }[]> = {
  paid: [{ to: 'shipped', label: 'Mark shipped' }, { to: 'refunded', label: 'Refund' }],
  shipped: [{ to: 'delivered', label: 'Mark delivered' }, { to: 'refunded', label: 'Refund' }],
  delivered: [{ to: 'refunded', label: 'Refund' }],
  pending: [{ to: 'cancelled', label: 'Cancel' }],
}

export function OrdersManager() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    setLoading(true)
    try { setOrders((await api<{ items: Order[] }>('/api/admin/orders', { auth: true })).items) } catch (e: any) { setError(e.message) }
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  async function move(o: Order, to: string) {
    if (to === 'refunded' && !confirm('Marking as refunded does NOT send money back. Refund the customer in your Flutterwave dashboard first. Continue?')) return
    try { await api(`/api/admin/orders/${o.id}`, { method: 'PATCH', auth: true, body: { status: to } }); load() } catch (e: any) { setError(e.message) }
  }

  if (loading) return <Loader2 className="animate-spin text-muted-foreground" size={18} />
  return (
    <div className="space-y-3">
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {orders.length === 0 && <p className="text-sm text-muted-foreground">No orders yet.</p>}
      {orders.map((o) => (
        <div key={o.id} className="bg-secondary rounded-xl p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">Order #{o.order_number}</span>
            <Badge variant={o.status === 'paid' || o.status === 'delivered' || o.status === 'shipped' ? 'secondary' : 'outline'}>{o.status}</Badge>
            <span className="text-muted-foreground ml-auto">${o.total.toFixed(2)} · {new Date(o.created_at).toLocaleString()}</span>
          </div>
          <p className="text-muted-foreground mt-1">{o.customer_name || '—'} · {o.customer_email}{o.customer_phone ? ` · ${o.customer_phone}` : ''} · {o.item_count} item{o.item_count === 1 ? '' : 's'}</p>
          {o.has_prints && o.shipping_address && (
            <p className="mt-1">Ship to: {[o.shipping_address.name, o.shipping_address.address, o.shipping_address.city, o.shipping_address.postal, o.shipping_address.country].filter(Boolean).join(', ')}</p>
          )}
          <div className="flex gap-2 mt-3">
            {(NEXT[o.status] ?? []).map((n) => <Button key={n.to} size="sm" variant="outline" onClick={() => move(o, n.to)}>{n.label}</Button>)}
          </div>
        </div>
      ))}
    </div>
  )
}

export function MessagesManager() {
  const [items, setItems] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const load = useCallback(async () => {
    setLoading(true)
    try { setItems((await api<{ items: Message[] }>('/api/admin/messages', { auth: true })).items) } catch { setItems([]) }
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])
  async function mark(m: Message, status: string) {
    try { await api(`/api/admin/messages/${m.id}`, { method: 'PATCH', auth: true, body: { status } }); load() } catch {}
  }
  if (loading) return <Loader2 className="animate-spin text-muted-foreground" size={18} />
  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-sm text-muted-foreground">No messages yet.</p>}
      {items.map((m) => (
        <div key={m.id} className="bg-secondary rounded-xl p-4 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{m.name}</span>
            <a className="underline text-muted-foreground" href={`mailto:${m.email}`}>{m.email}</a>
            <Badge variant="outline">{m.status}</Badge>
            <span className="ml-auto text-muted-foreground">{new Date(m.created_at).toLocaleString()}</span>
          </div>
          {m.subject && <p className="font-medium mt-2">{m.subject}</p>}
          <p className="mt-1 whitespace-pre-wrap">{m.message}</p>
          <div className="flex gap-2 mt-3">
            {m.status !== 'replied' && <Button size="sm" variant="outline" onClick={() => mark(m, 'replied')}>Mark replied</Button>}
            {m.status !== 'archived' && <Button size="sm" variant="outline" onClick={() => mark(m, 'archived')}>Archive</Button>}
          </div>
        </div>
      ))}
    </div>
  )
}
