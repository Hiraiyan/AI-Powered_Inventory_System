# AI-Powered Automated Inventory Management System
**Project Type:** University Capstone/Thesis
**Client:** Local Sari-Sari Store (Small Retail Business)
**Document Purpose:** Comprehensive Technical Specification & Implementation Guide

---

## 1. System Architecture & Tech Stack

This system is designed as a **100% Offline-First, Mobile-Centric Application**. All computation, including the Large Language Model (LLM) inference and database operations, must run reliably on-device without cloud connectivity.

### 1.1 Core Technologies
*   **Frontend Framework:** React Native (Expo) - using **Expo Router** for modern file-based navigation across Android and iOS.
*   **Database:** Local SQLite (`expo-sqlite`) - ensures zero-latency offline persistence.
*   **State Management:** Zustand - for lightweight, predictable global application state (especially for bridging the AI chat context and inventory UI).
*   **AI Inference Engine:** **Gemma 4 e2b** or **e4b** (multitool local LLMs fit for mobile). The app will natively host and run the inference engine directly on Android from day one.

### 1.2 Data Flow & System Context
1.  **Input:** User provides intent via Text or direct Audio on the Chat Interface.
2.  **Processing:** 
    *   Both Audio and Text inputs are fed directly into the local Gemma 4 e2b model alongside a strict **System Prompt**.
3.  **Intent Classification & Tool Execution:** The LLM acts as the orchestrator to decide the necessary action:
    *   *Route A (Analytical/Read Query):* The user asks a business question (e.g., *"Did Pepsi sell more than Cola today?"*). The LLM calls a metric-fetching tool, querying the DB for the comparison, and formulates a conversational answer based on the retrieved data.
    *   *Route B (Transactional/Write Mutation):* The user commands an inventory update (e.g., *"Sold 2x Coke"*). The LLM outputs a predefined JSON tool call corresponding to database bounds (e.g., `{"action": "SALE", "items": [{"id": 102, "qty": 2}]}`).
4.  **Database Execution (Middleware):** The app's middleware parses the LLM's requested JSON tool call, returning the `SELECT` query results back to the LLM (for Route A), or safely executing the `INSERT/UPDATE` transaction (for Route B).
5.  **View Update:** If a mutation occurred, Zustand state updates trigger a re-render across the Dashboard and Inventory screens.
6.  **Final Response:** The LLM generates the final conversational reply presented to the user (e.g., *"Yes, Pepsi sold 15 units today while Cola only sold 8 units."*).

---

## 2. Technical Database Schema (SQLite)

To support complex AI queries and analytical tracking, the database must be strictly relational and normalized.

### Table: `suppliers`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `supplier_id` | TEXT (UUID) | PRIMARY KEY | Unique identifier |
| `name` | TEXT | NOT NULL | Name of the supplier/brand |
| `contact_number` | TEXT | | Phone number for automated dialing |
| `location` | TEXT | | Address or general locale |

### Table: `inventory_items`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `item_id` | TEXT (UUID) | PRIMARY KEY | Unique identifier |
| `name` | TEXT | NOT NULL | E.g., "Coca-Cola 1.5L" |
| `category` | TEXT | NOT NULL | E.g., "Beverages", "Snacks" |
| `supplier_id` | TEXT | FOREIGN KEY | Links to `suppliers` table |
| `unit_type` | TEXT | NOT NULL | Enum: `pcs`, `bags`, `kg`, `liters` |
| `quantity` | REAL | DEFAULT 0 | Current stock level |
| `min_stock_threshold` | REAL | DEFAULT 5 | Used to calculate "Low" or "Critical" status |
| `cost_price` | REAL | NOT NULL | Acquisition cost per unit |
| `retail_price` | REAL | NOT NULL | Selling price per unit |
| `last_restock_date` | DATETIME | | Timestamp of last stock intake |

*(Computed Properties at Runtime or View level: `profit_margin`, `inventory_value`, `status [Healthy, Low, Critical]`)*

### Table: `transactions`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `transaction_id` | TEXT (UUID) | PRIMARY KEY | Unique identifier |
| `action_type` | TEXT | NOT NULL | Enum: `SALE`, `RESTOCK`, `MANUAL_ADJUST` |
| `timestamp` | DATETIME | DEFAULT CURRENT_TIMESTAMP | Exact date and time |
| `total_amount` | REAL | NOT NULL | Total financial value of the transaction |

### Table: `transaction_details`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `detail_id` | TEXT (UUID) | PRIMARY KEY | Unique identifier |
| `transaction_id` | TEXT | FOREIGN KEY | Links to `transactions` table |
| `item_id` | TEXT | FOREIGN KEY | Links to `inventory_items` table |
| `quantity_changed` | REAL | NOT NULL | e.g., `-2` for sale, `+10` for restock |
| `unit_price_at_time` | REAL | NOT NULL | Price locked at the time of transaction |

---

## 3. UI/UX Design System Implementation

Based on the **Minimalist Dark / Cinematic** design paradigm. The app must feel like premium software, utilizing ambient light instead of harsh borders.

### 3.1 Design Tokens (Tailwind/NativeWind Mapping)
*   **Canvas Base:** `#050506` (Deep Space Black)
*   **Elevated Surfaces:** `rgba(255, 255, 255, 0.05)` for cards and modals.
*   **Primary Accent:** `#5E6AD2` (Soft Indigo) - used for interactive elements, buttons, and glow effects.
*   **Text Hierarchy:** 
    *   Primary (`#EDEDEF`): Main reads, UI labels.
    *   Muted (`#8A8F98`): Metadata, timestamps, placeholders.
*   **Radii:** `16px` for primary cards, `8px` for inputs and buttons.

### 3.2 Key Aesthetic Rules
1.  **Multi-Layered Visuals:** Do not use pure flat backgrounds. Implement radial gradients for background lighting.
2.  **Glows Over Shadows:** Because it is dark mode, depth is created via emitted light (glows with accent color at 10-20% opacity) rather than drop shadows.
3.  **Status Colors (Muted Variants):** 
    *   Healthy: Emerald/Green (`#10b981` at 80% opacity)
    *   Low: Amber/Yellow (`#f59e0b` at 80% opacity)
    *   Critical: Rose/Red (`#f43f5e` at 80% opacity)
4.  **Micro-Interactions:** Touch feedback (opacity fade or scale 0.98x) must be fast (200ms ease-out).

---

## 4. Application Modules & Functional Requirements

### 4.1 AI Chat Interface (Home Page)
The focal point of the application. Not just a chat, but a functional terminal.
*   **State:** Holds chat history globally to maintain context (e.g., "Undo that last sale").
*   **Components:** 
    *   Chat window (FlatList, scrolling upward).
    *   Input bar: Text input + Microphone toggle button.
    *   Rich Attachments: When the AI retrieves a database query (e.g., "Show me lowest stock"), the UI explicitly renders a mini-card inside the chat bubble displaying the queried inventory list, rather than just plain text.
*   **LLM Processing Pipeline:**
    *   *System Prompt:* "You are an inventory POS. Map user requests to the provided JSON tools. If the request is not a database action, respond naturally."
    *   *Structured Output & Fallbacks:* Strives for strict JSON tool calls, but includes robust error handling and regex-parsing fallbacks to gracefully recover if the local model outputs malformed JSON.

### 4.2 Dashboard Summary
*   **Data Resolution:** Queries SQLite on mount/focus. Requires optimized SQL for fast aggregation.
*   **Metrics:** 
    *   `Today's Revenue`: `SELECT SUM(total_amount) FROM transactions WHERE action_type='SALE' AND timestamp >= DATE('now');`
    *   `Pending Alerts`: Count of items where `quantity <= min_stock_threshold`.
*   **Layout:** Asymmetric Bento Grid. Top hero card for Revenue, smaller adjacent cards for fast-moving items and alerts.

### 4.3 Inventory Management
*   **List View:** 
    *   Virtualization mechanism (e.g., `@shopify/flash-list`) to handle thousands of items without dropping frames.
    *   Debounced Search bar evaluating against `name` and `category`.
    *   Filter pills: `All`, `Low Stock`, `Critical`.
*   **Item Detail Modal:**
    *   Triggers via bottom-sheet or center modal with glassmorphism styling.
    *   Shows computed metrics (Profit Margin % = `((retail - cost)/retail)*100`).
    *   Quick actions: `Edit`, `Adjust Stock`, `Call Supplier` (using React Native `Linking.openURL('tel:${contact_number}')`).

### 4.4 Analytics & Reports
*   **Charts:** Interactive visualizations using `react-native-gifted-charts` or `react-native-chart-kit`.
    *   A Line Chart comparing Sales vs. Restock expenses over time.
    *   A Pie Chart defining Inventory Value by Category.
*   **Export Engine:** 
    *   Utilizes `expo-print` to generate HTML-to-PDF reports.
    *   Utilizes `expo-sharing` to allow the user to send the PDF via Messenger, Viber, or Email directly to stakeholders or suppliers.

### 4.5 Audit Logs / Transaction History
*   **Layout:** Simple, deeply scannable chronological list.
*   **Grouping:** Visually grouped by Date (e.g., "Today", "Yesterday").
*   **Tags:** Transactions display pill indicators (🟢 SALE, 🔵 RESTOCK, 🟡 ADJUSTMENT).

### 4.6 Data Safety & Backups
*   **Auto-Backup Mechanism:** Because the app operates 100% offline, it includes a routine task that exports a JSON dump of the entire SQLite database into the device's local `Documents/` folder. This ensures the business data is recoverable even if the app's data is wiped.

### 4.7 AI Initialization Setup (Phase 3+)
*   **Decoupled Architecture:** The core application (Dashboard, Inventory, POS UI) functions completely independently of the AI model. During Phases 1 and 2, the app operates fully in "Manual Mode".
*   **Dynamic Model Detection (via Settings):** Once Phase 3 is implemented, the app will include a Model Manager in the Settings. If the AI Chat is invoked but the weights (`Gemma 4 e2b` or `e4b`) are missing from local storage, an integrated download manager will prompt the user to fetch them.
*   **On-Device Installer:** Displays a progress UI while downloading and extracting the local LLM weights directly to the phone. This ensures the app remains self-contained without blocking standard inventory operations.

---

## 5. Development Roadmap & Phasing Plan

*   **Phase 1: Foundation (Weeks 1-2)**
    *   Initialize React Native (Expo) environment.
    *   Establish SQLite schema, write Database Provider/Services (CRUD functions).
    *   Build standard UI screens (Inventory list, Logs) using **50 generated realistic mock items** (e.g., Bear Brand, Nescafé, Datu Puti) to finalize the design system.
*   **Phase 2: Business Logic & Dashboards (Weeks 3-4)**
    *   Implement real metrics calculation on the Dashboard.
    *   Build the analytics engine and PDF export functionalities.
*   **Phase 3: The AI Engine (Weeks 5-7)**
    *   Implement the dynamic Model Detection & Download Manager.
    *   Integrate the `Gemma 4 e2b/e4b` on-device inference engine natively into the Android build.
    *   Develop the **Prompt-to-SQL/JSON Pipeline**.
    *   Build the Chat UI and establish context management.
*   **Phase 4: Optimization & Refinement (Week 8)**
    *   Integrate Voice-to-Text.
    *   Handle edge cases (AI hallucinates bad JSON, items not found in DB).
    *   Memory profiling to ensure the app does not crash under heavy SQLite/LLM load on low-end devices.
