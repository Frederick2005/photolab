import { createContext, useContext, useEffect, useReducer, useCallback } from 'react'

export type CartItem = {
  id: string
  photoId: string
  title: string
  imageUrl: string
  photographer: string
  productType: 'digital' | 'print'
  frameId?: string
  frameSlug?: string
  frameName?: string
  sizeId?: string
  sizeName?: string
  license: string
  quantity: number
  /** Client-side estimate only, for display (cart drawer, checkout summary).
   *  The checkout edge function recomputes every price server-side from
   *  photos/frames/print_sizes and never trusts this value. */
  unitPrice: number
}

type CartState = {
  items: CartItem[]
  isOpen: boolean
}

type CartAction =
  | { type: 'ADD_ITEM'; payload: CartItem }
  | { type: 'REMOVE_ITEM'; id: string }
  | { type: 'UPDATE_QTY'; id: string; quantity: number }
  | { type: 'CLEAR' }
  | { type: 'OPEN' }
  | { type: 'CLOSE' }
  | { type: 'HYDRATE'; items: CartItem[] }

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const exists = state.items.find((i) => i.id === action.payload.id)
      return {
        ...state,
        isOpen: true,
        items: exists
          ? state.items.map((i) =>
              i.id === action.payload.id ? { ...i, quantity: i.quantity + 1 } : i
            )
          : [...state.items, action.payload],
      }
    }
    case 'REMOVE_ITEM':
      return { ...state, items: state.items.filter((i) => i.id !== action.id) }
    case 'UPDATE_QTY':
      return {
        ...state,
        items:
          action.quantity < 1
            ? state.items.filter((i) => i.id !== action.id)
            : state.items.map((i) =>
                i.id === action.id ? { ...i, quantity: action.quantity } : i
              ),
      }
    case 'CLEAR':
      return { ...state, items: [] }
    case 'OPEN':
      return { ...state, isOpen: true }
    case 'CLOSE':
      return { ...state, isOpen: false }
    case 'HYDRATE':
      return { ...state, items: action.items }
    default:
      return state
  }
}

type CartContextType = CartState & {
  addItem: (item: CartItem) => void
  removeItem: (id: string) => void
  updateQuantity: (id: string, quantity: number) => void
  clearCart: () => void
  openCart: () => void
  closeCart: () => void
  total: number
  itemCount: number
}

const CartContext = createContext<CartContextType | null>(null)

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { items: [], isOpen: false })

  useEffect(() => {
    try {
      const stored = localStorage.getItem('oscars-photohub-cart')
      if (stored) dispatch({ type: 'HYDRATE', items: JSON.parse(stored) })
    } catch {}
  }, [])

  useEffect(() => {
    localStorage.setItem('oscars-photohub-cart', JSON.stringify(state.items))
  }, [state.items])

  const addItem = useCallback((item: CartItem) => dispatch({ type: 'ADD_ITEM', payload: item }), [])
  const removeItem = useCallback((id: string) => dispatch({ type: 'REMOVE_ITEM', id }), [])
  const updateQuantity = useCallback((id: string, quantity: number) => dispatch({ type: 'UPDATE_QTY', id, quantity }), [])
  const clearCart = useCallback(() => dispatch({ type: 'CLEAR' }), [])
  const openCart = useCallback(() => dispatch({ type: 'OPEN' }), [])
  const closeCart = useCallback(() => dispatch({ type: 'CLOSE' }), [])

  const total = state.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0)
  const itemCount = state.items.reduce((s, i) => s + i.quantity, 0)

  return (
    <CartContext.Provider value={{ ...state, addItem, removeItem, updateQuantity, clearCart, openCart, closeCart, total, itemCount }}>
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
