# Masterplan: Basic AI to Advanced AI (Without LLM)

This document outlines the architectural upgrades required to evolve the current "Basic AI" into an "Advanced AI without LLM." This will allow the system to handle messy inputs, strict synonym matching, disambiguation, and complex offline commands without relying on expensive LLM calls.

## User Review Required

> [!WARNING]
> Please review the NLP pipeline updates below. I've integrated the findings from the Victory Council to patch critical blind spots (like "buy 1 get 1" corrupting item names). Are we clear for execution?

## Open Questions

> [!IMPORTANT]
> **Question 1: Final Intents List**
> Based on your feedback, we've expanded the intents to cover all dashboard features inside the chat.
> 
> **Cart Actions:**
> - `ADD`: "pabili ng coke", "add 3 in 1"
> - `REMOVE`: "remove 1 pepsi", "bawas ng isa"
> - `CHANGE_QUANTITY`: "change pepsi to 3", "gawing tatlo ang pepsi"
> - `SWAP`: "change knorr pork cube into beef", "palitan ang pepsi ng coke"
> - `CLEAR_CART`: "cancel", "clear cart"
> - `CHECKOUT`: "checkout", "tapos na", "bayad"
>
> **Query & Analytics:**
> - `QUERY_PRICE`: "magkano ang pepsi?", "price of coke"
> - `QUERY_TOTAL`: "magkano lahat?", "total"
> - `QUERY_STOCK`: "may stock pa ba ng knorr?", "how many pepsi left?"
> - `QUERY_LOW_STOCK`: "ano malapit na maubos?", "may low stock ba na noodles?"
> - `SEARCH_CATEGORY`: "ano ung mga noodles na meron ako?"
> - `COMPARE_PRICE`: "cheaper pepsi or coke?", "ano mas mura?"
> - `ANALYTICS_SALES`: "sales today", "benta kahapon"
> - `ANALYTICS_BEST_SELLER`: "best seller", "ano pinaka mabenta?"
> - `QUERY_LAST_TRANSACTION`: "last sale", "transaction"
>
> **System:**
> - `UNDO`: "undo" (Will show a secure confirmation box detailing what is being undone).
> - `HELP`: (triggered by typing `/`) Shows all available commands.

## Proposed Changes

---

### 1. The NLP Preprocessing Pipeline (Core Upgrade)

We will overhaul `nluEngine.ts` to follow the exact pipeline you designed, fortified by the Council's adversarial testing.

#### [MODIFY] temp_app/services/nluEngine.ts
1. **Lowercase:** Convert all input to lowercase.
2. **Remove Filler Words (Stopwords):** Strip out unnecessary conversational words (`po`, `nga`, `naman`, `lang`, `please`, `paki`, `mga`).
3. **Convert Number Words:** `isang/isa` → 1, `dalawang/dalawa` → 2.
4. **Normalize Intent Verbs (Council Fixes):** 
   - `pabili`, `kuha`, `dagdag` → `add`
   - `bawas`, `tanggal`, `alisin` → `remove`
   - `presyo`, `magkano` → `price`
   - **Scoped Removal:** We will ONLY strip intent keywords if they appear at the *start* of the command (e.g. `^\badd\b`). This prevents corrupting product names like "Buy 1 Get 1 Coke".
   - **Keyword Sorting:** Intent arrays will be sorted by length descending so overlapping phrases like "tapos na" are matched before "tapos".
5. **Normalize Item Synonyms:** Run against `FILIPINO_FMCG_SYNONYMS`. **As you noted, this map will be strictly limited to slang that token-matching can't physically guess** (e.g., `mismo`, `sakto`, `lapad`, `bilog`, `tasty`). We will NOT hardcode 1,000 product aliases here; the token matcher will do the heavy lifting.
6. **Entity Extraction (The State Machine Upgrade):** 
   - Regex segment splitting (`and`, `at`) fails on run-on sentences with multiple intents (e.g., "add 2 coke remove 1 pepsi").
   - Instead, we will implement a **Lexical State Machine**:
     1. The engine scans the cleaned string word-by-word.
     2. If it hits an `INTENT_KEYWORD` (e.g., "remove") and it is NOT part of a known product name (like "Buy 1 Get 1"), the machine switches state (e.g., from `GATHERING_ADD` to `GATHERING_REMOVE`) and pushes the previous chunk to the execution queue.
     3. It tracks numbers (`\d+`) as quantities and remaining strings as item names.
     4. For the `SWAP` intent, it listens for transition words (`into`, `sa`, `to`) to split `item1` and `item2`.
   - The result is an array of commands: `[{intent: 'ADD', qty: 2, item: 'coke'}, {intent: 'REMOVE', qty: 1, item: 'pepsi'}, ...]` executed sequentially. If extraction fails, we gracefully fallback to `qty: 1, item: segment`.

---

### 2. Disambiguation & Contextual Memory (State Management)

To ensure the AI doesn't process follow-up answers (like "yung beef") in a vacuum, we will introduce a short-term memory system.

#### [MODIFY] temp_app/store/chatStore.ts (or equivalent UI state)
- Add a `pendingContext` state variable. If the AI asks a disambiguation question, it stores the options (e.g., `{ type: 'DISAMBIGUATE', originalIntent: 'ADD', candidates: [Knorr Pork, Knorr Beef] }`).

#### [MODIFY] temp_app/services/itemResolver.ts & commandExecutor.ts
- `resolveItem` returns `ResolvedItem[]` for ties.
- `commandExecutor` sets the `pendingContext` instead of executing right away.
- When the user replies "yung beef", the NLU engine checks `pendingContext` FIRST. Instead of running a full global intent/item match, it only fuzzy matches the input against the stored `candidates`.
- If matched, it executes the original intent and clears the context. 

---

### 3. Slash Commands `/` UI Overlay

#### [MODIFY] UI Chat Input
- Detect if the user types `/` as the first character.
- Render a pop-up overlay above the text input showing a scrollable list of all available commands/intents (e.g., `/compare`, `/sales`, `/stock`, `/undo`).
- Tapping an item auto-fills the command. Voice inputs will just naturally process without needing the slash.

---

### 4. Token-Based Fuzzy Matching

#### [MODIFY] temp_app/services/itemResolver.ts
- Split both the query and the database item names into words.
- Match query words against item words instead of full string Levenshtein distance. This ensures "nescafe" scores highly against "nescafe 3-in-1" without relying on manual dictionaries.

---

### 5. Command Execution & Bug Fixes

#### [MODIFY] temp_app/services/commandExecutor.ts
- **Fix Remove Bug:** Change the `REMOVE` case to loop and call `reduceFromCart` exactly `entity.quantity` times. I will implement unit checks to ensure these simple mistakes are avoided.
- **Implement New Intents:** Wire up the new commands (`CHANGE_QUANTITY`, `CLEAR_CART`, `QUERY_LOW_STOCK`, `UNDO`, etc.) to interact with the stores.

#### [MODIFY] temp_app/store/cartStore.ts
- Add a `reduceFromCartByQty(itemId: number, qty: number)` action to safely reduce quantities in bulk.
- Add an `updateCartItemQty(itemId: number, qty: number)` action for the `CHANGE_QUANTITY` intent.

---

## Verification Plan

### Automated Tests
- Regex and NLU outputs will be verified using isolated test scripts against edge cases ("coke 2 at 1 pepsi", "add 2 nescafe 3 in 1").

### Manual Verification (By User)
- You will handle manual testing on the device to avoid browser-based token burn.
- Focus areas for testing:
  - Multi-item add: "pabili 2 coke at 1 pepsi"
  - Disambiguation Context: "knorr" -> AI asks -> user replies "beef"
  - Typing `/` (Should trigger command list overlay)
  - Edge cases found by council: "Add 1 Buy 1 Get 1 Coke promo", "tapos na 2 coke"
