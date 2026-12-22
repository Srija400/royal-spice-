import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';

import { useNavigate } from 'react-router-dom';

import {
  CheckCircle2,
  XCircle,
  Info,
  AlertTriangle,
  X
} from 'lucide-react';

// =====================================================
// ROYAL SPICE TOASTER
// Usage anywhere (components or plain JS):
//   import { toast } from '../components/Toaster';
//   toast.success('Saved!');
//   toast.error('Something went wrong');
//   toast.info('Heads up', { title: 'Note', to: '/track-order' });
//   const ok = await confirmDialog({ title: 'Delete?', message: '...' });
// =====================================================

const MAX_VISIBLE = 4;
const DEFAULT_DURATION = 4500;

const ToastContext = createContext(null);

// ---------- module-level bridge so toast.* works everywhere ----------
let dispatchToast = null;
let dispatchConfirm = null;
const pendingToasts = [];

function pushToast(type, message, options = {}) {
  const payload = { type, message, ...options };

  if (dispatchToast) {
    dispatchToast(payload);
  } else {
    pendingToasts.push(payload);
  }
}

export const toast = {
  success: (message, options) => pushToast('success', message, options),
  error: (message, options) => pushToast('error', message, options),
  info: (message, options) => pushToast('info', message, options),
  warning: (message, options) => pushToast('warning', message, options)
};

export function confirmDialog(options = {}) {
  return new Promise(resolve => {
    if (!dispatchConfirm) {
      resolve(window.confirm(options.message || 'Are you sure?'));
      return;
    }

    dispatchConfirm({ ...options, resolve });
  });
}

export const useToast = () => useContext(ToastContext) || toast;

// ---------- styling per type ----------
const STYLES = {
  success: {
    icon: CheckCircle2,
    ring: 'border-green-500/40',
    iconColor: 'text-green-400',
    bar: 'bg-green-400',
    title: 'Success'
  },
  error: {
    icon: XCircle,
    ring: 'border-red-500/40',
    iconColor: 'text-red-400',
    bar: 'bg-red-400',
    title: 'Error'
  },
  info: {
    icon: Info,
    ring: 'border-gold-500/40',
    iconColor: 'text-gold-400',
    bar: 'bg-gold-400',
    title: 'Notification'
  },
  warning: {
    icon: AlertTriangle,
    ring: 'border-amber-500/40',
    iconColor: 'text-amber-400',
    bar: 'bg-amber-400',
    title: 'Attention'
  }
};

function ToastItem({ item, onClose, onAction }) {
  const style = STYLES[item.type] || STYLES.info;
  const Icon = style.icon;
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;

    const timer = setTimeout(
      () => onClose(item.id),
      item.duration ?? DEFAULT_DURATION
    );

    return () => clearTimeout(timer);
  }, [paused, item.id, item.duration, onClose]);

  return (
    <div
      role={item.type === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`rs-toast pointer-events-auto relative w-full overflow-hidden rounded-xl border bg-navy-900/95 text-white shadow-2xl shadow-black/50 backdrop-blur ${style.ring}`}
    >
      <div className="flex items-start gap-3 p-4 pr-10">
        <Icon size={22} className={`mt-0.5 shrink-0 ${style.iconColor}`} />

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-gold-300">
            {item.title || style.title}
          </p>

          <p className="mt-0.5 break-words text-sm leading-snug text-white/80">
            {item.message}
          </p>

          {item.action && (
            <button
              type="button"
              onClick={() => onAction(item)}
              className="mt-2 rounded-lg bg-gold-500 px-3 py-1.5 text-xs font-bold text-navy-900 transition hover:bg-gold-400"
            >
              {item.action}
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        aria-label="Close notification"
        onClick={() => onClose(item.id)}
        className="absolute right-2 top-2 rounded-md p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
      >
        <X size={16} />
      </button>

      <span
        className={`rs-toast-bar absolute bottom-0 left-0 h-[3px] ${style.bar}`}
        style={{
          animationDuration: `${item.duration ?? DEFAULT_DURATION}ms`,
          animationPlayState: paused ? 'paused' : 'running'
        }}
      />
    </div>
  );
}

export function ToastProvider({ children }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [dialog, setDialog] = useState(null);
  const counter = useRef(0);
  const recent = useRef(new Map());

  const remove = useCallback(id => {
    setItems(list => list.filter(item => item.id !== id));
  }, []);

  const add = useCallback(payload => {
    // Ignore exact duplicates fired within 1.5 seconds
    const key = `${payload.type}|${payload.message}`;
    const now = Date.now();

    if (now - (recent.current.get(key) || 0) < 1500) return;

    recent.current.set(key, now);

    counter.current += 1;

    const id = counter.current;

    setItems(list =>
      [...list, { ...payload, id }].slice(-MAX_VISIBLE)
    );
  }, []);

  useEffect(() => {
    dispatchToast = add;

    while (pendingToasts.length) {
      add(pendingToasts.shift());
    }

    dispatchConfirm = options => setDialog(options);

    return () => {
      dispatchToast = null;
      dispatchConfirm = null;
    };
  }, [add]);

  const handleAction = useCallback(
    item => {
      remove(item.id);

      if (typeof item.onAction === 'function') {
        item.onAction();
      } else if (item.to) {
        navigate(item.to);
      }
    },
    [navigate, remove]
  );

  function closeDialog(result) {
    dialog?.resolve(result);
    setDialog(null);
  }

  return (
    <ToastContext.Provider value={toast}>
      {children}

      {/* TOAST STACK */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-3 z-[300] mx-auto flex w-full max-w-md flex-col gap-3 px-3 sm:inset-x-auto sm:right-4 sm:top-4 sm:mx-0 sm:px-0"
      >
        {items.map(item => (
          <ToastItem
            key={item.id}
            item={item}
            onClose={remove}
            onAction={handleAction}
          />
        ))}
      </div>

      {/* CONFIRM DIALOG */}
      {dialog && (
        <div
          className="fixed inset-0 z-[310] flex items-center justify-center bg-black/70 px-4"
          onClick={() => closeDialog(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={event => event.stopPropagation()}
            className="rs-toast w-full max-w-sm rounded-2xl border border-gold-500/40 bg-navy-900 p-6 text-white shadow-2xl"
          >
            <h3 className="font-display text-xl font-bold text-gold-400">
              {dialog.title || 'Please confirm'}
            </h3>

            <p className="mt-3 text-sm text-white/75">
              {dialog.message}
            </p>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => closeDialog(false)}
                className="flex-1 rounded-lg border border-white/20 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
              >
                {dialog.cancelText || 'Cancel'}
              </button>

              <button
                type="button"
                onClick={() => closeDialog(true)}
                className={`flex-1 rounded-lg py-2.5 text-sm font-bold ${
                  dialog.danger
                    ? 'bg-red-600 text-white hover:bg-red-500'
                    : 'bg-gold-500 text-navy-900 hover:bg-gold-400'
                }`}
              >
                {dialog.confirmText || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}
