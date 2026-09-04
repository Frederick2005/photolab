import { createFileRoute, Link } from '@tanstack/react-router'
import { supabase } from '@/lib/supabase'
import type { JournalPost } from '@/lib/supabase'
import { AppImage } from '@/components/ui/app-image'
import { format } from 'date-fns'

const categoryColors: Record<string, string> = {
  story: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  equipment: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  technique: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  travel: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
}

async function getPosts(): Promise<JournalPost[]> {
  const { data } = await supabase
    .from('journal_posts')
    .select('*')
    .eq('published', true)
    .order('published_at', { ascending: false })
  return (data || []) as JournalPost[]
}

export const Route = createFileRoute('/journal/')({
  loader: () => getPosts(),
  head: () => ({
    meta: [
      { title: 'Journal' },
      { name: 'description', content: 'Photography stories, travel diaries, equipment reviews, and behind-the-scenes.' },
    ],
  }),
  component: JournalPage,
})

function JournalPage() {
  const posts = Route.useLoaderData()

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-16 page-enter">
      <div className="mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Editorial</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">The Journal</h1>
        <p className="text-muted-foreground text-sm mt-2 max-w-md">
          Photography stories, travel diaries, equipment notes, and the thinking behind the images.
        </p>
      </div>

      {posts.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">No posts published yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post, i) => (
            <Link
              key={post.id}
              to="/journal/$slug" params={{ slug: post.slug }}
              className={`group bg-secondary rounded-2xl overflow-hidden border border-border hover:shadow-lg transition-shadow ${i === 0 ? 'md:col-span-2 lg:col-span-1' : ''}`}
            >
              <div className="aspect-video relative overflow-hidden bg-border">
                {post.cover_url && (
                  <AppImage
                    src={`${post.cover_url}?auto=compress&cs=tinysrgb&w=700`}
                    alt={post.title}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                )}
              </div>
              <div className="p-5 sm:p-6 space-y-3">
                <span className={`inline-block text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full ${categoryColors[post.category] || categoryColors.story}`}>
                  {post.category}
                </span>
                <h2 className="font-playfair font-bold text-xl leading-snug group-hover:text-muted-foreground transition-colors">
                  {post.title}
                </h2>
                {post.excerpt && (
                  <p className="text-sm text-muted-foreground line-clamp-3 leading-relaxed">
                    {post.excerpt}
                  </p>
                )}
                <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground border-t border-border">
                  <span>{post.author}</span>
                  {post.published_at && (
                    <span>{format(new Date(post.published_at), 'MMMM d, yyyy')}</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
