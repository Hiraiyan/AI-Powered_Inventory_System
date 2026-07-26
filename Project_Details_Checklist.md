# AI-Powered Automated Inventory Management System - Checklist
**Project Type:** University Capstone/Thesis
**Client:** Local Sari-Sari Store (Small Retail Business)
**Document Purpose:** Progress Tracking Checklist for Development Phases

---

## 1. System Architecture & Tech Stack

This system is designed as a **100% Offline-First, Mobile-Centric Application**.
- [x] **Frontend Framework:** React Native (Expo) - using **Expo Router**.
- [x] **Database:** Local SQLite (`expo-sqlite`).
- [x] **State Management:** Zustand.
- [ ] **AI Inference Engine:** **Gemma 4 e2b** or **e4b** running natively on Android.

---

## 2. Technical Database Schema (SQLite)

- [x] **Table `suppliers`:** Established in SQLite setup.
- [x] **Table `inventory_items`:** Established in SQLite setup with mock seeder.
- [x] **Table `transactions`:** Established.
- [x] **Table `transaction_details`:** Established.

---

## 3. UI/UX Design System Implementation

- [x] **Design Tokens:** Setup `tailwind.config.js` with Minimalist Dark mapping.
- [x] **Key Aesthetic Rules:** Implemented multi-layered visuals, translucent surfaces, and status colors natively.

---

## 4. Application Modules & Functional Requirements

### 4.1 AI Chat Interface (Home Page)
- [ ] **State:** Global chat history context built via Zustand.
- [ ] **Components:** Scrollable Chat window (`FlatList`).
- [ ] **Components:** Input bar with Text input + Microphone toggle.
- [ ] **Components:** Rich Attachments for querying DB within chat bubbles.
- [ ] **LLM Pipeline:** Intent mapping & structured JSON parser with strict regex fallbacks.

### 4.2 Dashboard Summary
- [x] **Layout Setup:** Asymmetric Bento Grid hero cards scaffolded.
- [x] **Data Resolution:** Real-time SQlite `SUM` queries built for fast aggregation.
- [x] **Metrics:** `Today's Revenue` fully functional.
- [x] **Metrics:** `Pending Alerts` fully functional.

### 4.3 Inventory Management
- [x] **List View Layout:** Fast rendering list built fetching exactly 50 items.
- [x] **Visual Indicators:** Status tags (`Healthy`, `Low`, `Critical`) structurally rendering.
- [x] **List View Logic:** Debounced Search bar evaluating `name` / `category`.
- [x] **List View Logic:** Filter pills (`All`, `Low`, `Critical`) actively sorting state.
- [x] **Item Detail Modal:** Bottom-sheet pop-out with computed metrics.
- [x] **Data Mutations:** Zustand integration for `addItem`, `updateItem`, `adjustStock`.
- [x] **Add Stock Form:** `components/AddItemModal.tsx` floating UI and logic.
- [x] **Quick Actions:** Form modals nested for `Edit Item` and `Adjust Stock` pushing to DB.
- [x] **Quick Actions:** Modal button to `Call Supplier` via OS.

### 4.4 Analytics & Reports
- [x] **Charts:** Generate interactive Line Chart (Revenue/Expenses).
- [x] **Charts:** Generate interactive Pie Chart (Inventory Value distribution).
- [x] **Export Engine:** Scaffold `expo-print` HTML-to-PDF renderer.
- [x] **Export Engine:** Link `expo-sharing` to directly send PDFs.

### 4.5 Audit Logs / Transaction History
- [x] **Layout Setup:** Scannable chronological flatlist structure created.
- [x] **Tags:** Formatting for action types (`SALE`, `RESTOCK`) rendering accurately.
- [x] **Date Grouping:** Refine UI to visually break up logs dynamically.

### 4.6 Data Safety & Backups
- [ ] **Auto-Backup Mechanism:** Background routine building SQLite logic to dump JSON into internal `Documents/`.

### 4.8 POS Module (Phase 3 — Manual)
- [x] **Cart Store:** `store/cartStore.ts` — dedicated Zustand store (isolated from inventoryStore) with full CRUD: `addToCart`, `reduceFromCart`, `removeFromCart`, `clearCart`, `getTotal`, `getItemCount`.
- [x] **Navigation:** POS tab added to `_layout.tsx` as second tab with `ShoppingCart` icon.
- [x] **POS Screen `pos.tsx`:** Sticky header with search bar + horizontal category pill scroller.
- [x] **Product Grid:** 2-column `FlatList` with per-item Smart Stepper (morphs on first cart add), out-of-stock dimming, stock cap guard, and back-navigation protection alert.
- [x] **Floating Cart Bar `CartBar.tsx`:** Spring-animated bar above tab rail showing item count and running total. Visible only when cart is non-empty.
- [x] **Cart Review Sheet `CartItemsList.tsx`:** Bottom modal listing cart items with per-item steppers, swipe-to-delete (Trash icon), and Proceed to Checkout CTA.
- [x] **Checkout Modal `CheckoutModal.tsx`:** Full digital receipt, ₱ cash input, 6-denomination bill grid with **Replace/Add mode toggle**, dynamic change/insufficient display, and disabled Confirm button guard.
- [x] **Atomic SQLite Transaction:** `BEGIN → INSERT transactions → LOOP (INSERT transaction_details + UPDATE inventory_items) → COMMIT` with full `ROLLBACK` on any failure.
- [x] **Post-checkout:** `clearCart()`, `loadItems()`, `loadTransactions()`, and success toast fired atomically after confirmed commit.

### 4.7 AI Initialization Setup (Phase 3+)
- [ ] **Settings UI:** Scaffold settings tab for model configuration.
- [ ] **Dynamic Detection:** Logic to conditionally detect missing Weights on device runtime.
- [ ] **On-Device Installer:** Download manager functioning smoothly with progression UI.

---

## 5. Development Roadmap & Phasing Plan

### Phase 1: Foundation (Weeks 1-2)  *« (Currently Here)*
- [x] Initialize React Native (Expo) environment.
- [x] Establish SQLite schema, write Database Provider/Services (CRUD functions).
- [x] Build standard UI screens using 50 generated realistic mock items to finalize the design system.

### Phase 2: Business Logic & Dashboards (Weeks 3-4)
- [ ] Implement actual real metrics calculation on the Dashboard (instead of 0).
- [ ] Build the interactive Modals (Add, Edit, Restock items manually without AI).
- [ ] Build the Search and Filter bars in Inventory view.
- [ ] Build the analytics engine and PDF export functionalities.

### Phase 3: The AI Engine (Weeks 5-7)
- [ ] Implement the dynamic Model Detection & Download Manager.
- [ ] Integrate the `Gemma 4 e2b/e4b` on-device inference engine natively into the Android build.
- [ ] Develop the **Prompt-to-SQL/JSON Pipeline**.
- [ ] Build the Chat UI and establish context management.

### Phase 4: Optimization & Refinement (Week 8)
- [ ] Integrate Voice-to-Text.
- [ ] Handle edge cases (AI hallucinates bad JSON, items not found in DB).
- [ ] Memory profiling to ensure the app does not crash under heavy SQLite/LLM load on low-end devices.
