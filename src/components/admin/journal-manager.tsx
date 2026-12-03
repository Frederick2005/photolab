import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { prepareImages } from '@/lib/image-tools'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Loader2, Trash2, Save } from 'lucide-react'

type Post = { id: string; slug: string; title: string; excerpt: string | null; cover_url: string | null; category: string | null; author: string | null; published: boolean; published_at: string | null }
const EMPTY = { title: '', excerpt: '', body: '', category: '', author: 'Oscar Kamage', published: true }

export default function JournalManager() {
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(EMPTY)
  const [cover, setCover] = useState<File | null>(null)
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try { setPosts((await api<{ items: Post[] }>('/api/admin/journal', { auth: true })).items) } catch { setPosts([]) }
    setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  function reset() { setForm(EMPTY); setCover(null); setCoverUrl(null); setEditId(null); setError('') }

  async function edit(p: Post) {
    setError('')
    try {
      const { item } = await api<{ item: any }>(`/api/admin/journal/${p.id}`, { auth: true })
      setEditId(p.id); setCoverUrl(item.cover_url); setCover(null)
      setForm({ title: item.title, excerpt: item.excerpt ?? '', body: item.body ?? '', category: item.category ?? '', author: item.author ?? '', published: item.published })
    } catch (e: any) { setError(e.message) }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.title.trim()) return setError('Please enter a title.')
    setBusy(true)
    try {
      let cover_url = coverUrl
      if (cover) {
        const prepared = await prepareImages(cover, null)
        const fd = new FormData()
        fd.set('display', new File([prepared.display], 'cover.jpg', { type: 'image/jpeg' }))
        cover_url = (await api<{ image_url: string }>('/api/admin/upload', { auth: true, form: fd })).image_url
      }
      const body = { title: form.title.trim(), excerpt: form.excerpt.trim() || null, body: form.body || null, category: form.category.trim() || null, author: form.author.trim() || null, published: form.published, cover_url }
      if (editId) await api(`/api/admin/journal/${editId}`, { method: 'PATCH', auth: true, body })
      else await api('/api/admin/journal', { auth: true, body })
      reset(); load()
    } catch (err: any) { setError(err.message) }
    setBusy(false)
  }

  async function remove(p: Post) {
    if (!confirm(`Delete the post “${p.title}”?`)) return
    try { await api(`/api/admin/journal/${p.id}`, { method: 'DELETE', auth: true }); if (editId === p.id) reset(); load() } catch (e: any) { setError(e.message) }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
      <form onSubmit={save} className="space-y-4">
        <h3 className="font-playfair text-lg font-bold">{editId ? 'Edit post' : 'New journal post'}</h3>
        <div><Label htmlFor="j-title">Title</Label><Input id="j-title" className="mt-1.5" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
        <div><Label htmlFor="j-excerpt">Short summary</Label><Input id="j-excerpt" className="mt-1.5" value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} /></div>
        <div><Label htmlFor="j-body">Story</Label><Textarea id="j-body" rows={12} className="mt-1.5" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><Label htmlFor="j-cat">Topic</Label><Input id="j-cat" className="mt-1.5" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Behind the scenes" /></div>
          <div><Label htmlFor="j-author">Author</Label><Input id="j-author" className="mt-1.5" value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} /></div>
        </div>
        <div>
          <Label htmlFor="j-cover">Cover image</Label>
          <Input id="j-cover" type="file" accept="image/jpeg,image/png,image/webp" className="mt-1.5" onChange={(e) => setCover(e.target.files?.[0] ?? null)} />
          {coverUrl && !cover && <img src={coverUrl} alt="" className="mt-2 h-20 rounded-md object-cover" />}
        </div>
        <label className="flex items-center gap-2.5 text-sm"><Checkbox checked={form.published} onCheckedChange={(v) => setForm({ ...form, published: !!v })} />Published (visible on the site)</label>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin mr-2" size={16} /> : <Save className="mr-2" size={16} />}{editId ? 'Save post' : 'Publish post'}</Button>
          {editId && <Button type="button" variant="outline" onClick={reset}>Cancel</Button>}
        </div>
      </form>
      <div className="space-y-2">
        <h3 className="font-playfair text-lg font-bold mb-2">Posts</h3>
        {loading ? <Loader2 className="animate-spin text-muted-foreground" size={18} /> : posts.length === 0 ? <p className="text-sm text-muted-foreground">No posts yet.</p> : posts.map((p) => (
          <div key={p.id} className="flex items-center gap-3 bg-secondary rounded-xl p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{p.title}</p>
              <div className="flex gap-1 mt-1">{!p.published && <Badge variant="outline">Draft</Badge>}{p.category && <Badge variant="secondary">{p.category}</Badge>}</div>
            </div>
            <button className="text-xs underline text-muted-foreground hover:text-foreground" onClick={() => edit(p)}>Edit</button>
            <button onClick={() => remove(p)} className="p-2 text-muted-foreground hover:text-destructive" aria-label={`Delete ${p.title}`}><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  )
}
