import { create } from 'zustand';

export interface CartItem {
  item_id: number;
  name: string;
  retail_price: number;
  cost_price: number;
  qty: number;
  stock_available: number;
  unit_type: string;
  category: string;
}

interface CartState {
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'qty'>) => boolean; // returns false if stock cap hit
  reduceFromCart: (itemId: number) => void;
  removeFromCart: (itemId: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  getItemCount: () => number;
  getCartItem: (itemId: number) => CartItem | undefined;
  isProcessing: boolean;
  setProcessing: (status: boolean) => void;
}

export const useCartStore = create<CartState>((set, get) => ({
  cart: [],
  isProcessing: false,
  setProcessing: (status) => set({ isProcessing: status }),

  addToCart: (item) => {
    const existing = get().cart.find(c => c.item_id === item.item_id);
    if (existing) {
      if (existing.qty >= item.stock_available) return false; // stock cap
      set((state) => ({
        cart: state.cart.map(c =>
          c.item_id === item.item_id ? { ...c, qty: c.qty + 1 } : c
        ),
      }));
    } else {
      if (item.stock_available <= 0) return false;
      set((state) => ({
        cart: [...state.cart, { ...item, qty: 1 }],
      }));
    }
    return true;
  },

  reduceFromCart: (itemId) => set((state) => {
    const existing = state.cart.find(c => c.item_id === itemId);
    if (!existing) return state;
    if (existing.qty <= 1) {
      return { cart: state.cart.filter(c => c.item_id !== itemId) };
    }
    return {
      cart: state.cart.map(c =>
        c.item_id === itemId ? { ...c, qty: c.qty - 1 } : c
      ),
    };
  }),

  removeFromCart: (itemId) => set((state) => ({
    cart: state.cart.filter(c => c.item_id !== itemId),
  })),

  clearCart: () => set({ cart: [] }),

  getTotal: () =>
    get().cart.reduce((sum, item) => sum + item.retail_price * item.qty, 0),

  getItemCount: () =>
    get().cart.reduce((sum, item) => sum + item.qty, 0),

  getCartItem: (itemId) => get().cart.find(c => c.item_id === itemId),
}));
