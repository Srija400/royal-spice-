import { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import LiveMap from '../components/LiveMap';
import { RESTAURANT, parseDestination } from '../utils/geo';

import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';

import {
  MapPin,
  Truck,
  Navigation,
  Radio
} from 'lucide-react';

const steps = [
  {
    status: 'PLACED',
    label: 'Order Placed',
    description: 'Your order has been received.'
  },
  {
    status: 'ACCEPTED',
    label: 'Order Accepted',
    description: 'Restaurant has accepted your order.'
  },
  {
    status: 'PREPARING',
    label: 'Preparing Your Order',
    description: 'Your food is being prepared.'
  },
  {
    status: 'READY',
    label: 'Order Ready',
    description: 'Your order is ready.'
  },
  {
    status: 'OUT_FOR_DELIVERY',
    label: 'Out for Delivery',
    description: 'Your order is on the way.'
  },
  {
    status: 'DELIVERED',
    label: 'Delivered',
    description: 'Your order has been delivered.'
  }
];

const statusMessages = {
  PLACED: 'Waiting for restaurant confirmation.',
  ACCEPTED: 'Your order has been accepted!',
  PREPARING: 'Your delicious food is being prepared.',
  READY: 'Your order is ready!',
  OUT_FOR_DELIVERY: 'Your order is on the way!',
  DELIVERED: 'Your order has been delivered successfully.',
  CANCELLED: 'This order has been cancelled.'
};

const statusColors = {
  PLACED: 'text-yellow-400',
  ACCEPTED: 'text-green-400',
  PREPARING: 'text-blue-400',
  READY: 'text-cyan-400',
  OUT_FOR_DELIVERY: 'text-purple-400',
  DELIVERED: 'text-green-400',
  CANCELLED: 'text-red-400'
};

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  API_URL.replace(/\/api\/?$/, '');

const DEFAULT_CENTER = [13.0827, 80.2707];

function isValidLocation(location) {
  return (
    location &&
    Number.isFinite(Number(location.latitude)) &&
    Number.isFinite(Number(location.longitude)) &&
    Number(location.latitude) >= -90 &&
    Number(location.latitude) <= 90 &&
    Number(location.longitude) >= -180 &&
    Number(location.longitude) <= 180
  );
}

export default function TrackOrder() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();

  const [id, setId] = useState(() =>
    searchParams.get('orderId') ||
    localStorage.getItem('royalSpiceLastOrder') ||
    ''
  );

  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [trail, setTrail] = useState([]);

  // ========================================
  // URL ORDER ID
  // ========================================

  useEffect(() => {
    const orderId = searchParams.get('orderId');

    if (orderId) {
      setId(orderId);

      localStorage.setItem(
        'royalSpiceLastOrder',
        orderId
      );
    }
  }, [searchParams]);

  // ========================================
  // FETCH ORDER TRACKING
  // ========================================

  const track = useCallback(async (silent = false) => {
    const orderId = String(id).trim();

    if (!orderId) {
      setError('Please enter your order number.');
      setData(null);
      setLoading(false);
      return;
    }

    try {
      if (!silent) setLoading(true);

      setError('');

      const result = await api(
        `/orders/${encodeURIComponent(orderId)}/tracking?_=${Date.now()}`
      );

      if (!result?.order) {
        throw new Error('Order details not available.');
      }

      setData(result);
      setLastUpdated(new Date());

      localStorage.setItem(
        'royalSpiceLastOrder',
        orderId
      );

      if (
        result.order.status === 'DELIVERED' ||
        result.order.status === 'CANCELLED'
      ) {
        localStorage.removeItem(
          'royalSpiceTrackOrderActive'
        );

        window.dispatchEvent(
          new Event('royal-order-delivered')
        );
      } else {
        localStorage.setItem(
          'royalSpiceTrackOrderActive',
          'true'
        );

        window.dispatchEvent(
          new Event('royal-order-placed')
        );
      }

    } catch (e) {
      setError(
        e.message || 'Unable to load tracking details.'
      );
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id]);

  // ========================================
  // INITIAL LOAD
  // ========================================

  useEffect(() => {
    if (!id || !user) return;

    track();
  }, [id, user, track]);

  // ========================================
  // SAVED DELIVERY ROUTE
  // ========================================

  useEffect(() => {
    setTrail([]);

    if (!id || !user) return;

    api(`/orders/${encodeURIComponent(id)}/trail`)
      .then(points =>
        setTrail((points || []).map(p => [p.lat, p.lng]))
      )
      .catch(() => {});
  }, [id, user]);

  // ========================================
  // SOCKET.IO LIVE TRACKING
  // ========================================

  useEffect(() => {
    if (!id || !user) return;

    const orderId = Number(id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return;
    }

    // Customer-specific token
    const authToken = localStorage.getItem(
      'royalSpiceCustomerToken'
    );

    if (!authToken) {
      setError('Customer login session not found.');
      return;
    }

    const socket = io(SOCKET_URL, {
      auth: {
        token: authToken
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000
    });

    const joinOrderRoom = () => {
      socket.emit('tracking:join-order', orderId);
    };

    socket.on('connect', () => {
      console.log('Customer tracking connected:', socket.id);

      setSocketConnected(true);
      joinOrderRoom();
    });

    socket.on('disconnect', () => {
      setSocketConnected(false);
    });

    socket.on('connect_error', err => {
      console.error('Tracking socket error:', err.message);
      setSocketConnected(false);
    });

    socket.on('tracking:joined', response => {
      console.log('Tracking room joined:', response);
    });

    socket.on('tracking:error', response => {
      console.error('Tracking room error:', response.message);
    });

    // ========================================
    // LIVE ORDER STATUS
    // ========================================

    socket.on('order:status', update => {
      if (Number(update.orderId) !== orderId) return;

      console.log('Customer order status updated:', update.status);

      setData(previous => {
        if (!previous?.order) return previous;

        return {
          ...previous,
          order: {
            ...previous.order,
            status: update.status
          }
        };
      });

      setLastUpdated(new Date());

      track(true);
    });

    // ========================================
    // DELIVERY PERSON ACCEPTED ORDER
    // ========================================

    socket.on('delivery:accepted', update => {
      if (Number(update.orderId) !== orderId) return;

      console.log('Delivery person accepted order:', orderId);

      // Fetch latest delivery person details
      track(true);
    });

    // ========================================
    // DELIVERY GPS STARTED
    // ========================================

    socket.on('delivery:gps-started', update => {
      if (Number(update.orderId) !== orderId) return;

      console.log('Delivery GPS started:', orderId);

      // Fetch the first available GPS location
      track(true);
    });

    // ========================================
    // LIVE DELIVERY GPS LOCATION
    // ========================================

    socket.on('delivery:location', location => {
      if (Number(location.orderId) !== orderId) return;

      if (
        !Number.isFinite(Number(location.lat)) ||
        !Number.isFinite(Number(location.lng))
      ) {
        return;
      }

      setTrail(previous =>
        [
          ...previous,
          [Number(location.lat), Number(location.lng)]
        ].slice(-600)
      );

      setData(previous => {
        if (!previous) return previous;

        return {
          ...previous,
          location: {
            latitude: Number(location.lat),
            longitude: Number(location.lng),
            recorded_at:
              location.recordedAt || new Date().toISOString(),
            mode: location.mode || 'REAL'
          }
        };
      });

      setLastUpdated(new Date());
    });

    // ========================================
    // DELIVERY COMPLETED
    // ========================================

    socket.on('delivery:completed', update => {
      if (Number(update.orderId) !== orderId) return;

      console.log('Order delivered:', orderId);

      setData(previous => {
        if (!previous?.order) return previous;

        return {
          ...previous,
          order: {
            ...previous.order,
            status: 'DELIVERED'
          }
        };
      });

      setLastUpdated(new Date());

      localStorage.removeItem(
        'royalSpiceTrackOrderActive'
      );

      window.dispatchEvent(
        new Event('royal-order-delivered')
      );

      track(true);
    });

    return () => {
      socket.emit('tracking:leave-order', orderId);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [id, user, track]);

  // ========================================
  // FALLBACK POLLING
  // ========================================

  useEffect(() => {
    if (!id || !user) return;

    const timer = setInterval(() => {
      track(true);
    }, 10000);

    return () => clearInterval(timer);
  }, [id, user, track]);

  // ========================================
  // ORDER DATA
  // ========================================

  const order = data?.order;
  const currentStatus = order?.status;

  // Hide the button only while the delivered order is in the input box
  const isDeliveredOrder =
    String(currentStatus || '').trim().toUpperCase() === 'DELIVERED' &&
    String(order?.id) === String(id).trim();

  const isDeliveryOrder =
    order?.order_type?.toLowerCase() === 'delivery';

  const isActiveDelivery =
    isDeliveryOrder &&
    currentStatus === 'OUT_FOR_DELIVERY';

  const deliveryPerson = data?.deliveryPerson;
  const location = data?.location;

  const hasLocation = isValidLocation(location);

  const visibleSteps = isDeliveryOrder
    ? steps
    : steps.filter(
        step => step.status !== 'OUT_FOR_DELIVERY'
      );

  const currentIndex = visibleSteps.findIndex(
    step => step.status === currentStatus
  );

  // ========================================
  // RENDER
  // ========================================

  return (
    <section className="min-h-screen bg-navy-950 px-5 py-32 text-white">
      <div className="mx-auto max-w-3xl">

        {/* HEADER */}

        <div className="mb-8 rounded-3xl border border-gold-500/30 bg-gradient-to-br from-navy-800 to-navy-900 p-8 text-center shadow-2xl">
          <div className="rs-bike text-4xl">🛵</div>
          <p className="text-sm tracking-widest text-gold-400">
            ROYAL SPICE
          </p>

          <h1 className="mt-2 text-3xl font-bold text-gold-400">
            Track Your Order
          </h1>

          <p className="mt-2 text-sm text-white/60">
            Follow your food order from preparation to delivery.
          </p>
        </div>

        {/* ORDER ID INPUT */}

        <div className="card p-6">
          <form
            onSubmit={e => {
              e.preventDefault();
              track();
            }}
            className="flex flex-wrap gap-3"
          >
            <input
              type="number"
              min="1"
              className="input min-w-0 flex-1"
              placeholder="Enter order number"
              value={id}
              onChange={e => setId(e.target.value)}
            />

            {!isDeliveredOrder && (
              <button
                type="submit"
                className="btn-gold"
                disabled={loading}
              >
                {loading ? 'Checking...' : 'Track Order'}
              </button>
            )}
          </form>

          {error && (
            <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-4">
              <p className="text-sm text-red-400">
                {error}
              </p>
            </div>
          )}
        </div>

        {/* LOADING */}

        {loading && !data && (
          <div className="card mt-6 p-8 text-center">
            <p className="text-white/60">
              Loading your order details...
            </p>
          </div>
        )}

        {/* ORDER DETAILS */}

        {order && (
          <div className="mt-6 space-y-6">

            {/* ORDER SUMMARY */}

            <div className="card p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-white/50">
                    Order Number
                  </p>

                  <h2 className="mt-1 text-2xl font-bold text-gold-400">
                    #{order.id}
                  </h2>
                </div>

                <div>
                  <p className="text-sm text-white/50">
                    Current Status
                  </p>

                  <p className={`mt-1 text-lg font-bold ${
                    statusColors[currentStatus] || 'text-white'
                  }`}>
                    {currentStatus?.replaceAll('_', ' ')}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                <p className="text-sm text-white/70">
                  Order Type:
                  <span className="ml-2 text-gold-400">
                    {order.order_type}
                  </span>
                </p>

                <p className="text-sm text-white/70">
                  Order ID:
                  <span className="ml-2 text-gold-400">
                    #{order.id}
                  </span>
                </p>
              </div>

              <p className="mt-4 text-sm text-white/60">
                {statusMessages[currentStatus] ||
                  'Checking your order status.'}
              </p>
            </div>

            {/* ORDER PROGRESS */}

            {currentStatus !== 'CANCELLED' && (
              <div className="card p-6">
                <h2 className="mb-6 text-xl font-bold text-gold-400">
                  Order Progress
                </h2>

                <div className="space-y-6">
                  {visibleSteps.map((step, index) => {
                    const completed =
                      currentIndex >= index &&
                      currentIndex !== -1;

                    const current =
                      currentStatus === step.status;

                    return (
                      <div
                        key={step.status}
                        className="flex gap-4"
                      >
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                            completed
                              ? 'bg-gold-500 text-navy-950'
                              : 'border border-white/20 text-white/40'
                          }`}
                        >
                          {completed ? '✓' : index + 1}
                        </div>

                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className={`font-semibold ${
                              completed
                                ? 'text-gold-400'
                                : 'text-white/40'
                            }`}>
                              {step.label}
                            </p>

                            {current && (
                              <span className="rounded-full bg-gold-500/10 px-2 py-1 text-xs text-gold-400">
                                Current
                              </span>
                            )}
                          </div>

                          <p className="mt-1 text-xs text-white/50">
                            {step.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* CANCELLED */}

            {currentStatus === 'CANCELLED' && (
              <div className="card border border-red-500/30 p-6">
                <h2 className="text-xl font-bold text-red-400">
                  Order Cancelled
                </h2>

                <p className="mt-2 text-sm text-white/60">
                  This order has been cancelled by the restaurant.
                </p>
              </div>
            )}

            {/* DELIVERY PERSON */}

            {isActiveDelivery && (
              <div className="card p-6">
                <h2 className="text-xl font-bold text-gold-400">
                  Delivery Person Details
                </h2>

                {deliveryPerson ? (
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg bg-white/5 p-4">
                      <p className="text-xs text-white/50">
                        Delivery Person Name
                      </p>

                      <p className="mt-1 font-semibold">
                        {deliveryPerson.name}
                      </p>
                    </div>

                    <div className="rounded-lg bg-white/5 p-4">
                      <p className="text-xs text-white/50">
                        Contact Number
                      </p>

                      <p className="mt-1 font-semibold">
                        {deliveryPerson.phone || 'Not available'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-white/60">
                    Delivery person details are not available yet.
                  </p>
                )}
              </div>
            )}

            {/* LIVE GPS MAP */}

            {isActiveDelivery && (
              <div className="card overflow-hidden p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-xl font-bold text-gold-400">
                    <MapPin size={22} />
                    Live Delivery Location
                  </h2>

                  <span className={`flex items-center gap-2 rounded-full px-3 py-2 text-xs ${
                    socketConnected
                      ? 'bg-green-500/10 text-green-400'
                      : 'bg-yellow-500/10 text-yellow-400'
                  }`}>
                    <Radio size={14} />
                    {socketConnected ? 'Live Connected' : 'Connecting...'}
                  </span>
                </div>

                {hasLocation ? (
                  <>
                    <div className="mb-4 overflow-hidden rounded-xl border border-gold-500/20">
                      <LiveMap
                        position={{
                          lat: Number(location.latitude),
                          lng: Number(location.longitude)
                        }}
                        trail={trail}
                        destination={parseDestination(order.delivery_address)}
                        origin={RESTAURANT}
                        title={deliveryPerson?.name || 'Delivery Person'}
                        subtitle={`Order #${order.id}`}
                        heightClass="h-[320px] sm:h-[420px]"
                      />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg bg-white/5 p-4">
                        <p className="text-xs text-white/50">
                          Latitude
                        </p>

                        <p className="mt-1 font-semibold">
                          {Number(location.latitude).toFixed(6)}
                        </p>
                      </div>

                      <div className="rounded-lg bg-white/5 p-4">
                        <p className="text-xs text-white/50">
                          Longitude
                        </p>

                        <p className="mt-1 font-semibold">
                          {Number(location.longitude).toFixed(6)}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-xs text-white/50">
                      Last GPS Update:{' '}
                      {location.recorded_at
                        ? new Date(location.recorded_at).toLocaleString()
                        : 'Not available'}
                    </p>

                    {location.mode === 'DEMO' && (
                      <p className="mt-3 rounded-lg bg-yellow-500/10 p-3 text-xs text-yellow-300">
                        Demo GPS: This location is simulated, not the delivery person's actual location.
                      </p>
                    )}

                    <a
                      href={`https://www.google.com/maps?q=${location.latitude},${location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-gold mt-5 inline-flex items-center gap-2 !py-3"
                    >
                      <Navigation size={17} />
                      Open Google Maps
                    </a>
                  </>
                ) : (
                  <div className="rounded-lg bg-white/5 p-5">
                    <Truck
                      size={35}
                      className="mb-3 text-gold-400"
                    />

                    <p className="font-semibold">
                      Waiting for delivery GPS
                    </p>

                    <p className="mt-2 text-sm text-white/50">
                      The delivery person has not shared a GPS location yet.
                      The map will appear automatically when GPS starts.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* DELIVERED */}

            {currentStatus === 'DELIVERED' && (
              <div className="card border border-green-500/30 p-6">
                <h2 className="text-xl font-bold text-green-400">
                  Order Delivered Successfully!
                </h2>

                <p className="mt-2 text-sm text-white/60">
                  Thank you for ordering from Royal Spice.
                  We hope you enjoyed your food!
                </p>
              </div>
            )}

            {/* ORDER INFORMATION */}

            <div className="card p-6">
              <h2 className="text-lg font-bold text-gold-400">
                Order Information
              </h2>

              <p className="mt-4 text-sm text-white/60">
                Order Placed:
                <span className="ml-2 text-white">
                  {order.created_at
                    ? new Date(order.created_at).toLocaleString()
                    : 'Not available'}
                </span>
              </p>

              {order.delivery_accepted_at && (
                <p className="mt-3 text-sm text-white/60">
                  Delivery Accepted:
                  <span className="ml-2 text-white">
                    {new Date(order.delivery_accepted_at).toLocaleString()}
                  </span>
                </p>
              )}

              {order.delivered_at && (
                <p className="mt-3 text-sm text-white/60">
                  Delivered At:
                  <span className="ml-2 text-white">
                    {new Date(order.delivered_at).toLocaleString()}
                  </span>
                </p>
              )}
            </div>

            {/* LAST UPDATED */}

            <p className="text-center text-xs text-green-400">
              <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-green-400" />

              Live order tracking enabled.

              {lastUpdated && (
                <span className="mt-1 block text-white/40">
                  Last updated: {lastUpdated.toLocaleTimeString()}
                </span>
              )}
            </p>
          </div>
        )}

        {/* ACTION BUTTONS */}

        <div className="mt-8 flex flex-wrap gap-4">
          {!isDeliveredOrder && (
            <button
              type="button"
              onClick={() => track()}
              disabled={loading || !id.trim()}
              className="btn-outline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? 'Refreshing...' : 'Refresh Tracking'}
            </button>
          )}

          <Link to="/my-orders" className="btn-gold">
            My Orders
          </Link>

          <Link to="/" className="btn-outline">
            Back to Home
          </Link>
        </div>
      </div>
    </section>
  );
}