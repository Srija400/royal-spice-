
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { toast } from '../components/Toaster'
import PageHero from '../components/PageHero'
import { api } from '../utils/api'

const photoFor = (id) => `/images/bulk/${id}-1.jpg`

const events = [
  {
    id: 'birthday',
    event: 'Birthday',
    title: 'Birthday Party',
    icon: '🎂',
    image: '/images/birthday.jpg',
    tagline: 'Cake, food and fun for all ages',
    about: 'From a first birthday to a milestone celebration, we prepare and serve delicious food while you enjoy the day.',
    services: [
      'Custom cake and celebration menu',
      'Theme-based food counters',
      'Kids-friendly menu options',
      'Serving staff at your venue'
    ],
    fields: [
      'Birthday person name and age',
      'Cake flavour',
      'Cake weight (kg)',
      'Message on cake',
      'Theme'
    ]
  },
  {
    id: 'wedding',
    event: 'Wedding',
    title: 'Wedding Catering',
    icon: '💍',
    image: '/images/wedding.jpg',
    tagline: 'Traditional feasts for your big day',
    about: 'From banana-leaf meals to a grand buffet, we take care of your wedding food from welcome drinks to dessert.',
    services: [
      'Banana leaf or buffet service',
      'Breakfast, lunch and dinner menus',
      'Welcome drinks and live counters',
      'Experienced serving team'
    ],
    fields: [
      'Bride and groom names',
      'Meal time',
      'Serving style (leaf or buffet)'
    ]
  },
  {
    id: 'engagement',
    event: 'Engagement',
    title: 'Engagement',
    icon: '💐',
    image: '/images/engagement.jpg',
    tagline: 'A warm welcome for both families',
    about: 'A thoughtful and tasty spread for the day two families come together, at home or in a hall.',
    services: [
      'Tiffin or full meals',
      'Sweets and snack platters',
      'Welcome drinks',
      'Serving staff at your venue'
    ],
    fields: [
      'Couple names',
      'Meal time',
      'Serving style (leaf or buffet)'
    ]
  },
  {
    id: 'corporate',
    event: 'Corporate Event',
    title: 'Corporate Catering',
    icon: '💼',
    image: '/images/corporate.jpg',
    tagline: 'On-time food for your team',
    about: 'For meetings, annual days and team lunches, we deliver on schedule so your programme runs smoothly.',
    services: [
      'Packed meal boxes',
      'Buffet lunch or dinner',
      'Tea and snack breaks',
      'On-time delivery'
    ],
    fields: [
      'Company name',
      'Meal time',
      'Packed boxes or buffet'
    ]
  },
  {
    id: 'temple',
    event: 'Temple Function',
    title: 'Temple Functions',
    icon: '🪔',
    image: '/images/temple.jpg',
    tagline: 'Annadhanam and prasadam',
    about: 'Pure vegetarian food prepared with care for festivals, kumbabishekam and annadhanam.',
    services: [
      'Pure vegetarian preparation',
      'Annadhanam in large quantities',
      'Traditional prasadam varieties',
      'Serving support'
    ],
    fields: [
      'Temple name',
      'Annadhanam or prasadam'
    ],
    vegOnly: true
  },
  {
    id: 'other',
    event: 'Other',
    title: 'Other Celebrations',
    icon: '🎉',
    image: '/images/other-function.jpg',
    tagline: 'Housewarming, get-togethers and more',
    about: 'Whatever the occasion at your home or hall, tell us what you have in mind and we will plan the menu with you.',
    services: [
      'Custom menu planning',
      'Home delivery or on-site serving',
      'Options for small and large gatherings'
    ],
    fields: ['Occasion']
  }
]

// Royal Spice - Our Story
const hotel = {
  story: "At Royal Spice, we believe that great food brings people together and makes every celebration special. Our passion for cooking, traditional flavours and quality ingredients inspires us to create delicious dining experiences for every guest. From everyday meals to grand celebrations, we are dedicated to serving fresh, flavourful food with love and care. Every dish we prepare reflects our commitment to taste, quality and customer happiness. Welcome to Royal Spice, where every guest is family and every meal becomes a memorable experience.",

  highlights: [
    {
      icon: '🍽️',
      title: 'Delicious Food',
      text: 'A wonderful selection of dishes prepared with care and passion.'
    },
    {
      icon: '🌿',
      title: 'Fresh Ingredients',
      text: 'Quality ingredients and attention to every detail in preparation.'
    },
    {
      icon: '❤️',
      title: 'Customer Happiness',
      text: 'Making every guest feel special through food and hospitality.'
    },
    {
      icon: '🎉',
      title: 'Every Occasion',
      text: 'From family gatherings to grand celebrations, we serve with love.'
    }
  ]
}

const empty = {
  name: '',
  phone: '',
  guests: '',
  date: '',
  venue: ''
}

const today = () => {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().split('T')[0]
}

const sample = (icon, label) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">
      <defs>
        <linearGradient id="g">
          <stop stop-color="#9a6413"/>
          <stop offset="1" stop-color="#0b1734"/>
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#g)"/>
      <circle cx="400" cy="230" r="145" fill="#fff" opacity=".1"/>
      <text x="400" y="270" font-size="130" text-anchor="middle">${icon}</text>
      <text x="400" y="470" font-size="34" font-family="sans-serif" fill="#fff" text-anchor="middle">${label}</text>
    </svg>`
  )}`

function Photo({ id, title, icon, image, className = '' }) {
  const [failed, setFailed] = useState(false)

  return (
    <img
      src={failed ? sample(icon, title) : image || photoFor(id)}
      alt={`${title} catering`}
      onError={() => setFailed(true)}
      className={className}
    />
  )
}

// Our Story Section
function History() {
  return (
    <section className="relative mt-16 overflow-hidden rounded-3xl border border-gold-400/25 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 p-7 shadow-2xl md:p-12">

      <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-gold-400/5 blur-3xl" />

      <div className="relative z-10">

        <div className="mb-5 flex items-center gap-3">
          <span className="h-px w-10 bg-gold-400" />
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-gold-400">
            Welcome to Royal Spice
          </span>
        </div>

        <h2 className="font-display text-3xl font-bold text-white md:text-5xl">
          Our Story
        </h2>

        <p className="mt-5 max-w-4xl text-base leading-8 text-white/70 md:text-lg">
          {hotel.story}
        </p>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

          {hotel.highlights.map((item) => (
            <div
              key={item.title}
              className="group rounded-2xl border border-white/10 bg-white/[0.03] p-6 transition duration-300 hover:-translate-y-1 hover:border-gold-400/40 hover:bg-gold-400/[0.05]"
            >
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-xl border border-gold-400/20 bg-gold-400/10 text-3xl">
                {item.icon}
              </div>

              <h3 className="text-lg font-bold text-gold-400">
                {item.title}
              </h3>

              <p className="mt-3 text-sm leading-6 text-white/60">
                {item.text}
              </p>
            </div>
          ))}

        </div>

        <div className="mt-10 border-t border-gold-400/20 pt-7 text-center">
          <p className="font-display text-xl italic text-gold-400 md:text-2xl">
            "Every guest is family, every meal is a celebration."
          </p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.25em] text-white/40">
            Royal Spice - Fine Dining
          </p>
        </div>

      </div>
    </section>
  )
}

function OrderForm({ type }) {
  const [f, setF] = useState(empty)
  const [x, setX] = useState({})
  const [ok, setOk] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const food = type.vegOnly ? 'Veg' : x.food || 'Veg'

  const ch = (key) => (e) =>
    setF((prev) => ({ ...prev, [key]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      await api('/management/bulk-orders', {
        method: 'POST',
        body: JSON.stringify({
          ...f,
          event: type.event,
          event_details: [
            `Food: ${food}`,
            ...type.fields.map((k) => `${k}: ${x[k] || '-'}`)
          ].join(' | ')
        })
      })

      setF(empty)
      setX({})
      setOk(true)

      toast.success(
        'Bulk order request submitted successfully.',
        { title: 'Request Sent' }
      )
    } catch (err) {
      const message = err.message || 'Unable to submit your request'
      setError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  if (ok) {
    return (
      <div className="rounded-3xl border border-gold-400/30 bg-slate-900 p-10 text-center">

        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold-400/15 text-3xl text-gold-400">
          ✓
        </div>

        <h3 className="mt-5 text-2xl font-bold text-gold-400">
          Request received!
        </h3>

        <p className="mt-2 text-white/65">
          Our team will review your details and contact you shortly.
        </p>

        <button
          type="button"
          className="btn-gold mt-6"
          onClick={() => setOk(false)}
        >
          Submit another request
        </button>

      </div>
    )
  }

  const input = 'input mt-2 w-full'

  return (
    <form
      onSubmit={submit}
      className="rounded-3xl border border-gold-400/20 bg-slate-900/90 p-5 shadow-2xl shadow-black/20 md:p-8"
    >

      <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-400">
        Tell us your plan
      </p>

      <h3 className="mt-2 text-2xl font-bold text-white">
        Get a catering quote
      </h3>

      <p className="mb-7 mt-2 text-sm text-white/55">
        Share a few details and our team will get back to you.
      </p>

      <div className="grid gap-4 sm:grid-cols-2">

        <label className="text-sm text-white/70">
          Your name
          <input
            required
            className={input}
            placeholder="Full name"
            value={f.name}
            onChange={ch('name')}
          />
        </label>

        <label className="text-sm text-white/70">
          Phone number
          <input
            required
            type="tel"
            pattern="[0-9]{10}"
            maxLength="10"
            className={input}
            placeholder="10 digit phone number"
            value={f.phone}
            onChange={ch('phone')}
          />
        </label>

        <label className="text-sm text-white/70">
          Number of guests
          <input
            required
            type="number"
            min="25"
            max="2000"
            className={input}
            placeholder="25 to 2000"
            value={f.guests}
            onChange={ch('guests')}
          />
        </label>

        <label className="text-sm text-white/70">
          Event date
          <input
            required
            type="date"
            min={today()}
            className={input}
            value={f.date}
            onChange={ch('date')}
          />
        </label>

      </div>

      {type.fields.length > 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2">

          {type.fields.map((k) => (
            <label key={k} className="text-sm text-white/70">
              {k}
              <input
                className={input}
                placeholder={k}
                value={x[k] || ''}
                onChange={(e) =>
                  setX((prev) => ({
                    ...prev,
                    [k]: e.target.value
                  }))
                }
              />
            </label>
          ))}

        </div>
      )}

      <div className="mt-6">

        <p className="mb-3 text-sm font-semibold text-white">
          Food preference
        </p>

        <div className="flex flex-wrap gap-2">

          {(type.vegOnly ? ['Veg'] : ['Veg', 'Non-Veg', 'Both']).map((t) => (
            <button
              type="button"
              key={t}
              aria-pressed={food === t}
              onClick={() =>
                setX((prev) => ({ ...prev, food: t }))
              }
              className={
                food === t
                  ? 'btn-gold !px-5 !py-2'
                  : 'btn-outline !px-5 !py-2'
              }
            >
              {t}
            </button>
          ))}

        </div>
      </div>

      <div className="mt-6">
        <label className="text-sm text-white/70">
          Event venue / address
          <input
            required
            className={input}
            placeholder="Enter venue or address"
            value={f.venue}
            onChange={ch('venue')}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="btn-gold mt-6 w-full py-3.5 text-base disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? 'Submitting...' : 'Send catering request →'}
      </button>

      <p className="mt-3 text-center text-xs text-white/40">
        Minimum order: 25 guests
      </p>

    </form>
  )
}

export default function BulkOrders() {
  const [params, setParams] = useSearchParams()
  const type = events.find((e) => e.id === params.get('event'))

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [type?.id])

  if (!type) {
    return (
      <>
        <PageHero
          title="Bulk Orders"
          sub="Great food for every gathering. Choose your occasion to get started."
        />

        <main className="min-h-screen bg-slate-950 px-5 pb-20 pt-10 text-white md:pt-14">

          <div className="mx-auto max-w-7xl">

            <div className="mb-9 flex flex-col justify-between gap-4 md:flex-row md:items-end">

            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

              {events.map((e, i) => (
                <button
                  type="button"
                  key={e.id}
                  onClick={() => setParams({ event: e.id })}
                  className="group overflow-hidden rounded-3xl border border-white/10 bg-slate-900 text-left transition duration-300 hover:-translate-y-1 hover:border-gold-400/50 hover:shadow-xl hover:shadow-gold-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-400"
                >

                  <div className="relative h-44 overflow-hidden bg-slate-800">

                    <Photo
                      id={e.id}
                      title={e.title}
                      icon={e.icon}
                      image={e.image}
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />

                    <span className="absolute bottom-4 left-5 grid h-12 w-12 place-items-center rounded-2xl border border-white/20 bg-slate-950/70 text-2xl">
                      {e.icon}
                    </span>

                    <span className="absolute right-4 top-4 rounded-full border border-white/20 bg-slate-950/60 px-3 py-1 text-xs text-white/80">
                      0{i + 1}
                    </span>

                  </div>

                  <div className="p-6">

                    <h3 className="text-xl font-bold text-gold-400">
                      {e.title}
                    </h3>

                    <p className="mt-2 min-h-12 text-sm leading-6 text-white/60">
                      {e.tagline}
                    </p>

                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white group-hover:text-gold-300">
                      Plan this event <span>→</span>
                    </span>

                  </div>

                </button>
              ))}

            </div>

            {/* Our Story */}
            <History />

          </div>

        </main>
      </>
    )
  }

  return (
    <>
      <PageHero title={type.title} sub={type.tagline} />

      <main className="min-h-screen bg-slate-950 px-5 pb-20 pt-8 text-white md:pt-12">

        <div className="mx-auto max-w-6xl">

          <button
            type="button"
            className="btn-outline !px-4 !py-2"
            onClick={() => setParams({})}
          >
            ← All occasions
          </button>

          <section className="mt-7 grid items-center gap-8 overflow-hidden rounded-3xl border border-gold-400/20 bg-slate-900/70 p-4 md:grid-cols-2 md:p-7">

            <Photo
              key={type.id}
              id={type.id}
              title={type.title}
              icon={type.icon}
              image={type.image}
              className="aspect-[4/3] w-full rounded-2xl object-cover"
            />

            <div className="p-2 md:p-5">

              <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-400">
                Royal Spice catering
              </p>

              <h2 className="mt-3 font-display text-3xl font-bold text-white md:text-4xl">
                Make it a day to remember.
              </h2>

              <p className="mt-4 leading-7 text-white/65">
                {type.about}
              </p>

              <ul className="mt-6 space-y-3">

                {type.services.map((s) => (
                  <li key={s} className="flex gap-3 text-sm text-white/80">
                    <span className="text-gold-400">✦</span>
                    {s}
                  </li>
                ))}

              </ul>

            </div>

          </section>

          <section className="mx-auto mt-12 grid max-w-5xl items-start gap-8 lg:grid-cols-[0.75fr_1.25fr]">

            <div className="rounded-3xl border border-gold-400/20 bg-gold-400/[0.06] p-6 md:p-8">

              <p className="text-xs font-bold uppercase tracking-[0.25em] text-gold-400">
                Let’s celebrate
              </p>

              <h2 className="mt-3 text-2xl font-bold text-white">
                Tell us what you’re planning
              </h2>

              <p className="mt-3 text-sm leading-6 text-white/60">
                Share your date, guest count and food preferences. We’ll contact you to discuss the menu and quote.
              </p>

              <div className="mt-7 space-y-4 border-t border-white/10 pt-6 text-sm text-white/70">

                <p>
                  <span className="mr-2 text-gold-400">✓</span>
                  Menus planned around your occasion
                </p>

                <p>
                  <span className="mr-2 text-gold-400">✓</span>
                  Flexible veg and non-veg options
                </p>

                <p>
                  <span className="mr-2 text-gold-400">✓</span>
                  Service for 25–2,000 guests
                </p>

              </div>

            </div>

            <OrderForm key={type.id} type={type} />

          </section>

        </div>

      </main>
    </>
  )
}
