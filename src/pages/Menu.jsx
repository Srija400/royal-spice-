
import { useEffect, useState } from 'react'
import {
  Link,
  useParams,
  useNavigate,
  useSearchParams
} from 'react-router-dom'

import { useCart } from '../context/CartContext'
import { api } from '../utils/api'
import { toast } from '../components/Toaster'
import { useAuth } from '../context/AuthContext'

// Backend image URL
const API_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/+$/, '')

const SERVER_URL = API_URL.replace(/\/api\/?$/, '')

// Menu categories
const categories = [
  ['Veg', 'veg'],
  ['Non-Veg', 'non-veg'],
  ['Noodles', 'noodles'],
  ['Fried Rice', 'fried-rice'],
  ['Pizza', 'pizza'],
  ['Burger', 'burger'],
  ['Sandwich', 'sandwich'],
  ['Starters', 'starters'],
  ['Main Course', 'main-course'],
  ['Desserts', 'desserts'],
  ['Beverages', 'beverages'],
  ['Indian Food', 'indian-food']
]

// Convert category name into URL slug
const getCategorySlug = (category = '') => {
  return category
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// Resolve backend and frontend image paths
const getFoodImage = (image) => {
  if (!image) {
    return '/images/restaurant-story.jpg'
  }

  if (
    image.startsWith('http://') ||
    image.startsWith('https://')
  ) {
    return image
  }

  if (image.startsWith('/uploads/')) {
    return `${SERVER_URL}${image}`
  }

  return image
}

// Identify non-vegetarian food
const isNonVegDish = (dish) => {
  const text = `${dish.name} ${dish.desc}`.toLowerCase()

  return /\b(chicken|mutton|egg|fish|prawn|shrimp|seafood|meat)\b/.test(text)
}

// Identify vegetarian food
const isVegDish = (dish) => {
  const category = dish.category

  const allowedCategories = [
    'main-course',
    'tiffin',
    'fast-food',
    'starters',
    'pizza',
    'burger',
    'sandwich',
    'noodles',
    'fried-rice'
  ]

  return (
    allowedCategories.includes(category) &&
    !isNonVegDish(dish)
  )
}

// Filter food based on selected category
const filterFood = (foodItems, selectedCategory) => {
  switch (selectedCategory) {

    case 'veg':
      return foodItems.filter(isVegDish)

    case 'non-veg':
      return foodItems.filter(isNonVegDish)

    case 'indian-food':
      return foodItems.filter(dish =>
        ['main-course', 'tiffin'].includes(dish.category)
      )

    default:
      {
        const word = {
          burger: /burger/i,
          pizza: /pizza/i,
          sandwich: /sandwich/i,
          noodles: /noodle/i,
          'fried-rice': /fried rice/i
        }[selectedCategory]

        return foodItems.filter(dish =>
          dish.category === selectedCategory ||
          (word && word.test(dish.name))
        )
      }
  }
}

export default function Menu() {
  const { category } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const { add } = useCart()
  const { user } = useAuth()

  // CUSTOMER IDENTIFICATION
  const userId =
    user?.id ?? user?.userId ?? user?.ID ?? null

  const currentUserKey = userId
    ? String(userId)
    : 'guest'

  const [foodItems, setFoodItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // FAVOURITES
  const [favorites, setFavorites] = useState([])
  const [loadedUser, setLoadedUser] = useState(null)

  // Prevent previous customer's favourites from displaying
  const activeFavorites =
    loadedUser === currentUserKey
      ? favorites
      : []

  const [showFavorites, setShowFavorites] = useState(
    searchParams.get('favorites') === '1'
  )

  // LOAD CUSTOMER-SPECIFIC FAVOURITES
  useEffect(() => {
    if (!userId) {
      setFavorites([])
      setLoadedUser('guest')
      return
    }

    const key = `royalSpiceFavorites_${userId}`

    try {
      const saved = JSON.parse(
        localStorage.getItem(key) || '[]'
      )

      setFavorites(
        Array.isArray(saved) ? saved : []
      )
    } catch {
      setFavorites([])
    }

    setLoadedUser(String(userId))
  }, [userId])

  // SAVE CUSTOMER-SPECIFIC FAVOURITES
  useEffect(() => {
    if (!userId || loadedUser !== String(userId)) {
      return
    }

    const key = `royalSpiceFavorites_${userId}`

    localStorage.setItem(
      key,
      JSON.stringify(favorites)
    )

    window.dispatchEvent(
      new Event('royal-favorites-updated')
    )
  }, [favorites, userId, loadedUser])

  // Load food items from database
  const loadFoodItems = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await api('/management/public-menu-items')

      const formattedItems = data.map((item) => ({
        id: item.id,
        name: item.name,
        price: Number(item.price),
        desc: item.description || 'Delicious food prepared fresh for you',
        image: getFoodImage(item.image),
        category: getCategorySlug(item.category),
        originalCategory: item.category
      }))

      // Same name or same photo is shown only once
      const seen = new Set()

      setFoodItems(formattedItems.filter((d) => {
        const keys = [d.name.trim().toLowerCase()]

        if (d.image !== getFoodImage()) {
          keys.push(d.image)
        }

        if (keys.some((k) => seen.has(k))) {
          return false
        }

        keys.forEach((k) => seen.add(k))
        return true
      }))

    } catch (err) {
      console.error('Menu loading error:', err)
      setError(err.message || 'Unable to load food menu')
      toast.error(err.message || 'Unable to load food menu')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadFoodItems()
  }, [])

  // Favourite page query
  useEffect(() => {
    setShowFavorites(searchParams.get('favorites') === '1')
  }, [searchParams])

  // Filter category
  const selectedDishes = category
    ? filterFood(foodItems, category)
    : foodItems

  // Show favourites or selected category
  const q = (searchParams.get('q') || '').toLowerCase()

  const dishes = (
    showFavorites ? activeFavorites : selectedDishes
  ).filter((d) =>
    d.name.toLowerCase().includes(q)
  )

  // ADD OR REMOVE FAVOURITE
  const toggleFavorite = (dish) => {
    if (!userId || loadedUser !== String(userId)) {
      toast.info('Please login to save your favourites.')
      return
    }

    toast.info(
      activeFavorites.some((item) => item.id === dish.id)
        ? `${dish.name} removed from favourites`
        : `${dish.name} added to favourites`,
      {
        title: 'Favourites',
        duration: 2200
      }
    )

    setFavorites((prev) =>
      prev.some(item => item.id === dish.id)
        ? prev.filter(item => item.id !== dish.id)
        : [...prev, dish]
    )
  }

  // CHECK FAVOURITE
  const isFavorite = (dish) => {
    return activeFavorites.some(
      item => item.id === dish.id
    )
  }

  // Add food to cart
  const addToCart = (dish) => {
    add({
      ...dish,
      img: dish.image
    })
  }

  const selectedCategoryName =
    categories.find(item => item[1] === category)?.[0] || 'Food Menu'

  return (
    <main className="min-h-screen bg-slate-950 px-5 pb-20 pt-36 text-white">

      {/* PAGE TITLE */}
      <div className="mx-auto mb-10 max-w-7xl text-center">

        <p className="mb-3 text-sm font-bold uppercase tracking-[0.3em] text-gold-400">
          Royal Spice Restaurant
        </p>

        <h1 className="font-display text-4xl font-bold text-gold-400 md:text-5xl">
          {showFavorites
            ? 'My Favourite Dishes'
            : category
              ? selectedCategoryName
              : 'Our Food Menu'}
        </h1>

        <p className="mt-4 text-white/60">
          {showFavorites
            ? 'Your favourite food collection'
            : 'Explore our delicious food varieties'}
        </p>

      </div>

      {/* CATEGORY FILTER */}
      {!showFavorites && (
        <div className="mx-auto mb-10 flex max-w-7xl flex-wrap justify-center gap-3">

          <Link
            to="/menu"
            onClick={() => setShowFavorites(false)}
            className={`rounded-full border px-5 py-2 text-sm font-semibold transition ${
              !category
                ? 'border-gold-400 bg-gold-400 text-navy-900'
                : 'border-white/20 text-white hover:border-gold-400 hover:text-gold-400'
            }`}
          >
            All Menu
          </Link>

          {categories.map(([name, slug]) => (
            <Link
              key={slug}
              to={`/menu/${slug}`}
              onClick={() => setShowFavorites(false)}
              className={`rounded-full border px-5 py-2 text-sm font-semibold transition ${
                category === slug
                  ? 'border-gold-400 bg-gold-400 text-navy-900'
                  : 'border-white/20 text-white hover:border-gold-400 hover:text-gold-400'
              }`}
            >
              {name}
            </Link>
          ))}

        </div>
      )}

      {/* LOADING */}
      {loading && (
        <div className="py-20 text-center">

          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-gold-400/20 border-t-gold-400" />

          <p className="mt-5 text-white/60">
            Loading delicious food...
          </p>

        </div>
      )}

      {/* ERROR */}
      {!loading && error && (
        <div className="mx-auto max-w-xl rounded-2xl border border-red-500/30 bg-red-500/10 p-8 text-center">

          <p className="text-lg font-bold text-red-400">
            Unable to load menu
          </p>

          <p className="mt-3 text-sm text-white/60">
            {error}
          </p>

          <button
            onClick={loadFoodItems}
            className="mt-6 rounded-xl bg-gold-400 px-7 py-3 font-bold text-navy-900"
          >
            Try Again
          </button>

        </div>
      )}

      {/* FOOD CARDS */}
      {!loading && !error && dishes.length > 0 && (

        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

          {dishes.map((dish) => (

            <article
              key={dish.id}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-navy-900 shadow-lg transition duration-300 hover:-translate-y-2 hover:border-gold-400/60 hover:shadow-2xl"
            >

              {/* FOOD IMAGE */}
              <div className="relative h-52 overflow-hidden bg-slate-800">

                <img
                  src={dish.image}
                  alt={dish.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                  onError={(e) => {
                    e.currentTarget.onerror = null
                    e.currentTarget.src = '/images/restaurant-story.jpg'
                  }}
                />

                {/* FAVOURITE ICON */}
                <button
                  onClick={() => toggleFavorite(dish)}
                  aria-label={
                    isFavorite(dish)
                      ? 'Remove from favourites'
                      : 'Add to favourites'
                  }
                  className={`absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-full text-2xl shadow-lg transition hover:scale-110 ${
                    isFavorite(dish)
                      ? 'bg-red-500 text-white'
                      : 'bg-white text-red-500'
                  }`}
                >
                  {isFavorite(dish) ? '♥' : '♡'}
                </button>

                {dish.originalCategory && (
                  <span className="absolute bottom-3 left-3 rounded-full bg-black/70 px-3 py-1 text-xs capitalize text-gold-400">
                    {dish.originalCategory}
                  </span>
                )}

              </div>

              {/* FOOD DETAILS */}
              <div className="p-5">

                <h3 className="text-lg font-bold text-gold-400">
                  {dish.name}
                </h3>

                <p className="mt-2 min-h-10 text-sm text-white/60">
                  {dish.desc}
                </p>

                <div className="mt-5 flex items-center justify-between">

                  <span className="text-xl font-bold text-white">
                    ₹{dish.price.toFixed(2)}
                  </span>

                  <button
                    onClick={() => toggleFavorite(dish)}
                    className="text-sm font-semibold text-red-400 transition hover:text-red-300"
                  >
                    {isFavorite(dish) ? '♥ Saved' : '♡ Favourite'}
                  </button>

                </div>

                {/* ADD TO CART */}
                <button
                  onClick={() => addToCart(dish)}
                  className="mt-5 w-full rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 py-3 font-bold text-navy-900 transition duration-300 hover:scale-[1.02] hover:shadow-lg hover:shadow-gold-400/20"
                >
                  Add to Cart +
                </button>

              </div>

            </article>

          ))}

        </div>
      )}

      {/* EMPTY LIST */}
      {!loading && !error && dishes.length === 0 && (

        <div className="mx-auto max-w-xl rounded-2xl border border-white/10 bg-navy-900 px-6 py-16 text-center">

          <div className="mb-4 text-6xl text-red-400">
            ♡
          </div>

          <h2 className="text-2xl font-bold text-gold-400">
            {showFavorites
              ? 'No Favourite Dishes Yet!'
              : 'No Food Items Available'}
          </h2>

          <p className="mt-3 text-sm text-white/60">
            {showFavorites
              ? 'Add your favourite food items by clicking the heart icon.'
              : 'Please check back later for delicious food.'}
          </p>

          <button
            onClick={() => {
              setShowFavorites(false)
              navigate('/menu')
            }}
            className="mt-7 rounded-xl bg-gold-400 px-7 py-3 font-bold text-navy-900 transition hover:bg-gold-300"
          >
            Explore Menu
          </button>

        </div>

      )}

    </main>
  )
}
