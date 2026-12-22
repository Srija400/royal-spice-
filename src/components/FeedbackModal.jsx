import { useState } from 'react';
import { api } from '../utils/api';
import { toast } from './Toaster';

export default function FeedbackModal({ onClose }) {
  const [rating, setRating] = useState(0);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return toast.error('Select a star rating');
    try {
      await api('/management/feedback', { method: 'POST', auth: false, body: JSON.stringify({ name, rating, message }) });
      toast.success('Thank you for your feedback!');
      onClose();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-5">
      <form onSubmit={submit} className="card w-full max-w-md space-y-4 !bg-navy-800 p-6 text-white">
        <h2 className="text-xl font-bold text-gold-400">Rate your visit</h2>
        <div className="flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} star`} className={`text-4xl ${n <= rating ? 'text-gold-400' : 'text-white/25'}`}>★</button>
          ))}
        </div>
        <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} />
        <textarea rows="3" className="input" placeholder="Your feedback" value={message} onChange={(e) => setMessage(e.target.value)} />
        <button className="btn-gold w-full">Send feedback</button>
        <button type="button" onClick={onClose} className="btn-outline w-full">Close</button>
      </form>
    </div>
  );
}
