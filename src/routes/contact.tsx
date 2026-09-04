import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Mail, MapPin, Clock, MessageSquare, Loader2, Check } from 'lucide-react';

export const Route = createFileRoute('/contact')({
  head: () => ({
    meta: [
      { title: 'Contact' },
      { name: 'description', content: 'Get in touch with the Oscar\'s PhotoHub team.' },
    ],
  }),
  component: ContactPage,
});

function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', subject: 'general', message: '' });
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('loading');
    setErrorMsg('');

    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
      const res = await fetch(`${supabaseUrl}/functions/v1/contact-form`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to submit form');
      }

      setStatus('success');
    } catch (err: any) {
      setErrorMsg(err.message || 'Something went wrong');
      setStatus('error');
    }
  }

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-16 page-enter">
      <div className="mb-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2">Get in Touch</p>
        <h1 className="font-playfair text-3xl sm:text-4xl font-bold">Contact Us</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-16">
        {/* Form */}
        <div className="lg:col-span-2">
          {status === 'success' ? (
            <div className="bg-secondary rounded-2xl p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
                <Check size={20} className="text-green-600 dark:text-green-400" />
              </div>
              <h2 className="font-semibold text-lg">Message Sent</h2>
              <p className="text-sm text-muted-foreground">
                Thank you for reaching out. We aim to reply within 1 business day.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {status === 'error' && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-lg px-4 py-3">
                  {errorMsg || 'Failed to submit. Please try again.'}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Name</label>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Email</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="you@example.com"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Subject</label>
                <select
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="w-full px-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="general">General Enquiry</option>
                  <option value="order">Order Support</option>
                  <option value="licensing">Licensing</option>
                  <option value="wholesale">Wholesale / Trade</option>
                  <option value="press">Press</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Message</label>
                <textarea
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  required
                  rows={5}
                  className="w-full px-4 py-2.5 text-sm bg-secondary rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                  placeholder="How can we help?"
                />
              </div>
              <button
                type="submit"
                disabled={status === 'loading'}
                className="flex items-center justify-center gap-2 w-full sm:w-auto px-8 py-3 bg-foreground text-background font-semibold text-sm rounded-xl hover:opacity-90 transition-opacity disabled:opacity-60"
              >
                {status === 'loading' ? <Loader2 size={16} className="animate-spin" /> : 'Send Message'}
              </button>
            </form>
          )}
        </div>

        {/* Info */}
        <div className="space-y-6">
          {[
            { icon: Mail, label: 'Email', value: 'hello@luminalibrary.com' },
            { icon: Clock, label: 'Response time', value: 'Within 1 business day' },
            { icon: MapPin, label: 'Studio', value: 'London, United Kingdom' },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-secondary flex items-center justify-center shrink-0">
                <Icon size={15} className="text-muted-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{label}</p>
                <p className="text-sm font-medium mt-0.5">{value}</p>
              </div>
            </div>
          ))}

          <div className="bg-secondary rounded-2xl p-5 space-y-2">
            <div className="flex items-center gap-2">
              <MessageSquare size={14} />
              <p className="text-sm font-semibold">FAQs</p>
            </div>
            {['How do I download my purchase?', 'What is your return policy?', 'Do you offer wholesale pricing?', 'How are prints packaged?'].map((q) => (
              <p key={q} className="text-xs text-muted-foreground hover:text-foreground cursor-pointer transition-colors pl-5">
                → {q}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
