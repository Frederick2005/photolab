import { useState, useEffect, useRef } from 'react';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { useCart } from '@/lib/cart-store';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { Loader2, ShoppingBag, Check, ArrowLeft, Mail, Smartphone, MapPin, Clock } from 'lucide-react';
import { Link } from '@tanstack/react-router';
import { cn } from '@/lib/utils';

type PaymentMethod = 'mtn' | 'airtel';
type CheckoutState = 'form' | 'processing' | 'verifying' | 'success' | 'cancelled';

function CheckoutPage() {
  const { items, total, clearCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const searchParams = Route.useSearch();
  const [state, setState] = useState<CheckoutState>('form');
  const [error, setError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mtn');
  const [phone, setPhone] = useState('');
  const [mmName, setMmName] = useState('');
  const [exchangeRate, setExchangeRate] = useState(3800);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const hasPrintItems = items.some((i) => i.productType === 'print');
  const [shipping, setShipping] = useState({ name: '', address: '', city: '', postal: '', country: '' });
  const [shippingError, setShippingError] = useState('');
  const pollRef = useRef<NodeJS.Timeout | null>(null);
  const cartClearedRef = useRef(false);

  const totalUgx = Math.round(total * exchangeRate);
  const orderIdParam = searchParams.order ?? null;
  const cancelled = searchParams.status === 'cancelled';

  useEffect(() => {
    if (!authLoading && !user) navigate({ to: '/signin', search: { redirect: 'checkout' } });
  }, [authLoading, user, navigate]);

  // When redirected back from Flutterwave with ?order=ID, verify the actual order status
  useEffect(() => {
    if (!orderIdParam || !user) return;
    setState('verifying');
    setPendingOrderId(orderIdParam);

    let attempts = 0;
    const maxAttempts = 20;

    const poll = async () => {
      attempts++;
      const { data: order, error } = await supabase
        .from('orders')
        .select('id, status')
        .eq('id', orderIdParam)
        .eq('user_id', user.id)
        .maybeSingle();

      if (error || !order) {
        setState('form');
        setError('Could not verify your order. Please check your account for details.');
        return;
      }

      if (order.status === 'paid') {
        if (!cartClearedRef.current) {
          clearCart();
          cartClearedRef.current = true;
        }
        setState('success');
        return;
      }

      if (order.status === 'failed') {
        setState('form');
        setError('Payment was not completed. Please try again.');
        return;
      }

      if (attempts >= maxAttempts) {
        setState('form');
        setError('Payment is still being processed. Check your account for updates shortly.');
        return;
      }

      pollRef.current = setTimeout(poll, 3000);
    };

    poll();

    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, [orderIdParam, user, clearCart]);

  if (authLoading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (state === 'success') {
    return (
      <div className="max-w-screen-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center mx-auto">
          <Check size={28} className="text-green-600 dark:text-green-400" />
        </div>
        <h1 className="font-playfair text-2xl font-bold">Payment Successful</h1>
        <p className="text-sm text-muted-foreground">Your order has been confirmed. A receipt has been sent to your email.</p>
        <Link to="/account" className="inline-block text-sm font-medium underline underline-offset-4">
          View your orders →
        </Link>
      </div>
    );
  }

  if (state === 'verifying') {
    return (
      <div className="max-w-screen-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto">
          <Clock size={28} className="text-muted-foreground animate-pulse" />
        </div>
        <h1 className="font-playfair text-2xl font-bold">Verifying Payment</h1>
        <p className="text-sm text-muted-foreground">Please wait while we confirm your payment with Flutterwave…</p>
        <Loader2 size={20} className="animate-spin text-muted-foreground mx-auto" />
      </div>
    );
  }

  if (items.length === 0 && !cancelled && !orderIdParam) {
    return (
      <div className="max-w-screen-md mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingBag size={40} className="text-muted-foreground/40 mx-auto" />
        <h1 className="font-playfair text-2xl font-bold">Your cart is empty</h1>
        <p className="text-sm text-muted-foreground">Add some photographs before checking out.</p>
        <Link to="/explore" className="inline-block text-sm font-medium underline underline-offset-4">
          Browse gallery →
        </Link>
      </div>
    );
  }

  async function handleCheckout() {
    if (!user) {
      setError('You must be signed in to check out.');
      setState('form');
      return;
    }
    setState('processing');
    setError('');

    if (!phone.trim()) {
      setError('Please enter your mobile money phone number.');
      setState('form');
      return;
    }

    if (hasPrintItems) {
      if (!shipping.name.trim() || !shipping.address.trim() || !shipping.city.trim() || !shipping.country.trim()) {
        setShippingError('Please fill in all shipping address fields for your print order.');
        setState('form');
        return;
      }
      setShippingError('');
    }

    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/flutterwave-mobilemoney`,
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
              frameId: i.frameId,
              sizeId: i.sizeId,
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
        setState('form');
        return;
      }

      if (data.rate) setExchangeRate(data.rate);
      if (data.orderId) setPendingOrderId(data.orderId);

      if (data.flwResponse?.data?.link) {
        window.location.href = data.flwResponse.data.link;
      } else if (data.flwResponse?.data?.redirect_url) {
        window.location.href = data.flwResponse.data.redirect_url;
      } else {
        // No redirect — for mobile money USSD, the charge may complete inline
        // Start polling the order status
        if (data.orderId) {
          setPendingOrderId(data.orderId);
          setState('verifying');

          let attempts = 0;
          const poll = async () => {
            attempts++;
            const { data: order } = await supabase
              .from('orders')
              .select('id, status')
              .eq('id', data.orderId)
              .eq('user_id', user.id)
              .maybeSingle();

            if (order?.status === 'paid') {
              if (!cartClearedRef.current) {
                clearCart();
                cartClearedRef.current = true;
              }
              setState('success');
              return;
            }
            if (order?.status === 'failed') {
              setState('form');
              setError('Payment was not completed. Please try again.');
              return;
            }
            if (attempts < 20) {
              pollRef.current = setTimeout(poll, 3000);
            } else {
              setState('form');
              setError('Payment is still being processed. Check your account for updates shortly.');
            }
          };
          poll();
        } else {
          setState('form');
          setError('Unable to initiate payment. Please try again.');
        }
      }
    } catch (err) {
      setError("Network error. Please try again.");
      setState('form');
    }
  }

  const paymentMethods: { key: PaymentMethod; label: string; description: string; placeholder: string }[] = [
    { key: 'mtn', label: 'MTN Mobile Money', description: 'Pay with your MTN MoMo wallet', placeholder: '077XXXXXXXX' },
    { key: 'airtel', label: 'Airtel Money', description: 'Pay with your Airtel Money wallet', placeholder: '070XXXXXXXX' },
  ];

  const isReadOnly = state === 'processing';

  return (
    <div className="max-w-screen-lg mx-auto px-4 sm:px-6 py-10 page-enter">
      <Link to="/explore" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors mb-6">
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
                    disabled={isReadOnly}
                    value={shipping.name}
                    onChange={(e) => setShipping({ ...shipping, name: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                    placeholder="Recipient name"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium">Street Address</label>
                  <input
                    disabled={isReadOnly}
                    value={shipping.address}
                    onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                    placeholder="123 Main Street, Apt 4B"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">City</label>
                  <input
                    disabled={isReadOnly}
                    value={shipping.city}
                    onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                    placeholder="City"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Postal Code</label>
                  <input
                    disabled={isReadOnly}
                    value={shipping.postal}
                    onChange={(e) => setShipping({ ...shipping, postal: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                    placeholder="Postal code"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium">Country</label>
                  <input
                    disabled={isReadOnly}
                    value={shipping.country}
                    onChange={(e) => setShipping({ ...shipping, country: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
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
              {paymentMethods.map(({ key, label, description }) => (
                <button
                  key={key}
                  disabled={isReadOnly}
                  onClick={() => { setPaymentMethod(key); setPhone(''); }}
                  className={cn(
                    'w-full flex items-center gap-3 p-4 rounded-xl border-2 transition-all text-left disabled:opacity-50',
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
                    disabled={isReadOnly}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={paymentMethod === 'mtn' ? '077XXXXXXXX' : '070XXXXXXXX'}
                    className="w-full pl-9 pr-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Full Name (optional)
                </label>
                <input
                  type="text"
                  disabled={isReadOnly}
                  value={mmName}
                  onChange={(e) => setMmName(e.target.value)}
                  placeholder="Your registered name"
                  className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50"
                />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                You will receive a payment prompt on your phone. Approve the request to complete your purchase.
              </p>
            </div>

            <button
              onClick={handleCheckout}
              disabled={state === 'processing'}
              className="w-full flex items-center justify-center gap-2 bg-foreground text-background font-semibold text-sm py-4 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {state === 'processing' ? (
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

const checkoutSearchSchema = z.object({
  order: z.string().optional(),
  status: z.string().optional(),
});

export const Route = createFileRoute('/checkout')({
  validateSearch: checkoutSearchSchema,
  component: CheckoutPage,
});
