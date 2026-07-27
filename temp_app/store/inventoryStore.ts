import { create } from 'zustand';
import { getDb } from '../database/db';

export interface InventoryItem {
  item_id: number;
  name: string;
  category: string;
  supplier_id: string | null;
  supplier_name?: string | null;
  supplier_contact?: string | null;
  unit_type: string;
  quantity: number;
  min_stock_threshold: number;
  cost_price: number;
  retail_price: number;
  last_restock_date: string | null;
}

export interface Transaction {
  transaction_id: number;
  action_type: string;
  timestamp: string;
  total_amount: number;
  details?: any[];
}

interface ToastData {
  message: string;
  type: 'success' | 'error' | 'info';
  visible: boolean;
}

interface InventoryState {
  items: InventoryItem[];
  transactions: Transaction[];
  isLoading: boolean;
  isCheckingOut: boolean; // Global lock to prevent double-checkout
  toast: ToastData;
  showToast: (message: string, type: 'success' | 'error' | 'info') => void;
  hideToast: () => void;
  loadItems: () => Promise<void>;
  loadTransactions: () => Promise<void>;
  addItem: (item: Omit<InventoryItem, 'item_id' | 'last_restock_date'>) => Promise<void>;
  updateItem: (item: InventoryItem) => Promise<void>;
  adjustStock: (itemId: number, quantityChanged: number, actionType: string, totalAmount: number) => Promise<void>;
}

export const useInventoryStore = create<InventoryState>((set, get) => ({
  items: [],
  transactions: [],
  isLoading: false,
  isCheckingOut: false,
  toast: { message: '', type: 'info', visible: false },

  showToast: (message, type) => {
    set({ toast: { message, type, visible: true } });
    if ((globalThis as any)._toastTimeout) {
      clearTimeout((globalThis as any)._toastTimeout);
    }
    (globalThis as any)._toastTimeout = setTimeout(() => {
      set((state) => ({ toast: { ...state.toast, visible: false } }));
    }, 3000);
  },

  hideToast: () => set((state) => ({ toast: { ...state.toast, visible: false } })),

  loadItems: async () => {
    set({ isLoading: true });
    try {
      const db = await getDb();
      const allItems = await db.getAllAsync<InventoryItem>(`
         SELECT i.*, s.name as supplier_name, s.contact_number as supplier_contact 
         FROM inventory_items i 
         LEFT JOIN suppliers s ON i.supplier_id = s.supplier_id
      `);
      set({ items: allItems, isLoading: false });
    } catch (error) {
      console.error('Failed to load items:', error);
      set({ isLoading: false });
    }
  },

  loadTransactions: async () => {
    set({ isLoading: true });
    try {
      const db = await getDb();
      const allTxs = await db.getAllAsync<Transaction>(
        'SELECT * FROM transactions ORDER BY timestamp DESC LIMIT 50'
      );
      set({ transactions: allTxs, isLoading: false });
    } catch (error) {
      console.error('Failed to load transactions:', error);
      set({ isLoading: false });
    }
  },

  addItem: async (item) => {
    try {
      const db = await getDb();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `INSERT INTO inventory_items (name, category, supplier_id, unit_type, quantity, min_stock_threshold, cost_price, retail_price)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [item.name, item.category, item.supplier_id || null, item.unit_type, item.quantity, item.min_stock_threshold, item.cost_price, item.retail_price]
        );
      });
      await get().loadItems();
    } catch (err) {
      console.error('Failed to add item:', err);
      throw err;
    }
  },

  updateItem: async (item) => {
    try {
      const db = await getDb();
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `UPDATE inventory_items SET name=?, category=?, unit_type=?, quantity=?, min_stock_threshold=?, cost_price=?, retail_price=? WHERE item_id=?`,
          [item.name, item.category, item.unit_type, item.quantity, item.min_stock_threshold, item.cost_price, item.retail_price, item.item_id]
        );
      });
      await get().loadItems();
    } catch (err) {
      console.error('Failed to update item:', err);
      throw err;
    }
  },

  adjustStock: async (itemId, quantityChanged, actionType, totalAmount) => {
    try {
      const db = await getDb();
      const item = get().items.find((i) => i.item_id === itemId);
      if (!item) return;

      const newQty = item.quantity + quantityChanged;
      const unitPrice = item.retail_price;

      await db.withTransactionAsync(async () => {
        await db.runAsync(
          `UPDATE inventory_items SET quantity = ? WHERE item_id = ?`,
          [newQty, itemId]
        );
        const txResult = await db.runAsync(
          `INSERT INTO transactions (action_type, total_amount) VALUES (?, ?)`,
          [actionType, totalAmount]
        );
        await db.runAsync(
          `INSERT INTO transaction_details (transaction_id, item_id, quantity_changed, unit_price_at_time) VALUES (?, ?, ?, ?)`,
          [txResult.lastInsertRowId, itemId, quantityChanged, unitPrice]
        );
      });

      await get().loadItems();
      await get().loadTransactions();
    } catch (err) {
      console.error('Failed to adjust stock:', err);
      throw err;
    }
  },
}));
