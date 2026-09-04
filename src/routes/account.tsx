import { useState, useEffect } from 'react';
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { Loader2, Package, Download, User as UserIcon, LogOut, Mail, ShoppingBag, ArrowLeft, MapPin, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type Order = {
  id: string;
  status: string;
  total: number;
  created_at: string;
  shipping_address: any;
};

type OrderItem = {
  id: string;
  order_id: string;
  photo_id: string;
  product_type: string;
  license: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  photos: {
    title: string;
    image_url: string;
    thumb_url: string | null;
    photographer: string;
    slug: string;
  } | null;
};

type Tab = 'overview' | 'orders' | 'downloads' | 'profile';

function AccountPage() {
  const { user, loading, signOut, resetPassword, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('overview');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [orderItemsLoading, setOrderItemsLoading] = useState(false);
  const [downloadItems, setDownloadItems] = useState<OrderItem[]>([]);
  const [downloadsLoading, setDownloadsLoading] = useState(true);
  const [resetEmail, setResetEmail] = useState('');
  const [resetStatus, setResetStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  useEffect(() => {
    if (!loading && !user) navigate({ to: '/signin' });
  }, [loading, user, navigate]);

  useEffect(() => {
    if (user) {
      supabase
        .from('orders')
        .select('id, status, total, created_at, shipping_address')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .then(({ data }) => {
          setOrders((data || []) as Order[]);
          setOrdersLoading(false);
        });

      // Fetch paid digital order items for downloads tab
      fetchDownloadItems(user.id);
    }
  }, [user]);

  async function fetchDownloadItems(userId: string) {
    const { data: paidOrders } = await supabase
      .from('orders')
      .select('id')
      .eq('user_id', userId)
      .eq('status', 'paid');

    if (!paidOrders || paidOrders.length === 0) {
      setDownloadsLoading(false);
      return;
    }

    const orderIds = paidOrders.map((o) => o.id);
    const { data: items } = await supabase
      .from('order_items')
      .select(`
        id, order_id, photo_id, product_type, license, quantity, unit_price, total_price,
        photos ( title, image_url, thumb_url, photographer, slug )
      `)
      .in('order_id', orderIds)
      .eq('product_type', 'digital');

    setDownloadItems((items || []) as unknown as OrderItem[]);
    setDownloadsLoading(false);
  }

  async function loadOrderItems(orderId: string) {
    setSelectedOrder(orderId);
    setOrderItemsLoading(true);
    const { data } = await supabase
      .from('order_items')
      .select(`
        id, order_id, photo_id, product_type, license, quantity, unit_price, total_price,
        photos ( title, image_url, thumb_url, photographer, slug )
      `)
      .eq('order_id', orderId);

    setOrderItems((data || []) as unknown as OrderItem[]);
    setOrderItemsLoading(false);
  }

  async function handleDownload(item: OrderItem) {
    if (!user) return;
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) return;

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/secure-download?order_item_id=${item.id}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Download failed');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement('a');
      a.href = url;
      a.download = `${item.photos?.title?.replace(/[^a-zA-Z0-9]/g, '_') || 'download'}.jpg`;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Download error:', err);
    }
  }

  async function handleResetPassword() {
    if (!resetEmail.trim()) return;
    setResetStatus('loading');
    const { error } = await resetPassword(resetEmail.trim());
    if (error) {
      setResetStatus('error');
    } else {
      setResetStatus('success');
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 size={24} className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const tabs: { key: Tab; label: string; icon: typeof Package }[] = [
    { key: 'overview', label: 'Overview', icon: UserIcon },
    { key: 'orders', label: 'Orders', icon: Package },
    { key: 'downloads', label: 'Downloads', icon: Download },
    { key: 'profile', label: 'Profile', icon: Mail },
  ];

  const paidOrders = orders.filter((o) => o.status === 'paid');
  const totalSpent = orders.reduce((s, o) => s + (o.total || 0), 0);

  return (
    <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-10 page-enter">
      <div className="mb-8">
        <h1 className="font-playfair text-3xl font-bold">My Account</h1>
        <p className="text-sm text-muted-foreground mt-1">Welcome back, {user.email}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar */}
        <aside className="lg:col-span-1">
          <nav className="space-y-1">
            {tabs.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => { setTab(key); setSelectedOrder(null); }}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors',
                  tab === key
                    ? 'bg-foreground text-background'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                )}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
            <button
              onClick={async () => { await signOut(); navigate({ to: '/' }); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <LogOut size={16} /> Sign Out
            </button>
          </nav>
        </aside>

        {/* Content */}
        <div className="lg:col-span-3">
          {tab === 'overview' && (
            <div className="space-y-6">
              {isAdmin && (
                <Link
                  to="/admin"
                  className="flex items-center justify-between bg-foreground text-background rounded-2xl p-5 hover:opacity-90 transition-opacity"
                >
                  <div>
                    <p className="text-xs uppercase tracking-wider opacity-70">Admin</p>
                    <p className="font-playfair text-lg font-bold mt-0.5">Upload &amp; manage photos</p>
                  </div>
                  <ArrowLeft size={16} className="rotate-180" />
                </Link>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Total Orders', value: orders.length, icon: Package },
                  { label: 'Downloads', value: downloadItems.length, icon: Download },
                  { label: 'Total Spent', value: `$${totalSpent.toFixed(2)}`, icon: ShoppingBag },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label} className="bg-secondary rounded-2xl p-5">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
                      <Icon size={14} className="text-muted-foreground" />
                    </div>
                    <p className="font-playfair text-2xl font-bold">{value}</p>
                  </div>
                ))}
              </div>

              <div className="bg-secondary rounded-2xl p-6">
                <h3 className="font-semibold text-sm mb-4">Recent Orders</h3>
                {ordersLoading ? (
                  <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-muted-foreground" /></div>
                ) : orders.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No orders yet. Start exploring to find your first piece.</p>
                ) : (
                  <div className="space-y-2">
                    {orders.slice(0, 5).map((order) => (
                      <div key={order.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                        <div>
                          <p className="text-sm font-medium">Order #{order.id.slice(0, 8)}</p>
                          <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString()}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={cn(
                            'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                            order.status === 'paid' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                            order.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' :
                            order.status === 'shipped' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                            'bg-secondary text-muted-foreground'
                          )}>{order.status}</span>
                          <span className="text-sm font-semibold">${order.total.toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'orders' && !selectedOrder && (
            <div className="bg-secondary rounded-2xl p-6">
              <h3 className="font-semibold text-sm mb-4">All Orders</h3>
              {ordersLoading ? (
                <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-muted-foreground" /></div>
              ) : orders.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">No orders yet.</p>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <button
                      key={order.id}
                      onClick={() => loadOrderItems(order.id)}
                      className="w-full flex items-center justify-between py-3 border-b border-border last:border-0 hover:bg-background/50 -mx-2 px-2 rounded-lg transition-colors text-left"
                    >
                      <div>
                        <p className="text-sm font-medium">Order #{order.id.slice(0, 8)}</p>
                        <p className="text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString()}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                          order.status === 'paid' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                          order.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' :
                          order.status === 'shipped' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                          'bg-background text-muted-foreground'
                        )}>{order.status}</span>
                        <span className="text-sm font-semibold">${order.total.toFixed(2)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'orders' && selectedOrder && (
            <div className="space-y-4">
              <button
                onClick={() => setSelectedOrder(null)}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft size={13} /> Back to orders
              </button>
              <div className="bg-secondary rounded-2xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="font-semibold text-sm">Order #{selectedOrder.slice(0, 8)}</h3>
                    {orders.find((o) => o.id === selectedOrder) && (
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {new Date(orders.find((o) => o.id === selectedOrder)!.created_at).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  {(() => {
                    const order = orders.find((o) => o.id === selectedOrder);
                    if (!order) return null;
                    return (
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full font-medium capitalize',
                        order.status === 'paid' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' :
                        order.status === 'pending' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' :
                        order.status === 'shipped' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' :
                        'bg-background text-muted-foreground'
                      )}>{order.status}</span>
                    );
                  })()}
                </div>

                {/* Fulfillment timeline */}
                {(() => {
                  const order = orders.find((o) => o.id === selectedOrder);
                  if (!order) return null;
                  const hasPrint = orderItems.some((i) => i.product_type === 'print');
                  if (!hasPrint) return null;

                  const steps = [
                    { key: 'paid', label: 'Payment Confirmed', desc: 'Your order has been paid.' },
                    { key: 'shipped', label: 'Shipped', desc: 'Your print is on the way.' },
                    { key: 'delivered', label: 'Delivered', desc: 'Your print has arrived.' },
                  ];
                  const statusOrder = ['paid', 'shipped', 'delivered'];
                  const currentIdx = statusOrder.indexOf(order.status);
                  if (currentIdx === -1) return null;

                  return (
                    <div className="mb-4 pb-4 border-b border-border">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Fulfillment Status</p>
                      <div className="space-y-3">
                        {steps.map((step, idx) => {
                          const isComplete = idx <= currentIdx;
                          const isCurrent = idx === currentIdx;
                          return (
                            <div key={step.key} className="flex items-start gap-3">
                              <div className={cn(
                                'w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-colors',
                                isComplete ? 'bg-green-500' : 'bg-border'
                              )}>
                                {isComplete && <Check size={11} className="text-white" />}
                              </div>
                              <div>
                                <p className={cn('text-xs font-medium', isComplete ? 'text-foreground' : 'text-muted-foreground')}>
                                  {step.label}
                                </p>
                                <p className="text-[10px] text-muted-foreground mt-0.5">{step.desc}</p>
                              </div>
                              {isCurrent && (
                                <span className="ml-auto text-[10px] text-green-600 dark:text-green-400 font-medium">Current</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* Shipping address */}
                {orders.find((o) => o.id === selectedOrder)?.shipping_address && (
                  <div className="flex items-start gap-2 mb-4 pb-4 border-b border-border">
                    <MapPin size={14} className="text-muted-foreground mt-0.5 shrink-0" />
                    <div className="text-xs text-muted-foreground">
                      <p className="font-medium text-foreground mb-1">Shipping Address</p>
                      {(() => {
                        const addr = orders.find((o) => o.id === selectedOrder)?.shipping_address;
                        if (!addr) return null;
                        return (
                          <div className="space-y-0.5">
                            <p>{addr.name}</p>
                            <p>{addr.address}</p>
                            <p>{addr.city}{addr.postal ? `, ${addr.postal}` : ''}</p>
                            <p>{addr.country}</p>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Items */}
                {orderItemsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-muted-foreground" /></div>
                ) : orderItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No items found.</p>
                ) : (
                  <div className="space-y-3">
                    {orderItems.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 py-3 border-b border-border last:border-0">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-background shrink-0 relative">
                          {item.photos?.thumb_url && (
                            <img src={item.photos.thumb_url} alt={item.photos.title} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{item.photos?.title || 'Untitled'}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {item.product_type === 'digital' ? `Digital · ${item.license || 'Personal'}` : `Print · Qty ${item.quantity}`}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold">${item.total_price.toFixed(2)}</p>
                          {item.product_type === 'digital' && orders.find((o) => o.id === selectedOrder)?.status === 'paid' && (
                            <button
                              onClick={() => handleDownload(item)}
                              className="flex items-center gap-1 text-xs text-foreground hover:opacity-70 mt-1 ml-auto"
                            >
                              <Download size={11} /> Download
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Total */}
                {orderItems.length > 0 && (
                  <div className="flex justify-between pt-4 mt-2 border-t border-border">
                    <span className="font-semibold text-sm">Total</span>
                    <span className="font-semibold text-sm">
                      ${orderItems.reduce((s, i) => s + i.total_price, 0).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'downloads' && (
            <div className="space-y-4">
              <div className="bg-secondary rounded-2xl p-6">
                <h3 className="font-semibold text-sm mb-4">Digital Downloads</h3>
                {downloadsLoading ? (
                  <div className="flex justify-center py-8"><Loader2 size={18} className="animate-spin text-muted-foreground" /></div>
                ) : downloadItems.length === 0 ? (
                  <div className="text-center py-12">
                    <Download size={32} className="text-muted-foreground/40 mx-auto mb-3" />
                    <p className="font-semibold text-sm">No downloads available</p>
                    <p className="text-xs text-muted-foreground mt-1">Your purchased digital downloads will appear here after payment is confirmed.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {downloadItems.map((item) => (
                      <div key={item.id} className="flex items-center gap-3 py-3 border-b border-border last:border-0">
                        <div className="w-14 h-14 rounded-lg overflow-hidden bg-background shrink-0 relative">
                          {item.photos?.thumb_url && (
                            <img src={item.photos.thumb_url} alt={item.photos.title} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{item.photos?.title || 'Untitled'}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {item.photos?.photographer} · {item.license || 'Personal'} License
                          </p>
                        </div>
                        <button
                          onClick={() => handleDownload(item)}
                          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-foreground text-background rounded-lg hover:opacity-90 transition-opacity shrink-0"
                        >
                          <Download size={12} /> Download
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground px-1">
                Downloads are available after payment is confirmed. If your download is not showing, please allow a few minutes for payment processing.
              </p>
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-6 max-w-md">
              <div className="bg-secondary rounded-2xl p-6 space-y-5">
                <h3 className="font-semibold text-sm">Profile</h3>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">Email</label>
                  <p className="text-sm font-medium px-4 py-2.5 bg-background rounded-lg border border-border">{user.email}</p>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground uppercase tracking-wider">User ID</label>
                  <p className="text-xs font-mono px-4 py-2.5 bg-background rounded-lg border border-border text-muted-foreground">{user.id}</p>
                </div>
              </div>

              <div className="bg-secondary rounded-2xl p-6 space-y-5">
                <h3 className="font-semibold text-sm">Reset Password</h3>
                <p className="text-xs text-muted-foreground">Enter your email to receive a password reset link.</p>
                {resetStatus === 'success' ? (
                  <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                    <Check size={15} /> Reset link sent to your email.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <input
                      type="email"
                      value={resetEmail || user.email || ''}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-4 py-2.5 text-sm bg-background rounded-lg border border-border focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    {resetStatus === 'error' && (
                      <p className="text-xs text-red-600 dark:text-red-400">Failed to send reset link. Please try again.</p>
                    )}
                    <button
                      onClick={handleResetPassword}
                      disabled={resetStatus === 'loading'}
                      className="flex items-center justify-center gap-2 w-full px-6 py-2.5 bg-foreground text-background text-sm font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-60"
                    >
                      {resetStatus === 'loading' ? <Loader2 size={14} className="animate-spin" /> : 'Send Reset Link'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export const Route = createFileRoute('/account')({
  component: AccountPage,
});
