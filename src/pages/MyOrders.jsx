
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from '../components/Toaster';
import { api } from '../utils/api';

const statusColors = {
  PLACED: 'bg-yellow-400/10 text-yellow-300 border-yellow-400/30',
  ACCEPTED: 'bg-green-400/10 text-green-300 border-green-400/30',
  PREPARING: 'bg-blue-400/10 text-blue-300 border-blue-400/30',
  READY: 'bg-cyan-400/10 text-cyan-300 border-cyan-400/30',
  OUT_FOR_DELIVERY: 'bg-purple-400/10 text-purple-300 border-purple-400/30',
  DELIVERED: 'bg-green-400/10 text-green-300 border-green-400/30',
  CANCELLED: 'bg-red-400/10 text-red-300 border-red-400/30',
  PENDING: 'bg-yellow-400/10 text-yellow-300 border-yellow-400/30',
  APPROVED: 'bg-green-400/10 text-green-300 border-green-400/30',
  REJECTED: 'bg-red-400/10 text-red-300 border-red-400/30'
};

const normalize = (value) =>
  String(value || '').trim().toUpperCase().replace(/[\s-]+/g, '_');

const getOrderStatus = (order) => {
  const status = normalize(order.status);
  const deliveryStatus = normalize(order.delivery_status);

  if (status === 'CANCELLED') return 'CANCELLED';
  if (deliveryStatus === 'DELIVERED') return 'DELIVERED';

  return status || 'PENDING';
};

const Status = ({ value }) => {
  const status = normalize(value) || 'PENDING';

  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-wide ${
      statusColors[status] || 'border-white/20 bg-white/5 text-white'
    }`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status.replaceAll('_', ' ')}
    </span>
  );
};

const DeleteButton = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title="Hide this order"
    aria-label="Hide this order"
    className="order-button inline-flex h-10 w-10 items-center justify-center rounded-xl border border-red-400/20 bg-red-400/10 text-red-300 hover:border-red-400/50 hover:bg-red-400/20"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-5 w-5">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M10 11v6m4-6v6M5.5 7l1 13h11l1-13M9 7V4h6v3" />
    </svg>
  </button>
);

const Info = ({ label, value }) => (
  <div className="rounded-xl border border-white/5 bg-white/[0.035] p-3">
    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
      {label}
    </p>
    <p className="mt-1 break-words text-sm font-semibold text-slate-200">
      {value || 'Not provided'}
    </p>
  </div>
);

export default function MyOrders() {
  const [orders, setOrders] = useState([]);
  const [bulkOrders, setBulkOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const [hiddenOrders, setHiddenOrders] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('royal_hidden_orders') || '[]');
    } catch {
      return [];
    }
  });

  const hideOrder = (type, order) => {
    const key = `${type}-${order.id}`;
    if (hiddenOrders.includes(key)) return;

    if (!window.confirm('Hide this order from your My Orders page?')) return;

    const updated = [...hiddenOrders, key];
    setHiddenOrders(updated);
    localStorage.setItem('royal_hidden_orders', JSON.stringify(updated));
    toast.success('Order hidden successfully');
  };

  const cancelOrder = async (order) => {
  if (!window.confirm(`Are you sure you want to cancel Order #${order.id}?`)) {
    return;
  }

  try {
    setCancellingOrderId(order.id);

    await api(`/orders/${order.id}/cancel`, {
      method: 'PATCH'
    });

    setOrders(prev =>
      prev.map(item =>
        item.id === order.id
          ? { ...item, status: 'CANCELLED' }
          : item
      )
    );

    toast.success('Order cancelled successfully!');

    loadOrders(true);

  } catch (error) {
    toast.error(error.message || 'Unable to cancel order');
  } finally {
    setCancellingOrderId(null);
  }
};

  async function loadOrders(silent) {
    const isSilent = silent === true;

    if (!isSilent) {
      setLoading(true);
      setRefreshing(true);
      setError('');
    }

    const results = await Promise.allSettled([
      api('/orders/mine'),
      api('/management/my-bulk-orders')
    ]);

    if (results[0].status === 'fulfilled') {
      const result = results[0].value;
      setOrders(Array.isArray(result) ? result : result.orders || []);
    } else if (!isSilent) {
      setError(results[0].reason.message);
    }

    if (results[1].status === 'fulfilled') {
      const result = results[1].value;
      setBulkOrders(Array.isArray(result) ? result : result.bulkOrders || []);
    } else if (!isSilent) {
      setError(prev => prev
        ? `${prev} | Bulk Orders: ${results[1].reason.message}`
        : `Bulk Orders: ${results[1].reason.message}`
      );
    }

    if (!isSilent) {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadOrders();

    window.addEventListener('royal-orders-refresh', loadOrders);

    const timer = setInterval(() => loadOrders(true), 15000);

    return () => {
      window.removeEventListener('royal-orders-refresh', loadOrders);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  const visibleOrders = orders.filter(order => !hiddenOrders.includes(`food-${order.id}`));
  const visibleBulkOrders = bulkOrders.filter(order => !hiddenOrders.includes(`bulk-${order.id}`));

  const foodCount = visibleOrders.length;
  const bulkCount = visibleBulkOrders.length;
  const totalCount = foodCount + bulkCount;

  return (
    <>
      <style>{`
        @keyframes orderFadeUp {
          from { opacity: 0; transform: translateY(25px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes orderGlow {
          0%, 100% { opacity: .12; transform: scale(1); }
          50% { opacity: .25; transform: scale(1.15); }
        }

        .order-enter {
          animation: orderFadeUp .65s ease both;
        }

        .order-glow {
          animation: orderGlow 6s ease-in-out infinite;
        }

        .order-card {
          transition: transform .3s ease, border-color .3s ease, box-shadow .3s ease;
        }

        .order-card:hover {
          transform: translateY(-4px);
          border-color: rgba(251,191,36,.35);
          box-shadow: 0 16px 40px rgba(0,0,0,.18);
        }

        .order-button {
          transition: all .3s ease;
        }

        .order-button:hover {
          transform: translateY(-2px);
        }

        @media (prefers-reduced-motion: reduce) {
          .order-enter, .order-glow {
            animation: none !important;
          }
          .order-card, .order-button {
            transition: none !important;
          }
        }
      `}</style>

      <main className="relative min-h-screen overflow-hidden bg-[#07172b] px-4 pb-20 pt-28 text-white sm:px-6">

        <div className="order-glow pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-amber-500/10 blur-[110px]" />
        <div className="order-glow pointer-events-none absolute -right-40 top-[45%] h-96 w-96 rounded-full bg-blue-500/10 blur-[110px]" />

        <div className="relative mx-auto max-w-6xl">

          {/* HEADER */}
          <div className="order-enter mb-10 flex flex-wrap items-center justify-between gap-5">

            <div>
              <p className="text-xs font-bold tracking-[0.4em] text-amber-400">
                ROYAL SPICE
              </p>

              <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">
                My <span className="text-amber-400">Orders</span>
              </h1>

              <p className="mt-3 text-sm text-slate-400">
                Manage your food orders and event bookings in one place.
              </p>
            </div>

            <button
              onClick={() => loadOrders()}
              disabled={refreshing}
              className="order-button flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-5 py-3 text-sm font-bold text-amber-300 hover:bg-amber-400/20 disabled:opacity-60"
            >
              <span className={refreshing ? 'animate-spin' : ''}>↻</span>
              {refreshing ? 'Refreshing...' : 'Refresh Orders'}
            </button>

          </div>

          {/* SUMMARY */}
          <div className="order-enter mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3">

            <div className="rounded-2xl border border-amber-400/20 bg-gradient-to-br from-[#172e49] to-[#0d2038] p-5">
              <p className="text-sm text-slate-400">Total Orders</p>
              <h2 className="mt-3 text-3xl font-extrabold text-amber-300">
                {loading ? '—' : totalCount}
              </h2>
              <p className="mt-1 text-xs text-slate-500">All your bookings</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0d2038] p-5">
              <p className="text-sm text-slate-400">Food Orders</p>
              <h2 className="mt-3 text-3xl font-extrabold text-white">
                {loading ? '—' : foodCount}
              </h2>
              <p className="mt-1 text-xs text-slate-500">Restaurant orders</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0d2038] p-5">
              <p className="text-sm text-slate-400">Bulk Bookings</p>
              <h2 className="mt-3 text-3xl font-extrabold text-white">
                {loading ? '—' : bulkCount}
              </h2>
              <p className="mt-1 text-xs text-slate-500">Special events</p>
            </div>

          </div>

          {loading && (
            <div className="rounded-2xl border border-white/10 bg-[#0d2038] py-16 text-center">
              <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-amber-400/20 border-t-amber-400" />
              <p className="mt-4 text-sm text-slate-400">
                Loading your orders...
              </p>
            </div>
          )}

          {error && (
            <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {!loading && (
            <>

              {/* FOOD ORDERS */}
              <section className="order-enter mb-14">

                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold tracking-[0.25em] text-amber-400">
                      YOUR MEALS
                    </p>
                    <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                      Food Orders
                    </h2>
                  </div>

                  <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-300">
                    {foodCount} Orders
                  </span>
                </div>

                {visibleOrders.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0d2038] p-10 text-center">

                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/10 text-3xl">
                      🍽️
                    </div>

                    <h3 className="mt-5 text-xl font-bold">
                      No Food Orders Yet
                    </h3>

                    <p className="mt-2 text-sm text-slate-400">
                      Your delicious journey starts with your first order.
                    </p>

                    <Link to="/order" className="mt-6 inline-flex rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-7 py-3 text-sm font-bold text-[#07172b]">
                      Explore Menu →
                    </Link>

                  </div>
                ) : (
                  <div className="space-y-5">

                    {visibleOrders.map((order, index) => {
        const status = getOrderStatus(order);

const canTrack = !['DELIVERED', 'CANCELLED'].includes(status);

const canCancel = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'READY'
].includes(status);

                      return (
                        <article
                          key={order.id}
                          className="order-card rounded-2xl border border-white/10 bg-gradient-to-br from-[#102640] to-[#0a1c31] p-5 sm:p-6"
                          style={{
                            animation: 'orderFadeUp .6s ease both',
                            animationDelay: `${index * .08}s`
                          }}
                        >

                          <div className="flex flex-wrap items-start justify-between gap-4">

                            <div className="flex items-center gap-4">

                              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/10 text-2xl">
                                🍴
                              </div>

                              <div>
                                <p className="text-xs font-semibold tracking-wider text-slate-500">
                                  ORDER ID
                                </p>
                                <h3 className="mt-1 text-lg font-extrabold text-amber-300">
                                  #{order.id}
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                  {order.created_at}
                                </p>
                              </div>

                            </div>

                            <div className="flex items-start gap-3">
                              <div className="text-left sm:text-right">
                              <p className="text-xs text-slate-500">Total Amount</p>
                              <p className="mt-1 text-2xl font-extrabold text-white">
                                ₹{Number(order.total || 0).toFixed(2)}
                              </p>
                              <div className="mt-2">
                                <Status value={status} />
                              </div>
                              </div>
                              <DeleteButton onClick={() => hideOrder('food', order)} />
                            </div>

                          </div>

                          <div className="my-5 h-px bg-white/10" />

                          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

                            <Info label="Payment Method" value={order.payment_method} />
                            <Info label="Payment Status" value={order.payment_status || 'PENDING'} />
                            <Info label="Order Type" value={order.order_type} />
                            <Info label="Total Items" value={order.items?.length || 0} />

                          </div>

                          {order.items?.length > 0 && (
                            <div className="mt-5 rounded-xl border border-white/5 bg-black/10 p-4">

                              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-amber-300">
                                Ordered Items
                              </h4>

                              <div className="space-y-3">
                                {order.items.map((item, itemIndex) => (
                                  <div
                                    key={item.id || itemIndex}
                                    className="flex items-center justify-between gap-3 text-sm"
                                  >
                                    <div>
                                      <p className="font-semibold text-slate-200">
                                        {item.name}
                                      </p>
                                      <p className="mt-1 text-xs text-slate-500">
                                        Quantity: {item.qty}
                                      </p>
                                    </div>

                                    <p className="font-bold text-amber-300">
                                      ₹{Number(item.price || 0) * Number(item.qty || 0)}
                                    </p>
                                  </div>
                                ))}
                              </div>

                            </div>
                          )}

                          {order.delivery_address && (
                            <div className="mt-4 rounded-xl border border-white/5 bg-white/[0.03] p-4">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                Delivery Address
                              </p>
                              <p className="mt-2 text-sm text-slate-300">
                                {order.delivery_address}
                              </p>
                            </div>
                          )}

                      {(canTrack || canCancel) && (
  <div className="mt-5 flex flex-wrap justify-end gap-3">

    {canCancel && (
      <button
        type="button"
        onClick={() => cancelOrder(order)}
        disabled={cancellingOrderId === order.id}
        className="order-button inline-flex items-center justify-center rounded-full border border-red-400/40 bg-red-500/10 px-6 py-2.5 text-xs font-extrabold text-red-300 hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {cancellingOrderId === order.id
          ? 'Cancelling...'
          : '✕ Cancel Order'}
      </button>
    )}

    {canTrack && (
      <Link
        to={`/track-order?orderId=${order.id}`}
        className="order-button inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-6 py-2.5 text-xs font-extrabold text-[#07172b]"
      >
        Track Order →
      </Link>
    )}

  </div>
)}

                        </article>
                      );
                    })}

                  </div>
                )}

              </section>

              {/* BULK ORDERS */}
              <section className="order-enter">

                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

                  <div>
                    <p className="text-xs font-bold tracking-[0.25em] text-amber-400">
                      SPECIAL CELEBRATIONS
                    </p>
                    <h2 className="mt-2 text-2xl font-extrabold sm:text-3xl">
                      Bulk Orders
                    </h2>
                  </div>

                  <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-300">
                    {bulkCount} Bookings
                  </span>

                </div>

                {visibleBulkOrders.length === 0 ? (
                  <div className="rounded-2xl border border-white/10 bg-[#0d2038] p-10 text-center">

                    <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/10 text-3xl">
                      🎉
                    </div>

                    <h3 className="mt-5 text-xl font-bold">
                      No Bulk Bookings Yet
                    </h3>

                    <p className="mt-2 text-sm text-slate-400">
                      Planning a celebration? Let us make it special.
                    </p>

                    <Link
                      to="/bulk-orders"
                      className="mt-6 inline-flex rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-7 py-3 text-sm font-bold text-[#07172b]"
                    >
                      Book Bulk Order →
                    </Link>

                  </div>
                ) : (
                  <div className="space-y-5">

                    {visibleBulkOrders.map((order, index) => (
                      <article
                        key={order.id}
                        className="order-card rounded-2xl border border-white/10 bg-gradient-to-br from-[#102640] to-[#0a1c31] p-5 sm:p-6"
                        style={{
                          animation: 'orderFadeUp .6s ease both',
                          animationDelay: `${index * .08}s`
                        }}
                      >

                        <div className="flex flex-wrap items-start justify-between gap-4">

                          <div className="flex items-center gap-4">

                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/10 text-2xl">
                              🎉
                            </div>

                            <div>
                              <p className="text-xs font-semibold tracking-wider text-slate-500">
                                BULK BOOKING
                              </p>
                              <h3 className="mt-1 text-lg font-extrabold text-amber-300">
                                #{order.id}
                              </h3>
                              <p className="mt-1 text-xs text-slate-500">
                                Submitted: {order.created_at}
                              </p>
                            </div>

                          </div>

                          <div className="flex items-start gap-3">
                            <div>
                              <p className="mb-2 text-xs text-slate-500">
                                Booking Status
                              </p>
                              <Status value={order.status} />
                            </div>
                            <DeleteButton onClick={() => hideOrder('bulk', order)} />
                          </div>

                        </div>

                        <div className="my-5 h-px bg-white/10" />

                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">

                          <Info label="Event Type" value={order.event_type} />
                          <Info label="Guests" value={order.guests} />
                          <Info label="Event Date" value={order.event_date} />
                          <Info label="Phone" value={order.phone} />
                          <Info label="Venue" value={order.venue || 'Not provided'} />

                        </div>

                        {order.event_details && (
                          <div className="mt-4 rounded-xl border border-white/5 bg-black/10 p-4">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                              Event Requirements
                            </p>
                            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                              {order.event_details}
                            </p>
                          </div>
                        )}

                        {order.notes && (
                          <div className="mt-3 rounded-xl bg-white/[0.03] p-4">
                            <p className="text-xs font-bold text-slate-400">
                              Notes
                            </p>
                            <p className="mt-2 text-sm text-slate-300">
                              {order.notes}
                            </p>
                          </div>
                        )}

                        {order.admin_note && (
                          <div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                              Admin Message
                            </p>
                            <p className="mt-2 text-sm leading-6 text-slate-300">
                              {order.admin_note}
                            </p>
                          </div>
                        )}

                      </article>
                    ))}

                  </div>
                )}

              </section>

            </>
          )}

        </div>
      </main>
    </>
  );
}
