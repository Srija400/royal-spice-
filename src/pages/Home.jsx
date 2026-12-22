import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  IMG,
  menu,
  branches,
  testimonials,
  slides
} from '../data/data'
import { useCart } from '../context/CartContext'
import { api } from '../utils/api'

const VIDEO_SRC = '/videos/vd.mp4'

/* ================= SCROLL REVEAL (same file la irukku) ================= */

const REVEAL_CSS = `
.reveal {
  opacity: 0;
  transition: opacity 0.9s ease, transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: opacity, transform;
}
.reveal-up    { transform: translateY(50px); }
.reveal-down  { transform: translateY(-50px); }
.reveal-left  { transform: translateX(-70px); }
.reveal-right { transform: translateX(70px); }
.reveal-zoom  { transform: scale(0.88); }

.reveal-show {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .reveal {
    opacity: 1 !important;
    transform: none !important;
    transition: none !important;
  }
}
`

const Reveal = ({ children, variant = 'up', delay = 0, className = '' }) => {
  const ref = useRef(null)
  const [show, setShow] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (!('IntersectionObserver' in window)) {
      setShow(true)
      return
    }

    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShow(true)
          io.disconnect() // oru thadava mattum animate aagum
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
    )

    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className={`reveal reveal-${variant} ${show ? 'reveal-show' : ''} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  )
}

const Title = ({ t, s, light }) => (
  <Reveal>
    <div className="mb-12 text-center">
      <h2 className={`text-3xl font-bold md:text-4xl ${light ? 'text-navy-800' : 'gold-text'}`}>
        {t}
      </h2>
      <div className="mx-auto mt-3 h-[2px] w-24 bg-gold-500" />
      <p className="mx-auto mt-4 max-w-xl text-white/65">{s}</p>
    </div>
  </Reveal>
)

export default function Home() {
  const { add } = useCart()

  const location = useLocation()
  const navigate = useNavigate()

  const [s, setS] = useState(0)
  const [t, setT] = useState(0)
  const [muted, setMuted] = useState(true)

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

  const vid = useRef(null)

  const today = new Date()

  const minBookingDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-')

  useEffect(() => {
    const i = setInterval(() => {
      setS((x) => (x + 1) % slides.length)
    }, 5500)

    return () => clearInterval(i)
  }, [])

  useEffect(() => {
    if (!testimonials.length) return

    const i = setInterval(() => {
      setT((x) => (x + 1) % testimonials.length)
    }, 5000)

    return () => clearInterval(i)
  }, [])

  const toggleSound = () => {
    const video = vid.current
    if (!video) return

    video.muted = !video.muted
    setMuted(video.muted)
  }

  const openBooking = () => {
    setBookingMessage('')
    setBookingError('')
    setShowBooking(true)
  }

  // Open the existing booking modal when navigating from Contact Us
  useEffect(() => {
    if (location.state?.openBooking) {
      openBooking()

      // Clear navigation state so the modal does not reopen on refresh
      navigate(location.pathname, {
        replace: true,
        state: null
      })
    }
  }, [location.state, location.pathname, navigate])

  const closeBooking = () => {
    if (bookingLoading) return
    setShowBooking(false)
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

  const sl = slides[s]

  return (
    <>
      <style>{REVEAL_CSS}</style>

      {/* ================= HERO VIDEO ================= */}

      <section className="relative flex min-h-screen items-center justify-center overflow-hidden bg-navy-900">

        <img
          src={sl.img}
          alt="Royal Spice featured food"
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
        />

        <video
          ref={vid}
          poster={sl.img}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        >
          <source src={VIDEO_SRC} type="video/mp4" />
        </video>

        <div className="absolute inset-0 bg-[#061329]/65" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#061329]/70 via-transparent to-[#061329]/90" />

        <div className="relative z-10 mx-auto grid min-h-screen w-full max-w-6xl place-items-center px-5 pb-10 pt-40 text-center">
          <div key={s} className="max-w-5xl">

            <p className="animate-fadeUp text-xs font-bold tracking-[0.5em] text-gold-400 md:text-sm">
              WELCOME TO ROYAL SPICE
            </p>

            <h1
              className="animate-fadeUp mx-auto mt-6 font-display text-4xl font-extrabold leading-tight text-white md:text-6xl lg:text-7xl"
              style={{ animationDelay: '.2s' }}
            >
              {sl.h}
            </h1>

            <div className="mx-auto mt-6 h-[2px] w-28 bg-gold-500" />

            <p
              className="animate-fadeUp mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/85 md:text-lg"
              style={{ animationDelay: '.4s' }}
            >
              {sl.p}
            </p>

            <div
              className="animate-fadeUp mt-9 flex flex-wrap justify-center gap-4"
              style={{ animationDelay: '.6s' }}
            >
              <Link to={sl.to} className="btn-gold">
                {sl.cta}
              </Link>

              <button
                type="button"
                onClick={openBooking}
                className="btn-outline"
              >
                Book a Table
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={() => setS((s - 1 + slides.length) % slides.length)}
          aria-label="Previous slide"
          className="absolute left-4 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-gold-500/60 bg-navy-900/50 text-xl text-gold-400 transition hover:bg-gold-500 hover:text-navy-900 md:grid"
        >
          ‹
        </button>

        <button
          onClick={() => setS((s + 1) % slides.length)}
          aria-label="Next slide"
          className="absolute right-4 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-gold-500/60 bg-navy-900/50 text-xl text-gold-400 transition hover:bg-gold-500 hover:text-navy-900 md:grid"
        >
          ›
        </button>

        <div className="absolute bottom-8 left-0 right-0 z-20 flex justify-center gap-2">
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => setS(i)}
              aria-label={`Slide ${i + 1}`}
              className={`h-2.5 rounded-full transition-all duration-500 ${
                i === s ? 'w-10 bg-gold-500' : 'w-2.5 bg-white/50'
              }`}
            />
          ))}
        </div>

        <button
          onClick={toggleSound}
          aria-label={muted ? 'Enable sound' : 'Mute sound'}
          className="absolute bottom-7 right-5 z-30 rounded-full border border-gold-500/60 bg-navy-900/80 px-5 py-3 text-sm font-semibold text-gold-400 backdrop-blur-md transition hover:bg-gold-500 hover:text-navy-900 md:right-10"
        >
          {muted ? '🔇 Sound Off' : '🔊 Sound On'}
        </button>
      </section>

      {/* ================= STATS ================= */}

      <section className="overflow-hidden bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600 text-navy-900">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 text-center md:grid-cols-4">
          {[
            ['25+', 'Years of Taste'],
            ['4', 'Branches'],
            ['50,000+', 'Happy Guests'],
            ['100+', 'Dishes on Menu']
          ].map(([n, l], i) => (
            <Reveal key={l} variant="zoom" delay={i * 120}>
              <p className="font-display text-3xl font-extrabold">{n}</p>
              <p className="text-sm font-medium">{l}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ================= ABOUT US ================= */}

      <section
        id="about"
        className="scroll-mt-24 overflow-hidden bg-gradient-to-br from-navy-900 via-[#10264a] to-navy-900 px-5 py-24 text-center"
      >
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap');`}</style>

        <Reveal variant="down">
          <p className="text-5xl text-gold-400" style={{ fontFamily: "'Great Vibes', cursive" }}>
            Know
          </p>
          <h2 className="gold-text font-display text-4xl font-extrabold md:text-5xl">
            ABOUT US
          </h2>
          <div className="mx-auto mt-4 h-[2px] w-24 bg-gold-500" />
        </Reveal>

        <div className="mx-auto mt-10 max-w-3xl space-y-5 text-base leading-8 text-gold-300 md:text-lg">
          <Reveal delay={0}>
            <p>
              Royal Spice is a family restaurant known for slow-cooked dum biryani.
              Our masalas are ground fresh every day, the rice is chosen with care,
              and each pot is sealed and left to rest the traditional way.
            </p>
          </Reveal>

          <Reveal delay={150}>
            <p>
              Today we serve guests at {branches.length} branches:{' '}
              {branches.map((b) => b.name).join(', ')}. The same family recipe is
              followed in every kitchen.
            </p>
          </Reveal>

          <Reveal delay={300}>
            <p>
              Dine with us, order online, or let us cook for your wedding, birthday
              or office function.
            </p>
          </Reveal>
        </div>

        <Reveal variant="zoom" delay={200}>
          <h3 className="mt-12 text-lg font-bold tracking-widest text-gold-400 md:text-xl">
            COOKED SLOW, SERVED WITH PRIDE
          </h3>
        </Reveal>
      </section>

      {/* ================= SIGNATURE DISHES ================= */}

      <section id="signature" className="sec-light scroll-mt-24 overflow-hidden py-24">
        <div className="mx-auto max-w-7xl px-5">
          <Title
            t="Our Signature Dishes"
            s="Recipes perfected over 25 years, loved by generations."
          />

          <div className="grid gap-8 md:grid-cols-3">
            {menu.filter((m) => m.sig).map((d, i) => (
              <Reveal key={d.id} variant="up" delay={i * 150} className="h-full">
                <div className="card group h-full overflow-hidden transition duration-500 hover:-translate-y-2">
                  <div className="overflow-hidden">
                    <img
                      src={d.img}
                      alt={d.name}
                      loading="lazy"
                      className="h-60 w-full object-cover transition duration-700 group-hover:scale-110"
                    />
                  </div>

                  <div className="p-6">
                    <h3 className="text-xl font-bold text-gold-400">{d.name}</h3>
                    <p className="mt-2 text-sm text-white/65">{d.desc}</p>

                    <div className="mt-5 flex items-center justify-between">
                      <span className="text-lg font-semibold text-gold-400">
                        ₹{d.price}
                      </span>

                      <button
                        onClick={() => add(d)}
                        className="btn-outline !px-5 !py-2 text-sm"
                      >
                        Add to Cart
                      </button>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ================= SPECIAL OFFERS ================= */}

      <section
        id="offers"
        className="relative scroll-mt-24 overflow-hidden bg-gradient-to-br from-[#061329] via-[#10284b] to-[#061329] py-24"
      >
        <div className="pointer-events-none absolute -left-32 top-20 h-72 w-72 rounded-full bg-yellow-500/10 blur-[100px]" />
        <div className="pointer-events-none absolute -right-32 bottom-10 h-72 w-72 rounded-full bg-blue-400/10 blur-[100px]" />

        <div className="relative z-10 mx-auto max-w-7xl px-5">

          <Title
            t="Special Offers"
            s="Amazing food, royal deals and unforgettable moments."
          />

          <div className="grid gap-8 md:grid-cols-3">

            <Reveal variant="left" delay={0} className="h-full">
              <div className="group relative h-full overflow-hidden rounded-2xl border border-gold-500/40 bg-[#0b1b32] shadow-xl transition-all duration-500 hover:-translate-y-4 hover:border-gold-400 hover:shadow-2xl hover:shadow-yellow-500/20">

                <div className="absolute right-4 top-4 z-20 rotate-6 rounded-full bg-red-600 px-4 py-2 text-sm font-extrabold text-white shadow-lg transition-transform duration-500 group-hover:rotate-0 group-hover:scale-110">
                  20% OFF
                </div>

                <div className="relative h-56 overflow-hidden">
                  <img
                    src="/images/veg-pizza.jpg"
                    alt="Delicious restaurant food offer"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-125"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1b32] via-transparent to-transparent" />
                </div>

                <div className="relative p-7 text-center">
                  <p className="mb-2 text-xs font-bold tracking-[0.3em] text-gold-400">
                    FIRST ORDER SPECIAL
                  </p>

                  <h3 className="gold-text text-3xl font-extrabold">20% OFF</h3>

                  <p className="mt-3 text-white/75">
                    Enjoy your favourite dishes with an exclusive discount on your first online order.
                  </p>

                  <div className="mx-auto mt-5 w-fit rounded-lg border border-dashed border-gold-400/70 bg-gold-500/10 px-5 py-3">
                    <p className="text-xs text-white/60">USE PROMO CODE</p>
                    <p className="font-extrabold tracking-widest text-gold-300">
                      ROYAL20
                    </p>
                  </div>

                  <Link
                    to="/order"
                    className="mt-6 inline-block rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-7 py-3 font-bold text-navy-900 transition duration-300 hover:scale-105 hover:shadow-lg hover:shadow-yellow-500/30"
                  >
                    Order Now →
                  </Link>
                </div>
              </div>
            </Reveal>

            <Reveal variant="up" delay={200} className="h-full">
              <div className="group relative h-full overflow-hidden rounded-2xl border border-gold-500/40 bg-[#0b1b32] shadow-xl transition-all duration-500 hover:-translate-y-4 hover:border-gold-400 hover:shadow-2xl hover:shadow-yellow-500/20">

                <div className="absolute right-4 top-4 z-20 rounded-full bg-gold-500 px-4 py-2 text-sm font-extrabold text-navy-900 shadow-lg transition-transform duration-500 group-hover:scale-110">
                  BEST COMBO
                </div>

                <div className="relative h-56 overflow-hidden">
                  <img
                    src="/images/Dum.jpg"
                    alt="Indian biryani combo meal"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-125"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1b32] via-transparent to-transparent" />
                </div>

                <div className="p-7 text-center">
                  <p className="mb-2 text-xs font-bold tracking-[0.3em] text-gold-400">
                    ROYAL COMBO
                  </p>

                  <h3 className="gold-text text-3xl font-extrabold">₹499 FEAST</h3>

                  <p className="mt-3 text-white/75">
                    Enjoy a delicious biryani, tasty starter and a special dessert for two.
                  </p>

                  <div className="mt-5 flex justify-center gap-3 text-sm text-gold-300">
                    <span>🍗 Biryani</span>
                    <span>•</span>
                    <span>🥘 Starter</span>
                    <span>•</span>
                    <span>🍨 Dessert</span>
                  </div>

                  <Link
                    to="/order"
                    className="mt-6 inline-block rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-7 py-3 font-bold text-navy-900 transition duration-300 hover:scale-105 hover:shadow-lg hover:shadow-yellow-500/30"
                  >
                    Get This Combo →
                  </Link>
                </div>
              </div>
            </Reveal>

            <Reveal variant="right" delay={400} className="h-full">
              <div className="group relative h-full overflow-hidden rounded-2xl border border-gold-500/40 bg-[#0b1b32] shadow-xl transition-all duration-500 hover:-translate-y-4 hover:border-gold-400 hover:shadow-2xl hover:shadow-yellow-500/20">

                <div className="absolute right-4 top-4 z-20 rounded-full bg-emerald-600 px-4 py-2 text-sm font-extrabold text-white shadow-lg transition-transform duration-500 group-hover:scale-110">
                  SPECIAL DEAL
                </div>

                <div className="relative h-56 overflow-hidden">
                  <img
                    src="/images/veg-meals.jpg"
                    alt="Restaurant catering and food spread"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-125"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b1b32] via-transparent to-transparent" />
                </div>

                <div className="p-7 text-center">
                  <p className="mb-2 text-xs font-bold tracking-[0.3em] text-gold-400">
                    GRAND CELEBRATIONS
                  </p>

                  <h3 className="gold-text text-3xl font-extrabold">FREE TASTING</h3>

                  <p className="mt-3 text-white/75">
                    Planning a wedding or celebration? Enjoy a complimentary tasting for eligible bulk orders.
                  </p>

                  <div className="mt-5 rounded-lg border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-sm font-semibold text-gold-300">
                    For bulk orders above 200 guests
                  </div>

                  <Link
                    to="/bulk-orders"
                    className="mt-6 inline-block rounded-full bg-gradient-to-r from-yellow-500 to-amber-300 px-7 py-3 font-bold text-navy-900 transition duration-300 hover:scale-105 hover:shadow-lg hover:shadow-yellow-500/30"
                  >
                    Explore Bulk Orders →
                  </Link>
                </div>
              </div>
            </Reveal>

          </div>

          <Reveal variant="zoom" delay={200}>
            <div className="mt-14 animate-pulse text-center">
              <p className="text-sm font-semibold tracking-widest text-gold-300 md:text-base">
                ✨ GOOD FOOD • GREAT DEALS • ROYAL EXPERIENCE ✨
              </p>
            </div>
          </Reveal>

        </div>
      </section>

      {/* ================= OUR STORY ================= */}

      <section id="story" className="scroll-mt-24 overflow-hidden bg-navy-900 py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 lg:grid-cols-2">

          <Reveal variant="left">
            <div>
              <p className="mb-4 text-sm font-bold tracking-[0.3em] text-gold-400">
                OUR STORY
              </p>

              <h2 className="gold-text text-3xl font-bold md:text-5xl">
                Cooked slow. Served with pride.
              </h2>

              <div className="mt-4 h-[2px] w-24 bg-gold-500" />

              <p className="mt-6 max-w-xl leading-relaxed text-white/75">
                Every pot of biryani at Royal Spice starts before sunrise.
                Fresh masalas are ground by hand, rice is chosen grain by
                grain, and the dum is sealed and left to rest, the way our
                family has done it for 25 years.
              </p>

              <ul className="mt-6 space-y-3 text-white/85">
                <li className="flex gap-3">
                  <span className="text-gold-400">✓</span>
                  Hand-ground spices, made fresh every day
                </li>

                <li className="flex gap-3">
                  <span className="text-gold-400">✓</span>
                  Slow dum cooking in sealed handi pots
                </li>

                <li className="flex gap-3">
                  <span className="text-gold-400">✓</span>
                  Same family recipe at all 4 branches
                </li>
              </ul>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link to="/order" className="btn-gold">
                  Order Online
                </Link>

                <a href="#branches" className="btn-outline">
                  Find a Branch
                </a>
              </div>
            </div>
          </Reveal>

          <Reveal variant="right" delay={150}>
            <div className="group relative">
              <div className="absolute -inset-3 rounded-3xl border border-gold-500/40 transition duration-500 group-hover:border-gold-400" />

              <div className="relative overflow-hidden rounded-2xl border-2 border-gold-500/60 shadow-2xl shadow-black/50">
                <img
                  src="/images/story.jpg"
                  alt="Royal Spice restaurant story"
                  className="h-[350px] w-full rounded-2xl object-cover transition duration-700 group-hover:scale-110 md:h-[480px]"
                  loading="lazy"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-transparent to-transparent" />

                <div className="absolute bottom-7 left-7">
                  <p className="font-display text-3xl font-bold text-gold-300">
                    Royal Taste
                  </p>

                  <p className="mt-2 text-sm tracking-widest text-white/80">
                    A tradition of delicious food.
                  </p>

                  <div className="mt-3 h-1 w-16 rounded-full bg-gold-500" />
                </div>
              </div>
            </div>
          </Reveal>

        </div>
      </section>

      {/* ================= BRANCHES ================= */}

      <section id="branches" className="sec-light scroll-mt-24 py-24 relative overflow-hidden">

        <div className="absolute top-10 left-0 w-72 h-72 bg-gold-500/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 right-0 w-72 h-72 bg-blue-500/10 rounded-full blur-3xl"></div>

        <div className="mx-auto max-w-7xl px-5 relative z-10">

          <Title
            t="Our Branches"
            s="Experience Royal Spice hospitality at every destination."
          />

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4 mt-14">

            {branches.map((b, index) => (
              <Reveal key={b.name} variant="up" delay={index * 130} className="h-full">
                <div className="group relative h-full overflow-hidden rounded-2xl border border-gold-500/30 bg-[#101c2c] p-7 shadow-xl transition-all duration-500 hover:-translate-y-3 hover:border-gold-400 hover:shadow-[0_15px_40px_rgba(212,175,55,0.18)]">

                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-gold-400 to-transparent" />

                  <span className="absolute top-3 right-5 text-6xl font-black text-white/[0.04]">
                    0{index + 1}
                  </span>

                  <div className="w-14 h-14 rounded-xl flex items-center justify-center bg-gradient-to-br from-gold-300 to-yellow-600 text-[#101c2c] shadow-lg shadow-gold-500/20 transition duration-500 group-hover:rotate-12 group-hover:scale-110">

                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="27"
                      height="27"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/>
                      <circle cx="12" cy="10" r="2.5"/>
                    </svg>

                  </div>

                  <h3 className="mt-6 text-xl font-bold text-gold-400 group-hover:text-yellow-300 transition">
                    {b.name}
                  </h3>

                  <div className="w-12 h-0.5 bg-gold-500 mt-3 group-hover:w-20 transition-all duration-500"></div>

                  <div className="flex items-start gap-3 mt-6">
                    <svg className="w-5 h-5 text-gold-400 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M12 21s8-7 8-13a8 8 0 0 0-16 0c0 6 8 13 8 13Z"/>
                      <circle cx="12" cy="8" r="2.5"/>
                    </svg>

                    <p className="text-sm leading-6 text-white/65">
                      {b.addr}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 mt-5">
                    <svg className="w-5 h-5 text-gold-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.79a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.89.34 1.83.58 2.79.7A2 2 0 0 1 22 16.92Z"/>
                    </svg>

                    <a href={`tel:${b.phone}`} className="text-sm font-medium text-white/80 hover:text-gold-400 transition">
                      {b.phone}
                    </a>
                  </div>

                  <div className="flex items-center gap-3 mt-5">
                    <svg className="w-5 h-5 text-gold-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="12" cy="12" r="10"/>
                      <path d="M12 6v6l4 2"/>
                    </svg>

                    <p className="text-sm text-gold-300 font-medium">
                      {b.time}
                    </p>
                  </div>

                  <div className="absolute bottom-0 right-0 w-20 h-20 rounded-tl-full bg-gold-500/5 group-hover:bg-gold-500/10 transition"></div>

                </div>
              </Reveal>
            ))}

          </div>
        </div>
      </section>

      {/* ================= ROYAL TESTIMONIALS ================= */}

      <section
        id="testimonials"
        className="relative scroll-mt-24 overflow-hidden bg-gradient-to-br from-navy-900 via-[#10264a] to-navy-900 px-5 py-24"
      >
        <div className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-gold-500/10 blur-[100px]" />

        <div className="mx-auto max-w-7xl">

          <div className="grid items-center gap-12 lg:grid-cols-5">

            <Reveal variant="left" className="relative z-10 lg:col-span-3">

              <div className="mb-10 text-left">
                <p className="mb-3 text-xs font-bold tracking-[0.4em] text-gold-400">
                  CUSTOMER EXPERIENCES
                </p>

                <h2 className="font-display text-3xl font-extrabold text-white md:text-5xl">
                  What Our Guests Say
                </h2>

                <div className="mt-4 h-[2px] w-24 bg-gold-500" />

                <p className="mt-4 max-w-lg text-white/60">
                  Every visit creates a beautiful memory. Discover the Royal Spice experience.
                </p>
              </div>

              <div className="relative">

                <div
                  key={t}
                  className="animate-fadeUp relative overflow-hidden rounded-3xl border border-gold-500/40 bg-gradient-to-br from-[#142b4d] via-[#0c1e38] to-[#07152a] px-7 py-10 text-left shadow-2xl shadow-black/40 md:px-10"
                >

                  <p className="mb-5 text-3xl tracking-widest text-gold-400">
                    {'★'.repeat(testimonials[t].stars)}
                    {'☆'.repeat(5 - testimonials[t].stars)}
                  </p>

                  <p className="font-display text-lg italic leading-relaxed text-white/90 md:text-xl">
                    “{testimonials[t].text}”
                  </p>

                  <div className="my-7 h-px w-full bg-gradient-to-r from-gold-500/60 to-transparent" />

                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-gold-400 bg-gradient-to-br from-gold-400 to-yellow-700 text-xl font-bold text-navy-900">
                      {testimonials[t].name?.charAt(0)?.toUpperCase()}
                    </div>

                    <div>
                      <h3 className="font-bold text-gold-300">
                        {testimonials[t].name}
                      </h3>

                      <p className="mt-1 text-xs tracking-widest text-white/45">
                        VALUED CUSTOMER
                      </p>
                    </div>
                  </div>

                </div>

                <div className="mt-7 flex items-center justify-between">

                  <div className="flex gap-2">
                    {testimonials.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setT(i)}
                        aria-label={`Go to testimonial ${i + 1}`}
                        className={`h-2.5 rounded-full transition-all duration-500 ${
                          i === t
                            ? 'w-10 bg-gold-400'
                            : 'w-2.5 bg-white/30 hover:bg-gold-400'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() =>
                        setT((prev) =>
                          (prev - 1 + testimonials.length) % testimonials.length
                        )
                      }
                      aria-label="Previous testimonial"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-gold-500/50 text-2xl text-gold-400 transition hover:bg-gold-500 hover:text-navy-900"
                    >
                      ‹
                    </button>

                    <button
                      onClick={() =>
                        setT((prev) => (prev + 1) % testimonials.length)
                      }
                      aria-label="Next testimonial"
                      className="flex h-11 w-11 items-center justify-center rounded-full border border-gold-500/50 text-2xl text-gold-400 transition hover:bg-gold-500 hover:text-navy-900"
                    >
                      ›
                    </button>
                  </div>

                </div>
              </div>
            </Reveal>

            <Reveal
              variant="right"
              delay={150}
              className="relative flex min-h-[420px] items-center justify-center lg:col-span-2"
            >

              <div className="absolute h-72 w-72 rounded-full bg-gold-500/20 blur-[90px]" />

              <div className="absolute h-[340px] w-[270px] rounded-[50%] border border-gold-500/30 shadow-[0_0_60px_rgba(212,175,55,0.12)]" />

              <div className="relative z-10 w-full max-w-[360px] transition duration-700 hover:scale-105">

                <img
                  src="/images/guest-reviews.jpg"
                  alt="Golden Indian traditional royal decorative statue"
                  className="mx-auto max-h-[420px] w-full rounded-2xl object-contain drop-shadow-[0_15px_35px_rgba(212,175,55,0.35)]"
                  loading="lazy"
                />

                <div className="mt-5 text-center">
                  <p className="font-display text-2xl font-bold tracking-widest text-gold-400">
                    ROYAL HOSPITALITY
                  </p>

                  <p className="mt-2 text-sm tracking-wider text-white/50">
                    Tradition • Taste • Excellence
                  </p>
                </div>

              </div>
            </Reveal>

          </div>
        </div>
      </section>

      {/* ================= TABLE BOOKING MODAL ================= */}

      {showBooking && (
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
      )}

    </>
  )
}