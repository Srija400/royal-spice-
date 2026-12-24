import { useEffect, useRef, useState } from 'react';
import * as faceapi from '@vladmandic/face-api';
import { api } from '../utils/api';
import { toast } from './Toaster';

export default function FaceAttendance({ superMode }) {
  const video = useRef(null);
  const stream = useRef(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [isNew, setIsNew] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', job: '' });
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'));
  const [rows, setRows] = useState([]);

  const load = () => superMode && api(`/extras/face/daily?date=${date}`).then(setRows).catch(e => toast.error(e.message));
  const stop = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null; setOn(false); };
  useEffect(() => { load(); }, [date]);
  useEffect(() => stop, []);

  async function start() {
    setBusy(true);
    try {
      await Promise.all([faceapi.nets.tinyFaceDetector, faceapi.nets.faceLandmark68Net, faceapi.nets.faceRecognitionNet]
        .map(n => n.loadFromUri('/face-models')));
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      video.current.srcObject = stream.current;
      await video.current.play();
      setOn(true);
    } catch (e) { toast.error(`Camera start aagala: ${e.message}`); }
    setBusy(false);
  }

  async function capture() {
    setBusy(true);
    try {
      const found = await faceapi.detectSingleFace(video.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks().withFaceDescriptor();
      if (!found) throw new Error('Face not detected. Please look directly at the camera.');
      const c = document.createElement('canvas');
      c.width = 240; c.height = (240 * video.current.videoHeight) / video.current.videoWidth;
      c.getContext('2d').drawImage(video.current, 0, 0, c.width, c.height);
      const r = await api(`/extras/face/${isNew ? 'register' : 'mark'}`, {
        method: 'POST',
        body: JSON.stringify({ ...form, descriptor: Array.from(found.descriptor), photo: c.toDataURL('image/jpeg', 0.7) })
      });
      toast.success(r.message);
      setForm({ name: '', phone: '', job: '' });
      setIsNew(false); stop(); load();
    } catch (e) { toast.error(e.message); }
    setBusy(false);
  }

  const present = rows.filter(r => r.time).length;
  return (
    <div className="space-y-6">
      <div className="card mx-auto max-w-md p-6 text-center">
        <div className="mb-4 flex gap-2">
          {[['Mark Attendance', false], ['New Staff', true]].map(([label, v]) => (
            <button key={label} onClick={() => setIsNew(v)} className={`flex-1 rounded-lg py-2 text-sm font-bold ${isNew === v ? 'bg-gold-500 text-navy-950' : 'bg-white/5'}`}>{label}</button>
          ))}
        </div>
        {isNew && [['name', 'Staff name'], ['phone', '10-digit mobile'], ['job', 'Job (Chef, Waiter...)']].map(([k, p]) => (
          <input key={k} className="input mb-2 w-full" placeholder={p} value={form[k]} onChange={e => setForm({ ...form, [k]: e.target.value })} />
        ))}
        <video ref={video} muted playsInline className={`mx-auto mb-4 w-full -scale-x-100 rounded-2xl ring-2 ring-gold-500/60 ${on ? '' : 'hidden'}`} />
        <button disabled={busy} onClick={on ? capture : start} className="btn-gold w-full">
          {busy ? 'Please wait...' : !on ? 'Open Camera' : isNew ? 'Register Face' : 'Scan Face'}
        </button>
      </div>

      {superMode && (
        <div className="card p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl font-bold text-gold-400">Daily Attendance</h3>
            <input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="mb-5 grid grid-cols-3 gap-3 text-center">
            {[['Total Staff', rows.length, 'text-gold-400'], ['Present', present, 'text-green-400'], ['Absent', rows.length - present, 'text-red-400']].map(([l, v, c]) => (
              <div key={l} className="rounded-xl bg-white/5 p-4"><p className={`text-3xl font-bold ${c}`}>{v}</p><p className="text-xs text-white/50">{l}</p></div>
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-gold-400">{['Staff', 'Mobile', 'Job', 'In Time', 'Status'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.id} className="border-t border-white/10 hover:bg-white/5">
                    <td className="flex items-center gap-3 p-3">{r.photo && <img src={r.photo} alt="" className="h-10 w-10 rounded-full object-cover" />}{r.name}</td>
                    <td className="p-3">{r.phone}</td><td className="p-3">{r.job || '-'}</td><td className="p-3">{r.time || '-'}</td>
                    <td className="p-3"><span className={`rounded-full px-3 py-1 text-xs font-bold ${r.time ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>{r.time ? 'Present' : 'Absent'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
