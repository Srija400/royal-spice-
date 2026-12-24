import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import LiveMap from './LiveMap';

export default function PartnersPanel() {
  const [list, setList] = useState([]);
  const [id, setId] = useState(null);
  useEffect(() => {
    const load = () => api('/extras/partners').then(setList).catch(() => {});
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);
  const who = list.find(p => p.id === id);
  return (
    <div className="mt-8">
      <div className="mb-4 grid grid-cols-3 gap-4">
        {[['Delivery Partners', list.length], ['Logged In', list.filter(p => p.online).length], ['GPS Live', list.filter(p => p.live).length]].map(([l, v]) => (
          <div key={l} className="card p-5"><p className="text-sm text-white/60">{l}</p><p className="mt-2 text-2xl font-bold">{v}</p></div>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map(p => (
          <button key={p.id} onClick={() => setId(p.id)} className={`card flex items-center justify-between p-4 text-left ${id === p.id ? 'ring-2 ring-gold-500' : ''}`}>
            <span>{p.name}<small className="block text-white/50">{p.phone}{p.order_id ? ` · Order #${p.order_id}` : ''}</small></span>
            <span className={`text-xs font-bold ${p.live ? 'animate-pulse text-green-400' : p.online ? 'text-gold-400' : 'text-white/40'}`}>{p.live ? '● LIVE' : p.online ? 'Online' : 'Offline'}</span>
          </button>
        ))}
      </div>
      {who && (who.latitude
        ? <div className="mt-4"><LiveMap key={who.id} position={{ lat: Number(who.latitude), lng: Number(who.longitude) }} title={who.name} subtitle={who.live ? 'Live' : 'Last known location'} /></div>
        : <p className="mt-4 text-sm text-white/60">{who.name} has not enabled GPS yet.</p>)}
    </div>
  );
}
