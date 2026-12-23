
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { useNavigate } from 'react-router-dom';
import { toast, confirmDialog } from '../components/Toaster';
import SuperAdminTracking from './SuperAdminTracking';
import FaceAttendance from '../components/FaceAttendance';
import PartnersPanel from '../components/PartnersPanel';

import {
  LayoutDashboard,
  ShoppingBag,
  ChefHat,
  IndianRupee,
  Users,
  MapPin,
  CalendarCheck,
  LogOut,
  RefreshCw,
  ClipboardCheck,
  Utensils,
  Upload,
  Image as ImageIcon,
  X,
  Navigation,
  Phone,
  User,
  Clock
} from 'lucide-react';

const ITEMS_PER_PAGE = 10;

const emptyFood = {
  name: '',
  description: '',
  price: '',
  category: ''
};

const SERVER_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/api\/?$/, '');

function getFoodImageUrl(image) {
  if (!image) return '';
  if (image.startsWith('http://') || image.startsWith('https://')) return image;
  if (image.startsWith('/uploads/')) return `${SERVER_URL}${image}`;
  return image;
}

function formatDate(value) {
  if (!value) return '-';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString('en-IN');
}

function getOrderType(order) {
  const rawType =
    order.order_type ??
    order.orderType ??
    order.order_type_name ??
    order.orderTypeName ??
    order.order_mode ??
    order.orderMode ??
    order.fulfillment_type ??
    order.fulfillmentType ??
    order.delivery_type ??
    order.deliveryType ??
    order.type ??
    '';

  return String(rawType)
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, '');
}

function isDeliveryOrder(order) {
  const type = getOrderType(order);

  if (type.includes('delivery')) return true;
  if (type.includes('pickup')) return false;
  if (type.includes('dinein')) return false;

  const address =
    order.delivery_address ??
    order.deliveryAddress ??
    order.address ??
    '';

  return Boolean(String(address).trim());
}

function getOrderTypeLabel(order) {
  const type = getOrderType(order);

  if (type.includes('delivery')) return 'Delivery';
  if (type.includes('pickup')) return 'Pickup';
  if (type.includes('dinein')) return 'Dine In';

  if (isDeliveryOrder(order)) return 'Delivery';

  return 'Unknown';
}

const orderStages = [
  {
    status: 'PLACED',
    title: 'New Orders',
    description: 'Waiting for admin acceptance',
    color: 'border-blue-500/30',
    iconColor: 'text-blue-400',
    countColor: 'text-blue-400',
    badge: 'bg-blue-500/20 text-blue-300',
    button: 'Accept Order',
    nextStatus: 'ACCEPTED'
  },
  {
    status: 'ACCEPTED',
    title: 'Accepted',
    description: 'Orders accepted by admin',
    color: 'border-yellow-500/30',
    iconColor: 'text-yellow-400',
    countColor: 'text-yellow-400',
    badge: 'bg-yellow-500/20 text-yellow-300',
    button: 'Start Preparing',
    nextStatus: 'PREPARING'
  },
  {
    status: 'PREPARING',
    title: 'Preparing',
    description: 'Orders currently being prepared',
    color: 'border-orange-500/30',
    iconColor: 'text-orange-400',
    countColor: 'text-orange-400',
    badge: 'bg-orange-500/20 text-orange-300',
    button: 'Mark Ready',
    nextStatus: 'READY'
  },
  {
    status: 'READY',
    title: 'Ready Orders',
    description: 'Prepared orders waiting for pickup or delivery',
    color: 'border-green-500/30',
    iconColor: 'text-green-400',
    countColor: 'text-green-400',
    badge: 'bg-green-500/20 text-green-300',
    button: 'Send to Delivery',
    nextStatus: 'OUT_FOR_DELIVERY'
  },
    {
    status: 'CANCELLED',
    title: 'Cancelled Orders',
    description: 'Orders cancelled by customers',
    color: 'border-red-500/30',
    iconColor: 'text-red-400',
    countColor: 'text-red-400',
    badge: 'bg-red-500/20 text-red-300',
    button: '',
    nextStatus: ''
  }
];

export default function OperationsDashboard({ superMode = false }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();

  const [tab, setTab] = useState('overview');
  const [selectedOrderStage, setSelectedOrderStage] = useState('');

  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [locations, setLocations] = useState([]);
  const [bulkOrders, setBulkOrders] = useState([]);
  const [menuItems, setMenuItems] = useState([]);

  // TABLE BOOKINGS
  const [tableBookings, setTableBookings] = useState([]);
  const [bookingFilter, setBookingFilter] = useState('PENDING');
  const [bookingActionId, setBookingActionId] = useState(null);

  const [currentFoodPage, setCurrentFoodPage] = useState(1);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [bulkPending, setBulkPending] = useState(0);

  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'admin'
  });

  const [foodForm, setFoodForm] = useState(emptyFood);
  const [editingFood, setEditingFood] = useState(null);
  const [foodImage, setFoodImage] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  const totalFoodPages = Math.max(
    1,
    Math.ceil(menuItems.length / ITEMS_PER_PAGE)
  );

  const foodStartIndex = (currentFoodPage - 1) * ITEMS_PER_PAGE;

  const paginatedMenuItems = menuItems.slice(
    foodStartIndex,
    foodStartIndex + ITEMS_PER_PAGE
  );

  const firstFoodNumber = menuItems.length ? foodStartIndex + 1 : 0;

  const lastFoodNumber = Math.min(
    foodStartIndex + ITEMS_PER_PAGE,
    menuItems.length
  );

  useEffect(() => {
    if (currentFoodPage > totalFoodPages) {
      setCurrentFoodPage(totalFoodPages);
    }
  }, [currentFoodPage, totalFoodPages]);

  const customerUsers = users.filter(
    u => String(u.role).toLowerCase() === 'user'
  );

  const staffUsers = users.filter(
    u => ['admin', 'delivery'].includes(String(u.role).toLowerCase())
  );

  const pendingTableBookings = tableBookings.filter(
    booking => String(booking.status).toUpperCase() === 'PENDING'
  );

  const approvedTableBookings = tableBookings.filter(
    booking => String(booking.status).toUpperCase() === 'APPROVED'
  );

  const rejectedTableBookings = tableBookings.filter(
    booking => String(booking.status).toUpperCase() === 'REJECTED'
  );

  const filteredTableBookings = tableBookings.filter(booking => {
    if (bookingFilter === 'ALL') return true;

    return String(booking.status).toUpperCase() === bookingFilter;
  });
const paidOrders = orders.filter(order => {
  const method = String(
    order.payment_method || order.paymentMethod || ''
  ).toUpperCase();

  const paymentStatus = String(
    order.payment_status || order.paymentStatus || ''
  ).toUpperCase();

  const status = String(order.status || '').trim().toUpperCase();

  return (
    status === 'CANCELLED' ||
    method === 'COD' ||
    paymentStatus === 'SUCCESS'
  );
});

  useEffect(() => {
    return () => {
      if (imagePreview?.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  // LOAD TABLE BOOKINGS
  async function loadTableBookings(showError = true) {
    if (!superMode) return;

    try {
      const data = await api('/table-bookings');
      setTableBookings(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Table booking loading error:', e);

      if (showError) {
        setError(e.message || 'Unable to load table bookings.');
      }
    }
  }

  async function load() {
    setLoading(true);
    setError('');

    try {
      let orderRows = [];

      if (!superMode) {
        const o = await api('/orders');
        orderRows = Array.isArray(o) ? o : [];
      }

      const s = await api('/management/stats');
      setBulkPending((await api('/extras/bulk-count')).pending);

      setOrders(orderRows);
      setStats(s && typeof s === 'object' ? s : {});

      if (superMode) {
        // oru API fail aanaalum mathadhu load aagum
        const safe = (path) =>
          api(path).catch((e) => {
            console.error(path, e);
            setError(e.message || `Unable to load ${path}`);
            return null;
          });

        const [u, a, l, b, m] = await Promise.all([
          safe('/management/users'),
          safe('/management/attendance'),
          safe('/management/delivery-locations'),
          safe('/management/bulk-orders'),
          safe('/management/menu-items')
        ]);

        const customers = Array.isArray(u?.customers) ? u.customers : [];
        const staff = Array.isArray(u?.staff) ? u.staff : [];

        setUsers([...customers, ...staff]);
        setAttendance(Array.isArray(a) ? a : []);
        setLocations(Array.isArray(l) ? l : []);
        setBulkOrders(Array.isArray(b) ? b : []);
        setMenuItems(Array.isArray(m) ? m : []);

        await loadTableBookings(false);
      }
    } catch (e) {
      console.error('Dashboard loading error:', e);
      setError(e.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();

    const refresh = () => load();

    window.addEventListener('royal-orders-refresh', refresh);

    return () => {
      window.removeEventListener('royal-orders-refresh', refresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  useEffect(() => {
    if (notice) toast.success(notice);
  }, [notice]);

  // ORDER STATUS UPDATE
  async function update(id, status) {
    setError('');
    setNotice('');

    try {
      await api(`/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      setNotice(
        `Order #${id} moved to ${status.replaceAll('_', ' ')} successfully.`
      );

      await load();
      return true;
    } catch (e) {
      setError(e.message || 'Unable to update order status.');
      return false;
    }
  }

  // BULK ORDER UPDATE
  async function updateBulkOrder(id, status) {
    setError('');
    setNotice('');

    try {
      await api(`/management/bulk-orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      setNotice(`Bulk order #${id} ${status.toLowerCase()} successfully.`);
      await load();
    } catch (e) {
      setError(e.message || 'Unable to update bulk order.');
    }
  }

  // APPROVE / REJECT TABLE BOOKING
  async function updateTableBooking(id, status) {
    if (bookingActionId !== null) return;

    setError('');
    setNotice('');
    setBookingActionId(id);

    try {
      await api(`/table-bookings/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status })
      });

      setNotice(
        `Table booking #${id} ${status.toLowerCase()} successfully.`
      );

      // Reload bookings. The booking moves to its new status automatically.
      await loadTableBookings();

    } catch (e) {
      console.error('Table booking status update error:', e);
      setError(e.message || 'Unable to update table booking status.');
    } finally {
      setBookingActionId(null);
    }
  }

  // ADD STAFF
  async function addStaff(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (
      !newStaff.name.trim() ||
      !newStaff.email.trim() ||
      newStaff.password.length < 6
    ) {
      setError('Please enter valid staff details.');
      return;
    }

    if (
      newStaff.role === 'delivery' &&
      newStaff.phone.replace(/\D/g, '').length < 10
    ) {
      setError('Delivery staff need a valid 10-digit mobile number.');
      return;
    }

    try {
      await api('/management/users', {
        method: 'POST',
        body: JSON.stringify({
          ...newStaff,
          name: newStaff.name.trim(),
          email: newStaff.email.trim(),
          role: newStaff.role
        })
      });

      setNotice('Staff account created successfully.');

      setNewStaff({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: 'admin'
      });

      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  // FOOD MANAGEMENT
  function handleFoodChange(e) {
    const { name, value } = e.target;

    setFoodForm(prev => ({
      ...prev,
      [name]: value
    }));
  }

  function handleFoodImage(e) {
    const file = e.target.files?.[0];

    if (!file) return;

    setError('');
    setNotice('');

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a JPG, PNG or WEBP image.');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5 MB.');
      e.target.value = '';
      return;
    }

    setFoodImage(file);

    setImagePreview(prev => {
      if (prev?.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }

      return URL.createObjectURL(file);
    });
  }

  function resetFoodForm() {
    setFoodForm(emptyFood);
    setEditingFood(null);
    setFoodImage(null);

    setImagePreview(prev => {
      if (prev?.startsWith('blob:')) {
        URL.revokeObjectURL(prev);
      }

      return '';
    });
  }

  async function saveFood(e) {
    e.preventDefault();
    setError('');
    setNotice('');

    if (
      !foodForm.name.trim() ||
      !foodForm.category.trim() ||
      foodForm.price === '' ||
      !Number.isFinite(Number(foodForm.price)) ||
      Number(foodForm.price) < 0
    ) {
      setError('Please enter valid food details and price.');
      return;
    }

    try {
      const formData = new FormData();

      formData.append('name', foodForm.name.trim());
      formData.append('description', foodForm.description.trim());
      formData.append('price', String(Number(foodForm.price)));
      formData.append('category', foodForm.category.trim());

      if (foodImage) {
        formData.append('image', foodImage);
      }

      if (editingFood) {
        await api(`/management/menu-items/${editingFood}`, {
          method: 'PUT',
          body: formData
        });

        setNotice('Food item updated successfully.');
      } else {
        await api('/management/menu-items', {
          method: 'POST',
          body: formData
        });

        setNotice('Food item added successfully.');
      }

      resetFoodForm();
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  function editFood(item) {
    setEditingFood(item.id);

    setFoodForm({
      name: item.name || '',
      description: item.description || '',
      price: item.price ?? '',
      category: item.category || ''
    });

    setFoodImage(null);
    setImagePreview(getFoodImageUrl(item.image));
    setError('');
    setNotice('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }

  async function deleteFood(id) {
    const confirmed = await confirmDialog({
      title: 'Delete food item?',
      message: 'This food item will be removed from the menu.',
      confirmText: 'Delete',
      danger: true
    });

    if (!confirmed) return;

    setError('');
    setNotice('');

    try {
      await api(`/management/menu-items/${id}`, {
        method: 'DELETE'
      });

      if (editingFood === id) {
        resetFoodForm();
      }

      setNotice('Food item deleted successfully.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function toggleFoodAvailability(item) {
    setError('');
    setNotice('');

    try {
      await api(`/management/menu-items/${item.id}/availability`, {
        method: 'PATCH',
        body: JSON.stringify({
          is_available: !Boolean(item.is_available)
        })
      });

      setNotice('Food availability updated.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  function signout() {
    logout();
    nav('/login');
  }

  const links = [
    ['overview', 'Overview', LayoutDashboard],
    ...(!superMode
      ? [['orders', 'Orders & Kitchen', ChefHat]]
      : []),
    ['attendance', 'Attendance', CalendarCheck],
    ...(superMode
      ? [
          ['bulk', 'Bulk Orders', ClipboardCheck],
          ['table-bookings', 'Table Bookings', CalendarCheck],
          ['users', 'Manage Users', Users],
          ['staff', 'Manage Staff', Users],
          ['food', 'Food Management', Utensils],
          ['delivery', 'Delivery Tracking', MapPin]
        ]
      : [])
  ];

  return (
    <div className="min-h-screen bg-navy-950 text-white md:flex">

      {/* SIDEBAR */}
      <aside className="w-full border-r border-gold-500/20 bg-navy-900 p-5 md:min-h-screen md:w-64">
        <div className="mb-8">
          <p className="text-xs tracking-[.25em] text-gold-400">
            ROYAL SPICE
          </p>

          <h1 className="mt-2 text-2xl font-bold">
            {superMode ? 'Super Admin' : 'Admin'} Panel
          </h1>

          <p className="mt-2 text-sm text-white/50">
            {user?.name}
          </p>
        </div>

        <nav className="grid grid-cols-2 gap-2 md:grid-cols-1">
          {links.map(([id, label, Icon]) => (
            <button
              key={id}
              onClick={() => {
                setTab(id);

                if (id === 'orders') {
                  setSelectedOrderStage('');
                }

                setError('');
                setNotice('');

                if (id === 'table-bookings') {
                  loadTableBookings();
                }
              }}
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-left text-sm ${
                tab === id
                  ? 'bg-gold-500 font-semibold text-navy-950'
                  : 'text-white/70 hover:bg-white/5'
              }`}
            >
              <Icon size={18} />
              {label}

              {id === 'bulk' && bulkPending > 0 && (
                <span className="ml-auto animate-pulse rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">{bulkPending}</span>
              )}

              {id === 'table-bookings' && pendingTableBookings.length > 0 && (
                <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
                  {pendingTableBookings.length}
                </span>
              )}
            </button>
          ))}
        </nav>

        <button
          onClick={signout}
          className="mt-6 flex items-center gap-3 rounded-lg border border-white/15 px-4 py-3 text-sm text-white/70"
        >
          <LogOut size={18} />
          Logout
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1 px-5 py-8 md:px-9">

        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-gold-400">
              ROYAL SPICE MANAGEMENT
            </p>

            <h2 className="mt-1 text-3xl font-bold">
              {links.find(x => x[0] === tab)?.[1] || 'Dashboard'}
            </h2>
          </div>

          <button
            onClick={load}
            disabled={loading}
            className="btn-outline flex items-center gap-2 !px-4 !py-2"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />

            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <>
            <div className="mb-5">
              <h3 className="text-lg font-bold text-gold-400">
                Today's Performance
              </h3>

              <p className="mt-1 text-sm text-white/50">
                Sales and order summary for today
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[
                [
                  'Today Sales',
                  `₹${Number(stats.todaySales || 0).toLocaleString('en-IN')}`,
                  IndianRupee
                ],
                ['Today Orders', stats.todayOrders || 0, ShoppingBag],
                ['Pending Orders', stats.todayPending || 0, ChefHat],
                ['Delivered Today', stats.deliveredToday || 0, MapPin],
                ['Cancelled Today', stats.todayCancelled || 0, ClipboardCheck],
                ['Pending Bulk Orders', bulkPending, ClipboardCheck]
              ].map(([label, value, Icon]) => (
                <div className="card p-5" key={label}>
                  <Icon className="mb-4 text-gold-400" size={24} />
                  <p className="text-sm text-white/60">{label}</p>
                  <p className="mt-2 text-2xl font-bold">{value}</p>
                </div>
              ))}
            </div>

            <div className="mb-5 mt-8">
              <h3 className="text-lg font-bold text-gold-400">
                Overall Business Performance
              </h3>

              <p className="mt-1 text-sm text-white/50">
                Total sales and orders since business started
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {[
                [
                  'All-Time Sales',
                  `₹${Number(stats.totalSales || 0).toLocaleString('en-IN')}`,
                  IndianRupee
                ],
                ['All-Time Orders', stats.totalOrders || 0, ShoppingBag]
              ].map(([label, value, Icon]) => (
                <div className="card p-5" key={label}>
                  <Icon className="mb-4 text-gold-400" size={24} />
                  <p className="text-sm text-white/60">{label}</p>
                  <p className="mt-2 text-2xl font-bold">{value}</p>
                </div>
              ))}
            </div>
          </>
        )}

        {tab === 'overview' && superMode && <PartnersPanel />}

        {/* ORDERS & KITCHEN */}
        {tab === 'orders' && !superMode && (
          <Orders
            orders={paidOrders}
            update={update}
            selectedStage={selectedOrderStage}
            onSelectStage={setSelectedOrderStage}
            onBack={() => setSelectedOrderStage('')}
          />
        )}

        {/* ATTENDANCE */}
        {tab === 'attendance' && <FaceAttendance superMode={superMode} />}

        {/* BULK ORDERS */}
        {tab === 'bulk' && superMode && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="card p-5">
                <p className="text-sm text-white/60">Total Requests</p>
                <p className="mt-2 text-2xl font-bold text-gold-400">
                  {bulkOrders.length}
                </p>
              </div>

              <div className="card p-5">
                <p className="text-sm text-white/60">Pending Requests</p>
                <p className="mt-2 text-2xl font-bold text-yellow-400">
                  {bulkOrders.filter(o => o.status === 'PENDING').length}
                </p>
              </div>

              <div className="card p-5">
                <p className="text-sm text-white/60">Approved Requests</p>
                <p className="mt-2 text-2xl font-bold text-green-400">
                  {bulkOrders.filter(o => o.status === 'APPROVED').length}
                </p>
              </div>
            </div>

            <h3 className="text-xl font-bold text-gold-400">
              Customer Bulk Order Requests
            </h3>

            {bulkOrders.length === 0 ? (
              <div className="card p-8 text-center">
                <ClipboardCheck
                  size={40}
                  className="mx-auto mb-3 text-gold-400"
                />
                <p className="text-white/60">
                  No bulk order requests available.
                </p>
              </div>
            ) : (
              bulkOrders.map(order => (
                <div key={order.id} className="card space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-white/50">
                        BOOKING #{order.id}
                      </p>

                      <h3 className="text-xl font-bold text-gold-400">
                        {order.customer_name}
                      </h3>
                    </div>

                    <span className={`rounded-lg px-3 py-2 text-xs font-bold ${
                      order.status === 'APPROVED'
                        ? 'bg-green-500/20 text-green-400'
                        : order.status === 'REJECTED'
                        ? 'bg-red-500/20 text-red-400'
                        : 'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {order.status}
                    </span>
                  </div>

                  <div className="grid gap-3 border-t border-white/10 pt-4 text-sm sm:grid-cols-2">
                    <p>
                      <span className="text-white/50">Phone: </span>
                      {order.phone}
                    </p>

                    <p>
                      <span className="text-white/50">Event: </span>
                      {order.event_type}
                    </p>

                    <p>
                      <span className="text-white/50">Guests: </span>
                      {order.guests}
                    </p>

                    <p>
                      <span className="text-white/50">Date: </span>
                      {String(order.event_date || '').slice(0, 10)}
                    </p>

                    <p>
                      <span className="text-white/50">Venue: </span>
                      {order.venue || 'Not provided'}
                    </p>

                    <p>
                      <span className="text-white/50">Submitted: </span>
                      {order.created_at || '-'}
                    </p>
                  </div>

                  {order.event_details && (
                    <div className="rounded-lg bg-white/5 p-3">
                      <p className="mb-1 text-sm font-semibold text-gold-400">
                        Event Details
                      </p>
                      <p className="text-sm text-white/70">
                        {order.event_details}
                      </p>
                    </div>
                  )}

                  {order.notes && (
                    <div className="rounded-lg bg-white/5 p-3">
                      <p className="mb-1 text-sm font-semibold text-gold-400">
                        Food Preferences / Notes
                      </p>
                      <p className="text-sm text-white/70">
                        {order.notes}
                      </p>
                    </div>
                  )}

                  {order.admin_note && (
                    <div className="rounded-lg bg-white/5 p-3">
                      <p className="mb-1 text-sm font-semibold text-gold-400">
                        Admin Note
                      </p>
                      <p className="text-sm text-white/70">
                        {order.admin_note}
                      </p>
                    </div>
                  )}

                  {order.status === 'PENDING' && (
                    <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4">
                      <button
                        onClick={() => updateBulkOrder(order.id, 'APPROVED')}
                        className="rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700"
                      >
                        Approve Request
                      </button>

                      <button
                        onClick={() => updateBulkOrder(order.id, 'REJECTED')}
                        className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700"
                      >
                        Reject Request
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* TABLE BOOKINGS */}
        {tab === 'table-bookings' && superMode && (
          <div className="space-y-6">

            {/* FOUR COLOURFUL FILTER CARDS */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

              <button
                onClick={() => setBookingFilter('ALL')}
                className={`rounded-xl border p-5 text-left transition hover:-translate-y-1 ${
                  bookingFilter === 'ALL'
                    ? 'border-blue-400 bg-blue-500/20'
                    : 'border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20'
                }`}
              >
                <CalendarCheck className="mb-3 text-blue-400" size={25} />
                <p className="text-sm text-blue-300">Total Bookings</p>
                <p className="mt-2 text-3xl font-bold text-blue-400">
                  {tableBookings.length}
                </p>
              </button>

              <button
                onClick={() => setBookingFilter('PENDING')}
                className={`rounded-xl border p-5 text-left transition hover:-translate-y-1 ${
                  bookingFilter === 'PENDING'
                    ? 'border-yellow-400 bg-yellow-500/20'
                    : 'border-yellow-500/30 bg-yellow-500/10 hover:bg-yellow-500/20'
                }`}
              >
                <Clock className="mb-3 text-yellow-400" size={25} />
                <p className="text-sm text-yellow-300">Pending</p>
                <p className="mt-2 text-3xl font-bold text-yellow-400">
                  {pendingTableBookings.length}
                </p>
              </button>

              <button
                onClick={() => setBookingFilter('APPROVED')}
                className={`rounded-xl border p-5 text-left transition hover:-translate-y-1 ${
                  bookingFilter === 'APPROVED'
                    ? 'border-green-400 bg-green-500/20'
                    : 'border-green-500/30 bg-green-500/10 hover:bg-green-500/20'
                }`}
              >
                <CalendarCheck className="mb-3 text-green-400" size={25} />
                <p className="text-sm text-green-300">Approved</p>
                <p className="mt-2 text-3xl font-bold text-green-400">
                  {approvedTableBookings.length}
                </p>
              </button>

              <button
                onClick={() => setBookingFilter('REJECTED')}
                className={`rounded-xl border p-5 text-left transition hover:-translate-y-1 ${
                  bookingFilter === 'REJECTED'
                    ? 'border-red-400 bg-red-500/20'
                    : 'border-red-500/30 bg-red-500/10 hover:bg-red-500/20'
                }`}
              >
                <X className="mb-3 text-red-400" size={25} />
                <p className="text-sm text-red-300">Rejected</p>
                <p className="mt-2 text-3xl font-bold text-red-400">
                  {rejectedTableBookings.length}
                </p>
              </button>

            </div>

            {/* HEADING AND REFRESH */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-gold-400">
                  {bookingFilter === 'ALL'
                    ? 'All Table Bookings'
                    : `${bookingFilter.charAt(0)}${bookingFilter.slice(1).toLowerCase()} Table Bookings`}
                </h3>

                <p className="mt-1 text-sm text-white/50">
                  Select a status card above to filter bookings.
                </p>
              </div>

              <button
                onClick={() => loadTableBookings()}
                className="btn-outline flex items-center gap-2"
              >
                <RefreshCw size={16} />
                Refresh Bookings
              </button>
            </div>

            {/* FILTERED BOOKINGS */}
            {filteredTableBookings.length === 0 ? (
              <div className="card p-10 text-center">
                <CalendarCheck
                  size={45}
                  className="mx-auto mb-4 text-gold-400"
                />

                <h3 className="text-lg font-bold">
                  No {bookingFilter === 'ALL'
                    ? ''
                    : bookingFilter.toLowerCase()} Bookings
                </h3>

                <p className="mt-2 text-sm text-white/50">
                  Bookings will appear here when available.
                </p>
              </div>
            ) : (
              <div className="grid gap-5 xl:grid-cols-2">

                {filteredTableBookings.map(booking => {
                  const status = String(
                    booking.status || 'PENDING'
                  ).toUpperCase();

                  return (
                    <div
                      key={booking.id}
                      className="card space-y-4 p-5"
                    >

                      {/* BOOKING HEADER */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-xs text-white/40">
                            BOOKING #{booking.id}
                          </p>

                          <h3 className="mt-1 text-xl font-bold text-gold-400">
                            {booking.customer_name}
                          </h3>

                          <p className="mt-1 text-xs text-white/40">
                            Submitted: {formatDate(booking.created_at)}
                          </p>
                        </div>

                        <span
                          className={`rounded-lg px-3 py-2 text-xs font-bold ${
                            status === 'APPROVED'
                              ? 'bg-green-500/20 text-green-400'
                              : status === 'REJECTED'
                              ? 'bg-red-500/20 text-red-400'
                              : 'bg-yellow-500/20 text-yellow-400'
                          }`}
                        >
                          {status}
                        </span>
                      </div>

                      {/* CUSTOMER DETAILS */}
                      <div className="grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">

                        <div>
                          <p className="text-xs text-white/40">
                            Customer Name
                          </p>

                          <p className="mt-1 flex items-center gap-2 text-sm">
                            <User size={15} className="text-gold-400" />
                            {booking.customer_name}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-white/40">
                            Mobile Number
                          </p>

                          <p className="mt-1 flex items-center gap-2 text-sm">
                            <Phone size={15} className="text-gold-400" />
                            {booking.customer_phone}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-white/40">
                            Branch
                          </p>

                          <p className="mt-1 flex items-center gap-2 text-sm">
                            <MapPin size={15} className="text-gold-400" />
                            {booking.branch}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-white/40">
                            Booking Date
                          </p>

                          <p className="mt-1 flex items-center gap-2 text-sm">
                            <CalendarCheck size={15} className="text-gold-400" />
                            {String(booking.booking_date || '').slice(0, 10)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-white/40">
                            Booking Time
                          </p>

                          <p className="mt-1 flex items-center gap-2 text-sm">
                            <Clock size={15} className="text-gold-400" />
                            {String(booking.booking_time || '').slice(0, 5)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-white/40">
                            Number of Guests
                          </p>

                          <p className="mt-1 flex items-center gap-2 text-sm">
                            <Users size={15} className="text-gold-400" />
                            {booking.guest_count} Guests
                          </p>
                        </div>

                      </div>

                      {/* SPECIAL REQUEST */}
                      {booking.special_request && (
                        <div className="rounded-lg border border-gold-500/20 bg-white/[0.03] p-4">
                          <p className="mb-2 text-sm font-semibold text-gold-400">
                            Special Request
                          </p>

                          <p className="whitespace-pre-wrap text-sm text-white/70">
                            {booking.special_request}
                          </p>
                        </div>
                      )}

                      {/* REVIEW DETAILS */}
                      {booking.reviewed_at && (
                        <div className="rounded-lg bg-white/5 p-3">
                          <p className="text-xs text-white/50">
                            Reviewed At
                          </p>

                          <p className="mt-1 text-sm">
                            {formatDate(booking.reviewed_at)}
                          </p>

                          {booking.reviewed_by && (
                            <p className="mt-1 text-xs text-white/40">
                              Reviewed By: {booking.reviewed_by}
                            </p>
                          )}
                        </div>
                      )}

                      {/* ACTION BUTTONS ONLY FOR PENDING */}
                      {status === 'PENDING' && (
                        <div className="flex flex-wrap gap-3 border-t border-white/10 pt-4">

                          <button
                            type="button"
                            disabled={bookingActionId !== null}
                            onClick={() =>
                              updateTableBooking(booking.id, 'APPROVED')
                            }
                            className="flex-1 rounded-lg bg-green-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {bookingActionId === booking.id
                              ? 'Updating...'
                              : 'Approve Booking'}
                          </button>

                          <button
                            type="button"
                            disabled={bookingActionId !== null}
                            onClick={() =>
                              updateTableBooking(booking.id, 'REJECTED')
                            }
                            className="flex-1 rounded-lg bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {bookingActionId === booking.id
                              ? 'Updating...'
                              : 'Reject Booking'}
                          </button>

                        </div>
                      )}

                      {status === 'APPROVED' && (
                        <div className="rounded-lg bg-green-500/10 p-3 text-center text-sm font-semibold text-green-400">
                          This table booking has been approved.
                        </div>
                      )}

                      {status === 'REJECTED' && (
                        <div className="rounded-lg bg-red-500/10 p-3 text-center text-sm font-semibold text-red-400">
                          This table booking has been rejected.
                        </div>
                      )}

                    </div>
                  );
                })}

              </div>
            )}

          </div>
        )}

        {/* MANAGE CUSTOMERS */}
        {tab === 'users' && superMode && (
          <div className="card overflow-x-auto p-5">
            <div className="mb-5">
              <h3 className="text-xl font-bold text-gold-400">
                Manage Customers
              </h3>

              <p className="mt-1 text-sm text-white/50">
                View all registered customer accounts.
              </p>
            </div>

            <div className="mb-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-white/5 p-4">
                <p className="text-sm text-white/50">Total Customers</p>
                <p className="mt-2 text-2xl font-bold text-gold-400">
                  {customerUsers.length}
                </p>
              </div>
            </div>

            {customerUsers.length === 0 ? (
              <p className="py-8 text-center text-white/50">
                No customer accounts found.
              </p>
            ) : (
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead>
                  <tr className="text-gold-400">
                    <th className="p-3">Name</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Joined</th>
                  </tr>
                </thead>

                <tbody>
                  {customerUsers.map(u => (
                    <tr key={u.id} className="border-t border-white/10">
                      <td className="p-3">{u.name}</td>
                      <td className="p-3">{u.email}</td>
                      <td className="p-3">{u.phone || '-'}</td>
                      <td className="p-3">{u.created_at || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* MANAGE STAFF */}
        {tab === 'staff' && superMode && (
          <div className="space-y-6">

            <div className="card p-5">
              <h3 className="text-xl font-bold text-gold-400">
                Manage Staff
              </h3>

              <p className="mb-5 mt-1 text-sm text-white/50">
                Create new admin and delivery staff accounts.
              </p>

              <div className="mb-6 rounded-xl bg-white/5 p-4">
                <p className="text-sm text-white/50">Total Staff</p>
                <p className="mt-2 text-2xl font-bold text-gold-400">
                  {staffUsers.length}
                </p>
              </div>

              <h4 className="mb-4 font-semibold text-gold-400">
                Add New Staff
              </h4>

              <form
                className="grid gap-3 md:grid-cols-2"
                onSubmit={addStaff}
              >
                <input
                  className="input"
                  required
                  placeholder="Staff name"
                  value={newStaff.name}
                  onChange={e =>
                    setNewStaff({
                      ...newStaff,
                      name: e.target.value
                    })
                  }
                />

                <input
                  className="input"
                  required
                  type="email"
                  placeholder="Staff email"
                  value={newStaff.email}
                  onChange={e =>
                    setNewStaff({
                      ...newStaff,
                      email: e.target.value
                    })
                  }
                />

                <input
                  className="input"
                  type="tel"
                  placeholder="Mobile number (required for delivery staff)"
                  value={newStaff.phone}
                  onChange={e =>
                    setNewStaff({
                      ...newStaff,
                      phone: e.target.value
                    })
                  }
                />

                <input
                  className="input"
                  required
                  minLength="6"
                  type="password"
                  placeholder="Temporary password"
                  value={newStaff.password}
                  onChange={e =>
                    setNewStaff({
                      ...newStaff,
                      password: e.target.value
                    })
                  }
                />

                <select
                  className="input"
                  value={newStaff.role}
                  onChange={e =>
                    setNewStaff({
                      ...newStaff,
                      role: e.target.value
                    })
                  }
                >
                  <option value="admin">Admin</option>
                  <option value="delivery">Delivery Staff</option>
                </select>

                <button type="submit" className="btn-gold md:col-span-2">
                  + Add Staff
                </button>
              </form>
            </div>

            <div className="card overflow-x-auto p-5">
              <h3 className="mb-4 text-xl font-bold text-gold-400">
                Staff Accounts
              </h3>

              {staffUsers.length === 0 ? (
                <p className="py-8 text-center text-white/50">
                  No staff accounts found.
                </p>
              ) : (
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="text-gold-400">
                      <th className="p-3">Name</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3">Joined</th>
                    </tr>
                  </thead>

                  <tbody>
                    {staffUsers.map(u => (
                      <tr key={u.id} className="border-t border-white/10">
                        <td className="p-3">{u.name}</td>
                        <td className="p-3">{u.email}</td>
                        <td className="p-3">
                          <span className="rounded-lg bg-gold-500/10 px-3 py-1 text-gold-400">
                            {u.role}
                          </span>
                        </td>
                        <td className="p-3">{u.created_at || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* FOOD MANAGEMENT */}
        {tab === 'food' && superMode && (
          <div className="space-y-6">

            <div className="card p-6">
              <h3 className="mb-5 text-xl font-bold text-gold-400">
                {editingFood ? 'Edit Food Item' : 'Add New Food Item'}
              </h3>

              <form
                onSubmit={saveFood}
                className="grid gap-4 md:grid-cols-2"
              >
                <input
                  className="input"
                  name="name"
                  placeholder="Food name"
                  value={foodForm.name}
                  onChange={handleFoodChange}
                  required
                />

                <input
                  className="input"
                  name="category"
                  placeholder="Category (Biryani, Starters...)"
                  value={foodForm.category}
                  onChange={handleFoodChange}
                  required
                />

                <input
                  className="input"
                  name="price"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="Price"
                  value={foodForm.price}
                  onChange={handleFoodChange}
                  required
                />

                <textarea
                  className="input"
                  name="description"
                  placeholder="Food description"
                  rows="3"
                  value={foodForm.description}
                  onChange={handleFoodChange}
                />

                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-gold-400">
                    Food Image
                  </label>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-gold-500/30 bg-white/[0.03] p-6 text-center transition hover:border-gold-400">
                    <Upload size={30} className="mb-3 text-gold-400" />

                    <span className="font-semibold">
                      Choose Food Image
                    </span>

                    <span className="mt-2 text-xs text-white/50">
                      JPG, PNG or WEBP · Maximum 5 MB
                    </span>

                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleFoodImage}
                    />
                  </label>

                  {imagePreview && (
                    <div className="mt-4 max-w-xs overflow-hidden rounded-xl border border-gold-500/30 bg-white/5 p-3">

                      <div className="mb-2 flex items-center justify-between">
                        <p className="flex items-center gap-2 text-sm text-gold-400">
                          <ImageIcon size={16} />
                          Image Preview
                        </p>

                        <button
                          type="button"
                          onClick={() => {
                            setFoodImage(null);

                            setImagePreview(prev => {
                              if (prev?.startsWith('blob:')) {
                                URL.revokeObjectURL(prev);
                              }

                              return '';
                            });
                          }}
                          className="rounded-lg p-1 text-red-400 hover:bg-red-500/10"
                          title="Remove selected image"
                        >
                          <X size={18} />
                        </button>
                      </div>

                      <img
                        src={imagePreview}
                        alt="Food preview"
                        className="h-44 w-full rounded-lg object-cover"
                      />

                      {foodImage && (
                        <p className="mt-2 break-all text-xs text-white/50">
                          {foodImage.name}
                        </p>
                      )}
                    </div>
                  )}

                  {editingFood && !foodImage && imagePreview && (
                    <p className="mt-2 text-xs text-white/50">
                      Current image will be retained unless you select a new image.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 md:col-span-2">
                  <button type="submit" className="btn-gold">
                    {editingFood ? 'Update Food' : 'Add Food'}
                  </button>

                  {editingFood && (
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={resetFoodForm}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="card overflow-x-auto p-6">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-gold-400">
                    Food Items ({menuItems.length})
                  </h3>

                  <p className="mt-1 text-xs text-white/50">
                    Showing {firstFoodNumber}–{lastFoodNumber} of {menuItems.length} food items
                  </p>
                </div>

                <button
                  className="btn-outline"
                  onClick={load}
                  disabled={loading}
                >
                  Refresh Food List
                </button>
              </div>

              {menuItems.length === 0 ? (
                <p className="py-8 text-center text-white/50">
                  No food items available. Add your first food item above.
                </p>
              ) : (
                <>
                  <table className="w-full min-w-[850px] text-left text-sm">
                    <thead>
                      <tr className="text-gold-400">
                        <th className="p-3">Image</th>
                        <th className="p-3">ID</th>
                        <th className="p-3">Food Name</th>
                        <th className="p-3">Category</th>
                        <th className="p-3">Price</th>
                        <th className="p-3">Availability</th>
                        <th className="p-3">Actions</th>
                      </tr>
                    </thead>

                    <tbody>
                      {paginatedMenuItems.map(item => (
                        <tr key={item.id} className="border-t border-white/10">
                          <td className="p-3">
                            {item.image ? (
                              <img
                                src={getFoodImageUrl(item.image)}
                                alt={item.name}
                                className="h-14 w-14 rounded-lg object-cover"
                                onError={e => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-white/5">
                                <ImageIcon size={20} className="text-white/30" />
                              </div>
                            )}
                          </td>

                          <td className="p-3">{item.id}</td>

                          <td className="p-3">
                            <p className="font-semibold">{item.name}</p>
                            <p className="mt-1 text-xs text-white/40">
                              {item.description}
                            </p>
                          </td>

                          <td className="p-3">{item.category}</td>

                          <td className="p-3 font-semibold">
                            ₹{Number(item.price).toLocaleString('en-IN')}
                          </td>

                          <td className="p-3">
                            <button
                              onClick={() => toggleFoodAvailability(item)}
                              className={`rounded-lg px-3 py-2 text-xs font-bold ${
                                Boolean(item.is_available)
                                  ? 'bg-green-500/20 text-green-400'
                                  : 'bg-red-500/20 text-red-400'
                              }`}
                            >
                              {Boolean(item.is_available)
                                ? 'Available'
                                : 'Unavailable'}
                            </button>
                          </td>

                          <td className="p-3">
                            <div className="flex gap-2">
                              <button
                                onClick={() => editFood(item)}
                                className="rounded-lg bg-blue-500/20 px-3 py-2 text-xs text-blue-300 hover:bg-blue-500/30"
                              >
                                Edit
                              </button>

                              <button
                                onClick={() => deleteFood(item.id)}
                                className="rounded-lg bg-red-500/20 px-3 py-2 text-xs text-red-300 hover:bg-red-500/30"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {totalFoodPages > 1 && (
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
                      <p className="text-sm text-white/50">
                        Page {currentFoodPage} of {totalFoodPages}
                      </p>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() =>
                            setCurrentFoodPage(prev => Math.max(1, prev - 1))
                          }
                          disabled={currentFoodPage === 1}
                          className="rounded-lg border border-gold-500/40 px-4 py-2 text-sm text-gold-400 transition hover:bg-gold-500 hover:text-navy-950 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Previous
                        </button>

                        {Array.from(
                          { length: totalFoodPages },
                          (_, index) => index + 1
                        ).map(page => (
                          <button
                            key={page}
                            onClick={() => setCurrentFoodPage(page)}
                            className={`h-10 min-w-10 rounded-lg border px-3 text-sm font-semibold transition ${
                              currentFoodPage === page
                                ? 'border-gold-500 bg-gold-500 text-navy-950'
                                : 'border-gold-500/40 text-gold-400 hover:bg-gold-500/20'
                            }`}
                          >
                            {page}
                          </button>
                        ))}

                        <button
                          onClick={() =>
                            setCurrentFoodPage(prev =>
                              Math.min(totalFoodPages, prev + 1)
                            )
                          }
                          disabled={currentFoodPage === totalFoodPages}
                          className="rounded-lg border border-gold-500/40 px-4 py-2 text-sm text-gold-400 transition hover:bg-gold-500 hover:text-navy-950 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* DELIVERY TRACKING */}
        {tab === 'delivery' && superMode && (
          <SuperAdminTracking embedded />
        )}

      </main>
    </div>
  );
}

// ========================================
// ADMIN ORDERS COMPONENT
// ========================================

function Orders({
  orders = [],
  update,
  selectedStage,
  onSelectStage,
  onBack
}) {
  const stage = orderStages.find(
    item => item.status === selectedStage
  );
    const cancelledOrders = orders.filter(
    order =>
      String(order.status || '').trim().toUpperCase() === 'CANCELLED'
  );

  if (!selectedStage) {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-xl font-bold text-gold-400">
            Orders & Kitchen
          </h3>

          <p className="mt-1 text-sm text-white/50">
            Select an order stage to view and manage orders.
          </p>
        </div>

       <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {orderStages.map(item => {
            const count = orders.filter(
              order =>
                String(order.status || '').trim().toUpperCase() === item.status
            ).length;

            return (
              <button
                key={item.status}
                onClick={() => onSelectStage(item.status)}
                className={`rounded-xl border ${item.color} bg-white/[0.03] p-5 text-left transition hover:-translate-y-1 hover:bg-white/[0.07]`}
              >
                <div className="flex items-center justify-between">
                  <ShoppingBag size={25} className={item.iconColor} />

                  <span className={`text-3xl font-bold ${item.countColor}`}>
                    {count}
                  </span>
                </div>

                <h4 className="mt-5 text-lg font-bold">
                  {item.title}
                </h4>

                <p className="mt-2 text-xs text-white/50">
                  {item.description}
                </p>

                <p className="mt-4 text-sm font-semibold text-gold-400">
                  View Orders →
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

    // CANCELLED ORDERS VIEW
  if (selectedStage === 'CANCELLED') {
    return (
      <div className="space-y-5">

        <button
          onClick={onBack}
          className="btn-outline flex items-center gap-2"
        >
          ← Back to Order Stages
        </button>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-5">
          <div>
            <h3 className="text-xl font-bold text-red-400">
              Cancelled Orders
            </h3>

            <p className="mt-1 text-sm text-white/50">
              Orders cancelled by customers
            </p>
          </div>

          <span className="rounded-lg bg-red-500/20 px-4 py-2 text-sm font-bold text-red-300">
            {cancelledOrders.length} Orders
          </span>
        </div>

        {cancelledOrders.length === 0 ? (
          <div className="card p-10 text-center">
            <ShoppingBag
              size={42}
              className="mx-auto mb-4 text-red-400"
            />

            <h3 className="text-lg font-bold">
              No Cancelled Orders
            </h3>

            <p className="mt-2 text-sm text-white/50">
              Customer cancelled orders will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 xl:grid-cols-2">

            {cancelledOrders.map(order => (
              <div
                key={order.id}
                className="rounded-xl border border-red-500/20 bg-navy-900 p-5"
              >

                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-white/40">
                      ORDER #{order.id}
                    </p>

                    <h4 className="mt-1 text-lg font-bold text-gold-400">
                      {order.customer_name || 'Customer'}
                    </h4>

                    <p className="mt-1 text-xs text-white/50">
                      {formatDate(order.created_at)}
                    </p>

                    {order.customer_phone && (
                      <p className="mt-2 text-sm text-white/60">
                        Phone: {order.customer_phone}
                      </p>
                    )}
                  </div>

                  <span className="rounded-lg bg-red-500/20 px-3 py-2 text-xs font-bold text-red-300">
                    CANCELLED
                  </span>
                </div>

                <div className="mt-5 rounded-lg bg-white/5 p-4">
                  <p className="mb-3 text-xs font-bold text-gold-400">
                    ORDER ITEMS
                  </p>

                  {Array.isArray(order.items) && order.items.length > 0 ? (
                    <div className="space-y-3">
                      {order.items.map((item, index) => (
                        <div
                          key={item.id || index}
                          className="flex items-center justify-between gap-3 text-sm"
                        >
                          <span className="text-white/80">
                            {item.name}
                          </span>

                          <span className="font-semibold text-gold-400">
                            × {item.qty}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-white/50">
                      Item details unavailable.
                    </p>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-4">

                  <div>
                    <p className="text-xs text-white/40">
                      Payment Method
                    </p>

                    <p className="mt-1 text-sm font-semibold">
                      {order.payment_method || order.paymentMethod || '-'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-white/40">
                      Payment Status
                    </p>

                    <p className="mt-1 text-sm font-semibold">
                      {order.payment_status || order.paymentStatus || '-'}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-white/40">
                      Order Type
                    </p>

                    <p className="mt-1 text-sm font-semibold">
                      {getOrderTypeLabel(order)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-white/40">
                      Total Amount
                    </p>

                    <p className="mt-1 font-bold text-gold-400">
                      ₹{Number(order.total || 0).toLocaleString('en-IN')}
                    </p>
                  </div>

                </div>

                {(order.delivery_address || order.deliveryAddress) && (
                  <div className="mt-4 rounded-lg bg-white/5 p-3">
                    <p className="text-xs text-white/40">
                      Delivery Address
                    </p>

                    <p className="mt-2 text-sm text-white/80">
                      {order.delivery_address || order.deliveryAddress}
                    </p>
                  </div>
                )}

                <div className="mt-4 rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-center">
                  <p className="text-sm font-semibold text-red-300">
                    This order was cancelled by the customer.
                  </p>
                </div>

              </div>
            ))}

          </div>
        )}
      </div>
    );
  }

  if (!stage) return null;

  const stageOrders = orders.filter(
    order =>
      String(order.status || '').trim().toUpperCase() === selectedStage
  );

  async function handleUpdate(orderId, nextStatus) {
    const success = await update(orderId, nextStatus);

    if (success) {
      onBack();
    }
  }

  return (
    <div className="space-y-5">

      <button
        onClick={onBack}
        className="btn-outline flex items-center gap-2"
      >
        ← Back to Order Stages
      </button>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold-500/20 bg-white/[0.03] p-5">
        <div>
          <h3 className="text-xl font-bold text-gold-400">
            {stage.title}
          </h3>

          <p className="mt-1 text-sm text-white/50">
            {stageOrders.length} orders available
          </p>
        </div>

        <span className={`rounded-lg px-4 py-2 text-sm font-bold ${stage.badge}`}>
          {stageOrders.length} Orders
        </span>
      </div>

      {stageOrders.length === 0 ? (
        <div className="card p-10 text-center">
          <ShoppingBag
            size={42}
            className="mx-auto mb-4 text-gold-400"
          />

          <h3 className="text-lg font-bold">
            No Orders Found
          </h3>

          <p className="mt-2 text-sm text-white/50">
            There are no orders in this stage right now.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-2">

          {stageOrders.map(order => (
            <div
              key={order.id}
              className="rounded-xl border border-white/10 bg-navy-900 p-5"
            >

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-white/40">
                    ORDER #{order.id}
                  </p>

                  <h4 className="mt-1 text-lg font-bold text-gold-400">
                    {order.customer_name || 'Customer'}
                  </h4>

                  <p className="mt-1 text-xs text-white/50">
                    {formatDate(order.created_at)}
                  </p>
                </div>

                <span className={`rounded-lg px-3 py-2 text-xs font-bold ${stage.badge}`}>
                  {stage.status.replaceAll('_', ' ')}
                </span>
              </div>

              <div className="mt-5 rounded-lg bg-white/5 p-4">
                <p className="mb-3 text-xs font-bold text-gold-400">
                  ORDER ITEMS
                </p>

                {Array.isArray(order.items) && order.items.length > 0 ? (
                  <div className="space-y-3">
                    {order.items.map((item, index) => (
                      <div
                        key={item.id || index}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span className="text-white/80">
                          {item.name}
                        </span>

                        <span className="font-semibold text-gold-400">
                          × {item.qty}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-white/50">
                    Item details unavailable.
                  </p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4">

                <div>
                  <p className="text-xs text-white/40">
                    Payment Method
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {order.payment_method || order.paymentMethod || '-'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-white/40">
                    Payment Status
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {order.payment_status || order.paymentStatus || '-'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-white/40">
                    Order Type
                  </p>

                  <p className="mt-1 text-sm font-semibold">
                    {getOrderTypeLabel(order)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-white/40">
                    Total Amount
                  </p>

                  <p className="mt-1 font-bold text-gold-400">
                    ₹{Number(order.total || 0).toLocaleString('en-IN')}
                  </p>
                </div>

              </div>

              {(order.delivery_address || order.deliveryAddress) && (
                <div className="mt-4 rounded-lg bg-white/5 p-3">
                  <p className="text-xs text-white/40">
                    Delivery Address
                  </p>

                  <p className="mt-2 text-sm text-white/80">
                    {order.delivery_address || order.deliveryAddress}
                  </p>
                </div>
              )}

              {selectedStage === 'READY' ? (
                <button
                  onClick={() =>
                    handleUpdate(order.id, 'OUT_FOR_DELIVERY')
                  }
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-3 font-bold text-white transition hover:bg-purple-700"
                >
                  <Navigation size={18} />
                  OUT FOR DELIVERY
                </button>
              ) : (
                <button
                  onClick={() =>
                    handleUpdate(order.id, stage.nextStatus)
                  }
                  className="mt-5 w-full rounded-lg bg-gold-500 px-4 py-3 font-bold text-navy-950 transition hover:bg-gold-400"
                >
                  {stage.button}
                </button>
              )}

            </div>
          ))}

        </div>
      )}
    </div>
  );
}
