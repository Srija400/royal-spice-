
import { useAuth } from '../context/AuthContext'
import { Link, useNavigate } from 'react-router-dom'
import {
  Crown,
  Users,
  ShoppingBag,
  Utensils,
  Store,
  LogOut,
  MapPinned,
  Truck
} from 'lucide-react'

export default function SuperAdmin() {
  const { currentUser, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const cards = [
    {
      title: 'Manage Orders',
      icon: ShoppingBag,
      link: '/admin',
      desc: 'View and manage all orders'
    },
    {
      title: 'Live Delivery Tracking',
      icon: MapPinned,
      link: '/super-admin/tracking',
      desc: 'Track delivery persons live using GPS'
    },
    {
      title: 'Manage Users',
      icon: Users,
      link: '#users',
      desc: 'Manage customer accounts'
    },
    {
      title: 'Manage Menu',
      icon: Utensils,
      link: '#menu',
      desc: 'Manage restaurant food items'
    },
    {
      title: 'Manage Branches',
      icon: Store,
      link: '#branches',
      desc: 'Manage restaurant branches'
    },
  ]

  return (
    <section className="min-h-screen bg-navy-950 px-5 py-28 text-white">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <Crown className="text-gold-400" size={32} />

              <h1 className="text-3xl font-bold text-gold-400">
                Super Admin
              </h1>
            </div>

            <p className="mt-2 text-white/60">
              Welcome, {currentUser?.name}
            </p>
          </div>

          <button
            onClick={handleLogout}
            className="btn-outline flex items-center gap-2"
          >
            <LogOut size={18} />
            Logout
          </button>
        </div>

        {/* MANAGEMENT BANNER */}
        <div className="mb-8 rounded-2xl border border-gold-500/30 bg-navy-800 p-7">
          <p className="text-sm text-gold-400">
            ROYAL SPICE MANAGEMENT
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            Complete Website Control
          </h2>

          <p className="mt-2 text-white/60">
            Manage your restaurant operations from one place.
          </p>
        </div>

        {/* DASHBOARD CARDS */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">

          {cards.map(({ title, icon: Icon, link, desc }) => (
            <Link
              to={link}
              key={title}
              className="card group border border-gold-500/20 p-6 transition duration-300 hover:-translate-y-2 hover:border-gold-400"
            >
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-gold-400/10">
                <Icon
                  className="text-gold-400"
                  size={34}
                />
              </div>

              <h3 className="text-xl font-bold transition group-hover:text-gold-400">
                {title}
              </h3>

              <p className="mt-2 text-sm text-white/60">
                {desc}
              </p>

              <p className="mt-5 text-sm font-semibold text-gold-400">
                View Details →
              </p>
            </Link>
          ))}

        </div>

        {/* DELIVERY TRACKING INFO */}
        <div className="mt-10 rounded-2xl border border-gold-500/20 bg-navy-800 p-6">
          <div className="flex items-center gap-3">
            <Truck className="text-gold-400" size={28} />

            <h3 className="text-lg font-bold">
              Delivery Monitoring
            </h3>
          </div>

          <p className="mt-3 text-sm text-white/60">
            Monitor delivery persons who have enabled GPS.
            View their latest location and track active orders
            from the Live Delivery Tracking dashboard.
          </p>

          <Link
            to="/super-admin/tracking"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gold-400 px-5 py-3 font-semibold text-navy-950 transition hover:bg-gold-300"
          >
            <MapPinned size={18} />
            Open Live Tracking
          </Link>
        </div>

        {/* VISIT WEBSITE */}
        <Link
          to="/"
          className="mt-10 inline-block text-gold-400 hover:underline"
        >
          ← Visit Website
        </Link>

      </div>
    </section>
  )
}
