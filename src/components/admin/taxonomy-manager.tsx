import { useState } from 'react'
import { api } from '@/lib/api'
import { prepareImages } from '@/lib/image-tools'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Loader2, Trash2, Plus } from 'lucide-react'

type Item = { id: string; name: string; slug: string; description: string | null; cover_url: string | null; photo_count: number }

/** Add / rename / delete categories or collections (they share the same shape). */
export default function TaxonomyManager({ kind, items, onChanged }: { kind: 'categories' | 'collections'; items: Item[]; onChanged: () => void }) {
  const label = kind === 'categories' ? 'category' : 'collection'
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [cover, setCover] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Item | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!name.trim()) return setError('Please enter a name.')
    setBusy(true)
    try {
      let cover_url: string | undefined
      if (cover) {
        const prepared = await prepareImages(cover, null)
        const fd = new FormData()
        fd.set('display', new File([prepared.display], 'cover.jpg', { type: 'image/jpeg' }))
        cover_url = (await api<{ image_url: string }>('/api/admin/upload', { auth: true, form: fd })).image_url
      }
      const body = { name: name.trim(), description: description.trim() || null, ...(cover_url ? { cover_url } : {}) }
      if (editing) await api(`/api/admin/${kind}/${editing.id}`, { method: 'PATCH', auth: true, body })
      else await api(`/api/admin/${kind}`, { auth: true, body })
      setName(''); setDescription(''); setCover(null); setEditing(null)
      onChanged()
    } catch (err: any) {
      setError(err.message)
    }
    setBusy(false)
  }

  async function remove(i: Item) {
    if (!confirm(`Delete the ${label} “${i.name}”? Photos stay on the site; they just leave this ${label}.`)) return
    try {
      await api(`/api/admin/${kind}/${i.id}`, { method: 'DELETE', auth: true })
      onChanged()
    } catch (err: any) {
      setError(err.message)
    }
  }

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1.2fr]">
      <form onSubmit={save} className="space-y-4">
        <h3 className="font-playfair text-lg font-bold">{editing ? `Edit ${label}` : `New ${label}`}</h3>
        <div><Label htmlFor={`${kind}-name`}>Name</Label><Input id={`${kind}-name`} className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><Label htmlFor={`${kind}-desc`}>Description (optional)</Label><Textarea id={`${kind}-desc`} className="mt-1.5" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        <div>
          <Label htmlFor={`${kind}-cover`}>Cover image (optional)</Label>
          <Input id={`${kind}-cover`} type="file" accept="image/jpeg,image/png,image/webp" className="mt-1.5" onChange={(e) => setCover(e.target.files?.[0] ?? null)} />
        </div>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin mr-2" size={16} /> : <Plus className="mr-2" size={16} />}{editing ? 'Save' : `Add ${label}`}</Button>
          {editing && <Button type="button" variant="outline" onClick={() => { setEditing(null); setName(''); setDescription('') }}>Cancel</Button>}
        </div>
      </form>
      <div className="space-y-2">
        {items.length === 0 && <p className="text-sm text-muted-foreground">Nothing here yet.</p>}
        {items.map((i) => (
          <div key={i.id} className="flex items-center gap-3 bg-secondary rounded-xl p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{i.name}</p>
              <p className="text-xs text-muted-foreground">{i.photo_count} photo{i.photo_count === 1 ? '' : 's'} · /{i.slug}</p>
            </div>
            <button className="text-xs underline text-muted-foreground hover:text-foreground" onClick={() => { setEditing(i); setName(i.name); setDescription(i.description ?? '') }}>Edit</button>
            <button onClick={() => remove(i)} className="p-2 text-muted-foreground hover:text-destructive" aria-label={`Delete ${i.name}`}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}
