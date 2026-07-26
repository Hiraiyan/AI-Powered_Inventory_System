# AIPOS Architecture & AI Modes Enhancement Plan

## Goal Description
Enhance the current AIPOS application architecture by incorporating the structural improvements, database safety features, and the "3 Modes" (Manual, Basic AI, LLM Chatbot) concept discovered in the reference implementation plan. This establishes a unified, robust foundation and clear UI structure before fully integrating the on-device Gemma LLM.

## Proposed Changes

### Database & State Safety Enhancements
- **`<SQLiteProvider>` Integration:** Integrate Expo's `<SQLiteProvider>` at the root of the app. 
  - *Benefit:* This guarantees the database is initialized properly before the UI renders, preventing race-condition crashes on startup and safely managing the connection lifecycle without messy singleton patterns.
- **Atomic Transactions:** Implement a robust `checkout(cartItems)` method in `inventoryStore.ts` wrapped in `db.withTransactionAsync()`. This ensures multi-item checkouts are saved as a single atomic transaction rather than individual disjointed adjustments.
- **Execution Locks:** Add an `isProcessing` lock in Zustand to prevent double-tapping the checkout button and duplicating transactions.
- **Schema Optimization:** Ensure `PRAGMA foreign_keys = ON` and add missing performance indexes for fast analytics queries.

### Speech Service Fixes
- **Memory Leak Prevention:** Refactor `speechService.ts` to correctly track, remove, and clean up event listeners when the microphone stops listening.

### Unified 3-Mode UI Implementation
The UI will support seamlessly switching between three interaction levels:

1. **Manual Mode (Standard POS):** 
   - Standard touch-based grid and cart. Fast and reliable for standard cash register operations.

2. **Basic AI Mode (Voice / Fast Chat):** 
   - Integrates the speech service as a floating action button (FAB) over the POS.
   - Includes a **Chatbot Interface** that runs purely on hardcoded NLU (Regex/Keyword matching) rather than an LLM. 
   - *Use Case:* Instantly handles standard POS commands ("add 2 coke") and basic analytics ("what is my total sale today") with zero latency and low battery usage.

3. **Advanced LLM Chatbot Mode (Gemma):**
   - The Chatbot Interface switches to using the full on-device Gemma LLM.
   - *Use Case:* Handles complex, unscripted conversational queries and deeper analytics reasoning ("Which products should I restock this week based on sales?").

> **UI Layout Decision for Chatbot:** When the user enters the Chatbot Interface (whether in Basic AI or LLM mode), it should ideally act as a sliding bottom sheet or a side-panel, allowing the user to still see the POS/Inventory grid updating in real-time beneath it.

## Future / Optional Updates
- **Tagalog-to-English Number Normalization:** Expanding the NLU to seamlessly parse Tagalog numbers (e.g., converting "dalawa" to 2) will be deferred to a future optimization update.

## Verification Plan

### Automated/Code Verification
- Inspect the Zustand state to confirm `isProcessing` properly disables checkout buttons during active database writes.
- Verify `speechService` removes listeners upon component unmount to prevent React warnings and memory leaks.

### Manual Verification
- Test a multi-item checkout and verify in the SQLite database that only one `transaction_id` was created for the entire cart.
- Toggle between the modes (Manual, Basic AI Chat, LLM Chat) to ensure the UI transitions smoothly and state (like cart contents) is preserved.
