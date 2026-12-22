
import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  ArrowUp,
  Send,
  Utensils,
  Truck,
  ShieldCheck,
  CreditCard,
  CheckCircle2
} from 'lucide-react'

import { branches } from '../data/data'
import { get, set } from '../utils/store'

// Social Media
const socials = [
  { name: 'Facebook', url: 'https://facebook.com', icon: 'f' },
  { name: 'Instagram', url: 'https://instagram.com', icon: '◎' },
  { name: 'YouTube', url: 'https://youtube.com', icon: '▶' },
  { name: 'Twitter', url: 'https://x.com', icon: '𝕏' }
]

// Footer Heading
const H = ({ children }) => (
  <h4 className="mb-5 font-display text-lg font-bold text-gold-400">
    {children}
    <span className="mt-2 block h-[2px] w-12 rounded-full bg-gold-500" />
  </h4>
)

// Footer Links
const L = ({ to, children }) => (
  <li>
    <Link
      to={to}
      className="inline-block text-white/65 transition-all duration-300 hover:translate-x-1 hover:text-gold-400"
    >
      {children}
    </Link>
  </li>
)

export default function Footer() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)

  const subscribe = (e) => {
    e.preventDefault()

    const subscribers = get('subscribers', [])

    if (subscribers.includes(email)) {
      setDone(true)
      return
    }

    set('subscribers', [...subscribers, email])
    setDone(true)
    setEmail('')
  }

  return (
    <footer className="relative overflow-hidden border-t-2 border-gold-500 bg-navy-900">

      {/* BACKGROUND DECORATION */}
      <div className="pointer-events-none absolute -left-32 top-20 h-72 w-72 rounded-full bg-gold-500/5 blur-3xl" />

      <div className="pointer-events-none absolute -right-32 bottom-20 h-72 w-72 rounded-full bg-blue-500/10 blur-3xl" />


      {/* NEWSLETTER */}
      <div className="relative border-b border-gold-500/20 bg-gradient-to-r from-navy-800 via-navy-700 to-navy-800">

        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-5 py-10 md:flex-row">

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[3px] text-gold-400">
              Stay Connected
            </p>

            <h3 className="gold-text text-2xl font-bold md:text-3xl">
              Get Offers in Your Inbox
            </h3>

            <p className="mt-2 text-sm text-white/65">
              New dishes, festival menus and exclusive coupons. No spam.
            </p>
          </div>

          {done ? (
            <div className="flex items-center gap-2 rounded-xl border border-gold-500/30 bg-gold-500/10 px-5 py-4 text-gold-400">
              <CheckCircle2 size={20} />
              <span className="font-medium">
                You are subscribed. Thank you!
              </span>
            </div>
          ) : (
            <form
              onSubmit={subscribe}
              className="flex w-full max-w-md gap-2"
            >
              <input
                required
                type="email"
                placeholder="Your email address"
                className="input min-w-0 flex-1"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <button className="btn-gold flex items-center gap-2 !px-5 !py-2 text-sm">
                <Send size={16} />
                Subscribe
              </button>
            </form>
          )}

        </div>
      </div>


      {/* MAIN FOOTER */}
      <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:grid-cols-2 lg:grid-cols-5">


        {/* BRAND SECTION */}
        <div>

          <div className="flex items-center gap-3">

            <span className="grid h-14 w-14 place-items-center rounded-full border-2 border-gold-500 bg-gold-500/10 font-display text-2xl font-bold text-gold-400">
              RS
            </span>

            <span className="gold-text font-display text-2xl font-bold">
              Royal Spice
            </span>

          </div>

          <p className="mt-5 text-sm leading-7 text-white/60">
            Authentic South Indian flavours served with royal hospitality
            since 1998. From family dinners to grand weddings, we cook
            every meal with love.
          </p>


          {/* SOCIAL MEDIA */}
          <div className="mt-6 flex gap-3">

            {socials.map(({ name, url, icon }) => (
              <a
                key={name}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                className="grid h-10 w-10 place-items-center rounded-full border border-gold-500/40 text-gold-400 transition duration-300 hover:-translate-y-1 hover:bg-gold-500 hover:text-navy-900 hover:shadow-lg hover:shadow-gold-500/20"
              >
                <span className="text-lg font-bold">
                  {icon}
                </span>
              </a>
            ))}

          </div>

        </div>


        {/* QUICK LINKS */}
        <div>

          <H>Quick Links</H>

          <ul className="space-y-4">
            <L to="/">Home</L>
            <L to="/order">Online Order</L>
            <L to="/fast-food">Fast Food</L>
            <L to="/bulk-orders">Bulk Orders</L>
            <L to="/contact">Contact Us</L>
            <L to="/login">Login / Register</L>
          </ul>

        </div>


        {/* OUR MENU */}
        <div>

          <H>Our Menu</H>

          <ul className="space-y-4">
            <L to="/order?cat=Main Course">Main Course</L>
            <L to="/order?cat=Tiffin">Tiffin</L>
            <L to="/fast-food">Fast Food</L>
            <L to="/order?cat=Desserts">Desserts</L>
            <L to="/#offers">Special Offers</L>
            <L to="/#signature">Signature Dishes</L>
          </ul>

        </div>


        {/* BRANCHES */}
        <div>

          <H>Our Branches</H>

          <ul className="space-y-5">

            {branches.map((b) => (
              <li key={b.name} className="group">

                <div className="flex items-start gap-2">

                  <MapPin
                    size={17}
                    className="mt-1 shrink-0 text-gold-400"
                  />

                  <div>

                    <p className="font-semibold text-white/85 transition group-hover:text-gold-400">
                      {b.name}
                    </p>

                    <a
                      href={`tel:${b.phone}`}
                      className="mt-1 block text-xs text-white/50 transition hover:text-gold-400"
                    >
                      {b.phone}
                    </a>

                  </div>

                </div>

              </li>
            ))}

          </ul>

        </div>


        {/* GET IN TOUCH */}
        <div>

          <H>Get in Touch</H>

          <ul className="space-y-5 text-sm text-white/65">

            <li className="flex items-start gap-3">
              <MapPin size={18} className="mt-1 shrink-0 text-gold-400" />

              <span>
                12, Main Road, Anna Nagar, Madurai,
                Tamil Nadu 625020
              </span>
            </li>

            <li className="flex items-center gap-3">
              <Phone size={18} className="shrink-0 text-gold-400" />

              <a href="tel:+919876543210" className="hover:text-gold-400">
                +91 98765 43210
              </a>
            </li>

            <li className="flex items-center gap-3">
              <Mail size={18} className="shrink-0 text-gold-400" />

              <a
                href="mailto:hello@royalspice.com"
                className="break-all hover:text-gold-400"
              >
                hello@royalspice.com
              </a>
            </li>

            <li className="flex items-center gap-3">
              <Utensils size={18} className="shrink-0 text-gold-400" />

              <span>Bulk Orders: +91 98765 43299</span>
            </li>

          </ul>


          {/* ONLINE ORDERING */}
          <div className="mt-8">

            <p className="mb-4 text-sm font-bold text-gold-400">
              Order Online With
            </p>

            <div className="grid grid-cols-2 gap-3">

              {/* ZOMATO */}
              <a
                href="https://www.zomato.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 transition duration-300 hover:-translate-y-1 hover:bg-red-500 hover:shadow-lg hover:shadow-red-500/20"
              >

                <span className="text-xl font-black text-red-500 transition group-hover:text-white">
                  Z
                </span>

                <span className="text-sm font-bold text-white">
                  Zomato
                </span>

              </a>


              {/* SWIGGY */}
              <a
                href="https://www.swiggy.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-center gap-2 rounded-xl border border-orange-500/40 bg-orange-500/10 p-3 transition duration-300 hover:-translate-y-1 hover:bg-orange-500 hover:shadow-lg hover:shadow-orange-500/20"
              >

                <span className="text-xl font-black text-orange-400 transition group-hover:text-white">
                  S
                </span>

                <span className="text-sm font-bold text-white">
                  Swiggy
                </span>

              </a>

            </div>

            <p className="mt-3 text-center text-xs text-white/45">
              Also available on Zomato & Swiggy
            </p>

          </div>


          {/* OPENING HOURS */}
          <div className="mt-6 rounded-xl border border-gold-500/30 bg-navy-800 p-4">

            <p className="mb-3 flex items-center gap-2 font-semibold text-gold-400">
              <Clock size={17} />
              Opening Hours
            </p>

            <div className="space-y-2 text-xs text-white/65">

              <p className="flex justify-between gap-2">
                <span>Mon - Fri</span>
                <span>7 AM - 11 PM</span>
              </p>

              <p className="flex justify-between gap-2">
                <span>Sat - Sun</span>
                <span>7 AM - 11:30 PM</span>
              </p>

              <p className="flex justify-between gap-2">
                <span>Delivery</span>
                <span>Until 10:30 PM</span>
              </p>

            </div>

          </div>

        </div>

      </div>


      {/* TRUST SECTION */}
      <div className="relative border-y border-gold-500/20 bg-navy-800/70">

        <div className="mx-auto grid max-w-7xl gap-6 px-5 py-8 text-center sm:grid-cols-3">

          <div className="flex items-center justify-center gap-3">

            <ShieldCheck size={27} className="shrink-0 text-gold-400" />

            <div className="text-left">

              <p className="font-semibold text-gold-400">
                FSSAI Certified
              </p>

              <p className="text-xs text-white/55">
                Licence: 12345678901234
              </p>

            </div>

          </div>


          <div className="flex items-center justify-center gap-3">

            <CreditCard size={27} className="shrink-0 text-gold-400" />

            <div className="text-left">

              <p className="font-semibold text-gold-400">
                Secure Payments
              </p>

              <p className="text-xs text-white/55">
                UPI, Cards & Cash on Delivery
              </p>

            </div>

          </div>


          <div className="flex items-center justify-center gap-3">

            <Truck size={27} className="shrink-0 text-gold-400" />

            <div className="text-left">

              <p className="font-semibold text-gold-400">
                Free Delivery
              </p>

              <p className="text-xs text-white/55">
                Above ₹499 within 8 km
              </p>

            </div>

          </div>

        </div>

      </div>


      {/* BOTTOM FOOTER */}
      <div className="relative mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-5 py-7 text-center md:flex-row">

        <p className="text-xs text-white/45">
          © {new Date().getFullYear()} Royal Spice.
          All rights reserved.
        </p>


        <div className="flex flex-wrap justify-center gap-5 text-xs text-white/50">

          <Link to="/privacy" className="transition hover:text-gold-400">
            Privacy Policy
          </Link>

          <Link to="/terms" className="transition hover:text-gold-400">
            Terms of Service
          </Link>

          <Link to="/refund" className="transition hover:text-gold-400">
            Refund Policy
          </Link>

        </div>


        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="flex items-center gap-2 rounded-full border border-gold-500/40 px-5 py-2 text-xs font-semibold text-gold-400 transition duration-300 hover:bg-gold-500 hover:text-navy-900"
        >
          Back to Top
          <ArrowUp size={15} />
        </button>

      </div>

    </footer>
  )
}
