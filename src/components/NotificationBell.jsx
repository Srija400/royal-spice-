import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api';

export default function NotificationBell() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => Number(localStorage.getItem('royalSpiceSeenBulk')) || 0);

  useEffect(() => {
    const load = () => api('/management/my-bulk-orders')
      .then((rows) => setList(rows.filter((r) => r.status === 'APPROVED')))
      .catch(() => {});
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener('royal-bulk-refresh', load);
    return () => {
      clearInterval(timer);
      window.removeEventListener('royal-bulk-refresh', load);
    };
  }, []);

  const unread = Math.max(list.length - seen, 0);
  const toggle = () => {
    setOpen(!open);
    setSeen(list.length);
    localStorage.setItem('royalSpiceSeenBulk', list.length);
  };

  return (
    <div className="relative">
      <button onClick={toggle} aria-label="Notifications" className="relative rounded-lg border border-white/30 px-3 py-2">
        🔔
        {unread > 0 && <span className="absolute -right-2 -top-2 rounded-full bg-red-600 px-1.5 text-xs">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 max-h-80 w-72 overflow-y-auto rounded-xl bg-white p-3 text-sm text-navy-900 shadow-2xl">
          {list.length === 0 && <p>No notifications yet.</p>}
          {list.map((r) => (
            <Link key={r.id} to="/my-orders" onClick={() => setOpen(false)} className="block border-b py-2">
              <b>Bulk order #{r.id} approved</b>
              <br />Naanga ungala seekiram contact pannuvom.
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
