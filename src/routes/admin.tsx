import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import type { Photo, Category, Collection } from '@/lib/supabase'
import { AppImage } from '@/components/ui/app-image'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2, Upload, Trash2, ImageOff, ArrowLeft, ShieldAlert } from 'lucide-react'

export const Route = createFileRoute('/admin')({
  head: () => ({
    meta: [{ title: 'Admin — Manage Photos' }],
  }),
  component: AdminPage,
})

const EMPTY_FORM = {
  title: '',
  slug: '',
  description: '',
  photographer: 'Oscar Kamage',
  price_digital: '25',
  price_print: '85',
  orientation: 'landscape' as 'landscape' | 'portrait' | 'square',
  tags: '',
  alt_text: '',
  category_id: '',
  collection_id: '',
  is_featured: false,
  is_bestseller: false,
  is_limited: false,
  edition_size: '',
  print_available: true,
  download_available: true,
}

function slugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

function AdminPage() {
  const { user, loading, isAdmin, adminLoading } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState(EMPTY_FORM)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [photos, setPhotos] = useState<Photo[]>([])
  const [photosLoading, setPhotosLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) navigate({ to: '/signin' })
  }, [loading, user, navigate])

  useEffect(() => {
    Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('collections').select('*').order('sort_order'),
    ]).then(([catRes, colRes]) => {
      setCategories((catRes.data || []) as Category[])
      setCollections((colRes.data || []) as Collection[])
    })
  }, [])

  const loadPhotos = useCallback(async () => {
    setPhotosLoading(true)
    const { data } = await supabase.from('photos').select('*').order('created_at', { ascending: false }).limit(60)
    setPhotos((data || []) as Photo[])
    setPhotosLoading(false)
  }, [])

  useEffect(() => {
    if (isAdmin) loadPhotos()
  }, [isAdmin, loadPhotos])

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setPreview(URL.createObjectURL(f))
    if (!form.title) {
      const guessedTitle = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
      setForm((s) => ({ ...s, title: guessedTitle, slug: slugify(guessedTitle) }))
    }
  }

  function handleTitleChange(title: string) {
    setForm((s) => ({ ...s, title, slug: s.slug === slugify(s.title) || s.slug === '' ? slugify(title) : s.slug }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!file) {
      setError('Choose an image file to upload.')
      return
    }
    if (!form.title.trim() || !form.slug.trim()) {
      setError('Title and slug are required.')
      return
    }
    if (!form.category_id) {
      setError('Choose a category.')
      return
    }

    setSubmitting(true)
    try {
      // 1. Upload the file to the public "photos" storage bucket.
      const ext = file.name.split('.').pop() || 'jpg'
      const path = `${form.slug}-${Date.now()}.${ext}`
      const { error: uploadError } = await supabase.storage.from('photos').upload(path, file, {
        cacheControl: '31536000',
        upsert: false,
      })
      if (uploadError) throw new Error(uploadError.message)

      const { data: publicUrlData } = supabase.storage.from('photos').getPublicUrl(path)
      const imageUrl = publicUrlData.publicUrl

      // 2. Insert the photo row. RLS only allows this for admins (is_admin()
      // policy) — see supabase/migrations/20260901000000_add_admin_role_and_storage.sql.
      const tags = form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)

      const { data: inserted, error: insertError } = await supabase
        .from('photos')
        .insert({
          slug: form.slug.trim(),
          title: form.title.trim(),
          description: form.description.trim() || null,
          photographer: form.photographer.trim() || 'Oscar Kamage',
          image_url: imageUrl,
          orientation: form.orientation,
          price_digital: Number(form.price_digital) || 0,
          price_print: Number(form.price_print) || 0,
          is_featured: form.is_featured,
          is_bestseller: form.is_bestseller,
          is_limited: form.is_limited,
          edition_size: form.is_limited && form.edition_size ? Number(form.edition_size) : null,
          print_available: form.print_available,
          download_available: form.download_available,
          alt_text: form.alt_text.trim() || form.title.trim(),
          tags,
        })
        .select('id')
        .single()

      if (insertError) throw new Error(insertError.message)

      // 3. Link to the chosen category (and collection, if chosen).
      await supabase.from('photo_categories').insert({ photo_id: inserted.id, category_id: form.category_id })
      if (form.collection_id) {
        await supabase.from('photo_collections').insert({ photo_id: inserted.id, collection_id: form.collection_id })
      }

      setSuccess(`"${form.title}" uploaded.`)
      setForm(EMPTY_FORM)
      setFile(null)
      setPreview(null)
      loadPhotos()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(photo: Photo) {
    if (!confirm(`Delete "${photo.title}"? This cannot be undone.`)) return
    setDeletingId(photo.id)
    const { error: deleteError } = await supabase.from('photos').delete().eq('id', photo.id)
    if (!deleteError) {
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id))
    }
    setDeletingId(null)
  }

  if (loading || adminLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="animate-spin text-muted-foreground" size={24} />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center page-enter">
        <ShieldAlert className="text-muted-foreground mb-4" size={40} />
        <h1 className="font-playfair text-2xl font-bold">Admins only</h1>
        <p className="text-sm text-muted-foreground mt-2 max-w-sm">
          This area is restricted to site administrators. If you believe you should have access, ask an existing admin to grant it.
        </p>
        <Link to="/account" className="mt-6 text-sm font-medium underline underline-offset-4">
          Back to your account
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10 page-enter">
      <Link to="/account" className="flex items-center gap-1.5 text-muted-foreground text-xs hover:text-foreground transition-colors mb-6">
        <ArrowLeft size={13} /> Account
      </Link>

      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Admin</p>
        <h1 className="font-playfair text-3xl font-bold">Upload a photo</h1>
        <p className="text-muted-foreground text-sm mt-2 max-w-lg">
          Set the price, description, and category — this is what buyers see on the photo page.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-10">
        {/* Upload form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <Label htmlFor="file">Image file</Label>
            <Input id="file" type="file" accept="image/*" onChange={handleFileChange} className="mt-1.5" />
            {preview && (
              <div className="mt-3 rounded-xl overflow-hidden aspect-video bg-secondary relative">
                <AppImage src={preview} alt="Preview" fill className="object-cover" />
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Golden Hour Over the Ridge"
              className="mt-1.5"
              required
            />
          </div>

          <div>
            <Label htmlFor="slug">URL slug</Label>
            <Input
              id="slug"
              value={form.slug}
              onChange={(e) => setForm((s) => ({ ...s, slug: slugify(e.target.value) }))}
              placeholder="golden-hour-over-the-ridge"
              className="mt-1.5"
              required
            />
            <p className="text-xs text-muted-foreground mt-1">Photo page will be at /photos/{form.slug || '...'}</p>
          </div>

          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={form.description}
              onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
              placeholder="What makes this shot worth buying — the story, the light, the place."
              className="mt-1.5"
              rows={4}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="photographer">Photographer</Label>
              <Input id="photographer" value={form.photographer} onChange={(e) => setForm((s) => ({ ...s, photographer: e.target.value }))} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="orientation">Orientation</Label>
              <Select value={form.orientation} onValueChange={(v) => setForm((s) => ({ ...s, orientation: v as typeof form.orientation }))}>
                <SelectTrigger id="orientation" className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="landscape">Landscape</SelectItem>
                  <SelectItem value="portrait">Portrait</SelectItem>
                  <SelectItem value="square">Square</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="price_digital">Digital price ($)</Label>
              <Input id="price_digital" type="number" min="0" step="0.01" value={form.price_digital} onChange={(e) => setForm((s) => ({ ...s, price_digital: e.target.value }))} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="price_print">Print price ($)</Label>
              <Input id="price_print" type="number" min="0" step="0.01" value={form.price_print} onChange={(e) => setForm((s) => ({ ...s, price_print: e.target.value }))} className="mt-1.5" />
            </div>
          </div>

          <div>
            <Label htmlFor="category">Category</Label>
            <Select value={form.category_id} onValueChange={(v) => setForm((s) => ({ ...s, category_id: v }))}>
              <SelectTrigger id="category" className="mt-1.5">
                <SelectValue placeholder="Choose a category" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="collection">Collection (optional)</Label>
            <Select value={form.collection_id} onValueChange={(v) => setForm((s) => ({ ...s, collection_id: v }))}>
              <SelectTrigger id="collection" className="mt-1.5">
                <SelectValue placeholder="None" />
              </SelectTrigger>
              <SelectContent>
                {collections.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="tags">Tags (comma separated)</Label>
            <Input id="tags" value={form.tags} onChange={(e) => setForm((s) => ({ ...s, tags: e.target.value }))} placeholder="sunset, mountains, uganda" className="mt-1.5" />
          </div>

          <div>
            <Label htmlFor="alt_text">Alt text (for accessibility / SEO)</Label>
            <Input id="alt_text" value={form.alt_text} onChange={(e) => setForm((s) => ({ ...s, alt_text: e.target.value }))} placeholder="Defaults to the title if left blank" className="mt-1.5" />
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center gap-2.5 text-sm">
              <Checkbox checked={form.download_available} onCheckedChange={(v) => setForm((s) => ({ ...s, download_available: !!v }))} />
              Available as digital download
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <Checkbox checked={form.print_available} onCheckedChange={(v) => setForm((s) => ({ ...s, print_available: !!v }))} />
              Available as framed print
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <Checkbox checked={form.is_featured} onCheckedChange={(v) => setForm((s) => ({ ...s, is_featured: !!v }))} />
              Featured on homepage
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <Checkbox checked={form.is_bestseller} onCheckedChange={(v) => setForm((s) => ({ ...s, is_bestseller: !!v }))} />
              Mark as bestseller
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <Checkbox checked={form.is_limited} onCheckedChange={(v) => setForm((s) => ({ ...s, is_limited: !!v }))} />
              Limited edition
            </label>
            {form.is_limited && (
              <div>
                <Label htmlFor="edition_size">Edition size</Label>
                <Input id="edition_size" type="number" min="1" value={form.edition_size} onChange={(e) => setForm((s) => ({ ...s, edition_size: e.target.value }))} className="mt-1.5 max-w-[160px]" />
              </div>
            )}
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          {success && <p className="text-sm text-green-600 dark:text-green-400">{success}</p>}

          <Button type="submit" disabled={submitting} className="w-full">
            {submitting ? <Loader2 className="animate-spin mr-2" size={16} /> : <Upload className="mr-2" size={16} />}
            {submitting ? 'Uploading…' : 'Upload photo'}
          </Button>
        </form>

        {/* Existing photos */}
        <div>
          <h2 className="font-playfair text-xl font-bold mb-4">Uploaded photos</h2>
          {photosLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="animate-spin text-muted-foreground" size={20} />
            </div>
          ) : photos.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground text-sm">
              <ImageOff className="mx-auto mb-3" size={28} />
              No photos yet — upload your first one.
            </div>
          ) : (
            <div className="space-y-3 max-h-[900px] overflow-y-auto pr-1">
              {photos.map((photo) => (
                <div key={photo.id} className="flex items-center gap-3 bg-secondary rounded-xl p-3">
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-border shrink-0 relative">
                    <AppImage src={photo.image_url} alt={photo.title} fill className="object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{photo.title}</p>
                    <p className="text-xs text-muted-foreground">
                      ${photo.price_digital} digital · ${photo.price_print} print
                    </p>
                  </div>
                  <button
                    onClick={() => handleDelete(photo)}
                    disabled={deletingId === photo.id}
                    className="p-2 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                    aria-label={`Delete ${photo.title}`}
                  >
                    {deletingId === photo.id ? <Loader2 className="animate-spin" size={16} /> : <Trash2 size={16} />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
