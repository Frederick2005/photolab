import { createFileRoute, notFound, Link } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import { AppImage } from '@/components/ui/app-image'
import { ArrowLeft } from 'lucide-react'
import { format } from 'date-fns'

async function getPost(slug: string) {
  const { data } = await supabase
    .from('journal_posts')
    .select('*')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle()
  return data
}

export const Route = createFileRoute('/journal/$slug')({
  loader: async ({ params }) => {
    const post = await getPost(params.slug)
    if (!post) throw notFound()
    return post
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [{ title: loaderData.title }, { name: 'description', content: loaderData.excerpt || undefined }]
      : [{ title: 'Journal' }],
  }),
  component: JournalPostPage,
})

function JournalPostPage() {
  const post = Route.useLoaderData()
  const siteUrl = import.meta.env.VITE_SITE_URL || 'https://luminalibrary.com'
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt || undefined,
    image: post.cover_url || undefined,
    author: { '@type': 'Person', name: post.author || undefined },
    publisher: { '@type': 'Organization', name: "Oscar's PhotoHub" },
    datePublished: post.published_at || undefined,
    mainEntityOfPage: `${siteUrl}/journal/${post.slug}`,
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <div className="page-enter">
        {/* Hero */}
        <div className="relative h-64 sm:h-96 overflow-hidden">
          {post.cover_url && (
            <AppImage
              src={`${post.cover_url}?auto=compress&cs=tinysrgb&w=1400`}
              alt={post.title}
              fill
              className="object-cover"
              priority
              sizes="100vw"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" />
          <div className="absolute inset-0 flex flex-col justify-end p-6 sm:p-12 max-w-screen-xl mx-auto">
            <Link to="/journal" className="flex items-center gap-1.5 text-white/60 text-xs hover:text-white transition-colors mb-4">
              <ArrowLeft size={13} /> The Journal
            </Link>
            <p className="text-white/60 text-xs uppercase tracking-wider mb-2">{post.category}</p>
            <h1 className="text-white font-playfair text-3xl sm:text-5xl font-bold max-w-2xl leading-tight">{post.title}</h1>
            <p className="text-white/60 text-sm mt-3">
              {post.author} · {post.published_at ? format(new Date(post.published_at), 'MMMM d, yyyy') : ''}
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
          {post.excerpt && (
            <p className="font-playfair text-lg sm:text-xl italic text-muted-foreground leading-relaxed mb-8 border-l-2 border-foreground pl-6">
              {post.excerpt}
            </p>
          )}
          {post.body ? (
            <div className="prose prose-neutral dark:prose-invert max-w-none text-sm leading-relaxed">
              {post.body}
            </div>
          ) : (
            <p className="text-muted-foreground text-sm leading-relaxed">
              Full article coming soon. Subscribe to our newsletter to be notified when new stories are published.
            </p>
          )}
        </div>
      </div>
    </>
  )
}
