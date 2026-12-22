import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Link } from 'react-router-dom';

import {
  MapPin,
  Truck,
  RefreshCw,
  ArrowLeft,
  Radio,
  Clock,
  User,
  Phone,
  Mail,
  Navigation,
  Home,
  IndianRupee
} from 'lucide-react';

import LiveMap from '../components/LiveMap';
import { toast } from '../components/Toaster';
import { api, SOCKET_URL } from '../utils/api';
import {
  RESTAURANT,
  parseDestination,
  haversineKm,
  formatDistance
} from '../utils/geo';

// GPS is "live" if updated within the last 2 minutes
const GPS_TIMEOUT = 2 * 60 * 1000;

const hasLoc = o =>
  o.latitude != null &&
  o.longitude != null &&
  Number.isFinite(Number(o.latitude)) &&
  Number.isFinite(Number(o.longitude));

const isLive = o => {
  if (!hasLoc(o) || !o.recorded_at) return false;
  const age = Date.now() - new Date(o.recorded_at).getTime();
  return age >= 0 && age <= GPS_TIMEOUT;
};

const fmtTime = v => {
  if (!v) return 'Not available';
  const d = new Date(v);
  return Number.isNaN(d.getTime())
    ? 'Not available'
    : d.toLocaleTimeString('en-IN');
};

export default function SuperAdminTracking({ embedded = false }) {
  const [deliveries, setDeliveries] = useState([]);
  const [trails, setTrails] = useState({}); // orderId -> [[lat,lng]]
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [, tick] = useState(0);

  const trailLoaded = useRef(new Set());

  const fetchActive = useCallback(async (showError = false) => {
    try {
      const rows = await api('/orders/tracking/active');

      setDeliveries(Array.isArray(rows) ? rows : []);
      setLastRefresh(new Date());
    } catch (err) {
      if (showError) toast.error(err.message || 'Unable to load deliveries');
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load + polling fallback
  useEffect(() => {
    fetchActive(true);

    const poll = setInterval(() => fetchActive(false), 15000);
    // re-evaluate "live" badge
    const clock = setInterval(() => tick(n => n + 1), 10000);

    return () => {
      clearInterval(poll);
      clearInterval(clock);
    };
  }, [fetchActive]);

  // Auto select first order
  useEffect(() => {
    if (!deliveries.length) {
      setSelectedId(null);
      return;
    }

    if (!deliveries.some(d => d.order_id === selectedId)) {
      setSelectedId(deliveries[0].order_id);
    }
  }, [deliveries, selectedId]);

  // Load saved trail for selected order
  useEffect(() => {
    if (!selectedId || trailLoaded.current.has(selectedId)) return;

    trailLoaded.current.add(selectedId);

    api(`/orders/${selectedId}/trail`)
      .then(points =>
        setTrails(prev => ({
          ...prev,
          [selectedId]: (points || []).map(p => [p.lat, p.lng])
        }))
      )
      .catch(() => trailLoaded.current.delete(selectedId));
  }, [selectedId]);

  // Live socket
  useEffect(() => {
    const authToken = localStorage.getItem('royalSpiceSuperAdminToken');

    if (!authToken) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { token: authToken },
      transports: ['websocket', 'polling']
    });

    socket.on('connect', () => {
      setSocketConnected(true);
      fetchActive(false);
    });

    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('connect_error', () => setSocketConnected(false));

    socket.on('delivery:location', loc => {
      if (!loc || loc.orderId == null) return;

      const orderId = Number(loc.orderId);

      setTrails(prev => ({
        ...prev,
        [orderId]: [...(prev[orderId] || []), [loc.lat, loc.lng]].slice(-600)
      }));

      setDeliveries(prev => {
        if (!prev.some(o => Number(o.order_id) === orderId)) {
          fetchActive(false);
          return prev;
        }

        return prev.map(o =>
          Number(o.order_id) === orderId
            ? {
                ...o,
                latitude: Number(loc.lat),
                longitude: Number(loc.lng),
                recorded_at: loc.recordedAt || new Date().toISOString(),
                gps_mode: loc.mode || 'REAL'
              }
            : o
        );
      });
    });

    const remove = data => {
      if (!data?.orderId) return;

      setDeliveries(prev =>
        prev.filter(o => Number(o.order_id) !== Number(data.orderId))
      );
    };

    socket.on('delivery:completed', remove);

    socket.on('order:status', data => {
      if (['DELIVERED', 'CANCELLED'].includes(data?.status)) remove(data);
      else fetchActive(false);
    });

    socket.on('delivery:accepted', () => fetchActive(false));

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [fetchActive]);

  const selected = deliveries.find(d => d.order_id === selectedId) || null;
  const liveCount = deliveries.filter(isLive).length;

  const position = selected && hasLoc(selected)
    ? { lat: Number(selected.latitude), lng: Number(selected.longitude) }
    : null;

  const destination = useMemo(
    () => (selected ? parseDestination(selected.delivery_address) : null),
    [selected?.delivery_address]
  );

  const remainingKm =
    position && destination ? haversineKm(position, destination) : null;

  const trail = selected ? trails[selected.order_id] || [] : [];

  return (
    <div
      className={
        embedded
          ? 'text-white'
          : 'min-h-screen bg-navy-950 px-4 py-8 text-white sm:px-6'
      }
    >
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            {!embedded && (
              <Link
                to="/super-admin"
                className="mb-3 inline-flex items-center gap-2 text-sm text-gold-400 hover:underline"
              >
                <ArrowLeft size={17} />
                Back to Super Admin
              </Link>
            )}

            <div className="flex items-center gap-3">
              <MapPin className="text-gold-400" size={28} />
              <h1 className="text-2xl font-bold text-gold-400">
                Live Order Tracking
              </h1>
            </div>

            <p className="mt-1 text-sm text-white/50">
              Watch every delivery partner live on the map.
            </p>
          </div>

          <button
            onClick={() => {
              setLoading(true);
              fetchActive(true);
            }}
            className="flex items-center gap-2 rounded-lg border border-gold-500/40 px-4 py-2.5 text-sm text-gold-400 hover:bg-gold-400/10"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {/* SUMMARY */}
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-gold-500/20 bg-navy-800 p-4">
            <p className="flex items-center justify-between text-xs text-white/50">
              Active Deliveries <Truck size={18} className="text-gold-400" />
            </p>
            <p className="mt-2 text-3xl font-bold text-gold-400">
              {deliveries.length}
            </p>
          </div>

          <div className="rounded-xl border border-green-500/20 bg-navy-800 p-4">
            <p className="flex items-center justify-between text-xs text-white/50">
              Live GPS <Radio size={18} className="text-green-400" />
            </p>
            <p className="mt-2 text-3xl font-bold text-green-400">
              {liveCount}
            </p>
          </div>

          <div className="rounded-xl border border-gold-500/20 bg-navy-800 p-4">
            <p className="flex items-center justify-between text-xs text-white/50">
              Connection <Navigation size={18} className="text-gold-400" />
            </p>
            <p
              className={`mt-2 text-xl font-bold ${
                socketConnected ? 'text-green-400' : 'text-red-400'
              }`}
            >
              {socketConnected ? 'Connected' : 'Disconnected'}
            </p>
            <p className="text-[11px] text-white/40">
              Refreshed: {lastRefresh ? fmtTime(lastRefresh) : 'Loading...'}
            </p>
          </div>
        </div>

        {loading ? (
          <p className="py-16 text-center text-white/50">
            Loading deliveries...
          </p>
        ) : deliveries.length === 0 ? (
          <div className="rounded-2xl border border-gold-500/20 bg-navy-800 px-6 py-16 text-center">
            <MapPin className="mx-auto mb-4 text-white/20" size={48} />
            <h3 className="text-lg font-semibold">No Active Deliveries</h3>
            <p className="mt-2 text-sm text-white/40">
              Orders sent for delivery and accepted by a delivery partner
              appear here with their live location.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[20rem_1fr]">

            {/* ORDER LIST */}
            <div className="max-h-[640px] space-y-3 overflow-y-auto pr-1">
              {deliveries.map(order => {
                const live = isLive(order);
                const active = order.order_id === selectedId;

                return (
                  <button
                    key={order.order_id}
                    onClick={() => setSelectedId(order.order_id)}
                    className={`w-full rounded-xl border p-4 text-left transition ${
                      active
                        ? 'border-gold-400 bg-gold-400/10'
                        : 'border-gold-500/20 bg-navy-800 hover:border-gold-500/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-lg font-bold text-gold-400">
                        #{order.order_id}
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          live
                            ? 'bg-green-500/15 text-green-400'
                            : hasLoc(order)
                              ? 'bg-yellow-500/15 text-yellow-400'
                              : 'bg-red-500/15 text-red-400'
                        }`}
                      >
                        {live
                          ? 'LIVE'
                          : hasLoc(order)
                            ? 'LAST KNOWN'
                            : 'WAITING GPS'}
                      </span>
                    </div>

                    <p className="mt-2 flex items-center gap-2 text-sm">
                      <User size={14} className="text-gold-400" />
                      {order.delivery_person || 'Delivery Person'}
                    </p>

                    <p className="mt-1 text-xs text-white/50">
                      Customer: {order.customer_name || '-'}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* MAP + DETAILS */}
            {selected && (
              <div className="min-w-0 space-y-5">
                <div className="overflow-hidden rounded-2xl border border-gold-500/30 bg-navy-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-500/20 px-4 py-3">
                    <h2 className="font-bold">
                      Order #{selected.order_id} · Live Map
                    </h2>

                    <span className="flex items-center gap-2 text-xs text-white/50">
                      <Clock size={13} />
                      Last GPS: {fmtTime(selected.recorded_at)}
                      {selected.gps_mode === 'DEMO' && (
                        <span className="rounded bg-purple-500/20 px-2 py-0.5 text-purple-300">
                          DEMO
                        </span>
                      )}
                    </span>
                  </div>

                  <LiveMap
                    key={selected.order_id}
                    position={position}
                    trail={trail}
                    destination={destination}
                    origin={RESTAURANT}
                    title={selected.delivery_person || 'Delivery Partner'}
                    subtitle={`Order #${selected.order_id}`}
                    heightClass="h-[380px] sm:h-[500px]"
                  />

                  {!position && (
                    <p className="border-t border-gold-500/20 p-3 text-center text-xs text-yellow-300">
                      Waiting for the delivery partner to turn on GPS. The
                      bike appears here automatically.
                    </p>
                  )}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  {/* DELIVERY PERSON */}
                  <div className="rounded-xl border border-gold-500/20 bg-navy-800 p-5">
                    <h3 className="mb-4 font-bold text-gold-400">
                      Delivery Person
                    </h3>

                    <div className="space-y-3 text-sm">
                      <p className="flex items-center gap-2">
                        <User size={16} className="text-gold-400" />
                        {selected.delivery_person || '-'}
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone size={16} className="text-gold-400" />
                        {selected.delivery_phone ? (
                          <a href={`tel:${selected.delivery_phone}`}>
                            {selected.delivery_phone}
                          </a>
                        ) : (
                          'Phone unavailable'
                        )}
                      </p>
                      <p className="flex items-center gap-2 break-all">
                        <Mail size={16} className="shrink-0 text-gold-400" />
                        {selected.delivery_email || '-'}
                      </p>
                      <p className="flex items-center gap-2 text-white/50">
                        <Clock size={16} />
                        Accepted: {selected.delivery_accepted_at
                          ? new Date(selected.delivery_accepted_at).toLocaleTimeString('en-IN')
                          : '-'}
                      </p>
                    </div>
                  </div>

                  {/* CUSTOMER / ORDER */}
                  <div className="rounded-xl border border-gold-500/20 bg-navy-800 p-5">
                    <h3 className="mb-4 font-bold text-gold-400">
                      Customer & Order
                    </h3>

                    <div className="space-y-3 text-sm">
                      <p className="flex items-center gap-2">
                        <User size={16} className="text-gold-400" />
                        {selected.customer_name || '-'}
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone size={16} className="text-gold-400" />
                        {selected.customer_phone || '-'}
                      </p>
                      <p className="flex items-start gap-2">
                        <Home size={16} className="mt-0.5 shrink-0 text-gold-400" />
                        <span className="whitespace-pre-line break-words">
                          {(selected.delivery_address || 'Address unavailable')
                            .replace(/\nGPS: .*/, '')}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <IndianRupee size={16} className="text-gold-400" />
                        {Number(selected.total || 0).toFixed(2)} ·{' '}
                        {selected.payment_method}
                      </p>
                      {remainingKm != null && (
                        <p className="text-green-400">
                          {formatDistance(remainingKm)} from customer
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
