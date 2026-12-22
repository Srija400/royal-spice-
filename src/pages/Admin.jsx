
import { useAuth } from '../context/AuthContext'
import { useNavigate, Link } from 'react-router-dom'
import { ShoppingBag, CheckCircle, Clock, LogOut } from 'lucide-react'

export default function Admin() {
  const { currentUser, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <section className="min-h-screen bg-navy-950 px-5 py-28 text-white">
      <div className="mx-auto max-w-7xl">

        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gold-400">
              Admin Dashboard
            </h1>
            <p className="mt-2 text-white/60">
              Welcome, {currentUser?.name}
            </p>
          </div>

          <button onClick={handleLogout} className="btn-outline flex items-center gap-2">
            <LogOut size={18} /> Logout
          </button>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          <div className="card p-6">
            <ShoppingBag className="mb-4 text-gold-400" size={32} />
            <h3 className="text-lg font-bold">Customer Orders</h3>
            <p className="mt-2 text-sm text-white/60">
              View incoming restaurant orders.
            </p>
          </div>

          <div className="card p-6">
            <Clock className="mb-4 text-yellow-400" size={32} />
            <h3 className="text-lg font-bold">Pending Orders</h3>
            <p className="mt-2 text-sm text-white/60">
              Check orders waiting for completion.
            </p>
          </div>

          <div className="card p-6">
            <CheckCircle className="mb-4 text-green-400" size={32} />
            <h3 className="text-lg font-bold">Completed Orders</h3>
            <p className="mt-2 text-sm text-white/60">
              Track completed customer orders.
            </p>
          </div>
        </div>

        <div className="mt-10 rounded-2xl border border-gold-500/30 bg-navy-800 p-8">
          <h2 className="text-2xl font-bold text-gold-400">
            Order Management
          </h2>
          <p className="mt-3 text-white/60">
            Your customer orders will appear here when the ordering system is connected.
          </p>
        </div>

        <Link to="/" className="mt-8 inline-block text-gold-400 hover:underline">
          ← Visit Website
        </Link>

      </div>
    </section>
  )
}
