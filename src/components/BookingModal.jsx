
import { useState } from 'react'
import { branches } from '../data/data'
import { api } from '../utils/api'

export default function BookingModal({ open, onClose }) {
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

  if (!open) return null

  const closeBooking = () => {
    if (bookingLoading) return
    onClose()
  }

  const updateBooking = (e) => {
    const { name, value } = e.target

    setBooking((prev) => ({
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

    if (!booking.branch || !booking.booking_date || !booking.booking_time) {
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
      setBookingError(error.message || 'Booking failed. Please try again.')
    } finally {
      setBookingLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeBooking()
      }}
    >
      <div className="relative my-6 w-full max-w-2xl overflow-hidden rounded-2xl border border-gold-500/50 bg-[#0b1b32] shadow-2xl">

        <div className="flex items-center justify-between border-b border-gold-500/30 bg-gradient-to-r from-[#10284b] to-[#061329] px-6 py-5">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-gold-400">
              ROYAL SPICE
            </p>

            <h2 className="mt-1 text-2xl font-bold text-white">
              Book Your Table
            </h2>

            <p className="mt-1 text-sm text-white/60">
              Reserve your royal dining experience.
            </p>
          </div>

          <button
            type="button"
            onClick={closeBooking}
            disabled={bookingLoading}
            aria-label="Close booking form"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gold-500/40 text-2xl text-gold-400 transition hover:bg-gold-500 hover:text-navy-900 disabled:opacity-50"
          >
            ×
          </button>
        </div>

        <form onSubmit={submitBooking} className="space-y-5 p-6">
          <div className="grid gap-5 sm:grid-cols-2">

            <div>
              <label className="mb-2 block text-sm font-semibold text-gold-300">
                Customer Name *
              </label>
              <input
                type="text"
                name="customer_name"
                value={booking.customer_name}
                onChange={updateBooking}
                placeholder="Enter your name"
                required
                maxLength={100}
                className="w-full rounded-lg border border-gold-500/30 bg-[#142b45] px-4 py-3 text-white outline-none placeholder:text-white/40 focus:border-gold-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gold-300">
                Phone Number *
              </label>
              <input
                type="tel"
                name="customer_phone"
                value={booking.customer_phone}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '').slice(0, 10)
                  setBooking((prev) => ({
                    ...prev,
                    customer_phone: value
                  }))
                }}
                placeholder="10-digit mobile number"
                required
                maxLength={10}
                className="w-full rounded-lg border border-gold-500/30 bg-[#142b45] px-4 py-3 text-white outline-none placeholder:text-white/40 focus:border-gold-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gold-300">
                Select Branch *
              </label>
              <select
                name="branch"
                value={booking.branch}
                onChange={updateBooking}
                required
                className="w-full rounded-lg border border-gold-500/30 bg-[#142b45] px-4 py-3 text-white outline-none focus:border-gold-400"
              >
                <option value="">Choose a branch</option>
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gold-300">
                Booking Date *
              </label>
              <input
                type="date"
                name="booking_date"
                value={booking.booking_date}
                onChange={updateBooking}
                min={minBookingDate}
                required
                className="w-full rounded-lg border border-gold-500/30 bg-[#142b45] px-4 py-3 text-white outline-none focus:border-gold-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gold-300">
                Booking Time *
              </label>
              <input
                type="time"
                name="booking_time"
                value={booking.booking_time}
                onChange={updateBooking}
                required
                className="w-full rounded-lg border border-gold-500/30 bg-[#142b45] px-4 py-3 text-white outline-none focus:border-gold-400"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gold-300">
                Number of Guests *
              </label>
              <select
                name="guest_count"
                value={booking.guest_count}
                onChange={updateBooking}
                required
                className="w-full rounded-lg border border-gold-500/30 bg-[#142b45] px-4 py-3 text-white outline-none focus:border-gold-400"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20].map((count) => (
                  <option key={count} value={count}>
                    {count} {count === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gold-300">
              Special Request (Optional)
            </label>
            <textarea
              name="special_request"
              value={booking.special_request}
              onChange={updateBooking}
              rows={3}
              maxLength={1000}
              placeholder="Any special requirements..."
              className="w-full resize-none rounded-lg border border-gold-500/30 bg-[#142b45] px-4 py-3 text-white outline-none placeholder:text-white/40 focus:border-gold-400"
            />
          </div>

          {bookingMessage && (
            <div className="rounded-lg border border-green-500/40 bg-green-500/10 p-3 text-sm text-green-300">
              {bookingMessage}
            </div>
          )}

          {bookingError && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
              {bookingError}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
            <button
              type="button"
              onClick={closeBooking}
              disabled={bookingLoading}
              className="w-full rounded-full border border-gold-500/50 px-6 py-3 font-semibold text-gold-300 transition hover:bg-gold-500/10 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={bookingLoading}
              className="w-full rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-6 py-3 font-bold text-[#061329] transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {bookingLoading ? 'Submitting...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
