import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  X,
  ShoppingBag,
  Trash2,
  Minus,
  Plus,
  MapPin,
  CheckCircle2,
  ArrowLeft,
  Smartphone,
  CreditCard,
  Landmark,
  Banknote,
  ShieldCheck,
  Loader2,
  Clock
} from 'lucide-react';

import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { toast } from './Toaster';

// =====================================================
// CART POPUP + CHECKOUT
// Steps: cart -> details -> payment -> pay (online) -> success
// NOTE: UPI / card / net banking are a simulated checkout.
// Card / UPI details are validated in the browser only and
// are NEVER stored or sent to the server.
// =====================================================

const ORDER_TYPES = ['Delivery', 'Pickup', 'Dine-in'];

const UPI_APPS = [
  { id: 'gpay', label: 'Google Pay' },
  { id: 'phonepe', label: 'PhonePe' },
  { id: 'paytm', label: 'Paytm' },
  { id: 'bhim', label: 'BHIM' }
];

const BANKS = [
  'State Bank of India',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Indian Bank',
  'Canara Bank',
  'Bank of Baroda'
];

const METHOD_TO_API = {
  COD: 'COD',
  UPI: 'UPI_DEMO',
  CARD: 'CARD_DEMO',
  NETBANKING: 'NETBANKING_DEMO'
};

const METHOD_LABEL = {
  COD: 'Cash on Delivery',
  UPI: 'UPI',
  CARD: 'Debit / Credit Card',
  NETBANKING: 'Net Banking'
};

const ADDRESS_KEY = 'royalSpiceAddressBook';

const emptyAddress = {
  fullName: '',
  phone: '',
  line1: '',
  area: '',
  city: '',
  pincode: '',
  landmark: '',
  coords: ''
};

const money = value =>
  `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`;

function luhnValid(number) {
  const digits = number.replace(/\D/g, '');

  if (digits.length < 13 || digits.length > 19) return false;

  let sum = 0;
  let double = false;

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let n = Number(digits[i]);

    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }

    sum += n;
    double = !double;
  }

  return sum % 10 === 0;
}

function expiryValid(value) {
  const match = value.match(/^(\d{2})\/(\d{2})$/);

  if (!match) return false;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);

  if (month < 1 || month > 12) return false;

  const endOfMonth = new Date(year, month, 0, 23, 59, 59);

  return endOfMonth >= new Date();
}

function loadAddress(user) {
  try {
    const saved = JSON.parse(localStorage.getItem(ADDRESS_KEY) || 'null');

    if (saved) {
      return {
        ...emptyAddress,
        ...saved,
        fullName: saved.fullName || user?.name || '',
        phone: saved.phone || user?.phone || ''
      };
    }
  } catch {
    /* ignore */
  }

  return {
    ...emptyAddress,
    fullName: user?.name || '',
    phone: user?.phone || ''
  };
}

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold-300">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-[11px] text-white/40">{hint}</span>
      )}
    </label>
  );
}

export default function CartDrawer() {
  const {
    items,
    add,
    dec,
    remove,
    clear,
    total,
    count,
    cartOpen,
    closeCart
  } = useCart();

  const { user } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState('cart');
  const [orderType, setOrderType] = useState(
    () => localStorage.getItem('royalSpiceOrderType') || 'Delivery'
  );

  const [address, setAddress] = useState(() => loadAddress(user));
  const [locating, setLocating] = useState(false);

  const [method, setMethod] = useState('COD');
  const [upiApp, setUpiApp] = useState('gpay');
  const [upiId, setUpiId] = useState('');
  const [card, setCard] = useState({
    number: '',
    name: '',
    expiry: '',
    cvv: ''
  });
  const [bank, setBank] = useState('');

  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null); // { orderId, transactionId }
  const [payPhase, setPayPhase] = useState('idle');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(120);
  const [failure, setFailure] = useState('');
  const [placed, setPlaced] = useState(null); // success summary

  const scrollRef = useRef(null);
  const timers = useRef([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const later = (fn, ms) => {
    timers.current.push(setTimeout(fn, ms));
  };

  useEffect(() => clearTimers, []);

  // Keep name/phone in sync when the customer logs in
  useEffect(() => {
    if (!user) return;

    setAddress(prev => ({
      ...prev,
      fullName: prev.fullName || user.name || '',
      phone: prev.phone || user.phone || ''
    }));
  }, [user]);

  // Lock page scroll while popup is open
  useEffect(() => {
    if (!cartOpen) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = event => {
      if (event.key === 'Escape' && !isLocked()) closeCart();
    };

    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartOpen, payPhase]);

  // Scroll to top whenever step changes
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step, payPhase]);

  // UPI approval countdown
  useEffect(() => {
    if (step !== 'pay' || payPhase !== 'waiting') return undefined;

    setCountdown(120);

    const interval = setInterval(() => {
      setCountdown(value => (value > 0 ? value - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [step, payPhase]);

  // If the cart becomes empty while browsing steps, go back to the cart
  useEffect(() => {
    if (!items.length && (step === 'details' || step === 'payment')) {
      setStep('cart');
    }
  }, [items.length, step]);

  function isLocked() {
    return (
      step === 'pay' &&
      ['requesting', 'processing', 'redirecting'].includes(payPhase)
    );
  }

  const deliveryText = useMemo(() => {
    const parts = [`${address.fullName.trim()}, ${address.phone.trim()}`];

    if (orderType === 'Delivery') {
      const line = [address.line1, address.area, address.city]
        .map(part => part.trim())
        .filter(Boolean)
        .join(', ');

      parts.push(`${line} - ${address.pincode.trim()}`);

      if (address.landmark.trim()) {
        parts.push(`Landmark: ${address.landmark.trim()}`);
      }

      if (address.coords) {
        parts.push(`GPS: ${address.coords}`);
      }
    } else {
      parts.push(`${orderType} order`);
    }

    return parts.join('\n');
  }, [address, orderType]);

  function setAddr(field, value) {
    setAddress(prev => ({ ...prev, [field]: value }));
  }

  function resetCheckout() {
    clearTimers();
    setStep('cart');
    setPayPhase('idle');
    setOrder(null);
    setPlaced(null);
    setFailure('');
    setOtp('');
    setBusy(false);
  }

  function handleClose() {
    if (isLocked()) return;

    closeCart();

    // After a finished order, start fresh next time
    if (step === 'success') {
      setTimeout(resetCheckout, 300);
    }
  }

  // ------------------------------------------------
  // STEP 1: CART -> DETAILS
  // ------------------------------------------------
  function proceedToCheckout() {
    if (!items.length) {
      toast.warning('Your cart is empty. Add a dish to start.');
      return;
    }

    if (!user) {
      toast.info('Please login to place your order. Your cart is saved.', {
        title: 'Login Required'
      });

      closeCart();
      navigate('/login', { state: { from: { pathname: '/' } } });
      return;
    }

    if (user.role !== 'user') {
      toast.error('Please login with a customer account to order food.');
      return;
    }

    setStep('details');
  }

  // ------------------------------------------------
  // STEP 2: DETAILS VALIDATION
  // ------------------------------------------------
  function useCurrentLocation() {
    if (!navigator.geolocation) {
      toast.error('Location is not supported by this browser.');
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      position => {
        const { latitude, longitude } = position.coords;

        setAddr('coords', `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
        setLocating(false);

        toast.success(
          'Current location attached. Please complete the address details.',
          { title: 'Location Added' }
        );
      },
      () => {
        setLocating(false);

        toast.error(
          'Location permission denied. Please allow location access or type your address.'
        );
      },
      { enableHighAccuracy: true, timeout: 12000 }
    );
  }

  function continueToPayment() {
    const phoneDigits = address.phone.replace(/\D/g, '');

    if (address.fullName.trim().length < 2) {
      toast.error('Please enter your full name.');
      return;
    }

    if (phoneDigits.length < 10) {
      toast.error('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (orderType === 'Delivery') {
      if (address.line1.trim().length < 3) {
        toast.error('Please enter your house / flat number and street.');
        return;
      }

      if (address.city.trim().length < 2) {
        toast.error('Please enter your city.');
        return;
      }

      if (!/^\d{6}$/.test(address.pincode.trim())) {
        toast.error('Please enter a valid 6-digit pincode.');
        return;
      }
    }

    localStorage.setItem(ADDRESS_KEY, JSON.stringify(address));
    localStorage.setItem('royalSpiceOrderType', orderType);

    setStep('payment');
  }

  // ------------------------------------------------
  // STEP 3: PAYMENT VALIDATION + CREATE ORDER
  // ------------------------------------------------
  function validatePayment() {
    if (method === 'UPI') {
      if (!/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) {
        toast.error('Enter a valid UPI ID, for example name@okaxis');
        return false;
      }
    }

    if (method === 'CARD') {
      if (!luhnValid(card.number)) {
        toast.error('Please enter a valid card number.');
        return false;
      }

      if (card.name.trim().length < 2) {
        toast.error('Please enter the name on your card.');
        return false;
      }

      if (!expiryValid(card.expiry)) {
        toast.error('Card expiry date is invalid or expired.');
        return false;
      }

      if (!/^\d{3,4}$/.test(card.cvv)) {
        toast.error('Please enter a valid CVV.');
        return false;
      }
    }

    if (method === 'NETBANKING' && !bank) {
      toast.error('Please select your bank.');
      return false;
    }

    return true;
  }

  async function createOrder() {
    return api('/orders', {
      method: 'POST',
      body: JSON.stringify({
        items: items.map(item => ({
          id: item.id,
          name: item.name,
          price: Number(item.price),
          qty: item.qty
        })),
        total,
        paymentMethod: METHOD_TO_API[method],
        deliveryAddress: deliveryText,
        orderType
      })
    });
  }

  function finishOrder(orderId, paymentStatus, transactionId) {
    clearTimers();

    clear();

    localStorage.setItem('royalSpiceLastOrder', String(orderId));
    localStorage.setItem('royalSpiceOrderType', orderType);
    localStorage.setItem('royalSpiceTrackOrderActive', 'true');
    window.dispatchEvent(new Event('royal-order-placed'));

    setPlaced({
      orderId,
      paymentStatus,
      transactionId,
      method,
      total,
      orderType,
      bank,
      upiId
    });

    setStep('success');
    setPayPhase('idle');

    toast.success(`Order #${orderId} placed successfully!`, {
      title: 'Order Placed',
      action: 'Track Order',
      to: `/track-order?orderId=${orderId}`,
      duration: 6000
    });
  }

  async function placeOrder() {
    if (busy) return;

    if (!validatePayment()) return;

    setBusy(true);
    setFailure('');

    try {
      // Reuse the pending order if the customer is retrying payment
      let current = order && order.method === method ? order : null;

      if (!current) {
        const result = await createOrder();

        if (!result?.orderId) {
          throw new Error('Order created but order ID was not returned.');
        }

        current = {
          orderId: result.orderId,
          transactionId: result.transactionId,
          method
        };

        setOrder(current);
      }

      if (method === 'COD') {
        finishOrder(current.orderId, 'PENDING', null);
        return;
      }

      // ---------- Online payment simulation ----------
      setStep('pay');

      if (method === 'UPI') {
        setPayPhase('requesting');

        later(() => setPayPhase('waiting'), 2200);
        later(() => confirmOnlinePayment(current, 'SUCCESS'), 2200 + 6500);
      } else if (method === 'CARD') {
        setPayPhase('otp');
      } else {
        setPayPhase('redirecting');

        later(() => setPayPhase('bank'), 2200);
      }
    } catch (error) {
      toast.error(error.message || 'Could not place your order.');
    } finally {
      setBusy(false);
    }
  }

  async function confirmOnlinePayment(currentOrder, result) {
    clearTimers();
    setPayPhase('processing');

    try {
      const data = await api(
        `/orders/${currentOrder.orderId}/payment/complete`,
        {
          method: 'POST',
          body: JSON.stringify({ result })
        }
      );

      if (data.paymentStatus === 'SUCCESS') {
        finishOrder(
          currentOrder.orderId,
          'SUCCESS',
          data.transactionId || currentOrder.transactionId
        );
      } else {
        setFailure('Payment was cancelled or declined.');
        setPayPhase('failed');

        toast.error('Payment failed. You can retry or choose another method.', {
          title: 'Payment Failed'
        });
      }
    } catch (error) {
      setFailure(error.message || 'Payment could not be completed.');
      setPayPhase('failed');
      toast.error(error.message || 'Payment could not be completed.');
    }
  }

  async function retryPayment() {
    if (!order) return;

    setBusy(true);

    try {
      const data = await api(`/orders/${order.orderId}/payment/retry`, {
        method: 'POST',
        body: JSON.stringify({})
      });

      setOrder({ ...order, transactionId: data.transactionId });
      setFailure('');
      setPayPhase('idle');
      setStep('payment');
    } catch (error) {
      toast.error(error.message || 'Unable to retry payment.');
    } finally {
      setBusy(false);
    }
  }

  function cancelUpi() {
    if (!order) return;

    confirmOnlinePayment(order, 'FAILED');
  }

  function submitOtp() {
    if (!/^\d{6}$/.test(otp)) {
      toast.error('Please enter the 6-digit OTP.');
      return;
    }

    setPayPhase('processing');
    later(() => confirmOnlinePayment(order, 'SUCCESS'), 1800);
  }

  // ------------------------------------------------
  // RENDER HELPERS
  // ------------------------------------------------
  const stepIndex = { cart: 0, details: 1, payment: 2, pay: 2, success: 3 }[
    step
  ];

  const maskedCard = card.number.replace(/\D/g, '').slice(-4);

  const inputClass = 'input !py-2.5 text-sm';

  return (
    <div
      className={`fixed inset-0 z-[120] ${
        cartOpen ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      aria-hidden={!cartOpen}
    >
      {/* BACKDROP */}
      <div
        onClick={handleClose}
        className={`absolute inset-0 bg-black/70 transition-opacity duration-300 ${
          cartOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* PANEL */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-gold-500/30 bg-navy-900 text-white shadow-2xl transition-transform duration-300 ${
          cartOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            {(step === 'details' || step === 'payment') && (
              <button
                onClick={() => {
                  if (step === 'payment') setOrder(null);
                  setStep(step === 'payment' ? 'details' : 'cart');
                }}
                aria-label="Back"
                className="rounded-lg border border-white/15 p-2 text-gold-400 hover:bg-white/10"
              >
                <ArrowLeft size={18} />
              </button>
            )}

            <div>
              <h2 className="font-display text-xl font-bold text-gold-400">
                {step === 'cart' && `Your Cart (${count})`}
                {step === 'details' && 'Delivery Details'}
                {step === 'payment' && 'Payment'}
                {step === 'pay' && 'Secure Payment'}
                {step === 'success' && 'Order Confirmed'}
              </h2>

              <p className="text-[11px] text-white/45">
                Royal Spice · Fresh from our kitchen
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            aria-label="Close cart"
            disabled={isLocked()}
            className="rounded-lg border border-white/15 p-2 text-white/70 hover:bg-white/10 disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        {/* STEP INDICATOR */}
        {step !== 'success' && (
          <div className="flex items-center gap-2 px-5 pt-4">
            {['Cart', 'Details', 'Payment'].map((label, index) => (
              <div key={label} className="flex flex-1 flex-col gap-1">
                <span
                  className={`h-1.5 rounded-full ${
                    index <= stepIndex ? 'bg-gold-400' : 'bg-white/15'
                  }`}
                />
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider ${
                    index <= stepIndex ? 'text-gold-400' : 'text-white/35'
                  }`}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* BODY */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto px-5 py-5">
          {/* ================= CART ================= */}
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="grid h-full place-items-center py-16 text-center">
                  <div>
                    <ShoppingBag
                      size={54}
                      className="mx-auto mb-4 text-gold-400/60"
                    />
                    <h3 className="text-lg font-bold text-gold-400">
                      Your cart is empty
                    </h3>
                    <p className="mt-2 text-sm text-white/55">
                      Add a delicious dish to get started.
                    </p>
                    <button
                      onClick={() => {
                        closeCart();
                        navigate('/menu');
                      }}
                      className="btn-gold mt-6 !px-6 !py-2.5 text-sm"
                    >
                      Browse Menu
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="space-y-3">
                  {items.map(item => (
                    <li
                      key={item.id}
                      className="flex gap-3 rounded-xl border border-white/10 bg-navy-800/70 p-3"
                    >
                      <img
                        src={item.img || item.image || '/images/restaurant-story.jpg'}
                        alt={item.name}
                        className="h-16 w-16 shrink-0 rounded-lg object-cover"
                        onError={event => {
                          event.currentTarget.onerror = null;
                          event.currentTarget.src =
                            '/images/restaurant-story.jpg';
                        }}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm font-bold text-gold-300">
                            {item.name}
                          </h3>

                          <button
                            onClick={() => remove(item.id)}
                            aria-label={`Remove ${item.name}`}
                            className="text-white/40 hover:text-red-400"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <p className="mt-0.5 text-xs text-white/50">
                          {money(item.price)} each
                        </p>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => dec(item.id)}
                              aria-label="Decrease quantity"
                              className="grid h-7 w-7 place-items-center rounded-full border border-gold-500 text-gold-400 hover:bg-gold-500 hover:text-navy-900"
                            >
                              <Minus size={14} />
                            </button>

                            <span className="w-6 text-center text-sm font-semibold">
                              {item.qty}
                            </span>

                            <button
                              onClick={() => add(item, { silent: true })}
                              aria-label="Increase quantity"
                              className="grid h-7 w-7 place-items-center rounded-full border border-gold-500 text-gold-400 hover:bg-gold-500 hover:text-navy-900"
                            >
                              <Plus size={14} />
                            </button>
                          </div>

                          <span className="text-sm font-bold">
                            {money(Number(item.price) * item.qty)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {/* ================= DETAILS ================= */}
          {step === 'details' && (
            <div className="space-y-5">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-300">
                  Order type
                </p>

                <div className="grid grid-cols-3 gap-2">
                  {ORDER_TYPES.map(type => (
                    <button
                      key={type}
                      onClick={() => setOrderType(type)}
                      className={`rounded-lg border px-2 py-2.5 text-sm font-semibold transition ${
                        orderType === type
                          ? 'border-gold-400 bg-gold-400 text-navy-900'
                          : 'border-white/20 text-white hover:border-gold-400'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name">
                  <input
                    className={inputClass}
                    value={address.fullName}
                    onChange={e => setAddr('fullName', e.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                  />
                </Field>

                <Field label="Mobile number">
                  <input
                    className={inputClass}
                    value={address.phone}
                    onChange={e =>
                      setAddr(
                        'phone',
                        e.target.value.replace(/[^\d+\s-]/g, '')
                      )
                    }
                    placeholder="10-digit mobile"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                </Field>
              </div>

              {orderType === 'Delivery' ? (
                <>
                  <Field label="House / Flat no. & Street">
                    <input
                      className={inputClass}
                      value={address.line1}
                      onChange={e => setAddr('line1', e.target.value)}
                      placeholder="12, Gandhi Street"
                      autoComplete="address-line1"
                    />
                  </Field>

                  <Field label="Area / Locality">
                    <input
                      className={inputClass}
                      value={address.area}
                      onChange={e => setAddr('area', e.target.value)}
                      placeholder="T. Nagar"
                      autoComplete="address-line2"
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="City">
                      <input
                        className={inputClass}
                        value={address.city}
                        onChange={e => setAddr('city', e.target.value)}
                        placeholder="Chennai"
                        autoComplete="address-level2"
                      />
                    </Field>

                    <Field label="Pincode">
                      <input
                        className={inputClass}
                        value={address.pincode}
                        onChange={e =>
                          setAddr(
                            'pincode',
                            e.target.value.replace(/\D/g, '').slice(0, 6)
                          )
                        }
                        placeholder="600017"
                        inputMode="numeric"
                        autoComplete="postal-code"
                      />
                    </Field>
                  </div>

                  <Field label="Landmark (optional)">
                    <input
                      className={inputClass}
                      value={address.landmark}
                      onChange={e => setAddr('landmark', e.target.value)}
                      placeholder="Near bus stand"
                    />
                  </Field>

                  <div>
                    <button
                      type="button"
                      onClick={useCurrentLocation}
                      disabled={locating}
                      className="flex items-center gap-2 rounded-lg border border-gold-500 px-4 py-2.5 text-sm font-semibold text-gold-400 transition hover:bg-gold-500 hover:text-navy-900 disabled:opacity-60"
                    >
                      <MapPin size={16} />
                      {locating
                        ? 'Getting location...'
                        : address.coords
                          ? 'Location attached - update'
                          : 'Use my current location'}
                    </button>

                    {address.coords && (
                      <p className="mt-2 text-xs text-green-400">
                        GPS attached: {address.coords}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <p className="rounded-lg border border-gold-500/30 bg-gold-500/5 p-3 text-sm text-white/70">
                  {orderType === 'Pickup'
                    ? 'Collect your order from the Royal Spice counter. We will call you when it is ready.'
                    : 'Your food will be served at your table. Please inform our staff when you arrive.'}
                </p>
              )}
            </div>
          )}

          {/* ================= PAYMENT ================= */}
          {step === 'payment' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-white/10 bg-navy-800/70 p-4 text-sm">
                <p className="flex items-center gap-2 font-semibold text-gold-300">
                  <MapPin size={15} />
                  {orderType === 'Delivery'
                    ? 'Delivering to'
                    : `${orderType} order for`}
                </p>

                <p className="mt-2 whitespace-pre-line leading-relaxed text-white/70">
                  {deliveryText.replace(/\nGPS: .*/, '')}
                </p>

                <button
                  onClick={() => {
                    setOrder(null);
                    setStep('details');
                  }}
                  className="mt-2 text-xs font-semibold text-gold-400 hover:underline"
                >
                  Change
                </button>
              </div>

              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold-300">
                  Choose payment method
                </p>

                <div className="space-y-2">
                  {[
                    ['COD', Banknote, METHOD_LABEL.COD,
                      orderType === 'Delivery'
                        ? 'Pay in cash when your order arrives'
                        : 'Pay at the restaurant counter'],
                    ['UPI', Smartphone, 'UPI',
                      'Google Pay, PhonePe, Paytm, BHIM'],
                    ['CARD', CreditCard, METHOD_LABEL.CARD,
                      'Visa, Mastercard, RuPay'],
                    ['NETBANKING', Landmark, METHOD_LABEL.NETBANKING,
                      'All major Indian banks']
                  ].map(([value, Icon, label, sub]) => (
                    <button
                      key={value}
                      onClick={() => setMethod(value)}
                      className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                        method === value
                          ? 'border-gold-400 bg-gold-400/10'
                          : 'border-white/15 hover:border-gold-500/60'
                      }`}
                    >
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
                          method === value
                            ? 'bg-gold-400 text-navy-900'
                            : 'bg-white/10 text-gold-400'
                        }`}
                      >
                        <Icon size={20} />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold">{label}</span>
                        <span className="block text-xs text-white/50">
                          {sub}
                        </span>
                      </span>

                      <span
                        className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                          method === value
                            ? 'border-gold-400 bg-gold-400'
                            : 'border-white/30'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* UPI FORM */}
              {method === 'UPI' && (
                <div className="space-y-4 rounded-xl border border-gold-500/30 p-4">
                  <div className="grid grid-cols-2 gap-2">
                    {UPI_APPS.map(app => (
                      <button
                        key={app.id}
                        onClick={() => setUpiApp(app.id)}
                        className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                          upiApp === app.id
                            ? 'border-gold-400 bg-gold-400 text-navy-900'
                            : 'border-white/20 text-white/80 hover:border-gold-400'
                        }`}
                      >
                        {app.label}
                      </button>
                    ))}
                  </div>

                  <Field
                    label="UPI ID"
                    hint="A payment request will be sent to your UPI app."
                  >
                    <input
                      className={inputClass}
                      value={upiId}
                      onChange={e => setUpiId(e.target.value.trim())}
                      placeholder="yourname@okaxis"
                      autoCapitalize="none"
                    />
                  </Field>
                </div>
              )}

              {/* CARD FORM */}
              {method === 'CARD' && (
                <div className="space-y-4 rounded-xl border border-gold-500/30 p-4">
                  <Field label="Card number">
                    <input
                      className={inputClass}
                      value={card.number}
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="1234 5678 9012 3456"
                      onChange={e => {
                        const digits = e.target.value
                          .replace(/\D/g, '')
                          .slice(0, 19);

                        setCard({
                          ...card,
                          number: digits.replace(/(.{4})/g, '$1 ').trim()
                        });
                      }}
                    />
                  </Field>

                  <Field label="Name on card">
                    <input
                      className={inputClass}
                      value={card.name}
                      autoComplete="cc-name"
                      placeholder="As printed on card"
                      onChange={e =>
                        setCard({ ...card, name: e.target.value })
                      }
                    />
                  </Field>

                  <div className="grid grid-cols-2 gap-4">
                    <Field label="Expiry (MM/YY)">
                      <input
                        className={inputClass}
                        value={card.expiry}
                        inputMode="numeric"
                        autoComplete="cc-exp"
                        placeholder="08/29"
                        onChange={e => {
                          let digits = e.target.value
                            .replace(/\D/g, '')
                            .slice(0, 4);

                          if (digits.length > 2) {
                            digits = `${digits.slice(0, 2)}/${digits.slice(2)}`;
                          }

                          setCard({ ...card, expiry: digits });
                        }}
                      />
                    </Field>

                    <Field label="CVV">
                      <input
                        className={inputClass}
                        type="password"
                        value={card.cvv}
                        inputMode="numeric"
                        autoComplete="cc-csc"
                        placeholder="***"
                        onChange={e =>
                          setCard({
                            ...card,
                            cvv: e.target.value.replace(/\D/g, '').slice(0, 4)
                          })
                        }
                      />
                    </Field>
                  </div>
                </div>
              )}

              {/* NET BANKING */}
              {method === 'NETBANKING' && (
                <div className="rounded-xl border border-gold-500/30 p-4">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gold-300">
                    Select your bank
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    {BANKS.map(name => (
                      <button
                        key={name}
                        onClick={() => setBank(name)}
                        className={`rounded-lg border px-2 py-2.5 text-xs font-semibold ${
                          bank === name
                            ? 'border-gold-400 bg-gold-400 text-navy-900'
                            : 'border-white/20 text-white/80 hover:border-gold-400'
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {method !== 'COD' && (
                <p className="flex items-start gap-2 text-[11px] leading-relaxed text-white/45">
                  <ShieldCheck size={14} className="mt-0.5 shrink-0 text-green-400" />
                  Demo checkout: no real money is charged, and card / UPI
                  details never leave your browser.
                </p>
              )}
            </div>
          )}

          {/* ================= ONLINE PAYMENT SCREENS ================= */}
          {step === 'pay' && (
            <div className="py-4 text-center">
              <div className="mb-6 rounded-xl border border-white/10 bg-navy-800/70 p-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-white/55">Order</span>
                  <span className="font-semibold">#{order?.orderId}</span>
                </div>
                <div className="mt-2 flex justify-between">
                  <span className="text-white/55">Amount</span>
                  <span className="font-bold text-gold-400">{money(total)}</span>
                </div>
                <div className="mt-2 flex justify-between">
                  <span className="text-white/55">Method</span>
                  <span>{METHOD_LABEL[method]}</span>
                </div>
              </div>

              {(payPhase === 'requesting' ||
                payPhase === 'processing' ||
                payPhase === 'redirecting') && (
                <div className="py-10">
                  <Loader2
                    size={46}
                    className="mx-auto animate-spin text-gold-400"
                  />
                  <p className="mt-5 font-semibold text-gold-300">
                    {payPhase === 'requesting' && 'Sending payment request...'}
                    {payPhase === 'processing' && 'Verifying your payment...'}
                    {payPhase === 'redirecting' && `Connecting to ${bank}...`}
                  </p>
                  <p className="mt-2 text-xs text-white/45">
                    Please do not close or refresh this window.
                  </p>
                </div>
              )}

              {payPhase === 'waiting' && (
                <div className="py-6">
                  <div className="mx-auto grid h-20 w-20 place-items-center rounded-full border-2 border-gold-400 text-gold-400">
                    <Smartphone size={36} className="animate-pulse" />
                  </div>

                  <p className="mt-5 font-bold text-gold-300">
                    Approve the request in{' '}
                    {UPI_APPS.find(app => app.id === upiApp)?.label}
                  </p>

                  <p className="mt-2 text-sm text-white/60">
                    A collect request of {money(total)} was sent to
                    <br />
                    <span className="font-semibold text-white">{upiId}</span>
                  </p>

                  <p className="mt-4 flex items-center justify-center gap-2 text-sm text-yellow-300">
                    <Clock size={15} />
                    Expires in {Math.floor(countdown / 60)}:
                    {String(countdown % 60).padStart(2, '0')}
                  </p>

                  <button
                    onClick={cancelUpi}
                    className="mt-6 rounded-lg border border-red-500/60 px-5 py-2.5 text-sm font-semibold text-red-400 hover:bg-red-500/10"
                  >
                    Cancel Payment
                  </button>
                </div>
              )}

              {payPhase === 'otp' && (
                <div className="py-2 text-left">
                  <p className="font-bold text-gold-300">
                    Verify your card payment
                  </p>

                  <p className="mt-2 text-sm text-white/60">
                    Enter the 6-digit OTP sent to your registered mobile for
                    card ending {maskedCard}.
                  </p>

                  <input
                    className="input mt-4 text-center text-2xl tracking-[0.5em]"
                    value={otp}
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="------"
                    onChange={e =>
                      setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                  />

                  <p className="mt-2 text-[11px] text-white/40">
                    Demo: enter any 6 digits.
                  </p>

                  <button
                    onClick={submitOtp}
                    className="btn-gold mt-5 w-full"
                  >
                    Verify & Pay {money(total)}
                  </button>

                  <button
                    onClick={cancelUpi}
                    className="mt-3 w-full text-sm text-red-400 hover:underline"
                  >
                    Cancel payment
                  </button>
                </div>
              )}

              {payPhase === 'bank' && (
                <div className="py-2 text-left">
                  <p className="font-bold text-gold-300">{bank}</p>

                  <p className="mt-2 text-sm text-white/60">
                    Authorize the payment of {money(total)} to Royal Spice from
                    your {bank} account.
                  </p>

                  <button
                    onClick={() => {
                      setPayPhase('processing');
                      later(() => confirmOnlinePayment(order, 'SUCCESS'), 1500);
                    }}
                    className="btn-gold mt-5 w-full"
                  >
                    Authorize Payment
                  </button>

                  <button
                    onClick={cancelUpi}
                    className="mt-3 w-full text-sm text-red-400 hover:underline"
                  >
                    Cancel payment
                  </button>
                </div>
              )}

              {payPhase === 'failed' && (
                <div className="py-6">
                  <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-500/15 text-red-400">
                    <X size={34} />
                  </div>

                  <p className="mt-4 text-lg font-bold text-red-400">
                    Payment Failed
                  </p>

                  <p className="mt-2 text-sm text-white/60">{failure}</p>

                  <div className="mt-6 space-y-3">
                    <button
                      onClick={retryPayment}
                      disabled={busy}
                      className="btn-gold w-full disabled:opacity-60"
                    >
                      {busy ? 'Please wait...' : 'Retry Payment'}
                    </button>

                    <button
                      onClick={() => {
                        setOrder(null);
                        setPayPhase('idle');
                        setStep('payment');
                      }}
                      className="w-full text-sm text-gold-400 hover:underline"
                    >
                      Choose another method
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= SUCCESS ================= */}
          {step === 'success' && placed && (
            <div className="py-6 text-center">
              <div className="rs-pop mx-auto grid h-20 w-20 place-items-center rounded-full bg-green-500/15 text-green-400">
                <CheckCircle2 size={48} />
              </div>

              <h3 className="mt-5 font-display text-2xl font-bold text-gold-400">
                Thank you!
              </h3>

              <p className="mt-2 text-sm text-white/60">
                Your order has been sent to the restaurant. You will get live
                alerts as it is accepted and prepared.
              </p>

              <div className="mt-6 space-y-3 rounded-xl border border-white/10 bg-navy-800/70 p-4 text-left text-sm">
                <div className="flex justify-between">
                  <span className="text-white/55">Order ID</span>
                  <span className="font-bold text-gold-400">
                    #{placed.orderId}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-white/55">Order type</span>
                  <span>{placed.orderType}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-white/55">Payment</span>
                  <span>
                    {METHOD_LABEL[placed.method]}
                    {placed.paymentStatus === 'SUCCESS' && ' · Paid'}
                  </span>
                </div>

                {placed.transactionId && (
                  <div className="flex justify-between gap-3">
                    <span className="text-white/55">Transaction</span>
                    <span className="break-all text-right text-xs">
                      {placed.transactionId}
                    </span>
                  </div>
                )}

                <div className="flex justify-between border-t border-white/10 pt-3">
                  <span className="text-white/55">
                    {placed.method === 'COD' ? 'Amount to pay' : 'Total paid'}
                  </span>
                  <span className="font-bold text-gold-400">
                    {money(placed.total)}
                  </span>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <button
                  onClick={() => {
                    const id = placed.orderId;
                    closeCart();
                    setTimeout(resetCheckout, 300);
                    navigate(`/track-order?orderId=${id}`);
                  }}
                  className="btn-gold w-full"
                >
                  Track My Order
                </button>

                <button
                  onClick={() => {
                    closeCart();
                    setTimeout(resetCheckout, 300);
                  }}
                  className="btn-outline w-full !py-3"
                >
                  Continue Ordering
                </button>
              </div>
            </div>
          )}
        </div>

        {/* FOOTER ACTIONS */}
        {step === 'cart' && items.length > 0 && (
          <div className="border-t border-white/10 bg-navy-900 px-5 py-4">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-white/60">Subtotal</span>
              <span className="text-lg font-bold text-gold-400">
                {money(total)}
              </span>
            </div>

            <button onClick={proceedToCheckout} className="btn-gold w-full">
              Proceed to Checkout
            </button>
          </div>
        )}

        {step === 'details' && (
          <div className="border-t border-white/10 bg-navy-900 px-5 py-4">
            <button onClick={continueToPayment} className="btn-gold w-full">
              Continue to Payment · {money(total)}
            </button>
          </div>
        )}

        {step === 'payment' && (
          <div className="border-t border-white/10 bg-navy-900 px-5 py-4">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-white/60">Total payable</span>
              <span className="text-lg font-bold text-gold-400">
                {money(total)}
              </span>
            </div>

            <button
              onClick={placeOrder}
              disabled={busy}
              className="btn-gold w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy
                ? 'Please wait...'
                : method === 'COD'
                  ? `Place Order · ${money(total)}`
                  : `Pay ${money(total)}`}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
