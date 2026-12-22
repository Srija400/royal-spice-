
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

import FeedbackModal from '../components/FeedbackModal'
import { toast } from '../components/Toaster'
import { branches } from '../data/data'
import { api } from '../utils/api'

export default function Contact() {
  const { hash } = useLocation()

  const [f, setF] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: ''
  })

  const [ok, setOk] = useState(false)
  const [messageLoading, setMessageLoading] = useState(false)
  const [rate, setRate] = useState(false)

  const [showBooking, setShowBooking] = useState(false)
  const [bookingLoading, setBookingLoading] = useState(false)
  const [bookingMessage, setBookingMessage] = useState('')
  const [bookingError, setBookingError] = useState('')

  const [booking, setBooking] = useState({
    customer_name: '',
    customer_phone: '',
    branch: '',
    booking_date: '',
    booking_time: '',
    guest_count: '2',
    special_request: ''
  })

  const today = new Date()

  const minBookingDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-')

  useEffect(() => {
    if (hash === '#feedback') {
      setRate(true)
    }
  }, [hash])

  const openBooking = () => {
    setBookingMessage('')
    setBookingError('')
    setShowBooking(true)
  }

  const closeBooking = () => {
    if (bookingLoading) return
    setShowBooking(false)
  }

  const updateBooking = (e) => {
    const { name, value } = e.target

    setBooking(prev => ({
      ...prev,
      [name]: value
    }))
  }

  const submitBooking = async (e) => {
    e.preventDefault()

    setBookingMessage('')
    setBookingError('')

    if (!booking.customer_name.trim()) {
      setBookingError('Please enter your name.')
      return
    }

    if (!/^[0-9]{10}$/.test(booking.customer_phone)) {
      setBookingError('Please enter a valid 10-digit phone number.')
      return
    }

    if (
      !booking.branch ||
      !booking.booking_date ||
      !booking.booking_time
    ) {
      setBookingError('Please complete all required fields.')
      return
    }

    if (booking.booking_date < minBookingDate) {
      setBookingError('Please select today or a future date.')
      return
    }

    try {
      setBookingLoading(true)

      await api('/table-bookings', {
        method: 'POST',
        body: JSON.stringify({
          ...booking,
          customer_name: booking.customer_name.trim(),
          customer_phone: booking.customer_phone.trim(),
          guest_count: Number(booking.guest_count)
        })
      })

      setBookingMessage(
        'Your table booking request has been submitted successfully!'
      )

      setBooking({
        customer_name: '',
        customer_phone: '',
        branch: '',
        booking_date: '',
        booking_time: '',
        guest_count: '2',
        special_request: ''
      })

    } catch (error) {
      setBookingError(
        error.message || 'Booking failed. Please try again.'
      )
    } finally {
      setBookingLoading(false)
    }
  }

  // CONTACT FORM - SAVE MESSAGE IN MYSQL DATABASE
  const submit = async (e) => {
    e.preventDefault()

    setOk(false)

    if (messageLoading) return

    try {
      setMessageLoading(true)

      await api('/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: f.name.trim(),
          email: f.email.trim(),
          phone: f.phone.trim(),
          subject: f.subject.trim(),
          message: f.message.trim()
        })
      })

      setOk(true)

      setF({
        name: '',
        email: '',
        phone: '',
        subject: '',
        message: ''
      })

      toast.success('Message saved successfully!')

    } catch (error) {
      toast.error(
        error.message || 'Unable to send message. Please try again.'
      )
    } finally {
      setMessageLoading(false)
    }
  }

  const inputClass =
    'w-full rounded-xl border border-white/10 bg-[#10243d] px-4 py-3.5 text-white placeholder:text-white/35 outline-none transition duration-300 focus:border-amber-400 focus:bg-[#142d4a] focus:ring-2 focus:ring-amber-400/10'

  const labelClass =
    'mb-2 block text-sm font-semibold text-amber-200'

  return (
    <>
      <style>{`
        @keyframes contactFadeUp {
          from { opacity: 0; transform: translateY(35px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes contactFade {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes contactFloat {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-12px); }
        }

        @keyframes contactGlow {
          0%, 100% { opacity: .15; transform: scale(1); }
          50% { opacity: .3; transform: scale(1.12); }
        }

        @keyframes contactModal {
          from { opacity: 0; transform: translateY(25px) scale(.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .contact-up {
          animation: contactFadeUp .8s ease both;
        }

        .contact-fade {
          animation: contactFade .8s ease both;
        }

        .contact-float {
          animation: contactFloat 5s ease-in-out infinite;
        }

        .contact-glow {
          animation: contactGlow 6s ease-in-out infinite;
        }

        .contact-card {
          transition: transform .35s ease, border-color .35s ease, box-shadow .35s ease;
        }

        .contact-card:hover {
          transform: translateY(-7px);
          border-color: rgba(251, 191, 36, .5);
          box-shadow: 0 18px 45px rgba(0,0,0,.2);
        }

        .contact-modal {
          animation: contactModal .35s ease both;
        }

        .contact-btn {
          transition: all .3s ease;
        }

        .contact-btn:hover:not(:disabled) {
          transform: translateY(-3px);
          box-shadow: 0 12px 30px rgba(245, 158, 11, .2);
        }

        @media (prefers-reduced-motion: reduce) {
          .contact-up, .contact-fade, .contact-float,
          .contact-glow, .contact-modal {
            animation: none !important;
          }

          .contact-card, .contact-btn {
            transition: none !important;
          }
        }
      `}</style>

      <main className="overflow-hidden bg-[#07172b] text-white">

        {/* INTRO SECTION */}
        <section className="relative px-4 pt-8 pb-12 md:pt-10 md:pb-16">

          <div className="contact-glow pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-amber-500/10 blur-[100px]" />

          <div className="contact-glow pointer-events-none absolute -right-32 bottom-0 h-80 w-80 rounded-full bg-blue-500/10 blur-[100px]" />

          <div className="relative mx-auto max-w-5xl text-center">

            <p className="contact-up mb-4 text-xs font-bold tracking-[0.45em] text-amber-400">
              ROYAL SPICE EXPERIENCE
            </p>

            <h2
              className="contact-up text-4xl font-extrabold leading-tight sm:text-5xl md:text-6xl"
              style={{ animationDelay: '.12s' }}
            >
              Let's Start a
              <span className="block bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-600 bg-clip-text text-transparent">
                Conversation
              </span>
            </h2>

            <p
              className="contact-up mx-auto mt-6 max-w-2xl text-sm leading-8 text-slate-300 sm:text-base"
              style={{ animationDelay: '.22s' }}
            >
              Whether you want to reserve a table, plan a special celebration
              or simply share your experience, our team is always happy to help.
            </p>

            <div
              className="contact-up mt-9 flex flex-wrap justify-center gap-4"
              style={{ animationDelay: '.32s' }}
            >
              <button
                type="button"
                onClick={openBooking}
                className="contact-btn rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-8 py-3.5 font-bold text-[#07172b]"
              >
                Reserve Your Table
                <span className="ml-2">→</span>
              </button>

              <button
                type="button"
                onClick={() => setRate(true)}
                className="contact-btn rounded-full border border-amber-400/50 px-8 py-3.5 font-semibold text-amber-300 hover:bg-amber-400/10"
              >
                Give Feedback
              </button>
            </div>

          </div>
        </section>

        {/* CONTACT CONTENT */}
        <section className="relative px-4 pb-20">

          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-2">

            {/* LEFT SIDE */}
            <div className="contact-up space-y-7">

              <div>
                <p className="mb-3 text-xs font-bold tracking-[0.3em] text-amber-400">
                  FIND US
                </p>

                <h3 className="text-3xl font-bold sm:text-4xl">
                  Our <span className="text-amber-400">Branches</span>
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-400">
                  Visit your nearest Royal Spice branch and enjoy
                  delicious food with excellent hospitality.
                </p>
              </div>

              <div className="space-y-4">

                {branches.map((branch, index) => (
                  <div
                    key={branch.id || index}
                    className="contact-card group rounded-2xl border border-white/10 bg-[#0d2038] p-5 sm:p-6"
                    style={{
                      animation: 'contactFadeUp .7s ease both',
                      animationDelay: `${index * .12}s`
                    }}
                  >

                    <div className="flex items-start gap-4">

                      <div className="contact-float flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-2xl">
                        📍
                      </div>

                      <div className="min-w-0 flex-1">

                        <h4 className="text-lg font-bold text-white transition group-hover:text-amber-300">
                          {branch.name}
                        </h4>

                        <p className="mt-2 text-sm leading-6 text-slate-400">
                          {branch.address}
                        </p>

                        {branch.phone && (
                          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-amber-300">
                            <span>☎</span>
                            {branch.phone}
                          </p>
                        )}

                      </div>

                      <span className="text-xl text-amber-400/50 transition group-hover:translate-x-1 group-hover:text-amber-300">
                        →
                      </span>

                    </div>
                  </div>
                ))}

              </div>

              <div className="rounded-2xl border border-amber-400/20 bg-gradient-to-r from-[#172c46] to-[#102039] p-6">

                <div className="flex items-center gap-4">

                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/10 text-2xl">
                    ✨
                  </div>

                  <div>
                    <h4 className="font-bold text-amber-300">
                      Your Happiness Matters
                    </h4>

                    <p className="mt-1 text-sm text-slate-400">
                      Every visit deserves a royal experience.
                    </p>
                  </div>

                </div>
              </div>

            </div>

            {/* RIGHT SIDE - CONTACT FORM */}
            <div
              className="contact-up h-fit rounded-3xl border border-amber-400/20 bg-gradient-to-br from-[#112640] to-[#09192d] p-6 shadow-2xl sm:p-9"
              style={{ animationDelay: '.2s' }}
            >

              <div className="mb-8">

                <p className="mb-3 text-xs font-bold tracking-[0.3em] text-amber-400">
                  GET IN TOUCH
                </p>

                <h3 className="text-3xl font-bold">
                  Send Us a <span className="text-amber-400">Message</span>
                </h3>

                <p className="mt-3 text-sm leading-6 text-slate-400">
                  Have a question? Fill out the form below.
                  We'll be happy to hear from you.
                </p>

              </div>

              {ok && (
                <div className="mb-5 rounded-xl border border-green-400/30 bg-green-400/10 p-4 text-sm text-green-300">
                  ✓ Your message has been saved successfully!
                </div>
              )}

              <form onSubmit={submit} className="space-y-5">

                <div>
                  <label className={labelClass}>Your Name *</label>

                  <input
                    type="text"
                    placeholder="Enter your full name"
                    required
                    maxLength={100}
                    value={f.name}
                    onChange={e => setF({ ...f, name: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">

                  <div>
                    <label className={labelClass}>Email Address *</label>

                    <input
                      type="email"
                      placeholder="your@email.com"
                      required
                      maxLength={150}
                      value={f.email}
                      onChange={e => setF({ ...f, email: e.target.value })}
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Phone Number</label>

                    <input
                      type="tel"
                      placeholder="Your phone number"
                      maxLength={15}
                      value={f.phone}
                      onChange={e => setF({ ...f, phone: e.target.value })}
                      className={inputClass}
                    />
                  </div>

                </div>

                <div>
                  <label className={labelClass}>Subject *</label>

                  <input
                    type="text"
                    placeholder="What is this regarding?"
                    required
                    maxLength={200}
                    value={f.subject}
                    onChange={e => setF({ ...f, subject: e.target.value })}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Your Message *</label>

                  <textarea
                    placeholder="Write your message here..."
                    required
                    rows={5}
                    value={f.message}
                    onChange={e => setF({ ...f, message: e.target.value })}
                    className={`${inputClass} resize-none`}
                  />
                </div>

                <button
                  type="submit"
                  disabled={messageLoading}
                  className="contact-btn w-full rounded-xl bg-gradient-to-r from-yellow-500 to-amber-300 px-6 py-4 font-extrabold tracking-wide text-[#07172b] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {messageLoading ? 'Sending...' : 'Send Message'}
                  {!messageLoading && <span className="ml-2">→</span>}
                </button>

                <p className="text-center text-xs text-slate-500">
                  Thank you for choosing Royal Spice.
                </p>

              </form>

            </div>

          </div>
        </section>

        {/* BOTTOM CTA */}
        <section className="relative overflow-hidden border-t border-white/10 bg-[#0b1d33] px-4 py-16">

          <div className="contact-glow absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 rounded-full bg-amber-500/10 blur-[90px]" />

          <div className="relative mx-auto max-w-4xl text-center">

            <p className="text-xs font-bold tracking-[0.35em] text-amber-400">
              MAKE IT SPECIAL
            </p>

            <h3 className="mt-4 text-3xl font-extrabold sm:text-4xl">
              Good Food. Great Moments.
            </h3>

            <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-400">
              Planning a dinner with friends or a family celebration?
              Reserve your table and let us take care of the rest.
            </p>

            <button
              type="button"
              onClick={openBooking}
              className="contact-btn mt-8 rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-9 py-4 font-bold text-[#07172b]"
            >
              Book Your Table Now →
            </button>

          </div>
        </section>

      </main>

      {/* BOOKING POPUP */}
      {showBooking && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-md"
          onClick={e => {
            if (e.target === e.currentTarget) closeBooking()
          }}
        >

          <div className="contact-modal relative my-6 w-full max-w-2xl overflow-hidden rounded-3xl border border-amber-400/30 bg-[#0b1b32] shadow-2xl">

            <div className="flex items-center justify-between border-b border-amber-400/20 bg-gradient-to-r from-[#172f4c] to-[#09182d] px-6 py-6">

              <div>
                <p className="text-xs font-bold tracking-[0.3em] text-amber-400">
                  ROYAL SPICE
                </p>

                <h2 className="mt-2 text-2xl font-extrabold text-white">
                  Book Your Table
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Reserve your royal dining experience.
                </p>
              </div>

              <button
                type="button"
                onClick={closeBooking}
                disabled={bookingLoading}
                aria-label="Close booking form"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/30 text-2xl text-amber-300 transition hover:rotate-90 hover:bg-amber-400 hover:text-[#07172b] disabled:opacity-50"
              >
                ×
              </button>

            </div>

            <form onSubmit={submitBooking} className="space-y-5 p-6">

              <div className="grid gap-5 sm:grid-cols-2">

                <div>
                  <label className={labelClass}>Customer Name *</label>

                  <input
                    type="text"
                    name="customer_name"
                    value={booking.customer_name}
                    onChange={updateBooking}
                    placeholder="Enter your name"
                    required
                    maxLength={100}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Phone Number *</label>

                  <input
                    type="tel"
                    name="customer_phone"
                    value={booking.customer_phone}
                    onChange={e => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 10)

                      setBooking(prev => ({
                        ...prev,
                        customer_phone: value
                      }))
                    }}
                    placeholder="10-digit mobile number"
                    required
                    maxLength={10}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Select Branch *</label>

                  <select
                    name="branch"
                    value={booking.branch}
                    onChange={updateBooking}
                    required
                    className={inputClass}
                  >
                    <option value="">Choose a branch</option>

                    {branches.map((b, index) => (
                      <option key={b.id || index} value={b.name}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Booking Date *</label>

                  <input
                    type="date"
                    name="booking_date"
                    value={booking.booking_date}
                    onChange={updateBooking}
                    min={minBookingDate}
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Booking Time *</label>

                  <input
                    type="time"
                    name="booking_time"
                    value={booking.booking_time}
                    onChange={updateBooking}
                    required
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Number of Guests *</label>

                  <select
                    name="guest_count"
                    value={booking.guest_count}
                    onChange={updateBooking}
                    required
                    className={inputClass}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20].map(count => (
                      <option key={count} value={count}>
                        {count} {count === 1 ? 'Guest' : 'Guests'}
                      </option>
                    ))}
                  </select>
                </div>

              </div>

              <div>
                <label className={labelClass}>
                  Special Request (Optional)
                </label>

                <textarea
                  name="special_request"
                  value={booking.special_request}
                  onChange={updateBooking}
                  rows={3}
                  maxLength={1000}
                  placeholder="Any special requirements..."
                  className={`${inputClass} resize-none`}
                />
              </div>

              {bookingMessage && (
                <div className="rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
                  ✓ {bookingMessage}
                </div>
              )}

              {bookingError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
                  {bookingError}
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">

                <button
                  type="button"
                  onClick={closeBooking}
                  disabled={bookingLoading}
                  className="w-full rounded-xl border border-amber-400/40 px-6 py-3.5 font-semibold text-amber-300 transition hover:bg-amber-400/10 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={bookingLoading}
                  className="contact-btn w-full rounded-xl bg-gradient-to-r from-yellow-500 to-amber-300 px-6 py-3.5 font-extrabold text-[#07172b] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {bookingLoading ? 'Submitting...' : 'Confirm Booking →'}
                </button>

              </div>

            </form>
          </div>
        </div>
      )}

      {rate && (
        <FeedbackModal onClose={() => setRate(false)} />
      )}

    </>
  )
}
