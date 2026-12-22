
import { useState } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { api } from '../utils/api';
import { useCart } from '../context/CartContext';

export default function Payment() {
  const { orderId } = useParams();
  const location = useLocation();
  const { clear } = useCart();

  const [transactionId, setTransactionId] = useState(
    location.state?.transactionId || ''
  );

  const [paymentMethod] = useState(
    location.state?.paymentMethod || 'UPI_DEMO'
  );

  const [amount] = useState(
    location.state?.amount ?? null
  );

  const [status, setStatus] = useState('PENDING');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // ========================================
  // COMPLETE PAYMENT
  // ========================================

  async function completePayment(result) {
    setBusy(true);
    setError('');

    try {
      const data = await api(
        `/orders/${orderId}/payment/complete`,
        {
          method: 'POST',
          body: JSON.stringify({ result })
        }
      );

      setStatus(data.paymentStatus);

      setTransactionId(
        data.transactionId || transactionId
      );

      if (data.paymentStatus === 'SUCCESS') {
        clear();

        // Save current order ID
        localStorage.setItem(
          'royalSpiceLastOrder',
          String(orderId)
        );

        // Activate navbar notification
        localStorage.setItem(
          'royalSpiceTrackOrderActive',
          'true'
        );

        // Notify Header
        window.dispatchEvent(
          new Event('royal-order-placed')
        );
      }

    } catch (e) {
      setError(e.message || 'Payment failed');
    } finally {
      setBusy(false);
    }
  }

  // ========================================
  // RETRY PAYMENT
  // ========================================

  async function retryPayment() {
    setBusy(true);
    setError('');

    try {
      const data = await api(
        `/orders/${orderId}/payment/retry`,
        {
          method: 'POST',
          body: JSON.stringify({})
        }
      );

      setTransactionId(data.transactionId);
      setStatus('PENDING');

    } catch (e) {
      setError(e.message || 'Unable to retry payment');
    } finally {
      setBusy(false);
    }
  }

  const methodName = {
    UPI_DEMO: 'UPI Demo',
    CARD_DEMO: 'Debit / Credit Card Demo',
    NETBANKING_DEMO: 'Net Banking Demo'
  }[paymentMethod] || 'Demo Payment';

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-32 text-white">

      <div className="mx-auto max-w-xl rounded-2xl border border-gold-500/30 bg-navy-900 p-7 shadow-2xl">

        <p className="text-center text-sm font-bold uppercase tracking-widest text-gold-400">
          Royal Spice
        </p>

        <h1 className="mt-3 text-center text-3xl font-bold text-gold-400">
          Demo Payment
        </h1>

        <p className="mt-3 text-center text-sm text-white/60">
          This is a payment simulation. No real money will be charged.
        </p>

        {/* PAYMENT DETAILS */}

        <div className="mt-8 space-y-4 rounded-xl border border-white/10 p-5">

          <div className="flex justify-between gap-3">
            <span className="text-white/60">Order ID</span>
            <span>#{orderId}</span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-white/60">Payment Method</span>
            <span className="text-right">{methodName}</span>
          </div>

          {amount !== null && (
            <div className="flex justify-between gap-3">
              <span className="text-white/60">Amount</span>
              <span className="font-bold text-gold-400">
                ₹{amount}
              </span>
            </div>
          )}

          <div className="flex justify-between gap-3">
            <span className="text-white/60">Transaction ID</span>
            <span className="max-w-[65%] break-all text-right text-xs">
              {transactionId || 'See payment result'}
            </span>
          </div>

          <div className="flex justify-between gap-3">
            <span className="text-white/60">Payment Status</span>

            <span
              className={
                status === 'SUCCESS'
                  ? 'font-bold text-green-400'
                  : status === 'FAILED'
                    ? 'font-bold text-red-400'
                    : 'font-bold text-yellow-400'
              }
            >
              {status}
            </span>
          </div>

        </div>

        {/* PENDING */}

        {status === 'PENDING' && (
          <div className="mt-7 space-y-3">

            <p className="text-center text-sm text-white/70">
              Choose a simulated payment result:
            </p>

            <button
              disabled={busy}
              onClick={() => completePayment('SUCCESS')}
              className="w-full rounded-xl bg-green-600 py-3 font-bold text-white hover:bg-green-500 disabled:opacity-50"
            >
              {busy
                ? 'Processing...'
                : 'Simulate Successful Payment'}
            </button>

            <button
              disabled={busy}
              onClick={() => completePayment('FAILED')}
              className="w-full rounded-xl border border-red-500 py-3 font-bold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              Simulate Failed Payment
            </button>

          </div>
        )}

        {/* FAILED */}

        {status === 'FAILED' && (
          <button
            disabled={busy}
            onClick={retryPayment}
            className="mt-7 w-full rounded-xl bg-gold-400 py-3 font-bold text-navy-900 hover:bg-gold-300 disabled:opacity-50"
          >
            {busy ? 'Please wait...' : 'Retry Payment'}
          </button>
        )}

        {/* SUCCESS */}

        {status === 'SUCCESS' && (
          <div className="mt-7 text-center">

            <p className="text-xl font-bold text-green-400">
              Payment Successful!
            </p>

            <p className="mt-2 text-sm text-white/60">
              Your demo payment has been recorded.
            </p>

            <Link
              to={`/track-order?orderId=${orderId}`}
              className="mt-5 inline-block rounded-xl bg-gold-400 px-7 py-3 font-bold text-navy-900"
            >
              Track Your Order
            </Link>

          </div>
        )}

        {/* ERROR */}

        {error && (
          <p className="mt-5 text-center text-sm text-red-400">
            {error}
          </p>
        )}

        {status !== 'SUCCESS' && (
          <Link
            to="/order"
            className="mt-6 block text-center text-sm text-gold-400 underline"
          >
            Back to Menu
          </Link>
        )}

      </div>

    </main>
  );
}
