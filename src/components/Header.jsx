
import { useEffect, useMemo, useState } from 'react';
import {
  Link,
  NavLink,
  useNavigate,
  useLocation
} from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import NotificationBell from './NotificationBell';
import { useCart } from '../context/CartContext';
import { messages, navMenu, menu } from '../data/data';

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [focus, setFocus] = useState(false);
  const [foods, setFoods] = useState(menu);

  const location = useLocation();
  const nav = useNavigate();

  const { user, logout } = useAuth();
  const { count, openCart } = useCart();

  // LOAD DATABASE MENU ITEMS
  useEffect(() => {
    api('/management/public-menu-items', { auth: false })
      .then((d) => setFoods([...d, ...menu]))
      .catch(() => {});
  }, []);

  // FAVORITES COUNT
  const [favoriteCount, setFavoriteCount] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('royalSpiceFavorites') || '[]'
      ).length;
    } catch {
      return 0;
    }
  });

  // RESTRICTED STAFF ROUTES
  const restrictedPaths = [
    '/admin',
    '/super-admin',
    '/delivery'
  ];

  const isRestrictedPath = restrictedPaths.some(
    (path) =>
      location.pathname === path ||
      location.pathname.startsWith(path + '/')
  );

  // FAVORITES UPDATE
  useEffect(() => {
    const syncFavorites = () => {
      try {
        setFavoriteCount(
          JSON.parse(
            localStorage.getItem('royalSpiceFavorites') || '[]'
          ).length
        );
      } catch {
        setFavoriteCount(0);
      }
    };

    window.addEventListener(
      'royal-favorites-updated',
      syncFavorites
    );

    window.addEventListener('storage', syncFavorites);

    return () => {
      window.removeEventListener(
        'royal-favorites-updated',
        syncFavorites
      );

      window.removeEventListener('storage', syncFavorites);
    };
  }, []);

  // SCROLL
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 60);

    on();
    window.addEventListener('scroll', on);

    return () => window.removeEventListener('scroll', on);
  }, []);

  // MARQUEE
  const loop = [...messages, ...messages];

  // NAVIGATION LINKS - NO DROPDOWNS
  const menuNavigation = [
    {
      label: 'Menu',
      to: '/menu'
    },
    {
      label: 'Fast Food',
      to: '/fast-food'
    },
    {
      label: 'Bulk Orders',
      to: '/bulk-orders'
    },
    {
      label: 'Contact Us',
      to: '/contact'
    },
    {
      label: 'Online Order',
      to: '/menu'
    }
  ];

  // SEARCH
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();

    if (!t) return [];

    const names = new Set();

    const food = foods
      .filter((f) => !names.has(f.name) && names.add(f.name))
      .map((f) => ({
        title: f.name,
        desc: `${f.category || f.cat} · ₹${f.price}`,
        to: `/menu?q=${encodeURIComponent(f.name)}`
      }));

    return [
      ...food,

      ...navMenu.map((n) => ({
        title: n.label,
        desc: 'Page',
        to: n.to
      })),

      ...menuNavigation.map((n) => ({
        title: n.label,
        desc: 'Page',
        to: n.to
      })),

      {
        title: 'My Orders',
        desc: 'View your orders',
        to: '/my-orders'
      },

      {
        title: 'All Menu',
        desc: 'Explore all food items',
        to: '/menu'
      }
    ]
      .filter(
        (r) =>
          r.title.toLowerCase().includes(t) ||
          r.desc.toLowerCase().includes(t)
      )
      .slice(0, 8);
  }, [q, foods]);

  // NAVIGATION FUNCTION
  const go = (to) => {
    setQ('');
    setFocus(false);
    setOpen(false);
    nav(to);
  };

  // COMMON MY ORDERS STYLE
  const orderButtonStyle =
    'relative inline-flex items-center gap-1 rounded-xl border border-yellow-300/70 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-yellow-500/20 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-yellow-400/40';

  // SEARCH COMPONENT
  const Search = (
    <div className="relative w-full">

      <div className="flex items-center gap-3 rounded-lg bg-white px-4 py-3 text-navy-900">

        <svg
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          viewBox="0 0 24 24"
          className="opacity-50"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setFocus(true)}
          onBlur={() => setTimeout(() => setFocus(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) {
              go(results[0].to);
            }
          }}
          placeholder="Search food, categories or pages"
          className="w-full bg-transparent text-sm outline-none placeholder:text-navy-900/50"
        />

      </div>

      {focus && results.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-lg bg-white shadow-2xl">

          {results.map((r) => (
            <li key={r.to + r.title}>

              <button
                onMouseDown={() => go(r.to)}
                className="block w-full px-4 py-2 text-left hover:bg-gold-400/20"
              >

                <span className="block text-sm font-semibold text-navy-900">
                  {r.title}
                </span>

                <span className="text-xs text-navy-900/60">
                  {r.desc}
                </span>

              </button>

            </li>
          ))}

        </ul>
      )}

    </div>
  );

  // HIDE STAFF HEADER
  if (isRestrictedPath) {
    return null;
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 animate-slideDown">

      {/* TOP RUNNING MESSAGE */}
      <div
        className={`marquee overflow-hidden bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 text-navy-900 transition-all duration-500 ${
          scrolled ? 'max-h-0' : 'max-h-10'
        }`}
      >

        <div className="flex w-max animate-marquee whitespace-nowrap py-2 text-xs font-semibold tracking-wide">

          {loop.map((m, i) => (
            <span key={i} className="mx-8">
              ✦ {m}
            </span>
          ))}

        </div>

      </div>

      <div className="bg-navy-900 shadow-xl shadow-black/30">

        {/* ROW 1 */}
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-3">

          {/* LOGO */}
          <Link to="/" className="flex shrink-0 items-center gap-3">

            <span className="grid h-12 w-12 place-items-center rounded-full border-2 border-gold-500 font-display text-xl font-bold text-gold-400">
              RS
            </span>

            <span className="hidden leading-tight sm:block">

              <span className="block font-display text-xl font-bold text-gold-400">
                Royal Spice
              </span>

              <span className="block text-[10px] tracking-[0.3em] text-white/60">
                FINE DINING
              </span>

            </span>

          </Link>

          {/* SEARCH */}
          <div className="hidden flex-1 lg:block">
            {Search}
          </div>

          {/* LOGIN / CUSTOMER NAME / CART */}
          <div className="ml-auto flex items-center gap-3 lg:ml-0">

            {user?.role === 'user' ? (
              <>

                <Link
                  to="/my-orders"
                  className="hidden rounded-lg border border-white/30 px-4 py-3 text-sm font-medium hover:bg-white/10 sm:block"
                >
                  {user.name?.split(' ')[0] || 'Account'}
                </Link>

                <button
                  onClick={() => {
                    logout();
                    nav('/');
                  }}
                  className="hidden rounded-lg border border-white/30 px-4 py-3 text-sm font-medium hover:bg-white/10 lg:block"
                >
                  Logout
                </button>

              </>
            ) : (

              <Link
                to="/login"
                className="rounded-lg border border-white/30 px-4 py-3 text-sm font-medium hover:bg-white/10"
              >
                Login
              </Link>

            )}

            {/* FAVOURITES */}
            <button
              onClick={() => nav('/menu?favorites=1')}
              aria-label="My favourites"
              className="relative grid h-11 w-11 place-items-center rounded-lg border border-red-500/60 text-red-500 transition hover:bg-red-500 hover:text-white"
            >

              <svg
                width="21"
                height="21"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 21s-8.2-4.8-10.3-9.4C-.2 6.5 5.8 1.8 12 7.1c6.2-5.3 12.2-.6 10.3 4.5C20.2 16.2 12 21 12 21z" />
              </svg>

              {favoriteCount > 0 && (
                <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {favoriteCount}
                </span>
              )}

            </button>

            {/* NOTIFICATIONS */}
            {user?.role === 'user' && <NotificationBell />}

            {/* CART */}
            <button
              onClick={openCart}
              aria-label="Open cart"
              className="flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm font-semibold text-navy-900 hover:bg-gold-400"
            >

              <svg
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path d="M3 4h2l2.4 11h10l2-8H6.5" />
                <circle cx="9" cy="19" r="1.4" />
                <circle cx="17" cy="19" r="1.4" />
              </svg>

              <span className="hidden sm:inline">
                Cart
              </span>

              {count > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-navy-900 px-1 text-xs text-white">
                  {count}
                </span>
              )}

            </button>

            {/* MOBILE MENU BUTTON */}
            <button
              onClick={() => setOpen(!open)}
              className="text-gold-400 lg:hidden"
              aria-label="Menu"
            >

              <svg
                width="28"
                height="28"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >

                {open ? (
                  <path d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}

              </svg>

            </button>

          </div>

        </div>

        {/* DESKTOP NAVBAR */}
        <nav className="hidden border-t border-white/10 lg:block">

          <div className="mx-auto flex max-w-7xl items-center justify-center gap-6 px-5 py-3">

            {/* HOME */}
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `text-sm font-semibold transition hover:text-gold-300 ${
                  isActive ? 'text-gold-300' : 'text-gold-400'
                }`
              }
            >
              Home
            </NavLink>

            {/* MENU, FAST FOOD, BULK ORDERS, CONTACT, ONLINE ORDER */}
            {menuNavigation.map((n) => (
              <NavLink
                key={n.label}
                to={n.to}
                className={({ isActive }) =>
                  n.label === 'Online Order'
                    ? orderButtonStyle
                    : `text-sm font-semibold transition hover:text-gold-300 ${
                        isActive ? 'text-gold-300' : 'text-gold-400'
                      }`
                }
              >

                {n.label}

                {n.label === 'Online Order' && (
                  <span className="absolute -right-2 -top-3 rounded-full bg-red-600 px-2 py-0.5 text-[8px] font-black tracking-wider text-white shadow-md shadow-red-500/40">
                    OFFERS
                  </span>
                )}

              </NavLink>
            ))}

            {/* MY ORDERS - GOLD BACKGROUND */}
            {user?.role === 'user' && (
              <NavLink
                to="/my-orders"
                className={orderButtonStyle}
              >
                My Orders
              </NavLink>
            )}

          </div>

        </nav>

      </div>

      {/* MOBILE DRAWER */}
      <div
        className={`max-h-[75vh] overflow-y-auto bg-navy-900 lg:hidden ${
          open ? 'border-t border-gold-500/30' : 'hidden'
        }`}
      >

        <div className="px-6 py-4">

          {/* MOBILE SEARCH */}
          {Search}

          {/* HOME */}
          <NavLink
            to="/"
            end
            onClick={() => setOpen(false)}
            className="mt-3 block border-b border-white/10 py-3 font-semibold text-gold-400"
          >
            Home
          </NavLink>

          {/* OTHER NAVIGATION LINKS */}
          {menuNavigation.map((n) => (
            <NavLink
              key={n.label}
              to={n.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                n.label === 'Online Order'
                  ? `${orderButtonStyle} mt-3 flex w-full`
                  : `block border-b border-white/10 py-3 font-semibold ${
                      isActive ? 'text-gold-300' : 'text-gold-400'
                    }`
              }
            >

              {n.label}

              {n.label === 'Online Order' && (
                <span className="absolute -right-2 -top-3 rounded-full bg-red-600 px-2 py-0.5 text-[8px] font-black text-white">
                  OFFERS
                </span>
              )}

            </NavLink>
          ))}

          {/* MY ORDERS - GOLD BACKGROUND */}
          {user?.role === 'user' && (
            <NavLink
              to="/my-orders"
              onClick={() => setOpen(false)}
              className={`${orderButtonStyle} mt-3 flex w-full`}
            >
              My Orders
            </NavLink>
          )}

          {/* MOBILE LOGIN / LOGOUT */}
          <div className="py-4">

            {user?.role === 'user' ? (

              <div className="flex gap-3">

                <button
                  onClick={() => {
                    logout();
                    setOpen(false);
                    nav('/');
                  }}
                  className="btn-outline !py-2"
                >
                  Logout
                </button>

              </div>

            ) : (

              <Link
                to="/login"
                onClick={() => setOpen(false)}
                className="btn-gold !py-2"
              >
                Login
              </Link>

            )}

          </div>

        </div>

      </div>

    </header>
  );
}
