import { useState, useEffect, useCallback } from 'react'
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router'
import { useAuth } from '@/lib/auth-context'
import { api } from '@/lib/api'
import type { Category, Collection } from '@/lib/types'
import PhotoForm from '@/components/admin/photo-form'
import PhotosList, { type AdminPhoto } from '@/components/admin/photos-list'
import TaxonomyManager from '@/components/admin/taxonomy-manager'
import JournalManager from '@/components/admin/journal-manager'
import { OrdersManager, MessagesManager } from '@/components/admin/orders-manager'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, ArrowLeft, ShieldAlert } from 'lucide-react'

export const Route = createFileRoute('/admin')({
  head: () => ({
    meta: [{ title: 'Admin — Manage the shop' }],
  }),
  component: AdminPage,
})

function AdminPage() {
  const { user, loading, isAdmin, adminLoading } = useAuth()
  const navigate = useNavigate()

  const [categories, setCategories] = useState<Category[]>([])
  const [collections, setCollections] = useState<Collection[]>([])
  const [photos, setPhotos] = useState<AdminPhoto[]>([])
  const [photosLoading, setPhotosLoading] = useState(true)
  const [editId, setEditId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!loading && !user) navigate({ to: '/signin' })
  }, [loading, user, navigate])

  const loadTaxonomy = useCallback(() => {
    Promise.all([api<{ items: Category[] }>('/api/categories'), api<{ items: Collection[] }>('/api/collections')])
      .then(([c, col]) => {
        setCategories(c.items)
        setCollections(col.items)
      })
      .catch(() => {})
  }, [])

  const loadPhotos = useCallback(async () => {
    setPhotosLoading(true)
    try {
      setPhotos((await api<{ items: AdminPhoto[] }>('/api/admin/photos', { auth: true })).items)
    } catch {
      setPhotos([])
    }
    setPhotosLoading(false)
  }, [])

  useEffect(() => {
    loadTaxonomy()
  }, [loadTaxonomy])
  useEffect(() => {
    if (isAdmin) loadPhotos()
  }, [isAdmin, loadPhotos])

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

      <div className="mb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Admin</p>
        <h1 className="font-playfair text-3xl font-bold">Manage your shop</h1>
      </div>

      {notice && (
        <div className="mb-6 rounded-lg bg-secondary px-4 py-3 text-sm flex items-start justify-between gap-4" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="text-muted-foreground hover:text-foreground text-xs">Dismiss</button>
        </div>
      )}

      <Tabs defaultValue="photos">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="photos">Photos</TabsTrigger>
          <TabsTrigger value="organise">Categories &amp; collections</TabsTrigger>
          <TabsTrigger value="journal">Journal</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
        </TabsList>

        <TabsContent value="photos" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-10">
            <div>
              <h2 className="font-playfair text-xl font-bold mb-4">{editId ? 'Edit photo' : 'Upload a photo'}</h2>
              <PhotoForm
                editId={editId}
                categories={categories}
                collections={collections}
                onCancelEdit={() => setEditId(null)}
                onDone={(m) => {
                  setNotice(m)
                  setEditId(null)
                  loadPhotos()
                  loadTaxonomy()
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              />
            </div>
            <div>
              <h2 className="font-playfair text-xl font-bold mb-4">Your photos</h2>
              <PhotosList
                photos={photos}
                loading={photosLoading}
                onEdit={(id) => {
                  setEditId(id)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                onChanged={() => {
                  loadPhotos()
                  loadTaxonomy()
                }}
                onMessage={setNotice}
              />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="organise" className="mt-6 space-y-12">
          <section>
            <h2 className="font-playfair text-xl font-bold mb-4">Categories</h2>
            <TaxonomyManager kind="categories" items={categories as any} onChanged={loadTaxonomy} />
          </section>
          <section>
            <h2 className="font-playfair text-xl font-bold mb-4">Collections</h2>
            <TaxonomyManager kind="collections" items={collections as any} onChanged={loadTaxonomy} />
          </section>
        </TabsContent>

        <TabsContent value="journal" className="mt-6"><JournalManager /></TabsContent>
        <TabsContent value="orders" className="mt-6"><OrdersManager /></TabsContent>
        <TabsContent value="messages" className="mt-6"><MessagesManager /></TabsContent>
      </Tabs>
    </div>
  )
}
