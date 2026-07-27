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
  _undoStack: CartItem[][];
  addToCart: (item: Omit<CartItem, 'qty'>) => boolean; // returns false if stock cap hit
  reduceFromCart: (itemId: number) => void;
  reduceFromCartByQty: (itemId: number, qty: number) => boolean;
  updateCartItemQty: (itemId: number, newQty: number) => boolean;
  removeFromCart: (itemId: number) => void;
  clearCart: () => void;
  undo: () => { success: boolean; description: string };
  _pushUndo: () => void;
  getTotal: () => number;
  getItemCount: () => number;
  getCartItem: (itemId: number) => CartItem | undefined;
  isProcessing: boolean;
  setProcessing: (status: boolean) => void;
}

const MAX_UNDO_DEPTH = 10;

export const useCartStore = create<CartState>((set, get) => ({
  cart: [],
  _undoStack: [],
  isProcessing: false,
  setProcessing: (status) => set({ isProcessing: status }),

  _pushUndo: () => {
    const currentCart = get().cart;
    const snapshot = JSON.parse(JSON.stringify(currentCart));
    const stack = [...get()._undoStack, snapshot];
    if (stack.length > MAX_UNDO_DEPTH) {
      stack.shift();
    }
    set({ _undoStack: stack });
  },

  undo: () => {
    const stack = [...get()._undoStack];
    if (stack.length === 0) {
      return { success: false, description: 'Nothing to undo' };
    }
    const previousCart = stack.pop()!;
    set({ cart: previousCart, _undoStack: stack });
    return { success: true, description: 'Cart restored to previous state' };
  },

  addToCart: (item) => {
    get()._pushUndo();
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

  reduceFromCart: (itemId) => {
    get()._pushUndo();
    set((state) => {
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
    });
  },

  reduceFromCartByQty: (itemId, qty) => {
    get()._pushUndo();
    const existing = get().cart.find(c => c.item_id === itemId);
    if (!existing) return false;

    const newQty = existing.qty - qty;
    if (newQty <= 0) {
      set((state) => ({
        cart: state.cart.filter(c => c.item_id !== itemId),
      }));
    } else {
      set((state) => ({
        cart: state.cart.map(c =>
          c.item_id === itemId ? { ...c, qty: newQty } : c
        ),
      }));
    }
    return true;
  },

  updateCartItemQty: (itemId, newQty) => {
    get()._pushUndo();
    const existing = get().cart.find(c => c.item_id === itemId);
    if (!existing) return false;

    if (newQty <= 0) {
      set((state) => ({
        cart: state.cart.filter(c => c.item_id !== itemId),
      }));
      return true;
    }

    const targetQty = newQty > existing.stock_available ? existing.stock_available : newQty;
    set((state) => ({
      cart: state.cart.map(c =>
        c.item_id === itemId ? { ...c, qty: targetQty } : c
      ),
    }));
    return true;
  },

  removeFromCart: (itemId) => {
    get()._pushUndo();
    set((state) => ({
      cart: state.cart.filter(c => c.item_id !== itemId),
    }));
  },

  clearCart: () => {
    get()._pushUndo();
    set({ cart: [] });
  },

  getTotal: () =>
    get().cart.reduce((sum, item) => sum + item.retail_price * item.qty, 0),

  getItemCount: () =>
    get().cart.reduce((sum, item) => sum + item.qty, 0),

  getCartItem: (itemId) => get().cart.find(c => c.item_id === itemId),
}));
