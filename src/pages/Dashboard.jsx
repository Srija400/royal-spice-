import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { get, set } from '../utils/store'

const Box = ({ title, children }) => <div className="card mb-8 p-6"><h2 className="mb-4 text-xl font-bold text-gold-400">{title}</h2>{children}</div>
const Empty = ({ t }) => <p className="text-sm text-white/50">{t}</p>

export default function Dashboard() {
  const { user, users, register, removeUser } = useAuth()
  const [orders, setOrders] = useState(() => get('orders', []))
  const [a, setA] = useState({ name: '', email: '', password: '' })
  const [msg, setMsg] = useState('')
  const isStaff = user.role !== 'user'
  const mine = isStaff ? orders : orders.filter((o) => o.userId === user.id)
  const status = (id, s) => { const n = orders.map((o) => (o.id === id ? { ...o, status: s } : o)); setOrders(n); set('orders', n) }
  const addAdmin = (e) => { e.preventDefault(); setMsg(register(a.name, a.email, a.password, 'admin') ? 'Admin added.' : 'That email already exists.'); setA({ name: '', email: '', password: '' }) }

  return (
    <section className="mx-auto max-w-6xl px-5 pb-20 pt-40">
      <h1 className="gold-text text-3xl font-bold">{user.role === 'superadmin' ? 'Super Admin' : user.role === 'admin' ? 'Admin' : 'My'} Dashboard</h1>
      <p className="mb-8 mt-1 text-white/60">Signed in as {user.name} ({user.email})</p>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {[['Orders', mine.length], ['Revenue', '₹' + mine.reduce((s, o) => s + o.total, 0)], ['Pending', mine.filter((o) => o.status === 'Pending').length]].map(([l, v]) => <div key={l} className="card p-5"><p className="text-sm text-white/60">{l}</p><p className="mt-1 text-3xl font-bold text-gold-400">{v}</p></div>)}
      </div>

      <Box title={isStaff ? 'All orders' : 'My orders'}>
        {mine.length === 0 ? <Empty t="No orders yet. Place one from Online Order." /> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-gold-400"><tr><th className="p-2">Date</th>{isStaff && <th>Customer</th>}<th>Items</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>{[...mine].reverse().map((o) => (
              <tr key={o.id} className="border-t border-white/10"><td className="p-2">{o.date}</td>{isStaff && <td>{o.userName}</td>}<td>{o.items.map((i) => `${i.name} x${i.qty}`).join(', ')}</td><td>₹{o.total}</td>
                <td>{isStaff ? <select value={o.status} onChange={(e) => status(o.id, e.target.value)} className="rounded bg-navy-900 p-1">{['Pending', 'Preparing', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select> : o.status}</td></tr>))}</tbody></table></div>)}
      </Box>

      {isStaff && <>
        <Box title="Bulk order requests">{get('bulk', []).length === 0 ? <Empty t="No bulk requests yet." /> : get('bulk', []).map((b) => <p key={b.id} className="border-t border-white/10 py-2 text-sm">{b.name} ({b.phone}) | {b.event} | {b.guests} guests | {b.date}</p>)}</Box>
        <Box title="Table reservations">{get('reservations', []).length === 0 ? <Empty t="No reservations yet." /> : get('reservations', []).map((r) => <p key={r.id} className="border-t border-white/10 py-2 text-sm">{r.name} ({r.phone}) | {r.branch} | {r.date} {r.time} | {r.people} people</p>)}</Box>
        <Box title="Messages and feedback">{[...get('messages', []).map((m) => `${m.name}: ${m.message}`), ...get('feedback', []).map((m) => `${m.name}: ${m.text}`)].map((t, i) => <p key={i} className="border-t border-white/10 py-2 text-sm">{t}</p>)}{get('messages', []).length + get('feedback', []).length === 0 && <Empty t="Nothing received yet." />}</Box>
      </>}

      {user.role === 'superadmin' && (
        <Box title="Manage admins and users">
          <form onSubmit={addAdmin} className="mb-6 grid gap-3 md:grid-cols-4">
            <input required className="input" placeholder="Admin name" value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} />
            <input required type="email" className="input" placeholder="Email" value={a.email} onChange={(e) => setA({ ...a, email: e.target.value })} />
            <input required minLength="6" className="input" placeholder="Password" value={a.password} onChange={(e) => setA({ ...a, password: e.target.value })} />
            <button className="btn-gold !py-2">Add admin</button>
          </form>
          {msg && <p className="mb-3 text-sm text-gold-400">{msg}</p>}
          {users.map((u) => <div key={u.id} className="flex items-center justify-between border-t border-white/10 py-2 text-sm"><span>{u.name} | {u.email} | <b className="text-gold-400">{u.role}</b></span>{u.role !== 'superadmin' && <button onClick={() => removeUser(u.id)} className="text-red-400 hover:underline">Remove</button>}</div>)}
        </Box>)}
    </section>
  )
}
