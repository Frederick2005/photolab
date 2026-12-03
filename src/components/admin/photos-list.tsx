import { useState } from 'react'
import { api } from '@/lib/api'
import { AppImage } from '@/components/ui/app-image'
import { Badge } from '@/components/ui/badge'
import { Loader2, Trash2, Pencil, ImageOff, Eye, EyeOff } from 'lucide-react'

export type AdminPhoto = {
  id: string; slug: string; title: string; image_url: string; thumb_url: string | null
  price_digital: number; price_print: number; is_published: boolean; is_featured: boolean; is_limited: boolean
  edition_size: number | null; edition_sold: number; view_count: number; has_original: boolean
}

export default function PhotosList({ photos, loading, onEdit, onChanged, onMessage }: {
  photos: AdminPhoto[]; loading: boolean; onEdit: (id: string) => void; onChanged: () => void; onMessage: (m: string) => void
}) {
  const [busyId, setBusyId] = useState<string | null>(null)

  async function remove(p: AdminPhoto) {
    if (!confirm(`Delete “${p.title}”? If anyone has bought it, it will be hidden instead so buyers keep their download.`)) return
    setBusyId(p.id)
    try {
      const r = await api<{ message?: string }>(`/api/admin/photos/${p.id}`, { method: 'DELETE', auth: true })
      onMessage(r.message ?? `“${p.title}” deleted.`)
      onChanged()
    } catch (e: any) {
      onMessage(e.message)
    }
    setBusyId(null)
  }

  async function togglePublished(p: AdminPhoto) {
    setBusyId(p.id)
    try {
      await api(`/api/admin/photos/${p.id}`, { method: 'PATCH', auth: true, body: { is_published: !p.is_published } })
      onChanged()
    } catch (e: any) {
      onMessage(e.message)
    }
    setBusyId(null)
  }

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="animate-spin text-muted-foreground" size={20} /></div>
  if (photos.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground text-sm">
        <ImageOff className="mx-auto mb-3" size={28} />
        No photos yet — upload your first one.
      </div>
    )
  }
  return (
    <div className="space-y-3 max-h-[1100px] overflow-y-auto pr-1">
      {photos.map((p) => (
        <div key={p.id} className="flex items-center gap-3 bg-secondary rounded-xl p-3">
          <div className="w-16 h-16 rounded-lg overflow-hidden bg-border shrink-0 relative">
            <AppImage src={p.thumb_url || p.image_url} alt={p.title} fill className="object-cover" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{p.title}</p>
            <p className="text-xs text-muted-foreground">${p.price_digital} digital · ${p.price_print} print · {p.view_count} views</p>
            <div className="flex flex-wrap gap-1 mt-1">
              {!p.is_published && <Badge variant="outline">Hidden</Badge>}
              {p.is_featured && <Badge variant="secondary">Featured</Badge>}
              {p.is_limited && <Badge variant="secondary">Limited {p.edition_sold}/{p.edition_size}</Badge>}
              {!p.has_original && <Badge variant="destructive">No full-res file</Badge>}
            </div>
          </div>
          <div className="flex items-center shrink-0">
            {busyId === p.id ? <Loader2 className="animate-spin m-2" size={16} /> : (
              <>
                <button onClick={() => togglePublished(p)} className="p-2 text-muted-foreground hover:text-foreground" aria-label={p.is_published ? 'Hide from site' : 'Publish'} title={p.is_published ? 'Hide from site' : 'Publish'}>
                  {p.is_published ? <Eye size={16} /> : <EyeOff size={16} />}
                </button>
                <button onClick={() => onEdit(p.id)} className="p-2 text-muted-foreground hover:text-foreground" aria-label={`Edit ${p.title}`}><Pencil size={16} /></button>
                <button onClick={() => remove(p)} className="p-2 text-muted-foreground hover:text-destructive" aria-label={`Delete ${p.title}`}><Trash2 size={16} /></button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
