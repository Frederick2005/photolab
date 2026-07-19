'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Cookie, X } from 'lucide-react';

const CONSENT_KEY = 'oscars-photohub-cookie-consent';

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const consent = localStorage.getItem(CONSENT_KEY);
      if (!consent) setVisible(true);
    } catch {}
  }, []);

  function dismiss(value: 'accepted' | 'rejected') {
    try {
      localStorage.setItem(CONSENT_KEY, value);
    } catch {}
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 p-4 sm:p-6">
      <div className="max-w-screen-lg mx-auto bg-foreground text-background rounded-2xl shadow-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="w-10 h-10 rounded-xl bg-background/10 flex items-center justify-center shrink-0">
          <Cookie size={18} />
        </div>
        <div className="flex-1 text-sm">
          <p className="leading-relaxed">
            We use cookies to remember your preferences, maintain your cart, and improve your experience. By continuing, you agree to our{' '}
            <Link href="/cookies" className="underline underline-offset-2 hover:opacity-70">Cookie Policy</Link>.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => dismiss('rejected')}
            className="px-4 py-2 text-xs font-medium bg-background/10 rounded-lg hover:bg-background/20 transition-colors"
          >
            Decline
          </button>
          <button
            onClick={() => dismiss('accepted')}
            className="px-4 py-2 text-xs font-semibold bg-background text-foreground rounded-lg hover:opacity-90 transition-opacity"
          >
            Accept
          </button>
          <button
            onClick={() => dismiss('rejected')}
            aria-label="Dismiss"
            className="p-1.5 rounded-lg hover:bg-background/10 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
