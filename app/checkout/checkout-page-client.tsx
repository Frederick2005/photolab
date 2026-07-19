'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCart } from '@/lib/cart-store';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { Loader2, ShoppingBag, Check, ArrowLeft, Mail, Smartphone, MapPin } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

type PaymentMethod = 'mtn' | 'airtel';

export default function CheckoutPage() {
  const { items, total, clearCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mtn');
  const [phone, setPhone] = useState('');
  const [mmName, setMmName] = useState('');
  const hasPrintItems = items.some((i) => i.productType === 'print');
  const [shipping, setShipping] = useState({ name: '', address: '', city: '', postal: '', country: '' });
  const [shippingError, setShippingError] = useState('');

  const USD_TO_UGX_RATE = 3800;
  const totalUgx = Math.round(total * USD_TO_UGX_RATE);

  const cancelled = searchParams.get('status') === 'cancelled';
  const statusSuccess = searchParams.get('status') === 'success';

  useEffect(() => {
    if (!authLoading && !user) router.push('/signin?redirect=checkout');
  }, [authLoading, user, router]);

  useEffect(() => {
    if (statusSuccess) {
      setSuccess(true);
      clearCart();
    }
  }, [statusSuccess, clearCart]);

  if (authLoading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (success) {
    return (
      <div className="max-w-screen-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
          <Check size={28} className="text-green-600 dark:text-green-400" />
        </div>
        <h1 className="font-playfair text-2xl font-bold">Payment Successful!</h1>
        <p className="text-sm text-muted-foreground">Your order has been confirmed. Check your account for details.</p>
        <Link href="/account" className="inline-block text-sm font-medium underline underline-offset-4">
          View your orders →
        </Link>
      </div>
    );
  }

  if (items.length === 0 && !cancelled) {
    return (
      <div className="max-w-screen-md mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingBag size={40} className="text-muted-foreground/40 mx-auto" />
        <h1 className="font-playfair text-2xl font-bold">Your cart is empty</h1>
        <p className="text-sm text-muted-foreground">Add some photographs before checking out.</p>
        <Link href="/explore" className="inline-block text-sm font-medium underline underline-offset-4">
          Browse gallery →
        </Link>
      </div>
    );
  }

  async function handleCheckout() {
    setProcessing(true);
    setError('');

    if (!phone.trim()) {
      setError('Please enter your mobile money phone number.');
      setProcessing(false);
      return;
    }

    if (hasPrintItems) {
      if (!shipping.name.trim() || !shipping.address.trim() || !shipping.city.trim() || !shipping.country.trim()) {
        setShippingError('Please fill in all shipping address fields for your print order.');
        setProcessing(false);
        return;
      }
      setShippingError('');
    }

    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/flutterwave-mobilemoney`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            items: items.map((i) => ({
              photoId: i.photoId,
              title: i.title,
              photographer: i.photographer,
              productType: i.productType,
              frameName: i.frameName,
              sizeName: i.sizeName,
              license: i.license,
              quantity: i.quantity,
              unitPrice: i.unitPrice,
            })),
            origin: window.location.origin,
            phone: phone.trim(),
            provider: paymentMethod,
            email: user.email,
            name: mmName.trim() || user.email,
            shippingAddress: hasPrintItems ? shipping : null,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Checkout failed. Please try again.");
        setProcessing(false);
        return;
      }

      if (data.flwResponse?.data?.link) {
        clearCart();
        window.location.href = data.flwResponse.data.link;
      } else if (data.flwResponse?.data?.redirect_url) {
        clearCart();
        window.location.href = data.flwResponse.data.redirect_url;
      } else {
        clearCart();
        setSuccess(true);
      }
    } catch (err) {
      setError("Network error. Please try again.");
      setProcessing(false);
    }
  }

  const paymentMethods: { key: PaymentMethod; label: string; description: string; placeholder: string }[] = [
    { key: 'mtn', label: 'MTN Mobile Money', description: 'Pay with your MTN MoMo wallet', placeholder: '077XXXXXXXX' },
    { key: 'airtel', label: 'Airtel Money', description: 'Pay with your Airtel Money wallet', placeholder: '070XXXXXXXX' },
  ];

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 py-10 page-enter">
      <Link href="/explore" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-6">
        <ArrowLeft size={13} /> Continue Shopping
      </Link>

      <h1 className="font-playfair text-3xl font-bold mb-8">Checkout</h1>

      {cancelled && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm rounded-lg px-4 py-3 mb-6">
          Payment was cancelled. Your cart is still intact — try again when ready.
        </div>
      )}

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-lg px-4 py-3 mb-6">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Order Summary */}
        <div className="space-y-4">
          <h2 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Order Summary</h2>
          <div className="bg-secondary rounded-2xl divide-y divide-border">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-3 p-4">
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-background shrink-0 relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-tight truncate">{item.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {item.productType === "digital"
                      ? `Digital · ${item.license}`
                      : `Print · ${item.sizeName} · ${item.frameName}`}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-semibold">${(item.unitPrice * item.quantity).toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground">Qty {item.quantity}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-secondary rounded-2xl p-5 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-semibold">${total.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Shipping</span>
              <span className="font-semibold">{total >= 150 ? "Free" : "$0.00"}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Tax</span>
              <span className="font-semibold">$0.00</span>
            </div>
            <div className="flex justify-between pt-2 border-t border-border">
              <span className="font-semibold">Total</span>
              <div className="text-right">
                <p className="font-playfair text-2xl font-bold">${total.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">≈ UGX {totalUgx.toLocaleString()}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Shipping address (for print orders) */}
        {hasPrintItems && (
          <div className="space-y-4">
            <h2 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Shipping Address</h2>
            <div className="bg-secondary rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin size={14} />
                <span>Required for print orders</span>
              </div>
              {shippingError && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs rounded-lg px-3 py-2">
                  {shippingError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium">Full Name</label>
                  <input
                    value={shipping.name}
                    onChange={(e) => setShipping({ ...shipping, name: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Recipient name"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium">Street Address</label>
                  <input
                    value={shipping.address}
                    onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="123 Main Street, Apt 4B"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">City</label>
                  <input
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="City"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Postal Code</label>
                  <input
                    value={shipping.postal}
                    onChange={(e) => setShipping({ ...shipping, postal: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Postal code"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium">Country</label>
                  <input
                    value={shipping.country}
                    onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    placeholder="Country"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Payment */}
        <div className="space-y-4">
          <h2 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Payment Method</h2>
          <div className="bg-secondary rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Mail size={14} />
              <span>Signed in as <span className="font-medium text-foreground">{user.email}</span></span>
            </div>

            {/* Payment method selector */}
            <div className="space-y-2">
              {paymentMethods.map(({ key, label, description, placeholder: ph }) => (
                <button
                  key={key}
                  onClick={() => { setPaymentMethod(key); setPhone(''); }}
                  className={cn(
                    'w-full flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left',
                    paymentMethod === key
                      ? 'border-foreground bg-background'
                      : 'border-border bg-background hover:border-muted-foreground/40'
                  )}
                >
                  <Smartphone size={18} className={paymentMethod === key ? 'text-foreground' : 'text-muted-foreground'} />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{description}</p>
                  </div>
                  <div className={cn(
                    'w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors',
                    paymentMethod === key ? 'border-foreground bg-foreground' : 'border-muted-foreground/30'
                  )}>
                    {paymentMethod === key && <Check size={12} className="text-background" />}
                  </div>
                </button>
              ))}
            </div>

            {/* Mobile money fields */}
            <div className="space-y-3 pt-1 page-enter">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {paymentMethod === 'mtn' ? 'MTN MoMo Number' : 'Airtel Money Number'}
                </label>
                <div className="relative">
                  <Smartphone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={paymentMethod === 'mtn' ? '077XXXXXXXX' : '070XXXXXXXX'}
                    className="w-full pl-9 pr-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Full Name (optional)
                </label>
                <input
                  type="text"
                  value={mmName}
                  onChange={(e) => setMmName(e.target.value)}
                  placeholder="Your registered name"
                  className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                You will receive a payment prompt on your phone. Approve the request to complete your purchase.
              </p>
            </div>

            <button
              onClick={handleCheckout}
              disabled={processing}
              className="w-full flex items-center justify-center gap-2 bg-foreground text-background font-semibold text-sm py-4 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {processing ? (
                <><Loader2 size={16} className="animate-spin" /> Processing…</>
              ) : (
                <><Smartphone size={15} /> Pay UGX {totalUgx.toLocaleString()} via {paymentMethod === 'mtn' ? 'MTN MoMo' : 'Airtel Money'}</>
              )}
            </button>

            <p className="text-xs text-muted-foreground text-center">
              By completing your purchase, you agree to our Terms of Service and Licensing Agreement.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
