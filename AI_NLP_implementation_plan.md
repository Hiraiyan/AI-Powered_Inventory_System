# MASTERPLAN: Advanced AI (Without LLM) — v2.0

This document is a **complete rewrite** of `MASTERPLAN_ADVANCED_AI.md`. It contains two parts:
1. **Part A**: Brutal critique of the current plan (what's wrong)
2. **Part B**: Improved specification (what to build, in exact detail)

---

# PART A: CRITIQUE OF CURRENT MASTERPLAN

## Fatal Flaws (Will Break Implementation)

### FATAL 1: Translation Service Blindspot

> [!CAUTION]
> The current NLU pipeline in [ai.tsx](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/app/(tabs)/ai.tsx) calls `translateToEnglish(text)` BEFORE the NLU engine runs. This means **every Tagalog input gets translated to English before your NLU ever sees it.**
>
> The masterplan adds Tagalog intent keywords (`pabili`, `kuha`, `dagdag`, `bawas`, `tanggal`, `magkano`) and Tagalog filler words (`po`, `nga`, `naman`) — **but none of these will EVER be seen by the NLU engine** because they get translated away first.
>
> This single oversight would make the entire Tagalog NLU pipeline useless. The masterplan never mentions removing or modifying the translation step.

**Current pipeline in `ai.tsx` `handleSend()`:**
```
1. translateToEnglish(text)     ← ML Kit translates "pabili ng coke" → "buy some coke"
2. normalizeText(englishText)   ← receives ENGLISH, never sees Tagalog
3. classifyIntent(normalized)
4. extractEntities(normalized)
5. resolveItem() per entity
6. executeCommand()
```

### FATAL 2: State Machine vs Scoped Removal — Contradiction

The plan describes TWO mutually exclusive approaches:

- **Line 55**: *"We will ONLY strip intent keywords if they appear at the START of the command"*
- **Line 62**: *"The engine scans the cleaned string word-by-word. If it hits an INTENT_KEYWORD... the machine switches state"*

These are contradictory. Start-only removal means keywords mid-string are ignored. The state machine means keywords mid-string trigger state transitions. **You can't do both.** A low-end AI would get confused and potentially implement neither correctly.

### FATAL 3: ai.tsx Never Mentioned

The file [ai.tsx](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/app/(tabs)/ai.tsx) (500 lines) is the **orchestrator** of the entire NLU pipeline. It calls normalize → classify → extract → resolve → execute. The masterplan proposes changing every one of those functions but **never mentions updating ai.tsx itself**. The implementing AI would rewrite all the services but leave the glue code untouched, leaving the translation service active and the new disambiguation flow disconnected.

### FATAL 4: Missing Type Expansion

The current `Intent` type is: `'ADD' | 'REMOVE' | 'PAY' | 'CHECKOUT' | 'QUERY'`

The plan adds **14 new intents** (`CHANGE_QUANTITY`, `SWAP`, `CLEAR_CART`, `QUERY_PRICE`, `QUERY_STOCK`, `QUERY_LOW_STOCK`, `SEARCH_CATEGORY`, `COMPARE_PRICE`, `ANALYTICS_SALES`, `ANALYTICS_BEST_SELLER`, `QUERY_LAST_TRANSACTION`, `UNDO`, `HELP`) but never specifies updating the TypeScript union type. A low-end AI will add logic for intents that TypeScript doesn't recognize, causing compile errors.

### FATAL 5: No Code — Only Prose

The plan describes algorithms in English paragraphs. For example, the state machine gets 5 lines of prose. A low-end AI like Gemini Flash needs:
- Exact state names and transitions
- Pseudocode or real code
- Input/output examples
- Edge case handling rules

"The machine switches state" tells a low-end AI nothing about HOW to implement it.

---

## Serious Gaps (Missing Critical Information)

| # | Gap | Impact |
|---|-----|--------|
| 1 | **No execution order** — Tasks have dependencies but no ordering | AI might build command executor before item resolver exists |
| 2 | **No `FILIPINO_FMCG_SYNONYMS` definition** — Referenced but never defined | AI will create an empty map or hallucinate entries |
| 3 | **Analytics intents have no data source** — `ANALYTICS_SALES` needs transaction data but no store/query specified | AI will stub these or crash at runtime |
| 4 | **`UNDO` has no implementation** — "secure confirmation box" is all it says | What gets undone? Cart action? Transaction? How is the stack maintained? |
| 5 | **`COMPARE_PRICE` has no algorithm** — "ano mas mura?" without items specified? | AI has no guidance on what to compare |
| 6 | **Disambiguation UI missing** — When AI asks "Knorr Pork or Beef?", how is it rendered? | No component spec, no button spec, no chat bubble variant |
| 7 | **Slash command overlay missing** — What component? What styles? What behavior on tap? | AI will create a minimal dropdown that looks broken |
| 8 | **`SWAP` edge cases undefined** — Item1 qty 3 but item2 stock 2? | Undefined behavior = unpredictable AI implementation |

---

## Vagueness (Will Cause Low-End AI to Hallucinate)

| # | Vague Statement | What's Actually Needed |
|---|----------------|----------------------|
| 1 | "Lexical State Machine" | State enum, transition table, pseudocode |
| 2 | "Token-Based Fuzzy Matching" | Exact scoring formula, thresholds, token split regex |
| 3 | "Strip filler words" | Complete exhaustive list |
| 4 | "Normalize Intent Verbs" | Only 3 mappings shown; 14 new intents have NO keywords listed |
| 5 | "Run against FILIPINO_FMCG_SYNONYMS" | Map doesn't exist; needs exact key-value pairs |
| 6 | "Keyword Sorting by length descending" | Correct idea but no implementation detail |
| 7 | "Gracefully fallback" | To what? Default qty 1? Silent skip? Error message? |

---

## Missing Regression Protection

No mention of ensuring current working features don't break. The basic "add coke" flow works today. A rewrite could break it. The plan needs before/after test cases that prove existing functionality is preserved.

---
---

# PART B: IMPROVED MASTERPLAN (v2.0)

## Goal

Upgrade the NLU pipeline from a basic regex-based system to an advanced offline NLU engine that handles:
- Tagalog and English mixed input (Taglish)
- Multi-intent commands (`"add 2 coke remove 1 pepsi"`)
- Fuzzy product matching (`"nescafe"` → `"Nescafe Original 3-in-1"`)
- Disambiguation (`"knorr"` → ask user to pick Pork or Beef)
- 19 distinct intents covering cart, queries, analytics, and system commands

All without LLM calls. Fully offline. Zero API costs.

---

## CRITICAL PRE-REQUISITE: Remove Translation Service

> [!IMPORTANT]
> Before ANY NLU work begins, the translation service must be **removed from the pipeline** in `ai.tsx`. The new NLU engine handles Tagalog natively — translation would destroy our Tagalog keywords before the NLU sees them.

**What to do:**
1. In [ai.tsx](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/app/(tabs)/ai.tsx), in the `handleSend()` function (~line 70):
   - **DELETE**: `const englishText = await translateToEnglish(text)`
   - **CHANGE**: Pass the raw user text directly to `normalizeText(text)` instead of `normalizeText(englishText)`
2. Do NOT delete `translationService.ts` yet — just disconnect it from the pipeline.

---

## Architecture: New Pipeline Flow

```
USER INPUT (raw Tagalog/English/Taglish text)
    │
    ▼
[1] Check pendingContext (disambiguation follow-up?)
    │── YES → fuzzy match input against stored candidates → execute original intent → DONE
    │── NO  ▼
[2] normalizeText(rawInput)
    │   ├── lowercase
    │   ├── strip filler words
    │   ├── convert Tagalog number words → digits
    │   └── normalize synonyms (FMCG slang)
    ▼
[3] parseCommands(normalizedText)
    │   ├── State machine scans tokens left-to-right
    │   ├── Detects intent keywords → creates command boundaries
    │   └── Returns: ParsedCommand[] (array of {intent, quantity, itemString})
    ▼
[4] For EACH ParsedCommand:
    │   ├── resolveItems(itemString, allProducts) → ResolvedItem[]
    │   ├── If 0 results → "Item not found" message
    │   ├── If 1 result with high confidence → execute immediately
    │   ├── If 2+ results with close scores → set pendingContext, ask user
    │   └── executeCommand(intent, resolvedItem, quantity)
    ▼
[5] Format response → add to chat messages
```

---

## Execution Order & Dependencies

```
TASK 1: NLP Constants File (NEW)          ← no dependencies
TASK 2: Cart Store Upgrades               ← no dependencies
TASK 3: NLU Engine Rewrite                ← depends on TASK 1
TASK 4: Item Resolver Upgrade             ← depends on TASK 1
TASK 5: Chat Store — Disambiguation       ← no dependencies
TASK 6: Command Executor Overhaul         ← depends on TASK 2, 3, 4, 5
TASK 7: AI Chat Screen Integration        ← depends on TASK 3, 4, 5, 6
TASK 8: Slash Commands UI                 ← depends on TASK 7
```

> [!WARNING]
> Tasks 1, 2, and 5 can be done in parallel. Tasks 3 and 4 can be done in parallel. Tasks 6-8 are sequential. **Do NOT skip ahead.**

---

## TASK 1: NLP Constants & Types

### [NEW] `temp_app/services/nlpConstants.ts`

This file contains ALL constants, types, and data maps used by the NLU pipeline. Creating it as a separate file keeps `nluEngine.ts` focused on logic.

#### 1A. Intent Type Definition

```typescript
export type Intent =
  // Cart Actions
  | 'ADD'
  | 'REMOVE'
  | 'CHANGE_QUANTITY'
  | 'SWAP'
  | 'CLEAR_CART'
  | 'CHECKOUT'
  // Queries
  | 'QUERY_PRICE'
  | 'QUERY_TOTAL'
  | 'QUERY_STOCK'
  | 'QUERY_LOW_STOCK'
  | 'SEARCH_CATEGORY'
  | 'COMPARE_PRICE'
  // Analytics
  | 'ANALYTICS_SALES'
  | 'ANALYTICS_BEST_SELLER'
  | 'QUERY_LAST_TRANSACTION'
  // System
  | 'UNDO'
  | 'HELP'
  | 'UNKNOWN';
```

#### 1B. Parsed Command Interface

```typescript
export interface ParsedCommand {
  intent: Intent;
  quantity: number;       // default 1
  itemString: string;     // raw extracted item text (pre-resolution)
  itemString2?: string;   // only for SWAP and COMPARE_PRICE (second item)
}
```

#### 1C. Resolved Item Interface

```typescript
export interface ResolvedItem {
  item: InventoryItem;    // the matched product from database
  confidence: number;     // 0.0 to 1.0
}
```

#### 1D. Intent Keywords Map

> [!IMPORTANT]
> This is the COMPLETE list of trigger keywords for every intent. Each array is sorted by string length DESCENDING so longer phrases match first (prevents `"tapos"` matching before `"tapos na"`). **Only words that do NOT commonly appear in Filipino FMCG product names should be included.**

```typescript
export const INTENT_KEYWORDS: Record<Intent, string[]> = {
  // --- Cart Actions ---
  ADD: [
    'dagdag', 'pabili', 'pakuha', 'kumuha',
    'add', 'get me',
  ],
  REMOVE: [
    'tanggalin', 'tanggal', 'alisin', 'bawasan', 'bawas',
    'remove', 'take out', 'subtract',
  ],
  CHANGE_QUANTITY: [
    'gawing', 'palitan ang bilang', 'baguhin',
    'change qty', 'set qty', 'make it',
  ],
  SWAP: [
    'palitan', 'ipalit', 'palit',
    'swap', 'replace', 'switch',
  ],
  CLEAR_CART: [
    'clear cart', 'burahin lahat', 'tanggal lahat',
    'clear', 'cancel all', 'empty cart',
  ],
  CHECKOUT: [
    'checkout', 'check out', 'tapos na', 'bayad na',
    'bayad', 'done', 'finish', 'total na',
  ],

  // --- Queries ---
  QUERY_PRICE: [
    'magkano', 'presyo', 'how much', 'price of', 'price',
  ],
  QUERY_TOTAL: [
    'magkano lahat', 'total', 'how much total', 'kabuuan',
  ],
  QUERY_STOCK: [
    'may stock pa', 'ilan pa', 'how many left',
    'stock of', 'stock', 'ilan',
  ],
  QUERY_LOW_STOCK: [
    'malapit na maubos', 'low stock', 'mauubos na',
    'running low', 'almost out',
  ],
  SEARCH_CATEGORY: [
    'ano mga', 'listahan ng', 'ano meron',
    'list all', 'show all', 'what', 'category',
  ],
  COMPARE_PRICE: [
    'ano mas mura', 'mas mura', 'alin mas mura',
    'cheaper', 'compare price', 'compare',
  ],

  // --- Analytics ---
  ANALYTICS_SALES: [
    'benta kahapon', 'benta ngayon', 'sales today',
    'sales yesterday', 'sales', 'benta',
  ],
  ANALYTICS_BEST_SELLER: [
    'pinaka mabenta', 'best seller', 'top seller',
    'most sold', 'pinakasikat',
  ],
  QUERY_LAST_TRANSACTION: [
    'last transaction', 'last sale', 'huling benta',
    'recent sale', 'transaction',
  ],

  // --- System ---
  UNDO: ['undo', 'ibalik'],
  HELP: [],  // HELP is triggered ONLY by typing "/" — not by keywords
  UNKNOWN: [],
};
```

#### 1E. Filler Words (Stopwords) — Complete List

```typescript
export const FILLER_WORDS: string[] = [
  // Tagalog conversational fillers
  'po', 'ho', 'nga', 'naman', 'lang', 'daw', 'raw',
  'ba', 'din', 'rin', 'pala', 'kasi', 'eh', 'ah',
  'yung', 'yun', 'itong', 'ang', 'ng', 'sa', 'ni',
  'ko', 'mo', 'niya', 'natin', 'namin',
  'mga', 'na', 'pa', 'si', 'ni',
  // English conversational fillers
  'please', 'pls', 'plz', 'just', 'some', 'the',
  'a', 'an', 'me', 'my', 'i', 'want', 'need',
  'can', 'could', 'would', 'give', 'ill', 'take',
  // Tagalog request prefixes
  'paki', 'pakibigay', 'pakikuha',
];
```

> [!WARNING]
> **DO NOT add these words to the filler list — they carry meaning:**
> - `'isa'`, `'dalawa'`, etc. → these are NUMBER words, handled separately
> - `'at'` → this is a conjunction used for segment splitting
> - `'o'`, `'or'` → used for COMPARE/SWAP detection
> - `'to'`, `'into'`, `'sa'` → used for SWAP transition detection

#### 1F. Tagalog Number Words Map

```typescript
export const TAGALOG_NUMBERS: Record<string, number> = {
  'isa': 1, 'isang': 1,
  'dalawa': 2, 'dalawang': 2,
  'tatlo': 3, 'tatlong': 3,
  'apat': 4, 'apat na': 4,
  'lima': 5, 'limang': 5,
  'anim': 6, 'anim na': 6,
  'pito': 7, 'pitong': 7,
  'walo': 8, 'walong': 8,
  'siyam': 9, 'siyam na': 9,
  'sampu': 10, 'sampung': 10,
};
```

> [!IMPORTANT]
> Also preserve the existing English number words from the current `nluEngine.ts` (`one` → 1, `two` → 2, ... `ten` → 10). Merge both maps into a single `NUMBER_WORDS` constant.

#### 1G. FMCG Synonym Map

```typescript
export const FMCG_SYNONYMS: Record<string, string> = {
  // Brand aliases (user says left, normalize to right)
  'coke': 'coca-cola',
  'cocacola': 'coca-cola',
  'zest-o': 'zesto',

  // Filipino slang for product variants
  'mismo': 'mismo',      // "mismo" → search includes "mismo" as token
  'sakto': 'sakto',       // Coke Sakto
  'litro': '1.5l',        // "yung litro" → size variant
  'maliit': '250ml',      // small variant
  'malaki': '1.5l',       // big variant

  // Common Filipino product slang
  'pancit': 'pancit canton',
  'canton': 'pancit canton',
  'lucky me': 'lucky me',
  'lucky': 'lucky me',
  'noodles': 'noodles',   // category search

  // Filipino generic terms → English for matching
  'kape': 'coffee',
  'gatas': 'milk',
  'tubig': 'water',
  'sabaw': 'soup',
  'asin': 'salt',
  'asukal': 'sugar',
  'suka': 'vinegar',
  'toyo': 'soy sauce',
  'mantika': 'cooking oil',
};
```

> [!TIP]
> This map is intentionally small (~25 entries). The token-based fuzzy matcher (Task 4) handles most matching. Only put entries here that token matching CANNOT physically guess — i.e., completely different words for the same thing (e.g., `"coke"` → `"coca-cola"`).

#### 1H. Swap/Compare Transition Words

```typescript
export const SWAP_TRANSITION_WORDS: string[] = [
  'into', 'to', 'with', 'ng', 'sa', 'nang',
];

export const COMPARE_TRANSITION_WORDS: string[] = [
  'or', 'o', 'versus', 'vs', 'kaysa', 'kesa',
];
```

#### 1I. Protected Phrases (Multi-word product patterns that contain intent keywords)

```typescript
export const PROTECTED_PHRASES: string[] = [
  'buy 1 get 1',
  'buy 1 take 1',
  'buy one get one',
  'buy one take one',
  '3 in 1',
  '3in1',
  'all in one',
];
```

> [!IMPORTANT]
> Before the state machine runs, scan the normalized text for these phrases. Replace each with a placeholder token (e.g., `buy 1 get 1` → `__PROTECTED_0__`). After command extraction, restore the original phrase in the `itemString`. This prevents `"buy"` and `"get"` from being misinterpreted as intent keywords inside product names.

---

## TASK 2: Cart Store Upgrades

### [MODIFY] `temp_app/store/cartStore.ts`

Add these 3 new actions to the existing Zustand store. **Do not remove or modify any existing actions.**

#### 2A. `reduceFromCartByQty(itemId: number, qty: number): boolean`

**Purpose:** Reduce a cart item's quantity by `qty`. If quantity would drop to 0 or below, remove the item entirely.

```
Logic:
1. Find the cart item by itemId
2. If not found → return false
3. newQty = currentQty - qty
4. If newQty <= 0 → remove item from cart entirely
5. If newQty > 0 → set item quantity to newQty
6. Return true
```

#### 2B. `updateCartItemQty(itemId: number, newQty: number): boolean`

**Purpose:** Set a cart item's quantity to an exact value. Used by `CHANGE_QUANTITY` intent.

```
Logic:
1. Find the cart item by itemId
2. If not found → return false
3. If newQty <= 0 → remove item from cart entirely, return true
4. If newQty > available stock → cap at available stock, set quantity, return true (with warning)
5. Set item quantity to newQty
6. Return true
```

#### 2C. `getUndoSnapshot() / restoreSnapshot()` — Undo Support

**Purpose:** Enable undo of the last cart operation.

```
Add to store state:
  _undoStack: CartItem[][] (initialize to [])
  MAX_UNDO_DEPTH: 10

Add helper action:
  _pushUndo(): void
    1. Push JSON.parse(JSON.stringify(currentCartItems)) onto _undoStack
    2. If stack length > MAX_UNDO_DEPTH, shift (remove oldest)

  undo(): { success: boolean, description: string }
    1. If _undoStack is empty → return { success: false, description: 'Nothing to undo' }
    2. Pop the last snapshot from _undoStack
    3. Replace current cart items with the snapshot
    4. Return { success: true, description: 'Cart restored to previous state' }

IMPORTANT: Call _pushUndo() at the BEGINNING of every mutating action:
  - addToCart
  - reduceFromCart
  - reduceFromCartByQty
  - removeFromCart
  - clearCart
  - updateCartItemQty
```

---

## TASK 3: NLU Engine Rewrite

### [MODIFY] `temp_app/services/nluEngine.ts`

**Delete the entire current content** of this file and replace with the following specification. The current code (68 lines) is fundamentally broken (destructive keyword removal, no Tagalog support, no state machine). A surgical edit would be more complex than a rewrite.

#### Imports

```typescript
import {
  Intent, ParsedCommand, INTENT_KEYWORDS, FILLER_WORDS,
  TAGALOG_NUMBERS, FMCG_SYNONYMS, SWAP_TRANSITION_WORDS,
  COMPARE_TRANSITION_WORDS, PROTECTED_PHRASES,
} from './nlpConstants';
// Keep the existing English WORD_TO_DIGIT map, merge with TAGALOG_NUMBERS
```

#### Exported Functions

The file exports exactly 2 functions:

1. **`normalizeText(input: string): string`**
2. **`parseCommands(normalizedText: string): ParsedCommand[]`**

The old `classifyIntent()` and `extractEntities()` are **replaced** by the unified `parseCommands()`.

---

#### 3A. `normalizeText(input: string): string`

Step-by-step pipeline. Execute in THIS EXACT ORDER:

```
Step 1: LOWERCASE
  input = input.toLowerCase().trim()

Step 2: PROTECT MULTI-WORD PRODUCT PATTERNS
  For each phrase in PROTECTED_PHRASES:
    If input contains the phrase:
      Replace it with a placeholder: "__PROT_0__", "__PROT_1__", etc.
      Store the mapping: { "__PROT_0__": "buy 1 get 1" }
  (The placeholder restoration happens AFTER parseCommands, in the caller)

Step 3: REMOVE FILLER WORDS
  Split input into words (whitespace split)
  Filter out any word that exactly matches a FILLER_WORDS entry
  Rejoin with single space
  IMPORTANT: Use word-boundary matching. "pala" should be removed as a filler,
  but "palaman" (peanut butter) should NOT be removed. Check exact word match only.

Step 4: CONVERT NUMBER WORDS TO DIGITS
  For each entry in combined NUMBER_WORDS map (English + Tagalog):
    Replace word-boundary matches: \b{word}\b → digit
  Sort replacement words by LENGTH DESCENDING before processing
  (so "dalawang" matches before "dalawa" inside "dalawang")

Step 5: NORMALIZE FMCG SYNONYMS
  For each entry in FMCG_SYNONYMS:
    Replace word-boundary matches: \b{slang}\b → normalized form
  Sort by length descending (same reason as Step 4)

Step 6: COLLAPSE WHITESPACE
  input = input.replace(/\s+/g, ' ').trim()

Return: { normalizedText: string, protectedPhrases: Map<string, string> }
```

> [!WARNING]
> **`normalizeText` must return BOTH the normalized text AND the protected phrases map.** Update the return type to `{ text: string, protectedPhrases: Map<string, string> }`. The caller needs the map to restore placeholders in the final `itemString`.

---

#### 3B. `parseCommands(normalizedText: string): ParsedCommand[]`

This is the **Lexical State Machine**. It replaces the old `classifyIntent()` + `extractEntities()`.

##### State Machine Design

```
STATES:
  IDLE          — no intent detected yet, accumulating tokens
  GATHERING     — actively collecting quantity + item for a detected intent

STATE SHAPE:
  {
    currentIntent: Intent      // the intent being gathered (default: 'ADD')
    currentQty: number         // accumulated quantity (default: 1)
    currentItemTokens: string[] // tokens being accumulated for item name
    currentItem2Tokens: string[] // for SWAP/COMPARE: second item tokens
    gatheringSecondItem: boolean // true after seeing a transition word in SWAP/COMPARE
  }

OUTPUT:
  commands: ParsedCommand[]    // queue of completed commands
```

##### Algorithm (Pseudocode)

```
function parseCommands(text: string): ParsedCommand[] {
  const tokens = text.split(/\s+/).filter(t => t.length > 0)
  const commands: ParsedCommand[] = []

  let currentIntent: Intent = 'UNKNOWN'
  let currentQty: number = 1
  let itemTokens: string[] = []
  let item2Tokens: string[] = []
  let gatheringSecondItem = false
  let intentWasExplicit = false  // tracks if an intent keyword was seen

  // Helper: flush current command to queue
  function flushCommand() {
    // Only flush if we have something meaningful
    const itemString = itemTokens.join(' ').trim()
    const itemString2 = item2Tokens.join(' ').trim()
    const intent = currentIntent === 'UNKNOWN' ? 'ADD' : currentIntent

    if (itemString.length > 0 || isItemlessIntent(intent)) {
      commands.push({
        intent,
        quantity: currentQty,
        itemString,
        ...(itemString2 ? { itemString2 } : {}),
      })
    }

    // Reset state
    currentQty = 1
    itemTokens = []
    item2Tokens = []
    gatheringSecondItem = false
  }

  // Process each token
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]

    // Check if this token (possibly with next token) matches an intent keyword
    // Try 2-word phrases first, then single words
    const { matchedIntent, tokensConsumed } = matchIntentKeyword(tokens, i)

    if (matchedIntent !== null) {
      // We found an intent keyword
      if (intentWasExplicit || itemTokens.length > 0) {
        // Flush previous command before starting new one
        flushCommand()
      }
      currentIntent = matchedIntent
      intentWasExplicit = true
      i += (tokensConsumed - 1)  // skip consumed tokens
      continue
    }

    // Check if token is a number
    if (/^\d+(\.\d+)?$/.test(token)) {
      currentQty = parseFloat(token)
      continue
    }

    // Check if token is a SWAP/COMPARE transition word
    if (
      (currentIntent === 'SWAP' && SWAP_TRANSITION_WORDS.includes(token)) ||
      (currentIntent === 'COMPARE_PRICE' && COMPARE_TRANSITION_WORDS.includes(token))
    ) {
      gatheringSecondItem = true
      continue
    }

    // Otherwise, it's an item name token
    if (gatheringSecondItem) {
      item2Tokens.push(token)
    } else {
      itemTokens.push(token)
    }
  }

  // Flush the last command
  if (intentWasExplicit || itemTokens.length > 0) {
    flushCommand()
  }

  // If no commands were created and input was non-empty, treat entire input as ADD
  if (commands.length === 0 && tokens.length > 0) {
    commands.push({
      intent: 'ADD',
      quantity: 1,
      itemString: tokens.join(' '),
    })
  }

  return commands
}
```

##### Helper: `matchIntentKeyword(tokens: string[], startIndex: number)`

```
function matchIntentKeyword(tokens, startIndex):
  // Try matching multi-word keywords first (2 words, then 1 word)
  for each intent in INTENT_KEYWORDS:
    for each keyword in INTENT_KEYWORDS[intent]:  // already sorted by length desc
      const keywordTokens = keyword.split(' ')
      const slice = tokens.slice(startIndex, startIndex + keywordTokens.length)
      if slice.join(' ') === keyword:
        return { matchedIntent: intent, tokensConsumed: keywordTokens.length }
  return { matchedIntent: null, tokensConsumed: 0 }
```

##### Helper: `isItemlessIntent(intent: Intent): boolean`

```
These intents do NOT require an item name:
  CLEAR_CART, CHECKOUT, QUERY_TOTAL, QUERY_LOW_STOCK,
  ANALYTICS_SALES, ANALYTICS_BEST_SELLER, QUERY_LAST_TRANSACTION,
  UNDO, HELP
```

##### Edge Cases — The AI MUST Handle These

| Input | Expected Output |
|-------|-----------------|
| `""` (empty) | `[]` (no commands) |
| `"coke"` (no intent word) | `[{intent: 'ADD', qty: 1, item: 'coke'}]` |
| `"2 coke"` (no intent word, qty first) | `[{intent: 'ADD', qty: 2, item: 'coke'}]` |
| `"add 2 coke"` | `[{intent: 'ADD', qty: 2, item: 'coke'}]` |
| `"add 2 coke remove 1 pepsi"` | `[{ADD, 2, 'coke'}, {REMOVE, 1, 'pepsi'}]` |
| `"checkout"` | `[{intent: 'CHECKOUT', qty: 1, item: ''}]` |
| `"swap pepsi to coke"` | `[{intent: 'SWAP', qty: 1, item: 'pepsi', item2: 'coke'}]` |
| `"magkano coca-cola"` | `[{intent: 'QUERY_PRICE', qty: 1, item: 'coca-cola'}]` |
| `"add 1 __PROT_0__"` | `[{intent: 'ADD', qty: 1, item: '__PROT_0__'}]` ← caller restores to "buy 1 get 1" |
| `"compare pepsi or coke"` | `[{intent: 'COMPARE_PRICE', qty: 1, item: 'pepsi', item2: 'coke'}]` |
| `"undo"` | `[{intent: 'UNDO', qty: 1, item: ''}]` |

---

## TASK 4: Item Resolver Upgrade

### [MODIFY] `temp_app/services/itemResolver.ts`

**Replace the current full-string Levenshtein approach** with token-based fuzzy matching that returns multiple candidates.

#### New Function Signature

```typescript
export function resolveItems(
  query: string,
  items: InventoryItem[],
  maxResults: number = 5
): ResolvedItem[]
```

**Returns** an array of `ResolvedItem` sorted by confidence descending. Returns empty array if no match above threshold.

#### Token-Based Scoring Algorithm

```
function scoreMatch(query: string, itemName: string): number {
  const queryTokens = tokenize(query)    // split on whitespace
  const nameTokens = tokenize(itemName)  // split on whitespace, hyphens, underscores

  if (queryTokens.length === 0 || nameTokens.length === 0) return 0

  let totalScore = 0

  for each queryToken (qt) in queryTokens:
    let bestTokenScore = 0

    for each nameToken (nt) in nameTokens:
      // Priority 1: Exact match
      if qt === nt:
        bestTokenScore = 1.0
        break

      // Priority 2: Starts-with (query token is prefix of name token)
      if nt.startsWith(qt) AND qt.length >= 3:
        bestTokenScore = max(bestTokenScore, 0.85)
        continue

      // Priority 3: Contains (query token found within name token)
      if nt.includes(qt) AND qt.length >= 3:
        bestTokenScore = max(bestTokenScore, 0.75)
        continue

      // Priority 4: Levenshtein distance on individual tokens
      if abs(qt.length - nt.length) <= 3:  // only compare similar-length tokens
        const dist = levenshtein(qt, nt)
        const maxLen = max(qt.length, nt.length)
        const similarity = 1 - (dist / maxLen)
        if similarity >= 0.65:
          bestTokenScore = max(bestTokenScore, similarity * 0.8)

    totalScore += bestTokenScore

  // Final score: average of best-matched scores per query token
  const score = totalScore / queryTokens.length

  return score
}
```

#### Tokenizer

```
function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s\-]/g, '')   // keep letters, digits, hyphens, spaces
    .split(/[\s\-]+/)             // split on whitespace and hyphens
    .filter(t => t.length > 0)
}
```

#### Disambiguation Logic (in resolver)

```
function resolveItems(query, items, maxResults = 5): ResolvedItem[] {
  // Score all items
  const scored = items
    .map(item => ({ item, confidence: scoreMatch(query, item.item_name) }))
    .filter(r => r.confidence >= 0.45)          // minimum threshold
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, maxResults)

  return scored
}
```

The **caller** (commandExecutor or ai.tsx) decides what to do based on the results:

```
Decision rules:
  If results.length === 0 → "Item not found"
  If results.length === 1 → use it (any confidence >= 0.45 is acceptable for single match)
  If results.length >= 2:
    If results[0].confidence >= 0.85 AND (results[0].confidence - results[1].confidence) >= 0.15:
      → Use results[0] (confident winner)
    Else:
      → DISAMBIGUATE: show top 3-5 candidates to user
```

---

## TASK 5: Chat Store — Disambiguation State

### [MODIFY] `temp_app/store/chatStore.ts`

Add disambiguation context to the Zustand store.

#### New Types

```typescript
export interface PendingContext {
  type: 'DISAMBIGUATE';
  originalCommand: ParsedCommand;    // the command that triggered disambiguation
  candidates: ResolvedItem[];         // the ambiguous matches
  timestamp: number;                  // Date.now() when set — auto-expire after 60 seconds
}
```

#### New State & Actions

```
Add to store state:
  pendingContext: PendingContext | null (initialize to null)

Add actions:
  setPendingContext(context: PendingContext | null): void
    → sets pendingContext to the given value

  clearPendingContext(): void
    → sets pendingContext to null

  getPendingContext(): PendingContext | null
    → returns pendingContext
    → BUT if pendingContext exists and (Date.now() - timestamp) > 60000, auto-clear and return null
```

---

## TASK 6: Command Executor Overhaul

### [MODIFY] `temp_app/services/commandExecutor.ts`

**Rewrite entirely.** The current file has a confirmed REMOVE bug and only handles 5 intents. The new version handles 17 intents (HELP is handled in UI, UNKNOWN returns an error message).

#### New Function Signature

```typescript
export interface CommandResult {
  success: boolean;
  message: string;           // user-facing response text
  data?: any;                // optional structured data (e.g., price, stock count, sales figures)
  requiresDisambiguation?: boolean;
  disambiguationCandidates?: ResolvedItem[];
  originalCommand?: ParsedCommand;
}

export async function executeCommand(
  command: ParsedCommand,
  resolvedItems: ResolvedItem[],  // from itemResolver
  cartStore: CartStore,
  inventoryStore: InventoryStore,
): Promise<CommandResult>
```

#### Intent Handlers — Complete Specification

##### ADD

```
Input: command.quantity, resolvedItems[0].item
Logic:
  1. Check resolvedItems — apply disambiguation rules (see Task 4)
  2. If disambiguate needed → return { requiresDisambiguation: true, candidates, originalCommand }
  3. Get the resolved item
  4. Loop command.quantity times: call cartStore.addToCart(item)
  5. Track successes and failures (failure = out of stock)
  6. Return: "Added {qty}x {itemName} to cart" or "Only {n} {itemName} in stock, added {n}"
```

##### REMOVE (BUG FIX)

```
Input: command.quantity, resolvedItems[0].item
Logic:
  1. Resolve item (with disambiguation)
  2. Call cartStore.reduceFromCartByQty(itemId, command.quantity)
  3. If item not in cart → return "({itemName} is not in the cart)"
  4. Return: "Removed {qty}x {itemName} from cart"

DO NOT call removeFromCart() — that removes ALL quantity. Use reduceFromCartByQty().
```

##### CHANGE_QUANTITY

```
Input: command.quantity (the NEW quantity), resolvedItems[0].item
Logic:
  1. Resolve item
  2. Call cartStore.updateCartItemQty(itemId, command.quantity)
  3. If item not in cart → return "({itemName} is not in the cart)"
  4. If qty was capped due to stock → return "Set {itemName} to {cappedQty} (max stock)"
  5. Return: "Changed {itemName} quantity to {qty}"
```

##### SWAP

```
Input: command.itemString (item to remove), command.itemString2 (item to add)
Logic:
  1. Resolve itemString → item1 (the item currently in cart)
  2. Resolve itemString2 → item2 (the replacement item)
  3. If item1 not in cart → return "(item1 is not in the cart)"
  4. Get item1's current quantity in cart
  5. Remove item1 entirely from cart
  6. Add item2 with item1's quantity (respect stock limits)
  7. Return: "Swapped {item1Name} with {item2Name} (qty: {qty})"
```

##### CLEAR_CART

```
No item resolution needed.
Logic:
  1. If cart is empty → return "Cart is already empty"
  2. Push undo snapshot
  3. Call cartStore.clearCart()
  4. Return: "Cart cleared"
```

##### CHECKOUT

```
No item resolution needed.
Logic:
  1. If cart is empty → return "Cart is empty, nothing to checkout"
  2. Trigger the checkout flow (call onCheckoutIntent callback, same as current)
  3. Return: "Processing checkout..."
```

##### QUERY_PRICE

```
Input: resolvedItems[0].item
Logic:
  1. Resolve item (with disambiguation)
  2. Get item.selling_price
  3. Return: "{itemName}: ₱{price}"
```

##### QUERY_TOTAL

```
No item resolution needed.
Logic:
  1. Get cartStore.getTotal()
  2. If cart is empty → return "Cart is empty"
  3. Return: "Cart total: ₱{total} ({itemCount} items)"
```

##### QUERY_STOCK

```
Input: resolvedItems[0].item
Logic:
  1. Resolve item (with disambiguation)
  2. Get item.quantity (from inventory, NOT cart)
  3. Return: "{itemName}: {stock} in stock"
```

##### QUERY_LOW_STOCK

```
No item resolution needed. Optional: command.itemString can filter by category.
Logic:
  1. Get all items from inventoryStore
  2. Filter where item.quantity <= item.low_stock_threshold (or <= 5 if no threshold field)
  3. If command.itemString is not empty, further filter by category/name match
  4. If no low stock items → return "All items are well-stocked"
  5. Format as list: "{itemName}: {qty} left" for each item (max 10)
  6. Return: "Low stock items:\n{list}"
```

##### SEARCH_CATEGORY

```
Input: command.itemString (the category or keyword to search)
Logic:
  1. Get all items from inventoryStore
  2. Filter by: item.category matches command.itemString (case-insensitive contains)
     OR item.item_name matches (fuzzy token match, score >= 0.5)
  3. If no matches → return "No items found for '{query}'"
  4. Format as list: "{itemName} - ₱{price} ({qty} in stock)"
  5. Return: "Found {n} items:\n{list}" (max 10)
```

##### COMPARE_PRICE

```
Input: command.itemString (item 1), command.itemString2 (item 2)
Logic:
  1. Resolve both items
  2. If either not found → return "Could not find one of the items"
  3. Compare prices
  4. Return: "{cheaperItem} (₱{price1}) is cheaper than {expensiveItem} (₱{price2}) by ₱{diff}"
  If same price: "{item1} and {item2} are the same price: ₱{price}"
```

##### ANALYTICS_SALES

```
No item resolution needed.
Logic:
  1. Get transactions from inventoryStore.loadTransactions()
  2. Filter by date: if command.itemString contains "kahapon"/"yesterday" → yesterday
     Otherwise → today
  3. Sum transaction totals
  4. Return: "Sales {today/yesterday}: ₱{total} ({count} transactions)"
  If no transactions → return "No sales recorded for {period}"
```

##### ANALYTICS_BEST_SELLER

```
No item resolution needed.
Logic:
  1. Get transactions from inventoryStore.loadTransactions()
  2. Aggregate by item: count total quantity sold per item
  3. Sort descending
  4. Take top 5
  5. Return: "Best sellers:\n1. {itemName} ({qtySold} sold)\n2. ..."
  If no transactions → return "No sales data available"
```

##### QUERY_LAST_TRANSACTION

```
No item resolution needed.
Logic:
  1. Get transactions from inventoryStore.loadTransactions()
  2. Get the most recent transaction
  3. If none → return "No transactions recorded"
  4. Format: "Last sale: ₱{total} — {itemCount} items — {timestamp}"
```

##### UNDO

```
No item resolution needed.
Logic:
  1. Call cartStore.undo()
  2. If success → return "Undo successful: {description}"
  3. If nothing to undo → return "Nothing to undo"
```

##### UNKNOWN

```
Return: "I didn't understand that. Type / to see available commands."
```

---

## TASK 7: AI Chat Screen Integration

### [MODIFY] `temp_app/app/(tabs)/ai.tsx`

This is the **most critical file to update** because it orchestrates the entire pipeline. The current `handleSend()` function must be rewritten.

#### 7A. Remove Translation Import

```
DELETE this line (or comment out):
  import { translateToEnglish } from '../../services/translationService';

DELETE this line in handleSend():
  const englishText = await translateToEnglish(text);

CHANGE: pass raw text directly to normalizeText()
```

#### 7B. New Import List

```typescript
import { normalizeText, parseCommands } from '../../services/nluEngine';
import { resolveItems } from '../../services/itemResolver';
import { executeCommand, CommandResult } from '../../services/commandExecutor';
import { useChatStore } from '../../store/chatStore';
import { useCartStore } from '../../store/cartStore';
import { useInventoryStore } from '../../store/inventoryStore';
```

#### 7C. New `handleSend()` Flow

```
async function handleSend(text: string) {
  // 0. Guard: empty input
  if (!text.trim()) return

  // 1. Add user message to chat
  chatStore.addMessage({ role: 'user', content: text })
  chatStore.setAiProcessing(true)

  try {
    // 2. CHECK PENDING CONTEXT FIRST (disambiguation follow-up)
    const pending = chatStore.getPendingContext()
    if (pending !== null) {
      // User is replying to a disambiguation question
      // Fuzzy match their reply against the stored candidates
      const candidates = pending.candidates
      const matchedCandidates = resolveItems(text, candidates.map(c => c.item), 1)

      if (matchedCandidates.length > 0) {
        // Execute the original command with the resolved item
        const result = await executeCommand(
          pending.originalCommand,
          matchedCandidates,
          cartStore,
          inventoryStore,
        )
        chatStore.addMessage({ role: 'assistant', content: result.message })
        chatStore.clearPendingContext()
      } else {
        // Didn't match any candidate — ask again or give up
        chatStore.addMessage({
          role: 'assistant',
          content: `I couldn't match "${text}" to any of the options. Please try again or type the full product name.`
        })
      }
      chatStore.setAiProcessing(false)
      return
    }

    // 3. NORMALIZE TEXT
    const { text: normalized, protectedPhrases } = normalizeText(text)

    // 4. PARSE COMMANDS (state machine)
    const commands = parseCommands(normalized)

    if (commands.length === 0) {
      chatStore.addMessage({ role: 'assistant', content: "I didn't catch that. Type / to see available commands." })
      chatStore.setAiProcessing(false)
      return
    }

    // 5. EXECUTE EACH COMMAND
    const responses: string[] = []

    for (const command of commands) {
      // Restore protected phrases in itemString
      let itemString = command.itemString
      for (const [placeholder, original] of protectedPhrases) {
        itemString = itemString.replace(placeholder, original)
      }
      command.itemString = itemString

      // Resolve items (only for intents that need items)
      let resolvedItems: ResolvedItem[] = []
      if (command.itemString.length > 0) {
        const allProducts = inventoryStore.items  // all products from DB
        resolvedItems = resolveItems(command.itemString, allProducts)
      }

      // Execute
      const result = await executeCommand(command, resolvedItems, cartStore, inventoryStore)

      // Handle disambiguation
      if (result.requiresDisambiguation) {
        // Set pending context and ask user
        chatStore.setPendingContext({
          type: 'DISAMBIGUATE',
          originalCommand: command,
          candidates: result.disambiguationCandidates!,
          timestamp: Date.now(),
        })

        // Format question
        const options = result.disambiguationCandidates!
          .map((c, i) => `${i + 1}. ${c.item.item_name}`)
          .join('\n')
        chatStore.addMessage({
          role: 'assistant',
          content: `Which one did you mean?\n${options}`
        })

        // STOP processing remaining commands — wait for user reply
        chatStore.setAiProcessing(false)
        return
      }

      responses.push(result.message)
    }

    // 6. COMBINE RESPONSES
    const finalResponse = responses.join('\n')
    chatStore.addMessage({ role: 'assistant', content: finalResponse })

  } catch (error) {
    chatStore.addMessage({ role: 'assistant', content: 'Something went wrong. Please try again.' })
    console.error('NLU Pipeline Error:', error)
  } finally {
    chatStore.setAiProcessing(false)
  }
}
```

---

## TASK 8: Slash Commands UI

### [MODIFY] `temp_app/app/(tabs)/ai.tsx` (or extract to new component)

#### 8A. Behavior

```
1. When user types "/" as the FIRST character in the text input:
   → Show a popup overlay ABOVE the text input
   → The overlay contains a scrollable list of all available commands

2. As user continues typing after "/", FILTER the list
   (e.g., "/sa" shows only "/sales", "/stock", "/search")

3. Tapping a command:
   → Auto-fills the input with the command text (e.g., "/sales today")
   → Closes the overlay
   → Optionally auto-sends (user preference)

4. When input no longer starts with "/" → hide overlay
```

#### 8B. Command List

```typescript
const SLASH_COMMANDS = [
  { command: '/add',        description: 'Add item to cart',         example: '/add 2 coke' },
  { command: '/remove',     description: 'Remove item from cart',    example: '/remove 1 pepsi' },
  { command: '/change',     description: 'Change item quantity',     example: '/change coke 5' },
  { command: '/swap',       description: 'Swap cart item',           example: '/swap pepsi to coke' },
  { command: '/clear',      description: 'Clear entire cart',        example: '/clear' },
  { command: '/checkout',   description: 'Proceed to checkout',      example: '/checkout' },
  { command: '/price',      description: 'Check item price',         example: '/price coke' },
  { command: '/total',      description: 'Get cart total',           example: '/total' },
  { command: '/stock',      description: 'Check item stock',         example: '/stock pepsi' },
  { command: '/lowstock',   description: 'Show low stock items',     example: '/lowstock' },
  { command: '/search',     description: 'Search by category',       example: '/search noodles' },
  { command: '/compare',    description: 'Compare prices',           example: '/compare pepsi or coke' },
  { command: '/sales',      description: 'View sales data',          example: '/sales today' },
  { command: '/bestseller', description: 'Show best sellers',        example: '/bestseller' },
  { command: '/lastsale',   description: 'Last transaction',         example: '/lastsale' },
  { command: '/undo',       description: 'Undo last cart action',    example: '/undo' },
];
```

#### 8C. Slash Command Processing

```
When user sends a message starting with "/":
  1. Strip the "/" prefix
  2. Map the command word to an Intent:
     "/add" → ADD, "/remove" → REMOVE, "/price" → QUERY_PRICE, etc.
  3. Extract remaining text as parameters
  4. Create a ParsedCommand directly (skip the state machine)
  5. Execute through the normal pipeline (resolve → execute)
```

#### 8D. UI Component Spec

```
Component: SlashCommandOverlay
Position: Absolute, anchored above the text input
Width: Same as text input
Max Height: 250px (scrollable)
Background: Dark semi-transparent (match existing chat theme)
Each row:
  Left: Command name (bold, monospace)
  Right: Description (muted text)
  Below: Example (small, italic, muted)
Border radius: 12px top corners
Animation: Slide up from input (200ms ease-out)
```

---

## Verification Plan

### Automated Test Cases

Create a test file at `temp_app/tests/nlu.test.ts` with these exact cases:

#### normalizeText Tests

| Input | Expected Output |
|-------|-----------------|
| `"Pabili PO ng dalawang Coke"` | `"pabili 2 coca-cola"` (po/ng stripped, dalawang→2, coke→coca-cola) |
| `"Add 1 Buy 1 Get 1 Coke"` | `"add 1 __PROT_0__ coca-cola"` (protected phrase replaced) |
| `"MAGKANO nga yung PEPSI?"` | `"magkano pepsi"` (nga/yung stripped) |
| `"isang nescafe 3 in 1"` | `"1 nescafe 3-in-1"` (isang→1, synonym normalized) |

#### parseCommands Tests

| Input | Expected Commands |
|-------|-------------------|
| `"add 2 coca-cola"` | `[{ADD, 2, "coca-cola"}]` |
| `"coca-cola"` | `[{ADD, 1, "coca-cola"}]` — defaults to ADD |
| `"add 2 coca-cola remove 1 pepsi"` | `[{ADD, 2, "coca-cola"}, {REMOVE, 1, "pepsi"}]` |
| `"swap pepsi to coca-cola"` | `[{SWAP, 1, "pepsi", item2: "coca-cola"}]` |
| `"magkano pepsi"` | `[{QUERY_PRICE, 1, "pepsi"}]` |
| `"checkout"` | `[{CHECKOUT, 1, ""}]` |
| `"add 1 __PROT_0__"` | `[{ADD, 1, "__PROT_0__"}]` — placeholder preserved |
| `"compare pepsi o coca-cola"` | `[{COMPARE_PRICE, 1, "pepsi", item2: "coca-cola"}]` |
| `"undo"` | `[{UNDO, 1, ""}]` |
| `"3 pepsi"` | `[{ADD, 3, "pepsi"}]` — no intent word, defaults ADD |

#### Item Resolver Tests

| Query | Item Names | Expected Top Match |
|-------|-----------|-------------------|
| `"nescafe"` | `["Nescafe Original 3-in-1", "Bear Brand"]` | Nescafe Original 3-in-1 (confidence ~1.0) |
| `"coke"` (after synonym → `"coca-cola"`) | `["Coca-Cola Mismo 295ml", "Coca-Cola 1.5L", "Sprite"]` | Both Coca-Cola variants (disambiguation triggered) |
| `"knorr"` | `["Knorr Pork Cubes", "Knorr Beef Cubes"]` | Both (disambiguation triggered) |
| `"pepsi"` | `["Pepsi 350ml"]` | Pepsi 350ml (single confident match) |

#### End-to-End Regression Tests (Must Still Pass)

These test the CURRENT working functionality to prevent regressions:

| User Input | Expected Behavior |
|------------|-------------------|
| `"add coke"` | 1x Coca-Cola added to cart |
| `"add 3 pepsi"` | 3x Pepsi added to cart |
| `"remove 1 pepsi"` (3 in cart) | Cart shows 2x Pepsi (NOT 0) |
| `"checkout"` | Checkout flow triggered |
| `"total"` | Cart total displayed |

### Manual Verification (User Testing on Device)

Focus areas:
1. Multi-item: `"pabili 2 coke at 1 pepsi"` → both added
2. Disambiguation: `"knorr"` → AI asks → user replies `"beef"` → Knorr Beef added
3. Slash commands: Type `/` → overlay appears → tap `/sales` → sales displayed
4. Protected phrases: `"add 1 Buy 1 Get 1 Coke promo"` → correctly parsed
5. REMOVE bug fix: `"remove 1 coke"` with 5 in cart → 4 remain (not 0)
6. SWAP: `"swap pepsi to coke"` → Pepsi removed, Coke added with same qty
7. Analytics: `"sales today"` → shows today's sales total
8. UNDO: Add item → say "undo" → item removed from cart

---

## File Change Summary

| File | Action | Task | Lines (est.) |
|------|--------|------|-------------|
| [nlpConstants.ts](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/services/nlpConstants.ts) | **NEW** | Task 1 | ~180 |
| [cartStore.ts](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/store/cartStore.ts) | MODIFY | Task 2 | +60 |
| [nluEngine.ts](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/services/nluEngine.ts) | REWRITE | Task 3 | ~200 |
| [itemResolver.ts](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/services/itemResolver.ts) | REWRITE | Task 4 | ~80 |
| [chatStore.ts](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/store/chatStore.ts) | MODIFY | Task 5 | +30 |
| [commandExecutor.ts](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/services/commandExecutor.ts) | REWRITE | Task 6 | ~300 |
| [ai.tsx](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/app/(tabs)/ai.tsx) | MODIFY | Task 7+8 | ~150 changed |
| [nlu.test.ts](file:///e:/GIT/AI-Powered_Inventory_System/temp_app/tests/nlu.test.ts) | **NEW** | Verification | ~100 |
