import { Link } from '@tanstack/react-router';
import { AppImage } from '@/components/ui/app-image';
import { ArrowRight } from 'lucide-react';
import type { JournalPost } from '@/lib/supabase';
import { format } from 'date-fns';

type Props = { posts: JournalPost[] };

const categoryColors: Record<string, string> = {
  story: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  equipment: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  technique: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  travel: 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300',
};

export default function JournalSection({ posts }: Props) {
  if (!posts.length) return null;

  return (
    <section className="bg-secondary py-20">
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">
              Editorial
            </p>
            <h2 className="font-playfair text-3xl sm:text-4xl font-bold">The Journal</h2>
          </div>
          <Link
            to="/journal"
            className="hidden sm:flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors group"
          >
            All articles
            <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {posts.map((post) => (
            <Link
              key={post.id}
              to="/journal/$slug" params={{ slug: post.slug }}
              className="group bg-background rounded-2xl overflow-hidden border border-border hover:shadow-lg transition-shadow"
            >
              <div className="aspect-video relative overflow-hidden bg-secondary">
                {post.cover_url && (
                  <AppImage
                    src={`${post.cover_url}?auto=compress&cs=tinysrgb&w=600`}
                    alt={post.title}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, 33vw"
                  />
                )}
              </div>
              <div className="p-5 space-y-3">
                <span className={`inline-block text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full ${categoryColors[post.category] || categoryColors.story}`}>
                  {post.category}
                </span>
                <h3 className="font-playfair font-bold text-lg leading-snug group-hover:text-muted-foreground transition-colors">
                  {post.title}
                </h3>
                {post.excerpt && (
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                    {post.excerpt}
                  </p>
                )}
                <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
                  <span>{post.author}</span>
                  {post.published_at && (
                    <span>{format(new Date(post.published_at), 'MMM d, yyyy')}</span>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
