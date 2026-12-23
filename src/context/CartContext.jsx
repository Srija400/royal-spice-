
import { createContext, useContext, useEffect, useState } from 'react'
import { toast } from '../components/Toaster'
import { useAuth } from './AuthContext'

const Ctx = createContext()

export const CartProvider = ({ children }) => {
  const { user } = useAuth()

  // Logged-in user identification
  const userId = user?.id || user?.userId || user?.ID || null

  const [items, setItems] = useState([])
  const [cartOpen, setCartOpen] = useState(false)
  const [loadedUser, setLoadedUser] = useState(null)

  // Load cart separately for each user
  useEffect(() => {
    if (!userId) {
      setItems([])
      setLoadedUser(null)
      setCartOpen(false)
      return
    }

    const storageKey = `royalSpiceCart_${userId}`

    try {
      const savedCart = JSON.parse(
        localStorage.getItem(storageKey) || '[]'
      )

      setItems(Array.isArray(savedCart) ? savedCart : [])
    } catch (error) {
      console.error('Cart loading error:', error)
      setItems([])
    }

    setLoadedUser(String(userId))
  }, [userId])

  // Save cart only for the currently loaded user
  useEffect(() => {
    if (!userId || loadedUser !== String(userId)) return

    const storageKey = `royalSpiceCart_${userId}`

    localStorage.setItem(storageKey, JSON.stringify(items))
  }, [items, userId, loadedUser])

  // Add product to cart
  const add = (p, options = {}) => {
    if (!userId) {
      toast.error('Please login to add items to cart')
      return
    }

    setItems((current) =>
      current.find((i) => i.id === p.id)
        ? current.map((i) =>
            i.id === p.id
              ? { ...i, qty: i.qty + 1 }
              : i
          )
        : [...current, { ...p, qty: 1 }]
    )

    if (!options.silent) {
      toast.success(`${p.name} added to cart`, {
        title: 'Added to Cart',
        action: 'View Cart',
        onAction: () => setCartOpen(true),
        duration: 2800
      })
    }
  }

  // Decrease quantity
  const dec = (id) => {
    setItems((current) =>
      current.flatMap((i) =>
        i.id === id
          ? i.qty > 1
            ? [{ ...i, qty: i.qty - 1 }]
            : []
          : [i]
      )
    )
  }

  // Remove product
  const remove = (id) => {
    setItems((current) =>
      current.filter((i) => i.id !== id)
    )
  }

  // Clear cart
  const clear = () => setItems([])

// Show cart only after the current user's cart is loaded
const activeItems =
  userId && loadedUser === String(userId)
    ? items
    : [];

// Cart total
const total = activeItems.reduce(
  (sum, item) => sum + Number(item.price) * item.qty,
  0
);

// Cart item count
const count = activeItems.reduce(
  (sum, item) => sum + item.qty,
  0
);

  // Cart drawer controls
  const openCart = () => setCartOpen(true)
  const closeCart = () => setCartOpen(false)

  return (
    <Ctx.Provider
      value={{
      items: activeItems,
        add,
        dec,
        remove,
        clear,
        total,
        count,
        cartOpen,
        openCart,
        closeCart
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export const useCart = () => useContext(Ctx)
