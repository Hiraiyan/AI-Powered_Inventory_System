# Phase 3: POS Module — Technical & UI/UX Specification

**Objective:** Build a robust, offline, manual Point of Sale (POS) interface as a new tab in the existing Expo Router bottom-tab navigation. This phase is critical because it establishes the transactional cart logic and multi-item checkout pipeline that the Gemma 4 AI will eventually invoke programmatically during Phase 4.

**Prerequisite:** All Phase 1 & Phase 2 modules must be complete. The existing `inventoryStore.ts` (Zustand), `db.ts` (SQLite schema), and `ToastProvider` are the foundation this module builds on.

---

## 1. Navigation Integration

Add a new tab route `pos.tsx` under `app/(tabs)/` with a dedicated icon (e.g., `ShoppingCart` from `lucide-react-native`). The POS tab should be positioned as the **second tab** (between Dashboard and Inventory) to reflect its importance as the primary revenue-generating interface.

---

## 2. UI/UX Layout & User Flow

The POS screen is composed of three functional layers stacked vertically: **The Product Grid** (scrollable body), **The Floating Cart Bar** (sticky bottom), and **The Checkout Modal** (full-screen overlay triggered on demand).

### 2.1 The Main POS View

#### A. Sticky Header
- **Search Bar:** Full-width pill-shaped input matching the existing Inventory search style (`rounded-full`, `bg-surface`, `border-border-default`). Placeholder: *"Search products..."*. Filters the grid in real-time using a debounced `onChangeText` handler (300ms).
- **Category Slider:** A horizontal `ScrollView` directly below the search bar. Contains pill-shaped `TouchableOpacity` buttons for each unique category derived from `useInventoryStore().items` (e.g., *All, Beverages, Snacks, Canned Goods*). The active category uses accent styling (`bg-accent`, `text-white`); others use muted surface styling. First pill is always **"All"**.

#### B. The Product Grid
- **Layout:** A 2-column `FlatList` with `numColumns={2}` (or 3 columns on tablets via `useWindowDimensions`).
- **Performance:** Use `keyExtractor`, `getItemLayout` (fixed height cards), and `removeClippedSubviews` for smooth scrolling over large inventories.

**Item Card States:**

| State | Visual Behavior |
|:---|:---|
| **Default** | Shows item name (max 2 lines, truncated), retail price (`₱XX`), and a muted stock indicator (`Stock: 48`). Clean, tappable surface card. |
| **In Cart** | Card border glows with accent color (`border-accent`). Bottom section morphs into a quantity stepper: `[ − ]  qty  [ + ]`. The quantity badge is prominently displayed. |
| **Out of Stock** | Card is dimmed (`opacity-40`). Tapping triggers a toast: *"Item out of stock. Restock first."* The tap is otherwise a no-op. |

**Interaction Model ("Smart Stepper"):**
- **First tap** on a default card = `addToCart(item)` with `qty: 1`. Card transitions to "In Cart" state.
- **Subsequent taps** on `[ + ]` increment quantity. If `qty` would exceed `item.quantity` (available stock), show a toast: *"Only X units available"* and block the increment.
- **Tapping `[ − ]`** decrements quantity. If `qty` reaches `0`, the item is removed from the cart and the card reverts to its default state.

### 2.2 The Floating Cart Bar (Persistent Bottom)

A fixed-position glassmorphism bar pinned above the bottom tab navigator. Only visible when `cart.length > 0` with a slide-up entrance animation.

| Section | Content |
|:---|:---|
| **Left** | Cart icon + item count label (e.g., *"3 Items"*). Tapping opens a mini-modal showing the cart contents as a swipe-to-delete list. |
| **Right** | Accent-colored checkout button displaying the running total: **₱XXX.XX**. Tapping opens the full Checkout Modal. |

**Design Tokens:** `bg-surface/90`, `backdrop-blur`, `border-t border-border-default`, `rounded-t-2xl`.

### 2.3 The Checkout & Receipt Modal

Triggered by the Cart Bar's checkout button. Renders as a high bottom sheet (`max-h-[95%]`) or full-screen modal.

#### Section 1: Digital Receipt (Top)
- Header: Store name or "Transaction Summary".
- Line items rendered as a `FlatList`:
  ```
  Item Name              Qty × ₱Unit = ₱Subtotal
  ─────────────────────────────────────────────────
  Coca-Cola 1.5L           2 × ₱40  = ₱80.00
  Chippy BBQ               1 × ₱12  = ₱12.00
  ```
- **Total Due:** Large, bold text in accent color. Computed as `cart.reduce((sum, i) => sum + i.price * i.qty, 0)`.

#### Section 2: Payment Entry (Middle)
- **Cash Received Input:** A large numeric input field (`text-3xl`, `text-center`, `font-bold`). Defaults to the exact total amount. Uses `keyboardType="decimal-pad"`.
- **Quick-Bill Grid:** A 3×2 grid of Philippine peso denomination buttons:
  ```
  [ ₱20 ]   [ ₱50 ]   [ ₱100 ]
  [ ₱200 ]  [ ₱500 ]  [ ₱1000 ]
  ```
- **Mode Toggle:** A small toggle switch labeled **"Replace"** / **"Add"** above the bill grid.
  - **Replace mode** (default): Tapping `₱500` sets Cash Received to `500`.
  - **Add mode:** Tapping `₱100` then `₱50` accumulates to `150`. This handles the common scenario of receiving mixed bills.

#### Section 3: Change Calculation (Lower Middle)
- **Dynamic display** recalculated on every keystroke/bill tap:
  - If `cashReceived < total`: Red text → *"Insufficient: -₱XX.XX"*
  - If `cashReceived >= total`: Green text → *"Change: ₱XX.XX"*
  - If `cashReceived === total`: Accent text → *"Exact Amount"*

#### Section 4: Confirm Action (Bottom)
- **"Confirm Transaction"** button. Full-width, accent-colored, large touch target (`py-5`).
- **Disabled state:** Grayed out with `opacity-50` and `pointerEvents: 'none'` when `cashReceived < total`.
- On press: Executes the atomic SQLite transaction (see §4), fires success toast, clears cart, and dismisses the modal.

---

## 3. State Management — Cart Store (Zustand)

Create a **dedicated** `store/cartStore.ts` separate from `inventoryStore.ts`. The cart is ephemeral — it lives only in memory and is never persisted to SQLite until checkout confirmation.

```typescript
// store/cartStore.ts
import { create } from 'zustand';

export interface CartItem {
  item_id: number;
  name: string;
  retail_price: number;
  cost_price: number;
  qty: number;
  stock_available: number;  // snapshot of inventory at time of add
  unit_type: string;
}

interface CartState {
  cart: CartItem[];
  addToCart: (item: CartItem) => void;
  reduceFromCart: (itemId: number) => void;
  removeFromCart: (itemId: number) => void;
  clearCart: () => void;
  getTotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  cart: [],

  addToCart: (item) => set((state) => {
    const existing = state.cart.find(c => c.item_id === item.item_id);
    if (existing) {
      // Prevent exceeding available stock
      if (existing.qty >= item.stock_available) return state;
      return {
        cart: state.cart.map(c =>
          c.item_id === item.item_id ? { ...c, qty: c.qty + 1 } : c
        )
      };
    }
    return { cart: [...state.cart, { ...item, qty: 1 }] };
  }),

  reduceFromCart: (itemId) => set((state) => {
    const existing = state.cart.find(c => c.item_id === itemId);
    if (!existing) return state;
    if (existing.qty <= 1) {
      return { cart: state.cart.filter(c => c.item_id !== itemId) };
    }
    return {
      cart: state.cart.map(c =>
        c.item_id === itemId ? { ...c, qty: c.qty - 1 } : c
      )
    };
  }),

  removeFromCart: (itemId) => set((state) => ({
    cart: state.cart.filter(c => c.item_id !== itemId)
  })),

  clearCart: () => set({ cart: [] }),

  getTotal: () => get().cart.reduce((sum, item) => sum + (item.retail_price * item.qty), 0),

  getItemCount: () => get().cart.reduce((sum, item) => sum + item.qty, 0),
}));
```

### Why a Separate Store?
- **Isolation:** The cart is volatile UI state. Mixing it into `inventoryStore` would unnecessarily trigger re-renders across Dashboard and Analytics when users are just adding items to the cart.
- **AI Compatibility (Phase 4):** When Gemma 4 processes *"Bumili ng dalawang Coke"*, it simply calls `useCartStore.getState().addToCart(...)`. The POS UI reacts identically to a manual tap.
- **Testability:** Cart logic can be unit-tested independently without SQLite dependencies.

---

## 4. Database Execution Logic — Atomic Checkout

When the user taps **"Confirm Transaction"**, the app executes a compound SQLite transaction. This mirrors the existing `adjustStock` pattern in `inventoryStore.ts` but handles **multiple items** in a single atomic batch.

### Execution Flow

```
User taps "Confirm Transaction"
        │
        ▼
┌─────────────────────────────────────┐
│  1. BEGIN TRANSACTION               │
│  2. INSERT → transactions table     │  ← single row, total_amount
│  3. FOR EACH cart item:             │
│     a. INSERT → transaction_details │  ← qty, unit_price snapshot
│     b. UPDATE → inventory_items     │  ← decrement quantity
│     c. UPDATE → last_restock_date   │  ← (skip for SALE type)
│  4. COMMIT                          │
└─────────────────────────────────────┘
        │
        ▼
  clearCart() → showToast("✓ Sale recorded") → dismiss modal
  → loadItems() → loadTransactions()  ← refresh global state
```

### Implementation Reference

```typescript
// Inside a checkout handler function
const confirmCheckout = async () => {
  const db = await getDb();
  const cart = useCartStore.getState().cart;
  const total = useCartStore.getState().getTotal();

  try {
    await db.execAsync('BEGIN TRANSACTION;');

    // 1. Create the parent transaction record
    const txResult = await db.runAsync(
      `INSERT INTO transactions (action_type, total_amount) VALUES (?, ?)`,
      ['SALE', total]
    );
    const txId = txResult.lastInsertRowId;

    // 2. Process each cart item
    for (const item of cart) {
      await db.runAsync(
        `INSERT INTO transaction_details (transaction_id, item_id, quantity_changed, unit_price_at_time) VALUES (?, ?, ?, ?)`,
        [txId, item.item_id, -item.qty, item.retail_price]
      );
      await db.runAsync(
        `UPDATE inventory_items SET quantity = quantity - ? WHERE item_id = ?`,
        [item.qty, item.item_id]
      );
    }

    await db.execAsync('COMMIT;');

    // 3. Post-commit cleanup
    useCartStore.getState().clearCart();
    showToast('Transaction saved successfully!', 'success');
    loadItems();       // refresh inventory state
    loadTransactions(); // refresh transaction logs
  } catch (error) {
    await db.execAsync('ROLLBACK;');
    showToast('Transaction failed. No changes were made.', 'error');
    console.error('Checkout failed:', error);
  }
};
```

### Why ROLLBACK Matters
If the app crashes or an error occurs between `BEGIN` and `COMMIT` (e.g., a corrupted row, constraint violation), the `ROLLBACK` in the `catch` block ensures **zero partial writes**. The inventory quantities and transaction logs remain perfectly consistent.

---

## 5. Edge Cases & Defensive Logic

Sari-sari stores move fast. The interface must proactively prevent common mistakes.

| Scenario | Handling |
|:---|:---|
| **Out of stock** (`quantity === 0`) | Card is visually dimmed. Tap shows toast: *"Out of stock. Restock first."* |
| **Cart exceeds available stock** | `addToCart` silently caps at `stock_available`. Toast: *"Only X units available."* |
| **Accidental navigation** | If `cart.length > 0` and user tries to leave POS tab, trigger `Alert.alert()`: *"Discard cart? You have X items pending."* |
| **Concurrent stock changes** | On checkout, re-validate each item's actual quantity from SQLite before committing. If stale, show error and abort. |
| **Negative change amount** | Checkout button stays disabled. Red "Insufficient" indicator is clearly visible. |
| **Rapid double-tap on Confirm** | Disable button immediately on first press (set `isProcessing` state). Re-enable only after the transaction completes or fails. |
| **Empty cart checkout** | Cart Bar is hidden when `cart.length === 0`. Checkout modal cannot be opened. |

### Future Consideration: Utang (Credit Sales)
Sari-sari stores commonly extend credit (*utang*). A future enhancement could add a toggle in the Checkout Modal: **"Mark as Utang"**. When enabled:
- Bypasses the Cash Received requirement.
- Links the transaction to a `customer_name` field (requires a `customers` table addition).
- Displays a distinct badge on the transaction in Audit Logs.

This is explicitly **out of scope for Phase 3** but the cart architecture supports it without structural changes.

---

## 6. Component File Structure

```
temp_app/
├── store/
│   ├── inventoryStore.ts     ← existing (untouched)
│   └── cartStore.ts          ← NEW
├── app/(tabs)/
│   ├── pos.tsx               ← NEW (main POS screen)
│   └── _layout.tsx           ← MODIFY (add POS tab)
├── components/
│   ├── CartBar.tsx            ← NEW (floating bottom bar)
│   ├── CheckoutModal.tsx      ← NEW (receipt + payment flow)
│   └── CartItemsList.tsx      ← NEW (mini-modal swipe-to-delete list)
```

---

## 7. How This Sets Up Phase 4 (The AI)

By structuring the POS logic through a dedicated Zustand cart store with pure action methods, the AI integration becomes a **thin mapping layer** rather than a complex rewrite:

| User Says (Tagalog/English) | AI Action | Zustand Call |
|:---|:---|:---|
| *"Bumili ng dalawang Coke"* | Parse intent → SALE, item: Coke, qty: 2 | `addToCart({ item_id: 5, qty: 2, ... })` |
| *"Cancel yung Chippy"* | Parse intent → REMOVE, item: Chippy | `removeFromCart(12)` |
| *"Checkout na"* | Parse intent → CONFIRM | `confirmCheckout()` |
| *"Magkano na lahat?"* | Parse intent → READ_TOTAL | `getTotal()` → respond with ₱XX |

The AI doesn't need to understand SQLite. It calls the same store methods the UI does. The POS screen reactively updates because both manual taps and AI commands mutate the same Zustand state.