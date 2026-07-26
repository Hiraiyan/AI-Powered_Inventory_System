# Master Implementation Blueprint v2.0
## AI-Powered Offline-First POS & Inventory Management System

**Project:** AIPOS — Sari-Sari Store POS & Inventory System
**Target Device:** Budget Android phones (3–6 GB RAM, LCD screens, outdoor usage)
**Target Workspace:** `e:\00_Folder\AIPOS_v2`
**Execution Model:** This document is written for a junior coding AI model to execute mechanically. Every file path, type, algorithm, and edge case is specified. **Do NOT deviate.**

---

## Table of Contents

1. [Architectural Review & Enhancements](#1-architectural-review--enhancements)
2. [Technology Locks & Constraints](#2-technology-locks--constraints)
3. [File Structure (Complete)](#3-file-structure-complete)
4. [TypeScript Type Definitions](#4-typescript-type-definitions)
5. [Database Schema & Initialization](#5-database-schema--initialization)
6. [State Management (Zustand Stores)](#6-state-management-zustand-stores)
7. [Offline NLU Voice Pipeline](#7-offline-nlu-voice-pipeline)
8. [UI Component Specifications](#8-ui-component-specifications)
9. [Screen Specifications](#9-screen-specifications)
10. [Mode 3: Gemma LLM (Deferred)](#10-mode-3-gemma-llm-deferred)
11. [Step-by-Step Execution Checklist](#11-step-by-step-execution-checklist)
12. [Progress Tracker & Deviation Log](#12-progress-tracker--deviation-log)

---

## 1. Architectural Review & Enhancements

> [!IMPORTANT]
> These are critical issues found in the original blueprint that MUST be addressed during implementation.

### 1.1 Critical Issues Found

#### Issue #1: Missing `isProcessing` Lock in `inventoryStore.ts`
- **Problem:** The `inventoryStore` defines `isProcessing` in documentation but the actual code **never declares or uses it**. The `adjustStock` method has no guard. Double-tapping checkout or concurrent voice + manual writes will duplicate transactions.
- **Fix:** Add `isProcessing: boolean` to store state. Wrap `adjustStock` and the new `checkout` action with `if (get().isProcessing) return;` guard + set/unset pattern.

#### Issue #2: `adjustStock` Does Single-Item Operations — No Multi-Item Checkout
- **Problem:** The current `adjustStock(itemId, quantityChanged, actionType, totalAmount)` processes one item at a time. A real POS checkout with 5 items in the cart requires 5 separate SQL transactions with 5 separate `transaction_id` records — semantically wrong and non-atomic.
- **Fix:** Create a dedicated `checkout(cartItems: CartItem[])` method that wraps ALL items in a single `BEGIN TRANSACTION` → loop → `COMMIT` block. One `transaction_id` per checkout, with one `transaction_details` row per cart item.

#### Issue #3: No `PRAGMA foreign_keys = ON`
- **Problem:** SQLite has foreign keys disabled by default. The `FOREIGN KEY` constraints in the schema are cosmetic — SQLite will silently allow orphaned `transaction_details` rows pointing to deleted items.
- **Fix:** Execute `PRAGMA foreign_keys = ON;` immediately after opening the database, before any other operations.

#### Issue #4: Missing Database Indexes
- **Problem:** No indexes on `inventory_items.category`, `inventory_items.name`, `transactions.timestamp`, or `transaction_details.transaction_id`. Queries with `WHERE category = ?`, `ORDER BY timestamp DESC`, and `JOIN` on `transaction_id` will perform full table scans as item/transaction count grows.
- **Fix:** Add explicit `CREATE INDEX IF NOT EXISTS` statements.

#### Issue #5: Speech Service Leaks Event Listeners
- **Problem:** `startListening()` in `speechService.ts` creates `result` and `error` listeners but never stores or returns the listener handles. They cannot be cleaned up, causing memory leaks if voice is used repeatedly.
- **Fix:** Return listener handles and provide a `cleanup()` function.

#### Issue #6: NLU Engine Only Normalizes English Number Words
- **Problem:** Despite the architectural directive to "parse Tagalog directly", `normalizeText()` only maps English words (`one`, `two`, `three`). Tagalog numbers (`isa`, `dalawa`, `tatlo`, `apat`, `lima`, etc.) are **not mapped**.
- **Fix:** Add complete Tagalog number word mapping to `WORD_TO_DIGIT`.

#### Issue #7: NLU Intent Keywords Missing Tagalog Verbs
- **Problem:** `classifyIntent()` uses mostly English keywords (`add`, `get`, `buy`). The documented Tagalog intents (`bili`, `pabili`, `tanggalin`, `bawas`, `bayad`, `tapos`) are partially missing.
- **Fix:** Merge both English and Tagalog keywords into each intent category.

#### Issue #8: `translationService.ts` Exists But Should Be Removed
- **Problem:** The System Critique explicitly recommends bypassing translation to avoid 60MB downloads and brand name corruption. Yet `translationService.ts` is still in the codebase and `ye-expo-mlkit-translate` is still in `package.json`.
- **Fix:** Remove the file and the dependency. The NLU engine handles both Tagalog and English directly.

#### Issue #9: Expo Router Not Wired
- **Problem:** `index.ts` uses `registerRootComponent(App)` pointing to `App.tsx` — a plain React Native entry. Expo Router requires the entry point to be `expo-router/entry`. The file-based routing in `app/(tabs)/` is completely disconnected.
- **Fix:** Change `index.ts` to `import 'expo-router/entry';` and delete `App.tsx`.

#### Issue #10: No `types/` Directory for Shared Type Definitions
- **Problem:** Types like `InventoryItem`, `CartItem`, `Transaction` are scattered across store files. Components importing from `store/inventoryStore` just to get types creates tight coupling.
- **Fix:** Create `types/index.ts` with all shared interfaces. Stores and components import from there.

#### Issue #11: Missing `global.css` for NativeWind v4
- **Problem:** NativeWind v4 requires a `global.css` file imported at the root layout. Without it, Tailwind classes will not resolve.
- **Fix:** Create `global.css` with `@tailwind base; @tailwind components; @tailwind utilities;` and import in root `_layout.tsx`.

#### Issue #12: `expo-sqlite` SDK 57 Has `withTransactionAsync`
- **Problem:** The code manually calls `BEGIN TRANSACTION` / `COMMIT` / `ROLLBACK`. Expo SDK 57's `expo-sqlite` provides `withTransactionAsync()` and `withExclusiveTransactionAsync()` which handle this automatically with proper error handling.
- **Fix:** Use `db.withTransactionAsync(async () => { ... })` instead of manual transaction management.

#### Issue #13: No Quantity Validation on Stock Operations
- **Problem:** `adjustStock` calculates `newQty = item.quantity + quantityChanged` but never checks if `newQty < 0`. A sale of 10 units when only 3 remain would write `-7` to the database.
- **Fix:** Add validation: `if (newQty < 0) throw new Error('Insufficient stock')`.

#### Issue #14: Mock Data Missing Categories for Household & Personal Care
- **Problem:** Real sari-sari stores carry laundry soap (Tide sachets), shampoo (Palmolive sachets), toothpaste (Colgate sachets), cooking oil, rice, eggs, and cigarettes. The 52-item mock data only covers Beverages, Dairy, Coffee, Noodles, Snacks, Condiments, and Canned Goods.
- **Fix:** Expand mock data to include `Household`, `Personal Care`, `Rice & Grains`, and `Tobacco` categories. Target 70+ items.

---

### 1.2 High-Leverage Enhancements (New Features)

| Enhancement | Rationale |
|---|---|
| **`useDbProvider` hook** | Centralize database initialization via `<SQLiteProvider>` from expo-sqlite SDK 57 instead of manual singleton pattern |
| **Expo Router typed routes** | Use `expo-router`'s typed route generation for compile-time route safety |
| **`expo-haptics`** integration | Add haptic feedback on cart add/remove and checkout confirmation for tactile UX |
| **`expo-speech` (TTS)** | Speak the cart total after voice checkout command for hands-free confirmation |
| **Optimistic cart updates** | Cart operations should update UI immediately, with SQLite writes batched at checkout |
| **Database backup to JSON** | Scheduled JSON dump of `inventory_items` + `transactions` tables to `FileSystem.documentDirectory` |
| **Receipt generation** | Generate printable HTML receipt via `expo-print` after successful checkout |
| **Error boundary** | Wrap root layout in an error boundary to prevent white-screen crashes |

---

## 2. Technology Locks & Constraints

> [!CAUTION]
> The junior coding model MUST NOT substitute any of these. No Drizzle ORM, no AsyncStorage, no FlatList, no Expo Go.

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Framework | Expo SDK | 57 | React Native 0.86 |
| Routing | expo-router | ~57.0.x | File-based navigation |
| Styling | NativeWind | v4 | With `nativewind/preset` in `tailwind.config.js` |
| CSS Engine | Tailwind CSS | v3.x | Content paths must include `app/**` and `components/**` |
| State | Zustand | ^5.x | Two stores: cart (volatile) + inventory (SQLite-backed) |
| Database | expo-sqlite | ~57.0.x | WAL mode, foreign keys ON |
| List Rendering | @shopify/flash-list | ^2.x | For ALL product grids. Never use FlatList. |
| Icons | lucide-react-native | ^1.x | Consistent icon set |
| Fuzzy Matching | fast-levenshtein | ^3.x | String distance for NLU item resolver |
| Speech | expo-speech-recognition | ^56.x | On-device, offline, `fil-PH` locale |
| Haptics | expo-haptics | ~57.x | Tactile feedback |
| TTS | expo-speech | ~57.x | Speak totals after voice commands |
| Bottom Sheet | @gorhom/bottom-sheet | ^5.x | Native spring animation modals |
| Blur | expo-blur | ~57.x | Translucent tab bar background |
| Animations | react-native-reanimated | ^3.x | Required by NativeWind + bottom-sheet |
| Gestures | react-native-gesture-handler | ^2.x | Required by bottom-sheet |
| Charts | react-native-gifted-charts | ^1.x | Sales analytics visualizations |
| SVG | react-native-svg | — | Required by gifted-charts |
| Print | expo-print | ~57.x | HTML-to-PDF receipt generation |
| Share | expo-sharing | ~57.x | Native share sheet for receipts/reports |
| Safe Area | react-native-safe-area-context | — | Auto-installed by Expo |

### Build Constraints
- **MUST use Expo Development Build** (`npx expo prebuild` → `npx expo run:android`). Expo Go CANNOT run `expo-speech-recognition`.
- **Target Android API:** 24+ (Android 7.0+)
- **`babel.config.js`** must include `nativewind/babel` preset
- **`metro.config.js`** must include NativeWind's `withNativeWind` wrapper

---

## 3. File Structure (Complete)

```
AIPOS_New_Test1/
├── app/
│   ├── (tabs)/
│   │   ├── _layout.tsx              # Tab navigator with BlurView background + Lucide icons
│   │   ├── index.tsx                # Dashboard: Revenue metrics, low stock alerts, quick actions
│   │   ├── pos.tsx                  # POS: FlashList product grid + cart bar + checkout flow
│   │   ├── inventory.tsx            # Inventory: Stock management, search, filters, add/edit
│   │   ├── analytics.tsx            # Analytics: Gifted-Charts sales visualizations + PDF export
│   │   ├── logs.tsx                 # Logs: Transaction audit trail grouped by date
│   │   └── chat.tsx                 # Mode 3: Gemma LLM chat (deferred, shows placeholder)
│   ├── _layout.tsx                  # Root layout: SQLiteProvider + SafeArea + ErrorBoundary + global.css import
│   └── +not-found.tsx               # 404 screen
├── components/
│   ├── ui/
│   │   ├── Toast.tsx                # Animated toast notification component
│   │   ├── EmptyState.tsx           # Reusable empty state with icon + message
│   │   ├── LoadingSpinner.tsx       # Full-screen loading indicator
│   │   └── StatusBadge.tsx          # Stock status badge (Healthy/Low/Critical)
│   ├── pos/
│   │   ├── ProductCard.tsx          # Individual product card with stepper
│   │   ├── CategoryPills.tsx        # Horizontal scrollable category filters
│   │   ├── SearchBar.tsx            # Search input with debounce
│   │   ├── CartBar.tsx              # Floating bottom cart summary bar
│   │   ├── CheckoutModal.tsx        # Bottom sheet checkout flow
│   │   └── CartItemRow.tsx          # Single cart item row (in checkout modal)
│   ├── voice/
│   │   ├── VoiceButton.tsx          # Push-to-talk FAB button
│   │   └── VoiceFeedback.tsx        # Listening state overlay with waveform
│   ├── inventory/
│   │   ├── AddItemModal.tsx         # Bottom sheet form for adding new items
│   │   ├── ItemDetailModal.tsx      # Bottom sheet for viewing/editing/restocking an item
│   │   └── StockAlertCard.tsx       # Dashboard alert card for low/critical stock
│   └── analytics/
│       ├── RevenueChart.tsx         # Bar/line chart for revenue over time
│       └── TopProductsChart.tsx     # Horizontal bar chart for best sellers
├── database/
│   ├── db.ts                        # SQLite init, WAL, foreign keys, schema, indexes, seeder
│   └── mockData.ts                  # 70+ realistic Filipino sari-sari store products
├── store/
│   ├── cartStore.ts                 # Volatile cart state (in-memory only)
│   └── inventoryStore.ts            # SQLite-backed inventory + transactions + isProcessing lock
├── services/
│   ├── speechService.ts             # expo-speech-recognition wrapper with cleanup
│   ├── nluEngine.ts                 # Direct Tagalog+English NLU: normalize, classify, extract
│   ├── itemResolver.ts              # Levenshtein fuzzy matcher
│   ├── commandExecutor.ts           # Intent → Zustand store action bridge
│   └── ttsService.ts                # expo-speech wrapper for spoken confirmations
├── types/
│   └── index.ts                     # ALL shared TypeScript interfaces and types
├── constants/
│   └── categories.ts                # Category list with icons for pills
├── hooks/
│   ├── useDebounce.ts               # Debounce hook for search input
│   └── useVoicePipeline.ts          # Orchestrates the full speech→NLU→execute pipeline
├── utils/
│   └── formatters.ts                # Currency formatter (₱), date formatter, stock status helper
├── global.css                       # @tailwind base/components/utilities
├── tailwind.config.js               # Theme tokens, high-contrast colors, font family
├── babel.config.js                  # nativewind/babel preset
├── metro.config.js                  # withNativeWind wrapper
├── nativewind-env.d.ts              # NativeWind type declarations
├── app.json                         # Expo config with plugins + permissions
├── package.json                     # Dependency manifest
├── tsconfig.json                    # TypeScript config extending expo/tsconfig.base
├── index.ts                         # Entry: import 'expo-router/entry'
├── AGENTS.md                        # Instructions for coding agents
└── progress.md                      # Implementation progress tracker (created by coding model)
```

---

## 4. TypeScript Type Definitions

**File:** `types/index.ts`

```typescript
// ============================================================
// DATABASE ROW TYPES (match SQLite columns exactly)
// ============================================================

export interface Supplier {
  supplier_id: string;
  name: string;
  contact_number: string | null;
  location: string | null;
}

export interface InventoryItemRow {
  item_id: number;
  name: string;
  category: string;
  supplier_id: string | null;
  unit_type: UnitType;
  quantity: number;
  min_stock_threshold: number;
  cost_price: number;
  retail_price: number;
  last_restock_date: string | null;
}

export interface TransactionRow {
  transaction_id: number;
  action_type: ActionType;
  timestamp: string;
  total_amount: number;
}

export interface TransactionDetailRow {
  detail_id: number;
  transaction_id: number;
  item_id: number;
  quantity_changed: number;
  unit_price_at_time: number;
}

// ============================================================
// APPLICATION TYPES (enriched / derived)
// ============================================================

export type UnitType = 'pcs' | 'bags' | 'kg' | 'liters' | 'sachets' | 'rolls' | 'sticks';
export type ActionType = 'SALE' | 'RESTOCK' | 'MANUAL_ADJUST';
export type StockStatus = 'healthy' | 'low' | 'critical' | 'out_of_stock';

/** Inventory item joined with supplier info */
export interface InventoryItem extends InventoryItemRow {
  supplier_name: string | null;
  supplier_contact: string | null;
}

/** Cart item — volatile, in-memory only */
export interface CartItem {
  item_id: number;
  name: string;
  retail_price: number;
  cost_price: number;
  qty: number;
  stock_available: number;
  unit_type: UnitType;
  category: string;
}

/** Transaction with joined details for display */
export interface TransactionWithDetails extends TransactionRow {
  details: Array<{
    detail_id: number;
    item_id: number;
    item_name: string;
    quantity_changed: number;
    unit_price_at_time: number;
  }>;
}

/** NLU parsed entity from voice input */
export interface ParsedEntity {
  quantity: number;
  itemString: string;
}

/** NLU intent types */
export type Intent = 'ADD' | 'REMOVE' | 'PAY' | 'CHECKOUT' | 'QUERY';

/** Resolved item from fuzzy matching */
export interface ResolvedItem {
  item_id: number;
  name: string;
  confidence: number; // 0–1
}

/** Command execution result */
export interface ExecutionResult {
  success: boolean;
  message: string;
}

/** Toast notification data */
export interface ToastData {
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  visible: boolean;
}

/** Mock item shape (for seeder) */
export interface MockItem {
  name: string;
  category: string;
  unit_type: UnitType;
  quantity: number;
  min_stock_threshold: number;
  cost_price: number;
  retail_price: number;
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

/** Determine stock status from quantity and threshold */
export const getStockStatus = (quantity: number, threshold: number): StockStatus => {
  if (quantity <= 0) return 'out_of_stock';
  if (quantity <= threshold * 0.5) return 'critical';
  if (quantity <= threshold) return 'low';
  return 'healthy';
};
```

---

## 5. Database Schema & Initialization

**File:** `database/db.ts`

### 5.1 Schema DDL (Exact SQL)

```sql
-- Execute these in order via db.execAsync()

-- 1. Enable WAL mode for concurrent reads during writes
PRAGMA journal_mode = WAL;

-- 2. Enable foreign key enforcement (OFF by default in SQLite)
PRAGMA foreign_keys = ON;

-- 3. Suppliers table
CREATE TABLE IF NOT EXISTS suppliers (
    supplier_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    contact_number TEXT,
    location TEXT
);

-- 4. Inventory items table
CREATE TABLE IF NOT EXISTS inventory_items (
    item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    supplier_id TEXT,
    unit_type TEXT NOT NULL DEFAULT 'pcs',
    quantity REAL NOT NULL DEFAULT 0 CHECK(quantity >= 0),
    min_stock_threshold REAL NOT NULL DEFAULT 5,
    cost_price REAL NOT NULL CHECK(cost_price >= 0),
    retail_price REAL NOT NULL CHECK(retail_price >= 0),
    last_restock_date DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE SET NULL
);

-- 5. Transactions table (one row per checkout/restock/adjustment event)
CREATE TABLE IF NOT EXISTS transactions (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    action_type TEXT NOT NULL CHECK(action_type IN ('SALE', 'RESTOCK', 'MANUAL_ADJUST')),
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    total_amount REAL NOT NULL DEFAULT 0
);

-- 6. Transaction details (one row per item in a transaction)
CREATE TABLE IF NOT EXISTS transaction_details (
    detail_id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    quantity_changed REAL NOT NULL,
    unit_price_at_time REAL NOT NULL,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES inventory_items(item_id) ON DELETE RESTRICT
);

-- 7. Performance indexes
CREATE INDEX IF NOT EXISTS idx_items_category ON inventory_items(category);
CREATE INDEX IF NOT EXISTS idx_items_name ON inventory_items(name);
CREATE INDEX IF NOT EXISTS idx_transactions_timestamp ON transactions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_tx_details_transaction ON transaction_details(transaction_id);
CREATE INDEX IF NOT EXISTS idx_tx_details_item ON transaction_details(item_id);
```

### 5.2 Initialization Pattern

```typescript
// database/db.ts
import * as SQLite from 'expo-sqlite';
import { INITIAL_MOCK_ITEMS, DEFAULT_SUPPLIERS } from './mockData';

// Use this function as the `onInit` callback for <SQLiteProvider>
export const initializeDatabase = async (db: SQLite.SQLiteDatabase) => {
  // PRAGMAs first
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');

  // Create tables
  await db.execAsync(SCHEMA_DDL); // The full DDL string above

  // Seed if empty
  const result = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM inventory_items'
  );

  if (result && result.count === 0) {
    await db.withTransactionAsync(async () => {
      for (const s of DEFAULT_SUPPLIERS) {
        await db.runAsync(
          'INSERT INTO suppliers (supplier_id, name, contact_number, location) VALUES (?, ?, ?, ?)',
          [s.supplier_id, s.name, s.contact_number, s.location]
        );
      }
      for (let i = 0; i < INITIAL_MOCK_ITEMS.length; i++) {
        const item = INITIAL_MOCK_ITEMS[i];
        const supplierId = DEFAULT_SUPPLIERS[i % DEFAULT_SUPPLIERS.length].supplier_id;
        await db.runAsync(
          `INSERT INTO inventory_items (name, category, supplier_id, unit_type, quantity, min_stock_threshold, cost_price, retail_price)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [item.name, item.category, supplierId, item.unit_type, item.quantity, item.min_stock_threshold, item.cost_price, item.retail_price]
        );
      }
    });
  }
};
```

### 5.3 Root Layout Database Provider

```typescript
// app/_layout.tsx
import { SQLiteProvider } from 'expo-sqlite';
import { initializeDatabase } from '../database/db';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="inventory.db" onInit={initializeDatabase}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="+not-found" />
      </Stack>
    </SQLiteProvider>
  );
}
```

---

## 6. State Management (Zustand Stores)

### 6.1 Cart Store — `store/cartStore.ts`

**Purpose:** Volatile, in-memory cart for the active POS checkout session. Never touches SQLite. Cleared after each successful checkout.

```typescript
import { create } from 'zustand';
import type { CartItem } from '../types';

interface CartState {
  cart: CartItem[];

  // Actions
  addToCart: (item: Omit<CartItem, 'qty'>) => boolean;
  reduceFromCart: (itemId: number) => void;
  removeFromCart: (itemId: number) => void;
  clearCart: () => void;

  // Computed (called imperatively)
  getTotal: () => number;
  getItemCount: () => number;
  getCartItem: (itemId: number) => CartItem | undefined;
}
```

**Key Business Rules:**
1. `addToCart` MUST return `false` and do nothing if `existing.qty >= item.stock_available`
2. `addToCart` MUST return `false` if `item.stock_available <= 0`
3. `reduceFromCart` MUST remove the item entirely if `qty` drops to 0
4. `clearCart` MUST set `cart` to `[]` (called after successful checkout)

### 6.2 Inventory Store — `store/inventoryStore.ts`

**Purpose:** SQLite-backed persistent state for inventory items, transactions, and UI locks.

```typescript
import { create } from 'zustand';
import { useSQLiteContext } from 'expo-sqlite';
import type { InventoryItem, TransactionWithDetails, ToastData, CartItem } from '../types';

interface InventoryState {
  items: InventoryItem[];
  transactions: TransactionWithDetails[];
  isLoading: boolean;
  isProcessing: boolean; // ← CRITICAL: UI execution lock
  toast: ToastData;

  // Database actions
  loadItems: (db: SQLiteDatabase) => Promise<void>;
  loadTransactions: (db: SQLiteDatabase) => Promise<void>;
  addItem: (db: SQLiteDatabase, item: Omit<InventoryItem, 'item_id' | 'last_restock_date' | 'created_at' | 'supplier_name' | 'supplier_contact'>) => Promise<void>;
  updateItem: (db: SQLiteDatabase, item: InventoryItem) => Promise<void>;
  adjustStock: (db: SQLiteDatabase, itemId: number, quantityChanged: number, actionType: ActionType) => Promise<void>;
  checkout: (db: SQLiteDatabase, cartItems: CartItem[]) => Promise<boolean>;

  // UI actions
  showToast: (message: string, type: ToastData['type']) => void;
  hideToast: () => void;
}
```

**Key Business Rules:**

1. **`isProcessing` lock pattern** — EVERY write operation MUST:
   ```typescript
   if (get().isProcessing) return; // Guard
   set({ isProcessing: true });
   try {
     // ... database operations ...
   } catch (err) {
     // ... error handling ...
   } finally {
     set({ isProcessing: false }); // Always release
   }
   ```

2. **`checkout` method** — The most critical operation:
   ```typescript
   checkout: async (db, cartItems) => {
     if (get().isProcessing) return false;
     if (cartItems.length === 0) return false;
     set({ isProcessing: true });

     try {
       const totalAmount = cartItems.reduce((sum, item) => sum + (item.retail_price * item.qty), 0);

       await db.withTransactionAsync(async () => {
         // 1. Insert single transaction record
         const txResult = await db.runAsync(
           'INSERT INTO transactions (action_type, total_amount) VALUES (?, ?)',
           ['SALE', totalAmount]
         );
         const transactionId = txResult.lastInsertRowId;

         // 2. For each cart item: deduct stock + insert detail
         for (const cartItem of cartItems) {
           // Verify current stock (race condition guard)
           const current = await db.getFirstAsync<{ quantity: number }>(
             'SELECT quantity FROM inventory_items WHERE item_id = ?',
             [cartItem.item_id]
           );
           if (!current || current.quantity < cartItem.qty) {
             throw new Error(`Insufficient stock for ${cartItem.name}`);
           }

           await db.runAsync(
             'UPDATE inventory_items SET quantity = quantity - ? WHERE item_id = ?',
             [cartItem.qty, cartItem.item_id]
           );

           await db.runAsync(
             'INSERT INTO transaction_details (transaction_id, item_id, quantity_changed, unit_price_at_time) VALUES (?, ?, ?, ?)',
             [transactionId, cartItem.item_id, -cartItem.qty, cartItem.retail_price]
           );
         }
       });

       // Reload data
       await get().loadItems(db);
       await get().loadTransactions(db);
       get().showToast(`Sale completed! ₱${totalAmount.toFixed(2)}`, 'success');
       return true;
     } catch (err) {
       console.error('Checkout failed:', err);
       get().showToast('Checkout failed. Please try again.', 'error');
       return false;
     } finally {
       set({ isProcessing: false });
     }
   }
   ```

3. **`loadTransactions` with details** — Join transaction_details with item names:
   ```sql
   SELECT t.*, td.detail_id, td.item_id, td.quantity_changed, td.unit_price_at_time,
          i.name as item_name
   FROM transactions t
   LEFT JOIN transaction_details td ON t.transaction_id = td.transaction_id
   LEFT JOIN inventory_items i ON td.item_id = i.item_id
   ORDER BY t.timestamp DESC
   LIMIT 200
   ```
   Then group `details` by `transaction_id` in TypeScript.

> [!IMPORTANT]
> The database instance (`db`) is passed as a parameter to every store action. This is because `useSQLiteContext()` is a React hook and cannot be called inside Zustand. Components call store actions like: `inventoryStore.checkout(db, cart)` where `db = useSQLiteContext()`.

---

## 7. Offline NLU Voice Pipeline

### 7.1 Architecture (Revised — No Translation Step)

```
┌─────────────────────────────────────────────────────────────────┐
│                    VOICE COMMAND PIPELINE                         │
│                                                                   │
│  [Push-to-Talk]  →  [STT: fil-PH]  →  [Normalize Tagalog+EN]   │
│       ↓                                      ↓                   │
│  [VoiceButton]      [speechService]    [nluEngine]               │
│                                              ↓                   │
│                                    [classifyIntent]              │
│                                    [extractEntities]             │
│                                              ↓                   │
│                                    [itemResolver]                │
│                                    (Levenshtein)                 │
│                                              ↓                   │
│                                    [commandExecutor]             │
│                                    (Zustand dispatch)            │
└─────────────────────────────────────────────────────────────────┘
```

> [!WARNING]
> There is NO translation step. We removed `ye-expo-mlkit-translate` and `translationService.ts`. The NLU engine handles mixed Tagalog/English input directly.

### 7.2 Speech Service — `services/speechService.ts`

```typescript
import { ExpoSpeechRecognitionModule, type ExpoSpeechRecognitionNativeEventMap } from 'expo-speech-recognition';

type ListenerCleanup = { remove: () => void };

interface SpeechListeners {
  result: ListenerCleanup;
  error: ListenerCleanup;
  end: ListenerCleanup;
}

let activeListeners: SpeechListeners | null = null;

export const requestSpeechPermissions = async (): Promise<boolean> => {
  const result = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
  return result.granted;
};

export const startListening = async (
  onResult: (text: string, isFinal: boolean) => void,
  onError: (err: string) => void,
  onEnd: () => void
): Promise<void> => {
  // Clean up any existing listeners first
  cleanup();

  const hasPermission = await requestSpeechPermissions();
  if (!hasPermission) {
    onError('Microphone permission denied');
    return;
  }

  // Register listeners and store handles for cleanup
  activeListeners = {
    result: ExpoSpeechRecognitionModule.addListener('result', (event) => {
      if (event.results && event.results.length > 0) {
        onResult(event.results[0].transcript, event.isFinal);
      }
    }),
    error: ExpoSpeechRecognitionModule.addListener('error', (event) => {
      onError(event.error || 'Speech recognition error');
    }),
    end: ExpoSpeechRecognitionModule.addListener('end', () => {
      onEnd();
    }),
  };

  ExpoSpeechRecognitionModule.start({
    lang: 'fil-PH',
    interimResults: true,
    requiresOnDeviceRecognition: true,
  });
};

export const stopListening = (): void => {
  ExpoSpeechRecognitionModule.stop();
};

export const cleanup = (): void => {
  if (activeListeners) {
    activeListeners.result.remove();
    activeListeners.error.remove();
    activeListeners.end.remove();
    activeListeners = null;
  }
};
```

### 7.3 NLU Engine — `services/nluEngine.ts`

**Complete Tagalog + English number normalization:**

```typescript
const WORD_TO_DIGIT: Record<string, number> = {
  // English
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, hundred: 100,

  // Tagalog
  isa: 1, dalawa: 2, tatlo: 3, apat: 4, lima: 5,
  anim: 6, pito: 7, walo: 8, siyam: 9, sampu: 10,
  // Common Tagalog spoken forms
  isang: 1, dalawang: 2, tatlong: 3, apat_na: 4, limang: 5,
  animna: 6, pitong: 7, walong: 8, siyam_na: 9,
};
```

**Complete intent keywords (Tagalog + English merged):**

```typescript
const INTENT_KEYWORDS: Record<Intent, string[]> = {
  ADD: [
    // English
    'add', 'get', 'sold', 'give me', 'buy', 'want', 'need',
    // Tagalog
    'bili', 'pabili', 'kuha', 'pakuha', 'dagdag', 'gusto ko',
  ],
  REMOVE: [
    // English
    'remove', 'subtract', 'cancel', 'delete', 'take out',
    // Tagalog
    'tanggalin', 'bawas', 'bawasan', 'alisin', 'wag na',
  ],
  PAY: [
    'pay', 'payment', 'cash', 'bayad', 'magbayad', 'here is',
  ],
  CHECKOUT: [
    'checkout', 'check out', 'done', 'finish', 'total',
    'tapos', 'tapos na', 'magkano', 'singil',
  ],
  QUERY: [
    'how much', 'how many', 'price of', 'stock of',
    'magkano', 'ilan', 'presyo', 'may stock ba',
  ],
};
```

**Entity extraction with Tagalog linker handling:**

```typescript
export const extractEntities = (text: string): ParsedEntity[] => {
  let cleaned = text;
  // Remove intent keywords
  for (const keywords of Object.values(INTENT_KEYWORDS)) {
    for (const kw of keywords) {
      cleaned = cleaned.replace(new RegExp(`\\b${escapeRegex(kw)}\\b`, 'gi'), '');
    }
  }

  // Split on conjunctions: English "and" + Tagalog "at" / "tapos"
  // Be careful: "at" is also a common English word, but in Filipino POS
  // context it is almost always a conjunction
  const segments = cleaned
    .split(/\band\b|\bat\b|\btapos\b/i)
    .map(s => s.trim())
    .filter(s => s.length > 0);

  const entities: ParsedEntity[] = [];

  for (const segment of segments) {
    // Pattern 1: "2 coke" or "dalawang coke" (quantity before item)
    const matchQtyFirst = segment.match(/^(\d+)\s+(.+)$/);
    // Pattern 2: "coke 2" (item before quantity — less common but valid)
    const matchQtyLast = segment.match(/^(.+?)\s+(\d+)$/);

    if (matchQtyFirst) {
      entities.push({
        quantity: parseInt(matchQtyFirst[1], 10),
        itemString: matchQtyFirst[2].trim(),
      });
    } else if (matchQtyLast) {
      entities.push({
        quantity: parseInt(matchQtyLast[2], 10),
        itemString: matchQtyLast[1].trim(),
      });
    } else if (segment.length > 0) {
      // No quantity specified → default to 1
      entities.push({ quantity: 1, itemString: segment.trim() });
    }
  }

  return entities;
};

// Helper: escape regex special characters in keyword strings
const escapeRegex = (str: string): string =>
  str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
```

### 7.4 Item Resolver — `services/itemResolver.ts`

No changes needed. The current algorithm is correct. Keep confidence threshold at `0.5`.

### 7.5 Command Executor — `services/commandExecutor.ts`

```typescript
import { useCartStore } from '../store/cartStore';
import { useInventoryStore } from '../store/inventoryStore';
import type { Intent, ResolvedItem, ExecutionResult } from '../types';

export const executeCommand = (
  intent: Intent,
  entities: Array<{ quantity: number; resolvedItem: ResolvedItem }>,
  callbacks: {
    onCheckoutIntent?: () => void;
    onQueryResult?: (message: string) => void;
  }
): ExecutionResult => {
  const cartStore = useCartStore.getState();
  const inventoryStore = useInventoryStore.getState();

  switch (intent) {
    case 'ADD': {
      let addedCount = 0;
      const messages: string[] = [];

      for (const entity of entities) {
        const item = inventoryStore.items.find(i => i.item_id === entity.resolvedItem.item_id);
        if (!item) {
          messages.push(`${entity.resolvedItem.name} not found`);
          continue;
        }

        let entityAdded = 0;
        for (let i = 0; i < entity.quantity; i++) {
          const success = cartStore.addToCart({
            item_id: item.item_id,
            name: item.name,
            retail_price: item.retail_price,
            cost_price: item.cost_price,
            stock_available: item.quantity,
            unit_type: item.unit_type as any,
            category: item.category,
          });
          if (success) entityAdded++;
        }

        if (entityAdded > 0) {
          addedCount += entityAdded;
          messages.push(`${entityAdded}x ${item.name}`);
        } else {
          messages.push(`${item.name}: not enough stock`);
        }
      }

      return {
        success: addedCount > 0,
        message: addedCount > 0
          ? `Added: ${messages.join(', ')}`
          : `Could not add: ${messages.join(', ')}`,
      };
    }

    case 'REMOVE': {
      for (const entity of entities) {
        for (let i = 0; i < entity.quantity; i++) {
          cartStore.reduceFromCart(entity.resolvedItem.item_id);
        }
      }
      return { success: true, message: `Removed items from cart` };
    }

    case 'PAY':
    case 'CHECKOUT': {
      callbacks.onCheckoutIntent?.();
      return { success: true, message: 'Opening checkout...' };
    }

    case 'QUERY': {
      const total = cartStore.getTotal();
      const count = cartStore.getItemCount();
      const message = `Cart: ${count} item(s), Total: ₱${total.toFixed(2)}`;
      callbacks.onQueryResult?.(message);
      return { success: true, message };
    }

    default:
      return { success: false, message: 'Unrecognized command' };
  }
};
```

### 7.6 Voice Pipeline Hook — `hooks/useVoicePipeline.ts`

```typescript
import { useState, useCallback, useRef, useEffect } from 'react';
import { startListening, stopListening, cleanup } from '../services/speechService';
import { normalizeText, classifyIntent, extractEntities } from '../services/nluEngine';
import { resolveItem } from '../services/itemResolver';
import { executeCommand } from '../services/commandExecutor';
import { useInventoryStore } from '../store/inventoryStore';
import type { ExecutionResult } from '../types';

interface VoicePipelineState {
  isListening: boolean;
  transcript: string;
  lastResult: ExecutionResult | null;
  error: string | null;
}

export const useVoicePipeline = (callbacks: {
  onCheckoutIntent: () => void;
}) => {
  const [state, setState] = useState<VoicePipelineState>({
    isListening: false,
    transcript: '',
    lastResult: null,
    error: null,
  });

  const items = useInventoryStore(s => s.items);

  const handlePressIn = useCallback(async () => {
    setState(s => ({ ...s, isListening: true, transcript: '', error: null, lastResult: null }));
    await startListening(
      (text, isFinal) => {
        setState(s => ({ ...s, transcript: text }));
        if (isFinal) {
          processTranscript(text);
        }
      },
      (err) => {
        setState(s => ({ ...s, error: err, isListening: false }));
      },
      () => {
        setState(s => ({ ...s, isListening: false }));
      },
    );
  }, [items]);

  const handlePressOut = useCallback(() => {
    stopListening();
  }, []);

  const processTranscript = useCallback((rawText: string) => {
    const normalized = normalizeText(rawText);
    const intent = classifyIntent(normalized);
    const rawEntities = extractEntities(normalized);

    const resolvedEntities = rawEntities
      .map(e => {
        const resolved = resolveItem(e.itemString, items);
        return resolved ? { quantity: e.quantity, resolvedItem: resolved } : null;
      })
      .filter(Boolean) as Array<{ quantity: number; resolvedItem: any }>;

    if (resolvedEntities.length === 0 && intent !== 'CHECKOUT' && intent !== 'PAY' && intent !== 'QUERY') {
      setState(s => ({ ...s, lastResult: { success: false, message: 'Could not match any items' } }));
      return;
    }

    const result = executeCommand(intent, resolvedEntities, {
      onCheckoutIntent: callbacks.onCheckoutIntent,
    });

    setState(s => ({ ...s, lastResult: result }));
  }, [items, callbacks.onCheckoutIntent]);

  // Cleanup on unmount
  useEffect(() => {
    return () => cleanup();
  }, []);

  return {
    ...state,
    handlePressIn,
    handlePressOut,
  };
};
```

### 7.7 TTS Service — `services/ttsService.ts`

```typescript
import * as Speech from 'expo-speech';

export const speakTotal = (amount: number): void => {
  const text = `Total is ${amount.toFixed(2)} pesos`;
  Speech.speak(text, {
    language: 'en-US',
    rate: 0.9,
    pitch: 1.0,
  });
};

export const speakConfirmation = (message: string): void => {
  Speech.speak(message, {
    language: 'en-US',
    rate: 0.9,
    pitch: 1.0,
  });
};

export const stopSpeaking = (): void => {
  Speech.stop();
};
```

---

## 8. UI Component Specifications

### 8.1 Design System Tokens

**File:** `tailwind.config.js`

```javascript
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        background: {
          deep: '#020203',
          base: '#050506',
          elevated: '#111115',
        },
        surface: {
          DEFAULT: 'rgba(255,255,255,0.06)',
          hover: 'rgba(255,255,255,0.10)',
          active: 'rgba(255,255,255,0.14)',
        },
        foreground: {
          DEFAULT: '#EDEDEF',
          muted: '#8A8F98',
          subtle: 'rgba(255,255,255,0.50)',
        },
        accent: {
          DEFAULT: '#5E6AD2',
          bright: '#6872D9',
          glow: 'rgba(94,106,210,0.25)',
        },
        border: {
          DEFAULT: 'rgba(255,255,255,0.06)',
          hover: 'rgba(255,255,255,0.12)',
          accent: 'rgba(94,106,210,0.30)',
        },
        status: {
          healthy: '#10b981',
          low: '#f59e0b',
          critical: '#ef4444',
          'out-of-stock': '#6b7280',
        },
      },
      fontFamily: {
        sans: ['Inter_400Regular', 'System'],
        'sans-medium': ['Inter_500Medium', 'System'],
        'sans-semibold': ['Inter_600SemiBold', 'System'],
        'sans-bold': ['Inter_700Bold', 'System'],
      },
      borderRadius: {
        card: '16px',
        button: '12px',
        pill: '999px',
      },
    },
  },
  plugins: [],
};
```

### 8.2 Component Specifications

#### `components/pos/ProductCard.tsx`
- **Props:** `item: InventoryItem`, `cartItem: CartItem | undefined`, `onAdd: () => void`, `onReduce: () => void`
- **Layout:** Vertical card with item name, price badge `₱XX`, stock count, category tag
- **Stepper Logic:** If `cartItem` exists, show `[-] qty [+]` row at card bottom. Otherwise show "Add" button.
- **Out-of-Stock:** If `item.quantity <= 0`, set opacity to 0.4, disable all interactions
- **MUST** be wrapped in `React.memo` — the grid re-renders on any cart change
- **Haptic:** Trigger `Haptics.impactAsync(ImpactFeedbackStyle.Light)` on add/reduce

#### `components/pos/CartBar.tsx`
- **Position:** Absolute bottom, above tab bar
- **Content:** Item count badge, total price, "Checkout" button
- **Animation:** Slide up with `react-native-reanimated` entering animation when cart goes from 0→1 items
- **Checkout button:** Disabled when `isProcessing === true` or cart is empty

#### `components/pos/CheckoutModal.tsx`
- **Uses:** `@gorhom/bottom-sheet` with snap points `['60%', '90%']`
- **Content:** CartItemRow list, total summary, "Confirm Payment" button
- **Confirm button:** MUST check `isProcessing` and disable + show spinner when true
- **On success:** Show toast, clear cart, close modal, play haptic + optional TTS total

#### `components/voice/VoiceButton.tsx`
- **Interaction:** Push-to-Talk: `onPressIn` → start listening, `onPressOut` → stop
- **Visual:** Pulsing animation while listening (scale + glow using Reanimated)
- **Position:** FAB (floating action button) on POS screen, bottom-right above CartBar
- **Feedback:** Show `VoiceFeedback` overlay while listening

#### `components/voice/VoiceFeedback.tsx`
- **Display:** Shows transcript text updating in real-time
- **Position:** Overlay banner at top of screen during listening
- **Dismiss:** Auto-hides 2 seconds after final result

---

## 9. Screen Specifications

### 9.1 Tab Navigator — `app/(tabs)/_layout.tsx`

```typescript
// 6 tabs with Lucide icons:
// 1. Home (LayoutDashboard) → index.tsx
// 2. POS (ShoppingCart) → pos.tsx
// 3. Stock (Package) → inventory.tsx
// 4. Analytics (BarChart3) → analytics.tsx
// 5. Logs (ClipboardList) → logs.tsx
// 6. AI Chat (Bot) → chat.tsx

// Tab bar style: position 'absolute', BlurView background, translucent
// Active tab color: accent.DEFAULT (#5E6AD2)
// Inactive tab color: foreground.muted (#8A8F98)
```

### 9.2 Dashboard — `app/(tabs)/index.tsx`

**Metrics Cards (Bento Grid):**
1. **Today's Revenue** — `SUM(total_amount)` from transactions WHERE `date(timestamp) = date('now')` AND `action_type = 'SALE'`
2. **Items Sold Today** — `SUM(ABS(quantity_changed))` from transaction_details joined with today's SALE transactions
3. **Total Products** — `COUNT(*)` from inventory_items
4. **Low Stock Alerts** — Count of items where `quantity <= min_stock_threshold AND quantity > 0`
5. **Critical/Out of Stock** — Count of items where `quantity <= min_stock_threshold * 0.5` (including 0)

**Quick Actions:**
- "Go to POS" button
- "Add New Item" button (opens AddItemModal)

**Low Stock Alert List:**
- Show top 5 items with lowest `quantity / min_stock_threshold` ratio
- Color-coded: `critical` (red), `low` (amber), `out_of_stock` (gray)

### 9.3 POS Screen — `app/(tabs)/pos.tsx`

**Layout (top to bottom):**
1. **SearchBar** — Text input with `useDebounce(300ms)`. Filters `items` by name substring match (case-insensitive)
2. **CategoryPills** — Horizontal `ScrollView` with "All" + unique categories from `items`. Tapping filters the grid
3. **Product Grid** — `FlashList` with `numColumns={2}`, `estimatedItemSize={180}`. Each cell = `ProductCard`
4. **VoiceButton** — FAB positioned `bottom: 80, right: 16`
5. **CartBar** — Conditionally rendered when `cart.length > 0`
6. **CheckoutModal** — `BottomSheet` ref, opened by CartBar's "Checkout" button or voice CHECKOUT intent

**Data Flow:**
```
items (from inventoryStore) → filter by search + category → FlashList renderItem (ProductCard)
cart (from cartStore) → CartBar total → CheckoutModal list → checkout() → inventoryStore.checkout(db, cart)
```

### 9.4 Inventory Screen — `app/(tabs)/inventory.tsx`

**Layout:**
1. **Search + Filter header** — Same pattern as POS
2. **Sort controls** — By name (A-Z), by stock (low first), by category
3. **Item list** — `FlashList` single column, each row shows: name, category, stock with StatusBadge, retail price
4. **Add FAB** — Opens `AddItemModal`
5. **Item tap** → Opens `ItemDetailModal` for that item

**ItemDetailModal:**
- View mode: Shows all item fields + supplier info
- Edit mode: Toggle to edit name, category, prices, threshold
- Restock action: Quick "+" button that calls `adjustStock(db, id, +qty, 'RESTOCK')`

### 9.5 Analytics Screen — `app/(tabs)/analytics.tsx`

**Charts (using `react-native-gifted-charts`):**
1. **Revenue Bar Chart** — Last 7 days, grouped by date
2. **Top 10 Products** — Horizontal bar chart by units sold
3. **Category Breakdown** — Pie or donut chart of sales by category
4. **Profit Summary** — Revenue minus COGS (cost_price × qty for each sale detail)

**Export:**
- "Export PDF" button → generates HTML receipt via `expo-print` → share via `expo-sharing`

### 9.6 Logs Screen — `app/(tabs)/logs.tsx`

**Layout:**
- `SectionList` grouped by date (e.g., "Today", "Yesterday", "July 24, 2026")
- Each row: Transaction time, action_type badge, total amount, expandable to show item details
- Pull-to-refresh

### 9.7 Chat Screen — `app/(tabs)/chat.tsx` (Deferred)

**For now, show a placeholder:**
```
[Bot Icon]
"AI Chat Mode"
"This feature requires a device with 8GB+ RAM.
Coming soon in a future update."

[Device Info: Current RAM]
```

---

## 10. Mode 3: Gemma LLM (Deferred)

> [!NOTE]
> Mode 3 is OUT OF SCOPE for the initial implementation. The chat tab should show a static placeholder screen explaining hardware requirements. Document the future architecture here for reference only.

### Future Architecture (Do Not Implement Now)
- `services/gemmaService.ts` — Load quantized Gemma 2B model using a React Native GGML/ONNX runtime
- `store/chatStore.ts` — Chat message history, model loading state
- `components/ModelManager.tsx` — Download progress, storage space check, model deletion
- LLM output format: `{"tool": "add_to_cart", "item": "coke", "qty": 2}` → same `commandExecutor`
- RAM check: `expo-device` → `Device.totalMemory` → show warning if < 8GB

---

## 11. Step-by-Step Execution Checklist

> [!CAUTION]
> Execute these steps IN ORDER. Do not skip. Do not parallelize unless explicitly stated. After completing each step, update `progress.md` with the step number, status (✅/❌), and any deviations.

### Phase 0: Project Reset & Configuration

#### Step 0.1: Clean Entry Point
1. Open `index.ts`
2. Replace entire contents with: `import 'expo-router/entry';`
3. Delete `App.tsx`

#### Step 0.2: Install All Dependencies
Run this EXACT command (one command, copy-paste):
```bash
npx expo install expo-sqlite expo-speech expo-haptics expo-blur expo-print expo-sharing expo-dev-client react-native-reanimated react-native-gesture-handler react-native-safe-area-context react-native-screens react-native-svg
```
Then run:
```bash
npm install zustand @shopify/flash-list lucide-react-native fast-levenshtein @gorhom/bottom-sheet react-native-gifted-charts nativewind tailwindcss expo-speech-recognition
```
Then install types:
```bash
npm install -D @types/fast-levenshtein
```

> [!IMPORTANT]
> Do NOT install `ye-expo-mlkit-translate`. We removed the translation layer.

#### Step 0.3: Configure `app.json`
Update to include ALL required plugins and permissions:
```json
{
  "expo": {
    "name": "AIPOS",
    "slug": "aipos",
    "version": "1.0.0",
    "orientation": "portrait",
    "scheme": "aipos",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "dark",
    "newArchEnabled": true,
    "splash": {
      "image": "./assets/splash-icon.png",
      "resizeMode": "contain",
      "backgroundColor": "#050506"
    },
    "plugins": [
      "expo-router",
      "expo-sqlite",
      "expo-speech-recognition",
      [
        "expo-blur",
        {}
      ]
    ],
    "android": {
      "package": "com.aipos.app",
      "adaptiveIcon": {
        "foregroundImage": "./assets/android-icon-foreground.png",
        "backgroundImage": "./assets/android-icon-background.png",
        "monochromeImage": "./assets/android-icon-monochrome.png"
      },
      "permissions": ["android.permission.RECORD_AUDIO"],
      "edgeToEdgeEnabled": true
    },
    "ios": {
      "bundleIdentifier": "com.aipos.app",
      "supportsTablet": false,
      "infoPlist": {
        "NSSpeechRecognitionUsageDescription": "Allow this app to use speech recognition for voice commands.",
        "NSMicrophoneUsageDescription": "Allow this app to use the microphone for voice input."
      }
    },
    "experiments": {
      "typedRoutes": true
    }
  }
}
```

#### Step 0.4: Configure NativeWind v4
1. Create `tailwind.config.js` — Use the EXACT config from Section 8.1
2. Create `babel.config.js`:
   ```javascript
   module.exports = function (api) {
     api.cache(true);
     return {
       presets: [
         ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
         'nativewind/babel',
       ],
     };
   };
   ```
3. Create `metro.config.js`:
   ```javascript
   const { getDefaultConfig } = require('expo/metro-config');
   const { withNativeWind } = require('nativewind/metro');

   const config = getDefaultConfig(__dirname);

   module.exports = withNativeWind(config, { input: './global.css' });
   ```
4. Create `global.css`:
   ```css
   @tailwind base;
   @tailwind components;
   @tailwind utilities;
   ```
5. Create `nativewind-env.d.ts`:
   ```typescript
   /// <reference types="nativewind/types" />
   ```

#### Step 0.5: Update `tsconfig.json`
```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": [
    "**/*.ts",
    "**/*.tsx",
    ".expo/types/**/*.ts",
    "expo-env.d.ts",
    "nativewind-env.d.ts"
  ]
}
```

---

### Phase 1: Types & Constants

#### Step 1.1: Create `types/index.ts`
Copy the EXACT type definitions from Section 4 of this document.

#### Step 1.2: Create `constants/categories.ts`
```typescript
import {
  Coffee, Droplets, Package, Cookie, Soup,
  Sandwich, ShoppingBag, Sparkles, Wheat, Cigarette,
  type LucideIcon,
} from 'lucide-react-native';

export interface CategoryDef {
  label: string;
  icon: LucideIcon;
}

export const CATEGORIES: CategoryDef[] = [
  { label: 'Beverages', icon: Droplets },
  { label: 'Coffee', icon: Coffee },
  { label: 'Dairy', icon: Package },
  { label: 'Noodles', icon: Soup },
  { label: 'Snacks', icon: Cookie },
  { label: 'Condiments', icon: Sandwich },
  { label: 'Canned Goods', icon: ShoppingBag },
  { label: 'Household', icon: Sparkles },
  { label: 'Personal Care', icon: Sparkles },
  { label: 'Rice & Grains', icon: Wheat },
  { label: 'Tobacco', icon: Cigarette },
];

export const ALL_CATEGORY_LABELS = CATEGORIES.map(c => c.label);
```

#### Step 1.3: Create `utils/formatters.ts`
```typescript
export const formatCurrency = (amount: number): string => {
  return `₱${amount.toFixed(2)}`;
};

export const formatDate = (isoString: string): string => {
  const date = new Date(isoString);
  return date.toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
};

export const formatTime = (isoString: string): string => {
  const date = new Date(isoString);
  return date.toLocaleTimeString('en-PH', {
    hour: '2-digit', minute: '2-digit',
  });
};

export const formatDateTime = (isoString: string): string => {
  return `${formatDate(isoString)} ${formatTime(isoString)}`;
};

import type { StockStatus } from '../types';

export const getStockStatusColor = (status: StockStatus): string => {
  switch (status) {
    case 'healthy': return '#10b981';
    case 'low': return '#f59e0b';
    case 'critical': return '#ef4444';
    case 'out_of_stock': return '#6b7280';
  }
};

export const getStockStatusLabel = (status: StockStatus): string => {
  switch (status) {
    case 'healthy': return 'In Stock';
    case 'low': return 'Low Stock';
    case 'critical': return 'Critical';
    case 'out_of_stock': return 'Out of Stock';
  }
};
```

#### Step 1.4: Create `hooks/useDebounce.ts`
```typescript
import { useState, useEffect } from 'react';

export const useDebounce = <T>(value: T, delay: number = 300): T => {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
};
```

---

### Phase 2: Database Layer

#### Step 2.1: Rewrite `database/db.ts`
Follow the EXACT pattern from Section 5.2. Key changes:
- Use `initializeDatabase` as an `onInit` callback for `<SQLiteProvider>`
- Add `PRAGMA foreign_keys = ON;`
- Add `CHECK` constraints on `quantity`, `cost_price`, `retail_price`
- Add `created_at` column to `inventory_items`
- Add `ON DELETE` rules on foreign keys
- Add all 5 indexes from Section 5.1
- Use `db.withTransactionAsync()` for seeding
- Import suppliers from `mockData.ts` as `DEFAULT_SUPPLIERS`

#### Step 2.2: Expand `database/mockData.ts`
- Move supplier data here as `DEFAULT_SUPPLIERS` array
- Expand `INITIAL_MOCK_ITEMS` to 70+ items
- Add missing categories: `Household` (Tide sachet, Surf sachet, Joy dishwashing), `Personal Care` (Palmolive shampoo sachet, Safeguard soap, Colgate sachet), `Rice & Grains` (NFA rice per kilo, eggs per piece), `Tobacco` (Marlboro sticks, Fortune sticks)
- Each item must have `name`, `category`, `unit_type`, `quantity`, `min_stock_threshold`, `cost_price`, `retail_price`

---

### Phase 3: State Management

#### Step 3.1: Rewrite `store/cartStore.ts`
Follow the EXACT contract from Section 6.1. Import types from `types/index.ts`.

#### Step 3.2: Rewrite `store/inventoryStore.ts`
Follow the EXACT contract from Section 6.2. Key changes:
- Add `isProcessing: boolean` to state (default `false`)
- Every write action uses the `isProcessing` guard pattern
- `checkout()` method: single transaction wrapping all cart items
- `loadTransactions()` joins with `transaction_details` and `inventory_items` for item names
- All database methods take `db: SQLiteDatabase` as first parameter
- Use `db.withTransactionAsync()` instead of manual `BEGIN/COMMIT/ROLLBACK`

---

### Phase 4: NLU Voice Services

#### Step 4.1: Rewrite `services/speechService.ts`
Follow Section 7.2. Key changes:
- Store listener handles in module-level variable
- Export `cleanup()` function
- Add `onEnd` callback parameter

#### Step 4.2: Rewrite `services/nluEngine.ts`
Follow Section 7.3. Key changes:
- Add ALL Tagalog number words to `WORD_TO_DIGIT`
- Add ALL Tagalog intent keywords
- Add `escapeRegex` helper
- Handle Tagalog linking forms (`dalawang`, `tatlong`, `limang`)

#### Step 4.3: Keep `services/itemResolver.ts` as-is
The current implementation is correct. No changes needed.

#### Step 4.4: Rewrite `services/commandExecutor.ts`
Follow Section 7.5. Key changes:
- `REMOVE` intent uses `reduceFromCart` (not `removeFromCart`) per quantity
- Add `callbacks` parameter object instead of single `onCheckoutIntent`
- Better error messages showing which items failed

#### Step 4.5: Create `services/ttsService.ts`
Follow Section 7.7. Simple `expo-speech` wrapper.

#### Step 4.6: Delete `services/translationService.ts`
Remove the file entirely. Also remove `ye-expo-mlkit-translate` from `package.json`:
```bash
npm uninstall ye-expo-mlkit-translate
```

#### Step 4.7: Create `hooks/useVoicePipeline.ts`
Follow Section 7.6. This is the orchestrator hook that POS screen uses.

---

### Phase 5: Root Layout & Navigation

#### Step 5.1: Create `app/_layout.tsx`
```typescript
import '../global.css';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StatusBar } from 'expo-status-bar';
import { initializeDatabase } from '../database/db';
import { View, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Suspense } from 'react';

function LoadingFallback() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#050506' }}>
      <Text style={{ color: '#EDEDEF' }}>Loading...</Text>
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Suspense fallback={<LoadingFallback />}>
          <SQLiteProvider databaseName="inventory.db" onInit={initializeDatabase}>
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="+not-found" />
            </Stack>
            <StatusBar style="light" />
          </SQLiteProvider>
        </Suspense>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
```

#### Step 5.2: Create `app/(tabs)/_layout.tsx`
- Use `<Tabs>` from `expo-router`
- 6 tabs: Home, POS, Stock, Analytics, Logs, AI Chat
- Tab bar: `position: 'absolute'`, `backgroundColor: 'transparent'`
- Behind tab bar: `BlurView` with `intensity={80}` and `tint="dark"`
- Active color: `#5E6AD2`, inactive: `#8A8F98`
- Icons from `lucide-react-native`

#### Step 5.3: Create `app/+not-found.tsx`
Simple "Page Not Found" screen with a "Go Home" link.

---

### Phase 6: UI Components (Build Order)

#### Step 6.1: Create `components/ui/Toast.tsx`
- Animated notification bar at the top of screen
- Color-coded by type: success (green), error (red), info (blue), warning (amber)
- Auto-dismisses after 3 seconds
- Subscribes to `inventoryStore.toast`

#### Step 6.2: Create `components/ui/EmptyState.tsx`
- Centered icon + title + subtitle
- Used when lists have no data

#### Step 6.3: Create `components/ui/LoadingSpinner.tsx`
- Full-screen overlay with ActivityIndicator
- Dark semi-transparent background

#### Step 6.4: Create `components/ui/StatusBadge.tsx`
- Small colored badge showing stock status text
- Uses `getStockStatus()` from types and `getStockStatusColor()` from formatters

#### Step 6.5: Create `components/pos/SearchBar.tsx`
- TextInput with search icon (lucide `Search`)
- `onChangeText` passes value up, parent applies `useDebounce`
- Clear button (lucide `X`) when text is not empty
- Styling: surface background, border-border, rounded-button

#### Step 6.6: Create `components/pos/CategoryPills.tsx`
- Horizontal `ScrollView` with `showsHorizontalScrollIndicator={false}`
- First pill: "All" (always present, selected by default)
- Remaining pills: Each unique category from `CATEGORIES` constant
- Selected pill: `bg-accent`, unselected: `bg-surface`
- Props: `selectedCategory: string | null`, `onSelectCategory: (cat: string | null) => void`

#### Step 6.7: Create `components/pos/ProductCard.tsx`
Follow specification from Section 8.2. MUST use `React.memo`.

#### Step 6.8: Create `components/pos/CartBar.tsx`
Follow specification from Section 8.2.

#### Step 6.9: Create `components/pos/CartItemRow.tsx`
- Shows item name, qty × price, subtotal
- Swipe-to-delete or tap minus to reduce

#### Step 6.10: Create `components/pos/CheckoutModal.tsx`
Follow specification from Section 8.2. Uses `@gorhom/bottom-sheet`.

#### Step 6.11: Create `components/voice/VoiceButton.tsx`
Follow specification from Section 8.2. Push-to-talk FAB.

#### Step 6.12: Create `components/voice/VoiceFeedback.tsx`
Overlay showing real-time transcript text.

#### Step 6.13: Create `components/inventory/AddItemModal.tsx`
- `@gorhom/bottom-sheet` form
- Fields: name, category (dropdown/picker), unit_type, quantity, cost_price, retail_price, min_stock_threshold
- Validation: name required, prices > 0, quantity >= 0
- Submit calls `inventoryStore.addItem(db, itemData)`

#### Step 6.14: Create `components/inventory/ItemDetailModal.tsx`
- `@gorhom/bottom-sheet` showing item details
- Edit toggle: switches fields to editable TextInputs
- Restock button: Opens quantity input, calls `adjustStock(db, id, +qty, 'RESTOCK')`
- Save calls `inventoryStore.updateItem(db, itemData)`

#### Step 6.15: Create `components/inventory/StockAlertCard.tsx`
- Card showing item name, current qty, threshold, StatusBadge
- Used on dashboard

#### Step 6.16: Create `components/analytics/RevenueChart.tsx`
- Bar chart using `react-native-gifted-charts`
- Data from last 7 days of transactions

#### Step 6.17: Create `components/analytics/TopProductsChart.tsx`
- Horizontal bar chart showing top 10 items by units sold

---

### Phase 7: Screen Implementations

#### Step 7.1: Implement `app/(tabs)/index.tsx` (Dashboard)
Follow Section 9.2. Compute metrics via SQLite queries run in `useEffect` on mount.

#### Step 7.2: Implement `app/(tabs)/pos.tsx` (POS)
Follow Section 9.3. This is the most complex screen. Wire up:
- FlashList with ProductCards
- SearchBar + CategoryPills filtering
- CartBar with checkout modal
- VoiceButton with useVoicePipeline hook
- VoiceFeedback overlay
- Toast component

#### Step 7.3: Implement `app/(tabs)/inventory.tsx`
Follow Section 9.4.

#### Step 7.4: Implement `app/(tabs)/analytics.tsx`
Follow Section 9.5.

#### Step 7.5: Implement `app/(tabs)/logs.tsx`
Follow Section 9.6.

#### Step 7.6: Implement `app/(tabs)/chat.tsx` (Placeholder)
Follow Section 9.7. Static placeholder only.

---

### Phase 8: Integration & Wiring

#### Step 8.1: Wire Toast into Root Layout
Add `Toast` component inside `RootLayout`, after `<Stack>`, so it appears above all screens.

#### Step 8.2: Wire Database Loading
In `app/(tabs)/_layout.tsx`, call `inventoryStore.loadItems(db)` and `inventoryStore.loadTransactions(db)` in a `useEffect` on mount.

#### Step 8.3: Connect Voice Pipeline to POS
Verify that `useVoicePipeline` in `pos.tsx` correctly:
- Starts/stops speech recognition on VoiceButton press
- Processes transcript through NLU
- Resolves items against current inventory
- Dispatches cart actions
- Shows feedback via VoiceFeedback and Toast

---

### Phase 9: Polish & Edge Cases

#### Step 9.1: Double-Tap Prevention
Verify that ALL buttons calling async store actions check `isProcessing` and show disabled state.

#### Step 9.2: Empty State Screens
Add EmptyState component to: POS (no items), Inventory (no items), Logs (no transactions), Analytics (no data).

#### Step 9.3: Pull-to-Refresh
Add `RefreshControl` to Inventory and Logs screens.

#### Step 9.4: Keyboard Dismissal
Wrap screens with `KeyboardAvoidingView` and add `Keyboard.dismiss()` on scroll/tap outside inputs.

#### Step 9.5: Haptic Feedback
Add `Haptics.impactAsync(ImpactFeedbackStyle.Light)` to:
- Cart add/reduce buttons
- Checkout confirm button
- Voice button press

---

### Phase 10: Build Verification

#### Step 10.1: Prebuild
```bash
npx expo prebuild --clean
```

#### Step 10.2: TypeScript Check
```bash
npx tsc --noEmit
```

#### Step 10.3: Run on Android
```bash
npx expo run:android
```

#### Step 10.4: Verify Core Flows
1. Dashboard loads with metrics (0 revenue, 70+ items, low stock counts)
2. POS grid shows all items with correct categories
3. Search filters items correctly
4. Category pills filter items correctly
5. Adding items to cart shows stepper + CartBar
6. Checkout processes successfully → stock deducted → transaction logged
7. Inventory screen shows all items with correct stock status
8. Logs screen shows the test transaction
9. Analytics shows the test data
10. Voice button (on dev build) starts/stops listening

---

### Phase 11: Stretch Goals (If Time Permits)

#### Step 11.1: Receipt Generation
After successful checkout, generate HTML receipt with `expo-print.printToFileAsync()`:
```html
<h1>AIPOS Receipt</h1>
<p>Date: {timestamp}</p>
<table>
  <tr><th>Item</th><th>Qty</th><th>Price</th><th>Subtotal</th></tr>
  {cartItems.map(...)}
</table>
<p><strong>Total: ₱{total}</strong></p>
```
Then share via `expo-sharing.shareAsync(uri)`.

#### Step 11.2: Database Backup
Export all tables as JSON to `FileSystem.documentDirectory + '/backups/'`:
```typescript
const backup = {
  timestamp: new Date().toISOString(),
  suppliers: await db.getAllAsync('SELECT * FROM suppliers'),
  items: await db.getAllAsync('SELECT * FROM inventory_items'),
  transactions: await db.getAllAsync('SELECT * FROM transactions'),
  details: await db.getAllAsync('SELECT * FROM transaction_details'),
};
const json = JSON.stringify(backup, null, 2);
// Write to file and share
```

#### Step 11.3: Light Mode Toggle
Add a theme toggle in settings that swaps the Tailwind dark colors to light equivalents for outdoor sunlight readability.

---

## 12. Progress Tracker & Deviation Log

> [!IMPORTANT]
> The coding model MUST create `progress.md` in the project root at the start of implementation and update it after completing each step.

### Template for `progress.md`

```markdown
# AIPOS Implementation Progress

## Status Legend
- ✅ Completed as specified
- ⚠️ Completed with deviations (see notes)
- ❌ Failed / Blocked
- 🔄 In Progress
- ⬜ Not Started

## Phase 0: Project Reset & Configuration
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 0.1 | Clean entry point | ⬜ | |
| 0.2 | Install dependencies | ⬜ | |
| 0.3 | Configure app.json | ⬜ | |
| 0.4 | Configure NativeWind v4 | ⬜ | |
| 0.5 | Update tsconfig.json | ⬜ | |

## Phase 1: Types & Constants
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 1.1 | Create types/index.ts | ⬜ | |
| 1.2 | Create constants/categories.ts | ⬜ | |
| 1.3 | Create utils/formatters.ts | ⬜ | |
| 1.4 | Create hooks/useDebounce.ts | ⬜ | |

## Phase 2: Database Layer
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 2.1 | Rewrite database/db.ts | ⬜ | |
| 2.2 | Expand database/mockData.ts | ⬜ | |

## Phase 3: State Management
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 3.1 | Rewrite store/cartStore.ts | ⬜ | |
| 3.2 | Rewrite store/inventoryStore.ts | ⬜ | |

## Phase 4: NLU Voice Services
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 4.1 | Rewrite services/speechService.ts | ⬜ | |
| 4.2 | Rewrite services/nluEngine.ts | ⬜ | |
| 4.3 | Keep services/itemResolver.ts | ⬜ | |
| 4.4 | Rewrite services/commandExecutor.ts | ⬜ | |
| 4.5 | Create services/ttsService.ts | ⬜ | |
| 4.6 | Delete services/translationService.ts | ⬜ | |
| 4.7 | Create hooks/useVoicePipeline.ts | ⬜ | |

## Phase 5: Root Layout & Navigation
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 5.1 | Create app/_layout.tsx | ⬜ | |
| 5.2 | Create app/(tabs)/_layout.tsx | ⬜ | |
| 5.3 | Create app/+not-found.tsx | ⬜ | |

## Phase 6: UI Components
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 6.1 | Toast.tsx | ⬜ | |
| 6.2 | EmptyState.tsx | ⬜ | |
| 6.3 | LoadingSpinner.tsx | ⬜ | |
| 6.4 | StatusBadge.tsx | ⬜ | |
| 6.5 | SearchBar.tsx | ⬜ | |
| 6.6 | CategoryPills.tsx | ⬜ | |
| 6.7 | ProductCard.tsx | ⬜ | |
| 6.8 | CartBar.tsx | ⬜ | |
| 6.9 | CartItemRow.tsx | ⬜ | |
| 6.10 | CheckoutModal.tsx | ⬜ | |
| 6.11 | VoiceButton.tsx | ⬜ | |
| 6.12 | VoiceFeedback.tsx | ⬜ | |
| 6.13 | AddItemModal.tsx | ⬜ | |
| 6.14 | ItemDetailModal.tsx | ⬜ | |
| 6.15 | StockAlertCard.tsx | ⬜ | |
| 6.16 | RevenueChart.tsx | ⬜ | |
| 6.17 | TopProductsChart.tsx | ⬜ | |

## Phase 7: Screen Implementations
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 7.1 | Dashboard (index.tsx) | ⬜ | |
| 7.2 | POS (pos.tsx) | ⬜ | |
| 7.3 | Inventory (inventory.tsx) | ⬜ | |
| 7.4 | Analytics (analytics.tsx) | ⬜ | |
| 7.5 | Logs (logs.tsx) | ⬜ | |
| 7.6 | Chat placeholder (chat.tsx) | ⬜ | |

## Phase 8: Integration & Wiring
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 8.1 | Wire Toast to Root Layout | ⬜ | |
| 8.2 | Wire Database Loading | ⬜ | |
| 8.3 | Connect Voice to POS | ⬜ | |

## Phase 9: Polish & Edge Cases
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 9.1 | Double-tap prevention | ⬜ | |
| 9.2 | Empty state screens | ⬜ | |
| 9.3 | Pull-to-refresh | ⬜ | |
| 9.4 | Keyboard dismissal | ⬜ | |
| 9.5 | Haptic feedback | ⬜ | |

## Phase 10: Build Verification
| Step | Description | Status | Notes / Deviations |
|------|-------------|--------|---------------------|
| 10.1 | Prebuild | ⬜ | |
| 10.2 | TypeScript check | ⬜ | |
| 10.3 | Run on Android | ⬜ | |
| 10.4 | Verify core flows | ⬜ | |

## Unplanned Changes
| Change | Reason | Files Affected |
|--------|--------|----------------|
| (none yet) | | |
```

---

> [!TIP]
> **For the coding model:** When in doubt about a UI decision, default to the dark theme colors specified in `tailwind.config.js`. When in doubt about a data flow, trace the path: **User Action → Component → Store Action (with db param) → SQLite → State Update → Re-render**. When in doubt about voice, follow the pipeline: **Press → STT → Normalize → Classify → Extract → Resolve → Execute → Feedback**.
