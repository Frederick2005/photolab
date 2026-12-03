import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { prepareImages, readExif } from '@/lib/image-tools'
import type { Category, Collection } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Loader2, Upload, Save } from 'lucide-react'

const MAX_ORIGINAL_MB = 40
const NONE = '__none__'

export type PhotoFormState = {
  title: string; slug: string; description: string; alt_text: string; photographer: string
  category_id: string; collection_id: string; tags: string
  price_digital: string; price_print: string
  download_available: boolean; print_available: boolean; is_featured: boolean; is_bestseller: boolean; is_limited: boolean; edition_size: string
  camera: string; lens: string; iso: string; shutter_speed: string; aperture: string; focal_length: string
  taken_at: string; location: string; country: string; copyright: string
  is_published: boolean
}

export const EMPTY_PHOTO: PhotoFormState = {
  title: '', slug: '', description: '', alt_text: '', photographer: 'Oscar Kamage',
  category_id: '', collection_id: '', tags: '',
  price_digital: '25', price_print: '85',
  download_available: true, print_available: true, is_featured: false, is_bestseller: false, is_limited: false, edition_size: '',
  camera: '', lens: '', iso: '', shutter_speed: '', aperture: '', focal_length: '',
  taken_at: '', location: '', country: 'Uganda', copyright: '',
  is_published: true,
}

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
const num = (v: string) => (v.trim() === '' ? null : Number(v))
const txt = (v: string) => (v.trim() === '' ? null : v.trim())

function toBody(f: PhotoFormState) {
  return {
    title: f.title.trim(),
    slug: f.slug.trim() || undefined,
    description: txt(f.description),
    alt_text: txt(f.alt_text) ?? f.title.trim(),
    photographer: f.photographer.trim() || 'Oscar Kamage',
    tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
    category_id: f.category_id || null,
    collection_id: f.collection_id || null,
    price_digital: Number(f.price_digital) || 0,
    price_print: Number(f.price_print) || 0,
    download_available: f.download_available,
    print_available: f.print_available,
    is_featured: f.is_featured,
    is_bestseller: f.is_bestseller,
    is_limited: f.is_limited,
    edition_size: f.is_limited ? num(f.edition_size) : null,
    camera: txt(f.camera), lens: txt(f.lens), iso: num(f.iso),
    shutter_speed: txt(f.shutter_speed), aperture: txt(f.aperture), focal_length: txt(f.focal_length),
    taken_at: txt(f.taken_at), location: txt(f.location), country: txt(f.country), copyright: txt(f.copyright),
    is_published: f.is_published,
  }
}

type Props = {
  /** When set, the form edits this existing photo instead of uploading a new one. */
  editId?: string | null
  categories: Category[]
  collections: Collection[]
  onDone: (message: string) => void
  onCancelEdit?: () => void
}

export default function PhotoForm({ editId, categories, collections, onDone, onCancelEdit }: Props) {
  const [form, setForm] = useState<PhotoFormState>(EMPTY_PHOTO)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [dims, setDims] = useState<{ width: number; height: number; orientation: string; dominantColor: string } | null>(null)
  const [watermark, setWatermark] = useState(true)
  const [geo, setGeo] = useState<{ latitude?: number; longitude?: number }>({})
  const [hasOriginal, setHasOriginal] = useState(false)
  const [currentImage, setCurrentImage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState('')
  const [error, setError] = useState('')
  const set = <K extends keyof PhotoFormState>(k: K, v: PhotoFormState[K]) => setForm((s) => ({ ...s, [k]: v }))

  // Load the photo when editing.
  useEffect(() => {
    setError('')
    setFile(null)
    setPreview(null)
    if (!editId) {
      setForm(EMPTY_PHOTO)
      setHasOriginal(false)
      setCurrentImage(null)
      return
    }
    api<{ photo: any }>(`/api/admin/photos/${editId}`, { auth: true })
      .then(({ photo: p }) => {
        setCurrentImage(p.thumb_url || p.image_url)
        setHasOriginal(Boolean(p.has_original))
        const s = (v: unknown) => (v == null ? '' : String(v))
        setForm({
          ...EMPTY_PHOTO,
          title: s(p.title), slug: s(p.slug), description: s(p.description), alt_text: s(p.alt_text), photographer: s(p.photographer),
          category_id: s(p.category_id), collection_id: s(p.collection_id), tags: (p.tags ?? []).join(', '),
          price_digital: s(p.price_digital), price_print: s(p.price_print),
          download_available: p.download_available, print_available: p.print_available, is_featured: p.is_featured,
          is_bestseller: p.is_bestseller, is_limited: p.is_limited, edition_size: s(p.edition_size),
          camera: s(p.camera), lens: s(p.lens), iso: s(p.iso), shutter_speed: s(p.shutter_speed), aperture: s(p.aperture),
          focal_length: s(p.focal_length), taken_at: s(p.taken_at), location: s(p.location), country: s(p.country),
          copyright: s(p.copyright), is_published: p.is_published,
        })
      })
      .catch((e) => setError(e.message))
  }, [editId])

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setError('')
    setFile(f)
    setPreview(URL.createObjectURL(f))
    const [exif] = await Promise.all([readExif(f)])
    setGeo({ latitude: exif.latitude, longitude: exif.longitude })
    setForm((s) => {
      const guessed = f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
      const title = editId ? s.title : s.title || guessed
      return {
        ...s,
        title,
        slug: editId ? s.slug : s.slug || slugify(title),
        camera: s.camera || exif.camera || '',
        lens: s.lens || exif.lens || '',
        iso: s.iso || (exif.iso ? String(exif.iso) : ''),
        shutter_speed: s.shutter_speed || exif.shutter_speed || '',
        aperture: s.aperture || exif.aperture || '',
        focal_length: s.focal_length || exif.focal_length || '',
        taken_at: s.taken_at || exif.taken_at || '',
      }
    })
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (!form.title.trim()) return setError('Please give the photo a title.')
    if (!editId && !file) return setError('Choose the photo to upload.')
    if (form.is_limited && !form.edition_size) return setError('Enter how many copies the limited edition has.')
    setBusy(true)
    try {
      const body: any = toBody(form)
      if (editId) {
        // Optionally attach / replace the full-resolution file customers receive after paying.
        if (file) {
          if (file.size > MAX_ORIGINAL_MB * 1024 * 1024) throw new Error(`The original must be under ${MAX_ORIGINAL_MB} MB.`)
          setStep('Uploading the full-resolution file…')
          const fd = new FormData()
          fd.set('photoId', editId)
          fd.set('original', file)
          const up = await api<{ original_key: string }>('/api/admin/upload', { auth: true, form: fd })
          body.original_key = up.original_key
        }
        setStep('Saving…')
        await api(`/api/admin/photos/${editId}`, { method: 'PATCH', auth: true, body })
        onDone(`"${form.title}" updated.`)
        return
      }

      setStep('Preparing the preview images…')
      const prepared = await prepareImages(file!, watermark ? form.photographer || "Oscar's PhotoHub" : null)
      const fd = new FormData()
      fd.set('display', new File([prepared.display], 'display.jpg', { type: 'image/jpeg' }))
      fd.set('thumb', new File([prepared.thumb], 'thumb.jpg', { type: 'image/jpeg' }))
      let skippedOriginal = false
      if (file!.size <= MAX_ORIGINAL_MB * 1024 * 1024) fd.set('original', file!)
      else skippedOriginal = true

      setStep('Uploading…')
      const up = await api<{ photoId: string; image_url: string; thumb_url: string; original_key: string | null }>('/api/admin/upload', { auth: true, form: fd })

      setStep('Saving details…')
      await api('/api/admin/photos', {
        auth: true,
        body: {
          ...body,
          id: up.photoId,
          image_url: up.image_url,
          thumb_url: up.thumb_url,
          original_key: up.original_key,
          width: prepared.width,
          height: prepared.height,
          orientation: prepared.orientation,
          dominant_color: prepared.dominantColor,
          latitude: geo.latitude ?? null,
          longitude: geo.longitude ?? null,
        },
      })
      setForm(EMPTY_PHOTO)
      setFile(null)
      setPreview(null)
      onDone(
        `"${body.title}" is live.` +
          (skippedOriginal ? ` The file was over ${MAX_ORIGINAL_MB} MB so buyers would get the preview size; export a smaller JPEG for paid downloads.` : ''),
      )
    } catch (err: any) {
      setError(err?.message || 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
      setStep('')
    }
  }

  const field = (id: string, label: string, el: React.ReactNode, hint?: string) => (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1.5">{el}</div>
      {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
    </div>
  )
  const check = (k: keyof PhotoFormState, label: string) => (
    <label className="flex items-center gap-2.5 text-sm">
      <Checkbox checked={form[k] as boolean} onCheckedChange={(v) => set(k, !!v as never)} />
      {label}
    </label>
  )
  const section = (title: string) => <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground pt-3">{title}</h3>

  return (
    <form onSubmit={submit} className="space-y-4">
      {editId && (
        <div className="flex items-center justify-between rounded-lg bg-secondary px-3 py-2 text-sm">
          <span>Editing “{form.title || '…'}”</span>
          <button type="button" onClick={onCancelEdit} className="text-muted-foreground hover:text-foreground text-xs underline">Cancel</button>
        </div>
      )}

      {section(editId ? 'Photo file' : 'Photo')}
      <div>
        <Label htmlFor="file">{editId ? 'Add or replace the full-resolution file (optional)' : 'Choose your photo'}</Label>
        <Input id="file" type="file" accept="image/jpeg,image/png,image/webp" onChange={onPickFile} className="mt-1.5" />
        <p className="text-xs text-muted-foreground mt-1">
          {editId
            ? hasOriginal ? 'A full-resolution file is stored; buyers of the digital download receive it.' : 'No full-resolution file is stored yet: buyers would only get the preview. Add it here.'
            : `Pick the full-quality JPEG/PNG/WebP (up to ${MAX_ORIGINAL_MB} MB). The site makes the preview and thumbnail automatically; buyers of the digital download receive this original.`}
        </p>
        {(preview || (editId && currentImage)) && (
          <img src={preview ?? currentImage!} alt="Preview" className="mt-3 max-h-56 rounded-lg border border-border object-contain bg-secondary" />
        )}
        {!editId && (
          <label className="flex items-center gap-2.5 text-sm mt-3">
            <Checkbox checked={watermark} onCheckedChange={(v) => setWatermark(!!v)} />
            Add a faint watermark to the public preview (recommended)
          </label>
        )}
      </div>

      {section('Details buyers see')}
      {field('title', 'Title', <Input id="title" required value={form.title} onChange={(e) => { const t = e.target.value; setForm((s) => ({ ...s, title: t, slug: !editId && (s.slug === slugify(s.title) || !s.slug) ? slugify(t) : s.slug })) }} />)}
      {field('slug', 'Web address (URL slug)', <Input id="slug" value={form.slug} onChange={(e) => set('slug', e.target.value)} />, 'Made from the title. Letters, numbers and dashes only.')}
      {field('description', 'Description / story', <Textarea id="description" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Where and how you took it, what makes it special…" />)}
      {field('alt', 'Short image description (for accessibility & search)', <Input id="alt" value={form.alt_text} onChange={(e) => set('alt_text', e.target.value)} placeholder="Defaults to the title" />)}
      <div className="grid grid-cols-2 gap-4">
        {field('photographer', 'Photographer', <Input id="photographer" value={form.photographer} onChange={(e) => set('photographer', e.target.value)} />)}
        {field('tags', 'Tags (comma separated)', <Input id="tags" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="sunset, lake, uganda" />)}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {field('cat', 'Category', (
          <Select value={form.category_id || NONE} onValueChange={(v) => set('category_id', v === NONE ? '' : v)}>
            <SelectTrigger id="cat"><SelectValue placeholder="Choose…" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>None</SelectItem>
              {categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        ))}
        {field('col', 'Collection (optional)', (
          <Select value={form.collection_id || NONE} onValueChange={(v) => set('collection_id', v === NONE ? '' : v)}>
            <SelectTrigger id="col"><SelectValue placeholder="None" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>None</SelectItem>
              {collections.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        ))}
      </div>

      {section('Prices & what is for sale')}
      <div className="grid grid-cols-2 gap-4">
        {field('pd', 'Digital download price (USD)', <Input id="pd" type="number" min="0" step="0.01" value={form.price_digital} onChange={(e) => set('price_digital', e.target.value)} />)}
        {field('pp', 'Print base price (USD)', <Input id="pp" type="number" min="0" step="0.01" value={form.price_print} onChange={(e) => set('price_print', e.target.value)} />, 'Frame and size options add to this.')}
      </div>
      <div className="space-y-2.5">
        {check('download_available', 'Sell as a digital download')}
        {check('print_available', 'Sell as a framed print')}
        {check('is_featured', 'Feature on the homepage')}
        {check('is_bestseller', 'Mark as a bestseller')}
        {check('is_limited', 'Limited edition print run')}
        {form.is_limited && field('ed', 'Number of copies', <Input id="ed" type="number" min="1" value={form.edition_size} onChange={(e) => set('edition_size', e.target.value)} className="max-w-[160px]" />, editId ? 'Cannot go below the copies already sold.' : undefined)}
      </div>

      {section('Camera & place (optional)')}
      <div className="grid grid-cols-2 gap-4">
        {field('camera', 'Camera', <Input id="camera" value={form.camera} onChange={(e) => set('camera', e.target.value)} />)}
        {field('lens', 'Lens', <Input id="lens" value={form.lens} onChange={(e) => set('lens', e.target.value)} />)}
        {field('iso', 'ISO', <Input id="iso" type="number" min="1" value={form.iso} onChange={(e) => set('iso', e.target.value)} />)}
        {field('shutter', 'Shutter speed', <Input id="shutter" value={form.shutter_speed} onChange={(e) => set('shutter_speed', e.target.value)} placeholder="1/250s" />)}
        {field('aperture', 'Aperture', <Input id="aperture" value={form.aperture} onChange={(e) => set('aperture', e.target.value)} placeholder="f/8" />)}
        {field('focal', 'Focal length', <Input id="focal" value={form.focal_length} onChange={(e) => set('focal_length', e.target.value)} placeholder="35mm" />)}
        {field('taken', 'Date taken', <Input id="taken" type="date" value={form.taken_at} onChange={(e) => set('taken_at', e.target.value)} />)}
        {field('copyright', 'Copyright line', <Input id="copyright" value={form.copyright} onChange={(e) => set('copyright', e.target.value)} placeholder="© Oscar Kamage" />)}
        {field('location', 'Location', <Input id="location" value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Murchison Falls" />)}
        {field('country', 'Country', <Input id="country" value={form.country} onChange={(e) => set('country', e.target.value)} />)}
      </div>
      <p className="text-xs text-muted-foreground">Camera details are filled in automatically from the photo when it contains them.</p>

      {section('Visibility')}
      {check('is_published', 'Published (visible on the site)')}

      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full">
        {busy ? <Loader2 className="animate-spin mr-2" size={16} /> : editId ? <Save className="mr-2" size={16} /> : <Upload className="mr-2" size={16} />}
        {busy ? step || 'Working…' : editId ? 'Save changes' : 'Upload photo'}
      </Button>
    </form>
  )
}
