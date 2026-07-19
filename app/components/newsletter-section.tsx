'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Mail, Loader2, Check } from 'lucide-react';

export default function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes('@')) return;
    setStatus('loading');

    const { error } = await supabase
      .from('newsletter_subscribers')
      .insert({ email });

    if (error) {
      if (error.code === '23505') {
        setStatus('success');
      } else {
        setStatus('error');
        setErrorMsg('Something went wrong. Please try again.');
      }
    } else {
      setStatus('success');
    }
  }

  return (
    <section className="max-w-screen-xl mx-auto px-4 sm:px-6 py-20">
      <div className="relative overflow-hidden rounded-3xl bg-foreground text-background px-6 sm:px-12 py-16 sm:py-20 text-center">
        {/* Decorative */}
        <div className="absolute inset-0 opacity-5" style={{
          backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 50%, white 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }} />

        <div className="relative z-10 max-w-lg mx-auto space-y-6">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-background/10">
            <Mail size={20} className="text-background" />
          </div>

          <div>
            <h2 className="font-playfair text-3xl sm:text-4xl font-bold">
              Inspiration, delivered.
            </h2>
            <p className="text-background/60 text-sm sm:text-base mt-3 leading-relaxed">
              New collections, behind-the-scenes stories, and exclusive early access to limited edition releases. No spam, ever.
            </p>
          </div>

          {status === 'success' ? (
            <div className="flex items-center justify-center gap-2 text-background/90 font-medium">
              <Check size={18} className="text-green-400" />
              You&apos;re on the list. Welcome!
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-sm mx-auto">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your@email.com"
                required
                className="flex-1 px-4 py-3 rounded-xl bg-background/10 text-background placeholder-background/40 border border-background/20 focus:outline-none focus:border-background/60 text-sm"
              />
              <button
                type="submit"
                disabled={status === 'loading'}
                className="flex items-center justify-center gap-2 px-6 py-3 bg-background text-foreground font-semibold text-sm rounded-xl hover:bg-background/90 transition-colors disabled:opacity-60 shrink-0"
              >
                {status === 'loading' ? <Loader2 size={16} className="animate-spin" /> : 'Subscribe'}
              </button>
            </form>
          )}

          {status === 'error' && (
            <p className="text-red-400 text-sm">{errorMsg}</p>
          )}
        </div>
      </div>
    </section>
  );
}
