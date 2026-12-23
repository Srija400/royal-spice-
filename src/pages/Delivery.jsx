import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { toast, confirmDialog } from '../components/Toaster';

import {
  LayoutDashboard,
  Package,
  Truck,
  MapPin,
  LogOut,
  RefreshCw,
  Menu,
  X,
  Phone,
  MapPinned,
  Lock
} from 'lucide-react';

const GPS_POST_INTERVAL = 3000;

export default function Delivery() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // ONE order at a time can share GPS.
  // gpsOrders  -> status text shown per order
  // gpsWatchers -> real GPS watchers   (key: order id)
  // demoTimers  -> demo GPS simulators (key: order id)
  const [gpsOrders, setGpsOrders] = useState({});
  const gpsWatchers = useRef({});
  const lastPos = useRef({});
  const [locState, setLocState] = useState('ask');
  const [bulk, setBulk] = useState(0);
  const lastSent = useRef({});
  const [, forceRender] = useState(0);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // ------------------------------------------------
  // LOAD ORDERS
  // ------------------------------------------------
  const loadOrders = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);

      api('/extras/bulk-count').then(r => setBulk(r.pending)).catch(() => {});
      const result = await api('/orders/delivery');

      setOrders(
        Array.isArray(result) ? result : result.orders || []
      );
    } catch (err) {
      if (showLoader) {
        toast.error(err.message || 'Unable to load orders');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();

    const timer = setInterval(() => {
      loadOrders(false);
    }, 15000);

    // New "Out for Delivery" order arrived (live socket event)
    const refresh = () => loadOrders(false);

    window.addEventListener('royal-delivery-refresh', refresh);

    return () => {
      clearInterval(timer);
      window.removeEventListener('royal-delivery-refresh', refresh);
    };
  }, [loadOrders]);

const availableOrders = orders.filter(
  order =>
    order.status === 'OUT_FOR_DELIVERY' &&
    !order.delivery_user_id
);

  // ------------------------------------------------
  // ONE-ORDER-AT-A-TIME GPS RULE
  // ------------------------------------------------
  const runningIds = [
    ...Object.keys(gpsWatchers.current)
  ].map(Number);

  const runningOrderId = runningIds[0] || null;

  const assignedRaw = orders.filter(order => order.delivery_user_id);

  // The order that already started GPS (before page reload) stays locked
  const serverTripId =
    [...assignedRaw]
      .filter(order => order.last_gps_id)
      .sort((a, b) => Number(b.last_gps_id) - Number(a.last_gps_id))[0]
      ?.id || null;

  const tripOrderId = runningOrderId || serverTripId || null;

  // Current trip first, then the queue
  const assignedOrders = [...assignedRaw].sort((a, b) => {
    if (a.id === tripOrderId) return -1;
    if (b.id === tripOrderId) return 1;
    return 0;
  });

  const isRunning = id =>
    gpsWatchers.current[id] !== undefined;

  const isLockedFor = id =>
    Boolean(tripOrderId) && Number(tripOrderId) !== Number(id);

  // ------------------------------------------------
  // ACCEPT ORDER
  // ------------------------------------------------
  async function acceptOrder(id) {
    try {
      setBusyId(id);

      const result = await api(`/orders/${id}/accept`, {
        method: 'PATCH'
      });

      toast.success(
        result.message || 'Order accepted successfully',
        { title: `Order #${id} Accepted` }
      );

      await loadOrders(false);
    } catch (err) {
      toast.error(err.message || 'Unable to accept order');
      await loadOrders(false);
    } finally {
      setBusyId(null);
    }
  }

  // ------------------------------------------------
  // GPS HELPERS
  // ------------------------------------------------
  function setGpsText(orderId, text) {
    setGpsOrders(prev => ({ ...prev, [orderId]: text }));
  }

  async function postLocation(orderId, lat, lng, mode) {
    return api(`/orders/${orderId}/location`, {
      method: 'POST',
      body: JSON.stringify({ lat, lng, mode })
    });
  }

  function guardStart(orderId) {
    if (isRunning(orderId)) return false;

    if (isLockedFor(orderId)) {
      toast.warning(
        `GPS is already on for Order #${tripOrderId}. Mark it as delivered before starting the next order.`,
        { title: 'One order at a time' }
      );

      return false;
    }

    return true;
  }

  // REAL GPS (device location)
  function startGps(orderId) {
    if (!guardStart(orderId)) return;

    if (!navigator.geolocation) {
      setGpsText(orderId, 'GPS not supported');
      toast.error('GPS is not supported on this device.');
      return;
    }

    setGpsText(orderId, 'Connecting...');

    const watchId = navigator.geolocation.watchPosition(
      async position => {
        const now = Date.now();

        // Send at most one update every few seconds
        if (now - (lastSent.current[orderId] || 0) < GPS_POST_INTERVAL) {
          return;
        }

        lastSent.current[orderId] = now;
        lastPos.current[orderId] = position.coords;
        setLocState('on');

        try {
          await postLocation(
            orderId,
            position.coords.latitude,
            position.coords.longitude,
            'REAL'
          );

          setGpsText(orderId, 'GPS Active · live');
        } catch (err) {
          setGpsText(orderId, 'Location update failed');

          if (/already active/i.test(err.message || '')) {
            toast.warning(err.message);
            stopGps(orderId, true);
          }
        }
      },
      err => {
        setGpsText(
          orderId,
          err.code === 1 ? 'Permission denied' : 'GPS unavailable'
        );

        toast.error(
          err.code === 1
            ? 'Location permission denied. Allow location access in your browser.'
            : 'GPS unavailable. Please check your device location.'
        );

        stopGps(orderId, true);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000
      }
    );

    gpsWatchers.current[orderId] = watchId;
    forceRender(n => n + 1);

    toast.success(`GPS started for Order #${orderId}`, {
      title: 'Live GPS On',
      duration: 2500
    });
  }

  function stopGps(orderId, silent = false) {
    const watchId = gpsWatchers.current[orderId];

    if (watchId !== undefined) {
      navigator.geolocation.clearWatch(watchId);
      delete gpsWatchers.current[orderId];
    }

    setGpsText(orderId, 'GPS Stopped');
    forceRender(n => n + 1);

    if (!silent) {
      toast.info(`GPS stopped for Order #${orderId}`, {
        duration: 2200
      });
    }
  }

  // ------------------------------------------------
  // MARK DELIVERED
  // ------------------------------------------------
  async function markDelivered(id) {
    const confirmed = await confirmDialog({
      title: `Deliver Order #${id}?`,
      message: 'Confirm that the food has been handed over to the customer.',
      confirmText: 'Yes, Delivered'
    });

    if (!confirmed) return;

    try {
      setBusyId(id);

      stopGps(id, true);

      const result = await api(`/orders/${id}/delivered`, {
        method: 'PATCH'
      });

      toast.success(
        result.message || 'Order delivered successfully',
        {
          title: `Order #${id} Delivered 🎉`,
          duration: 5000
        }
      );

      await loadOrders(false);
    } catch (err) {
      toast.error(err.message || 'Unable to complete delivery');
    } finally {
      setBusyId(null);
    }
  }

  // Resend the last position so a stopped bike still shows LIVE
  useEffect(() => {
    const t = setInterval(() => {
      Object.keys(gpsWatchers.current).forEach(id => {
        const p = lastPos.current[id];
        if (p) postLocation(id, p.latitude, p.longitude, 'REAL').catch(() => {});
      });
    }, 30000);
    return () => clearInterval(t);
  }, []);

function enableLocation() {
  if (!navigator.geolocation) {
    return toast.error('GPS is not supported on this device.');
  }

  navigator.geolocation.getCurrentPosition(
    () => {
      setLocState('on');
      toast.success('Location enabled successfully.');
    },
    () => {
      setLocState('off');
      toast.error(
        'Please turn ON your mobile/system location and allow location access in your browser.'
      );
    },
    {
      enableHighAccuracy: true,
      timeout: 15000
    }
  );
}
  useEffect(() => { enableLocation(); }, []);

  // CLEANUP GPS WHEN COMPONENT CLOSES
  useEffect(() => {
    return () => {
      Object.values(gpsWatchers.current).forEach(watchId => {
        navigator.geolocation.clearWatch(watchId);
      });

      gpsWatchers.current = {};
    };
  }, []);

  // LOGOUT
  async function handleLogout() {
    if (runningOrderId) {
      const confirmed = await confirmDialog({
        title: 'GPS is still on',
        message: `Logging out will stop live tracking for Order #${runningOrderId}. Continue?`,
        confirmText: 'Logout',
        danger: true
      });

      if (!confirmed) return;
    }

    Object.keys({ ...gpsWatchers.current }).forEach(
      id => stopGps(id, true)
    );

    logout();
    navigate('/delivery/login');
  }

  // NAVIGATION
  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard
    },
    {
      id: 'available',
      label: 'Available Orders',
      icon: Package
    },
    {
      id: 'deliveries',
      label: 'My Deliveries',
      icon: Truck
    },
    {
      id: 'gps',
      label: 'GPS Tracking',
      icon: MapPin
    }
  ];

  function changeTab(id) {
    setActiveTab(id);
    setSidebarOpen(false);
  }

  function formatDate(date) {
    return date
      ? new Date(date).toLocaleString()
      : 'N/A';
  }

  // ORDER CARD
  function OrderCard({ order, assigned = false }) {
    const gpsStatus =
      gpsOrders[order.id] || 'GPS not started';

    const isGpsActive = isRunning(order.id);
    const locked = isLockedFor(order.id);
    const isTrip = Number(tripOrderId) === Number(order.id);

    return (
      <div className="rounded-xl border border-white/10 bg-[#151d30] p-4 transition hover:border-amber-400/40">

        {/* ORDER HEADER */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs text-white/40">
              ORDER ID
            </p>

            <h3 className="mt-1 font-bold text-amber-400">
              #{order.id}
            </h3>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-[10px] font-bold ${
              assigned
                ? 'bg-green-500/10 text-green-400'
                : 'bg-purple-500/10 text-purple-400'
            }`}
          >
            {assigned ? 'ACCEPTED' : 'AVAILABLE'}
          </span>
        </div>

        {/* CUSTOMER DETAILS */}
        <div className="my-4 space-y-3 border-t border-white/10 pt-4">

          <div>
            <p className="text-[10px] text-white/40">
              CUSTOMER
            </p>

            <p className="mt-1 text-sm text-white">
              {order.customer_name || 'N/A'}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-white/40">
              PHONE
            </p>

            <p className="mt-1 text-sm text-white/80">
              {order.customer_phone || 'N/A'}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-white/40">
              DELIVERY ADDRESS
            </p>

            <p className="mt-1 text-sm leading-relaxed text-white/80">
              {order.delivery_address || 'Address unavailable'}
            </p>
          </div>

          <div className="flex justify-between gap-3">
            <div>
              <p className="text-[10px] text-white/40">
                PAYMENT
              </p>

              <p className="mt-1 text-xs text-white/80">
                {order.payment_method || 'N/A'}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[10px] text-white/40">
                TOTAL
              </p>

              <p className="mt-1 font-bold text-amber-400">
                ₹{Number(order.total || 0).toFixed(2)}
              </p>
            </div>
          </div>

          <p className="text-[10px] text-white/40">
            {formatDate(order.created_at)}
          </p>
        </div>

        {/* ORDER ITEMS */}
        {order.items?.length > 0 && (
          <div className="mb-4 rounded-lg bg-black/20 p-3">

            <p className="mb-2 text-xs font-semibold text-amber-400">
              ORDER ITEMS
            </p>

            {order.items.map((item, index) => (
              <div
                key={item.id || index}
                className="flex justify-between py-1 text-xs text-white/70"
              >
                <span>
                  {item.name} × {item.qty}
                </span>

                <span>
                  ₹{(
                    Number(item.price || 0) *
                    Number(item.qty || 0)
                  ).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* ASSIGNED ORDER ACTIONS */}
        {assigned && order.status !== 'OUT_FOR_DELIVERY' ? (
<p className="rounded-lg bg-white/5 p-3 text-center text-xs text-amber-300">
  Accepted · Kitchen status: {order.status}. GPS tracking will be available once the order is marked Out for Delivery.
</p>        ) : assigned ? (
          <>
            {/* INDIVIDUAL GPS CONTROL (one order at a time) */}
            <div
              className={`mb-3 rounded-lg border p-3 ${
                locked
                  ? 'border-white/10 bg-white/[0.03]'
                  : 'border-blue-500/20 bg-blue-500/5'
              }`}
            >

              <div className="flex items-center justify-between gap-2">

                <div>
                  <p
                    className={`text-xs font-bold ${
                      locked ? 'text-white/50' : 'text-blue-400'
                    }`}
                  >
                    {isTrip ? 'CURRENT TRIP · GPS' : 'ORDER GPS TRACKING'}
                  </p>

                  <p className="mt-1 text-[11px] text-white/50">
                    {locked
                      ? `Locked · finish Order #${tripOrderId} first`
                      : gpsStatus}
                  </p>
                </div>

                {locked ? (
                  <Lock size={20} className="text-white/40" />
                ) : (
                  <MapPin
                    size={20}
                    className={
                      isGpsActive
                        ? 'animate-pulse text-green-400'
                        : 'text-blue-400'
                    }
                  />
                )}
              </div>

              {isGpsActive ? (
                <button
                  onClick={() => stopGps(order.id)}
                  className="mt-3 w-full rounded-lg bg-red-600 py-2.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  Stop GPS
                </button>
              ) : locked ? (
                <button
                  disabled
                  className="mt-3 w-full cursor-not-allowed rounded-lg bg-white/10 py-2.5 text-xs font-bold text-white/40"
                >
                  <Lock size={13} className="mr-2 inline" />
                  Next order · waiting
                </button>
              ) : (
                <div className="mt-3 grid gap-2">
                  <button
                    onClick={() => startGps(order.id)}
                    className="rounded-lg bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <MapPin size={14} className="mr-1.5 inline" />
                    {isTrip ? 'Resume GPS' : 'Start GPS'}
                  </button>
                </div>
              )}
            </div>

            {/* CALL CUSTOMER */}
            {order.customer_phone && (
              <a
                href={`tel:${order.customer_phone}`}
                className="mb-2 flex items-center justify-center gap-2 rounded-lg border border-white/15 py-2.5 text-xs text-white hover:bg-white/5"
              >
                <Phone size={14} />
                Call Customer
              </a>
            )}

            {/* OPEN ADDRESS */}
            {order.delivery_address && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(order.delivery_address)}`}
                target="_blank"
                rel="noreferrer"
                className="mb-2 flex items-center justify-center gap-2 rounded-lg border border-white/15 py-2.5 text-xs text-white hover:bg-white/5"
              >
                <MapPinned size={14} />
                Open Address
              </a>
            )}

            {/* MARK DELIVERED */}
            <button
              onClick={() => markDelivered(order.id)}
              disabled={busyId === order.id}
              className="w-full rounded-lg bg-green-600 py-3 text-xs font-bold text-white hover:bg-green-700 disabled:opacity-50"
            >
              {busyId === order.id
                ? 'Processing...'
                : 'Mark as Delivered'}
            </button>
          </>
        ) : (
          /* ACCEPT ORDER */
          <button
            onClick={() => acceptOrder(order.id)}
            disabled={busyId === order.id}
            className="w-full rounded-lg bg-amber-400 py-3 text-xs font-bold text-black hover:bg-amber-300 disabled:opacity-50"
          >
            {busyId === order.id
              ? 'Processing...'
              : 'Accept Order'}
          </button>
        )}

      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b1120] text-white">

      {/* MOBILE HEADER */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#101827] px-4 py-4 lg:hidden">

        <div>
          <p className="text-xs font-bold tracking-widest text-amber-400">
            ROYAL SPICE
          </p>

          <p className="text-sm font-semibold">
            Delivery Panel
          </p>
        </div>

        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="rounded-lg border border-white/10 p-2"
        >
          {sidebarOpen ? (
            <X size={21} />
          ) : (
            <Menu size={21} />
          )}
        </button>

      </div>

      <div className="flex min-h-screen">

        {/* MOBILE OVERLAY */}
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          />
        )}

        {/* SIDEBAR */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-white/10 bg-[#101827] transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            sidebarOpen
              ? 'translate-x-0'
              : '-translate-x-full'
          }`}
        >

          {/* LOGO */}
          <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">

            <div>
              <h2 className="text-xl font-extrabold tracking-wide text-amber-400">
                ROYAL SPICE
              </h2>

              <p className="mt-1 text-[10px] tracking-[2px] text-white/40">
                DELIVERY MANAGEMENT
              </p>
            </div>

            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden"
            >
              <X size={20} />
            </button>

          </div>

          {/* NAVIGATION */}
          <div className="flex-1 px-4 py-7">

            <p className="mb-4 px-3 text-[10px] font-bold tracking-[2px] text-white/30">
              MAIN MENU
            </p>

            <div className="space-y-2">

              {navItems.map(item => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.id}
                    onClick={() => changeTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition ${
                      activeTab === item.id
                        ? 'bg-amber-400 text-black font-bold'
                        : 'text-white/60 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon size={18} />

                    {item.label}

                    {item.id === 'available' &&
                      availableOrders.length > 0 && (
                        <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white">
                          {availableOrders.length}
                        </span>
                      )}
                  </button>
                );
              })}

            </div>
          </div>

          {/* GPS INDICATOR */}
          <div className="mx-4 mb-4 rounded-xl border border-white/10 bg-white/5 p-3">

            <div className="flex items-center gap-2">

              <span
                className={`h-2 w-2 rounded-full ${
                  runningIds.length > 0
                    ? 'bg-green-400'
                    : 'bg-yellow-400'
                }`}
              />

              <p className="text-xs font-semibold">
                GPS Status
              </p>

            </div>

            <p className="mt-2 text-[10px] text-white/50">
              {runningIds.length > 0
                ? `Order #${runningOrderId} tracking`
                : tripOrderId
                  ? `Order #${tripOrderId} on trip (GPS paused)`
                  : 'No active GPS tracking'}
            </p>
          </div>

          {/* LOGOUT */}
          <div className="border-t border-white/10 p-4">

            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm text-red-400 transition hover:bg-red-500/10"
            >
              <LogOut size={18} />
              Logout
            </button>

          </div>

        </aside>

        {/* MAIN CONTENT */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">

          {/* PAGE HEADER */}
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">

            <div>
              <p className="text-xs font-semibold tracking-widest text-amber-400">
                DELIVERY MANAGEMENT
              </p>

              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                {navItems.find(item => item.id === activeTab)?.label}
              </h1>

              <p className="mt-1 text-xs text-white/40">
                Manage and track your delivery operations.
              </p>
            </div>

            <button
              onClick={() => loadOrders()}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-xs text-white/70 hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw size={14} />
              Refresh
            </button>

          </div>

          {locState !== 'on' && (
            <button onClick={enableLocation} className="mb-5 w-full animate-pulse rounded-xl bg-red-600 p-4 text-sm font-bold">
              📍 Please turn ON your mobile/system location, then click here.
            </button>
          )}
          {bulk > 0 && <p className="mb-5 rounded-xl border border-amber-400/40 p-4 text-sm font-bold text-amber-400">Pending Bulk Orders: {bulk}</p>}

          {loading ? (
            <div className="py-20 text-center text-sm text-white/50">
              Loading delivery orders...
            </div>
          ) : (
            <>

              {/* DASHBOARD */}
              {activeTab === 'dashboard' && (
                <>
                  <div className="mb-7 grid gap-4 sm:grid-cols-3">

                    <div className="rounded-xl border border-white/10 bg-[#151d30] p-5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-white/50">
                          Available Orders
                        </p>

                        <Package className="text-amber-400" size={20} />
                      </div>

                      <h2 className="mt-4 text-3xl font-bold">
                        {availableOrders.length}
                      </h2>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#151d30] p-5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-white/50">
                          My Deliveries
                        </p>

                        <Truck className="text-green-400" size={20} />
                      </div>

                      <h2 className="mt-4 text-3xl font-bold">
                        {assignedOrders.length}
                      </h2>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#151d30] p-5">
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-white/50">
                          GPS Tracking
                        </p>

                        <MapPin className="text-blue-400" size={20} />
                      </div>

                      <h2 className="mt-4 text-sm font-bold text-green-400">
                        {runningIds.length} Active
                      </h2>
                    </div>

                  </div>

                  <div className="mb-5 flex items-center justify-between">
                    <h2 className="font-bold text-amber-400">
                      Recent Available Orders
                    </h2>

                    <button
                      onClick={() => changeTab('available')}
                      className="text-xs text-amber-400 hover:underline"
                    >
                      View All
                    </button>
                  </div>

                  {availableOrders.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#151d30] p-8 text-center text-sm text-white/50">
                      No available orders right now.
                    </div>
                  ) : (
                    <div className="grid gap-4 xl:grid-cols-2">
                      {availableOrders.slice(0, 4).map(order => (
                        <OrderCard
                          key={order.id}
                          order={order}
                        />
                      ))}
                    </div>
                  )}

                  <div className="mb-5 mt-9 flex items-center justify-between">
                    <h2 className="font-bold text-amber-400">
                      My Active Deliveries
                    </h2>

                    <button
                      onClick={() => changeTab('deliveries')}
                      className="text-xs text-amber-400 hover:underline"
                    >
                      View All
                    </button>
                  </div>

                  {assignedOrders.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#151d30] p-8 text-center text-sm text-white/50">
                      You have no active deliveries.
                    </div>
                  ) : (
                    <div className="grid gap-4 xl:grid-cols-2">
                      {assignedOrders.slice(0, 4).map(order => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          assigned
                        />
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* AVAILABLE ORDERS */}
              {activeTab === 'available' && (
                <div>
                  {availableOrders.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#151d30] p-10 text-center">
                      <Package
                        className="mx-auto mb-3 text-white/30"
                        size={35}
                      />

                      <p className="text-sm text-white/50">
                        No available delivery orders.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4 xl:grid-cols-2">
                      {availableOrders.map(order => (
                        <OrderCard
                          key={order.id}
                          order={order}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* MY DELIVERIES */}
              {activeTab === 'deliveries' && (
                <div>
                  {assignedOrders.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-[#151d30] p-10 text-center">
                      <Truck
                        className="mx-auto mb-3 text-white/30"
                        size={35}
                      />

                      <p className="text-sm text-white/50">
                        You haven't accepted any orders yet.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4 xl:grid-cols-2">
                      {assignedOrders.map(order => (
                        <OrderCard
                          key={order.id}
                          order={order}
                          assigned
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* GPS TRACKING */}
              {activeTab === 'gps' && (
                <div className="max-w-2xl rounded-xl border border-white/10 bg-[#151d30] p-6">

                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-blue-500/10 p-3">
                      <MapPin className="text-blue-400" size={24} />
                    </div>

                    <div>
                      <h2 className="font-bold">
                        Live GPS Tracking
                      </h2>

                      <p className="mt-1 text-xs text-white/40">
                        GPS can be on for one order at a time. Deliver it to unlock the next order.
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 rounded-lg bg-black/20 p-4">
                    <p className="text-xs text-white/40">
                      ACTIVE GPS TRACKING
                    </p>

                    <p className="mt-2 text-sm font-bold text-green-400">
                      {runningIds.length ? `Order #${runningOrderId} tracking` : 'No order tracking'}
                    </p>
                  </div>

                  <div className="mt-5">

                    <p className="mb-3 text-xs text-white/40">
                      ASSIGNED ORDERS ({assignedOrders.length})
                    </p>

                    {assignedOrders.length === 0 ? (
                      <p className="text-sm text-white/50">
                        No active orders to track.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {assignedOrders.map(order => (
                          <div
                            key={order.id}
                            className="flex items-center justify-between gap-3 rounded-lg border border-white/10 p-3"
                          >
                            <div>
                              <p className="text-sm font-semibold">
                                Order #{order.id}
                              </p>

                              <p className="mt-1 text-xs text-white/40">
                                {gpsOrders[order.id] || 'GPS not started'}
                              </p>
                            </div>

                            {isRunning(order.id) ? (
                              <button
                                onClick={() => stopGps(order.id)}
                                className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold"
                              >
                                Stop GPS
                              </button>
                            ) : isLockedFor(order.id) ? (
                              <span className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-white/40">
                                <Lock size={12} /> Locked
                              </span>
                            ) : (
                              <div className="flex gap-2">
                                <button
                                  onClick={() => startGps(order.id)}
                                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold"
                                >
                                  Start GPS
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <p className="mt-5 text-[11px] leading-relaxed text-white/40">
                    Location sharing starts only after you click Start GPS
                    and allow browser location permission. Keep this page
                    open during tracking.
                  </p>

                </div>
              )}

            </>
          )}

          <div className="mt-10 border-t border-white/10 pt-5 text-center text-[10px] text-white/30">
            ROYAL SPICE · DELIVERY MANAGEMENT
          </div>

        </main>
      </div>
    </div>
  );
}
