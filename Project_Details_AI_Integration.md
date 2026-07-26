# Phase 4: AI Integration — Technical & UI/UX Specification

**Objective:** Integrate two distinct AI modes into the existing app — a lightweight **Lite Mode** for rapid voice-driven POS operations using on-device speech recognition and regex parsing, and a full **Gemma Mode** for deep conversational analytics powered by an on-device LLM. Both modes funnel into the same Zustand store methods the manual UI already uses.

**Prerequisite:** All Phase 1–3 modules must be complete. The existing `cartStore.ts`, `inventoryStore.ts`, `CheckoutModal.tsx`, and POS pipeline are the foundation this module builds on.

---

## 1. Dual-Mode Architecture Overview

The AI system is split into two completely independent engines that share a single execution layer.

| Aspect | Lite Mode | Gemma Mode |
|:---|:---|:---|
| **Purpose** | Fast voice-driven POS — quick sales, adds, removals | Deep analytics, conversational queries, complex operations |
| **Input** | Text + Voice (microphone button for voice, text box for text, same for gemma mode) | Text + Voice |
| **Translation** | Google ML Kit Translation API (Tagalog → English, offline packs) | Gemma handles multilingual natively |
| **Intent Parsing** | Regex + keyword matching (deterministic) | LLM inference (probabilistic, structured JSON output) |
| **Network** | 100% Offline | 100% Offline |
| **Model Size** | 0 MB (no model weights) | ~2–4 GB (Gemma 4 e2b/e4b weights) |
| **Target User** | Store clerk doing rapid transactions | Store owner reviewing business performance |

### System Context Diagram

```
┌──────────────────────────────────────────────────────────┐
│                      USER INPUT                          │
│              (Voice / Text / Screen Tap)                 │
└──────────────┬──────────────────────┬────────────────────┘
               │                      │
        ┌──────▼──────┐        ┌──────▼──────┐
        │  LITE MODE  │        │ GEMMA MODE  │
        │             │        │             │
        │ SpeechRec   │        │ Text/Voice  │
        │ → ML Kit    │        │ → Gemma LLM │
        │ → Regex     │        │ → JSON Tool │
        └──────┬──────┘        └──────┬──────┘
               │                      │
               └──────────┬───────────┘
                          │
               ┌──────────▼──────────┐
               │  SHARED EXECUTION   │
               │      LAYER          │
               │                     │
               │ cartStore.addToCart()│
               │ cartStore.remove..()│
               │ inventoryStore.*()  │
               │ confirmCheckout()   │
               └──────────┬──────────┘
                          │
               ┌──────────▼──────────┐
               │  SQLite + Zustand   │
               │  → UI Re-renders    │
               └─────────────────────┘
```

---

## 2. Lite Mode — Voice-to-Action Pipeline

### 2.1 Stage 1: Speech Capture

Add a **"Voice Command"** microphone button to the POS screen header (right-aligned, accent-colored, circular `TouchableOpacity`). When pressed:

1. Trigger Android's native `SpeechRecognizer` class via `expo-speech-recognition` or a direct native module bridge.
2. The recognizer operates **fully offline** — no network required.
3. Output: a raw transcription string (e.g., `"Dalawang itlog at isang coke"`).
4. Visual feedback: pulsating accent-colored ring animation around the mic button while listening. A waveform indicator shows active audio capture.

**Key Configuration:**
```typescript
// services/speechService.ts
import { SpeechRecognizer } from 'expo-speech-recognition'; // or native bridge

export const startListening = async (): Promise<string> => {
  const result = await SpeechRecognizer.start({
    language: 'fil-PH',       // Filipino/Tagalog locale
    offline: true,             // Force offline recognition
    partialResults: false,     // Wait for final result
  });
  return result.transcript;   // Raw string output
};
```

### 2.2 Stage 2: On-Device Translation (ML Kit)

Integrate **Google ML Kit Translation API** for offline Tagalog-to-English conversion.

**First Launch Setup:**
- On app first launch (or first Lite Mode activation), check if the user has downloaded the offline language packs, if not prompt the user to download offline language packs:
  - Tagalog (`tl`) — ~30 MB
  - English (`en`) — ~30 MB
- Show a download progress UI with a progress bar and estimated size.
- Store download status in `AsyncStorage` so the prompt only appears once.
- If packs are missing when Lite Mode is invoked, show a blocking modal: *"Download language packs to use Voice Commands (60 MB total)."*

**Translation Flow:**
```typescript
// services/translationService.ts
import { Translator } from '@react-native-ml-kit/translate';

let translator: Translator | null = null;

export const initTranslator = async () => {
  translator = new Translator('tl', 'en'); // Tagalog → English
  await translator.downloadModelIfNeeded();
};

export const translateToEnglish = async (tagalogText: string): Promise<string> => {
  if (!translator) await initTranslator();
  return await translator!.translate(tagalogText);
  // "Dalawang itlog at isang coke" → "Two eggs and one coke"
};
```

### 2.3 Stage 3: NLU Engine (Regex-Based Intent Extraction)

Once we have the English string, apply a deterministic Natural Language Understanding pipeline. No LLM needed — pure string matching and regex.

#### Step A: Normalize the Text

```typescript
// services/nluEngine.ts

const WORD_TO_DIGIT: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  twenty: 20, thirty: 30, fifty: 50, hundred: 100,
};

const normalizeText = (text: string): string => {
  let normalized = text.toLowerCase().trim();
  // Replace word-numbers with digits
  for (const [word, digit] of Object.entries(WORD_TO_DIGIT)) {
    normalized = normalized.replace(new RegExp(`\\b${word}\\b`, 'g'), String(digit));
  }
  return normalized;
};
// "Two eggs and one coke" → "2 eggs and 1 coke"
```

#### Step B: Classify Intent

```typescript
type Intent = 'ADD' | 'REMOVE' | 'PAY' | 'CHECKOUT' | 'QUERY';

const INTENT_KEYWORDS: Record<Intent, string[]> = {
  ADD:      ['add', 'get', 'sold', 'give me', 'buy', 'want', 'need'],
  REMOVE:   ['remove', 'subtract', 'cancel', 'delete', 'take out'],
  PAY:      ['pay', 'payment', 'cash', 'here is', 'bayad'],
  CHECKOUT: ['checkout', 'check out', 'done', 'finish', 'total'],
  QUERY:    ['how much', 'how many', 'price of', 'stock of'],
};

const classifyIntent = (text: string): Intent => {
  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) {
      return intent as Intent;
    }
  }
  return 'ADD'; // Default intent — most common action in a sari-sari store
};
```

#### Step C: Extract Entities via Regex

```typescript
interface ParsedEntity {
  quantity: number;
  itemString: string;
}

const extractEntities = (text: string): ParsedEntity[] => {
  // Remove intent keywords from string before parsing
  let cleaned = text;
  for (const keywords of Object.values(INTENT_KEYWORDS)) {
    for (const kw of keywords) {
      cleaned = cleaned.replace(new RegExp(`\\b${kw}\\b`, 'g'), '');
    }
  }

  // Split by "and" to handle multi-item commands
  const segments = cleaned.split(/\band\b/).map(s => s.trim()).filter(Boolean);
  const entities: ParsedEntity[] = [];

  for (const segment of segments) {
    // Pattern: "2 eggs" or "eggs 2" or just "eggs" (default qty 1)
    const match = segment.match(/(\d+)\s+(.+)/);
    const matchReverse = segment.match(/(.+)\s+(\d+)/);

    if (match) {
      entities.push({ quantity: parseInt(match[1]), itemString: match[2].trim() });
    } else if (matchReverse) {
      entities.push({ quantity: parseInt(matchReverse[2]), itemString: matchReverse[1].trim() });
    } else if (segment.trim().length > 0) {
      entities.push({ quantity: 1, itemString: segment.trim() });
    }
  }

  return entities;
};
```

### 2.4 Stage 4: Fuzzy Item Resolution

The extracted `itemString` (e.g., `"eggs"`, `"coke"`) must be matched to an actual `inventory_items` row. Use fuzzy string matching against the inventory.

```typescript
// services/itemResolver.ts
import { useInventoryStore } from '../store/inventoryStore';

interface ResolvedItem {
  item_id: number;
  name: string;
  confidence: number; // 0–1 match score
}

const levenshteinDistance = (a: string, b: string): number => {
  // Standard Levenshtein implementation
  // ... (omitted for brevity — use a lightweight library or inline)
};

export const resolveItem = (query: string, items: InventoryItem[]): ResolvedItem | null => {
  const queryLower = query.toLowerCase();
  let bestMatch: ResolvedItem | null = null;
  let bestScore = 0;

  for (const item of items) {
    const nameLower = item.name.toLowerCase();

    // Exact substring match = highest confidence
    if (nameLower.includes(queryLower) || queryLower.includes(nameLower)) {
      const score = queryLower.length / nameLower.length;
      if (score > bestScore || !bestMatch) {
        bestMatch = { item_id: item.item_id, name: item.name, confidence: Math.min(score, 1) };
        bestScore = score;
      }
    } else {
      // Levenshtein fallback for typos/partial matches
      const distance = levenshteinDistance(queryLower, nameLower);
      const maxLen = Math.max(queryLower.length, nameLower.length);
      const similarity = 1 - distance / maxLen;
      if (similarity > 0.5 && similarity > bestScore) {
        bestMatch = { item_id: item.item_id, name: item.name, confidence: similarity };
        bestScore = similarity;
      }
    }
  }

  return bestMatch;
};
```

**Ambiguity Handling:**
- If `confidence >= 0.8`: Auto-execute. Show toast: *"Added 2× Coca-Cola 1.5L"*.
- If `0.5 <= confidence < 0.8`: Show confirmation dialog: *"Did you mean 'Coca-Cola 1.5L'?"* with Yes/No buttons.
- If `confidence < 0.5` or no match: Show toast error: *"Couldn't find 'xyz' in inventory."*

### 2.5 Stage 5: Execute via Shared Store Methods

Once intent, quantity, and item are resolved, call the **exact same Zustand methods** the manual POS UI uses:

```typescript
// services/commandExecutor.ts
import { useCartStore } from '../store/cartStore';
import { useInventoryStore } from '../store/inventoryStore';

interface ExecutionResult {
  success: boolean;
  message: string;
}

export const executeCommand = (
  intent: Intent,
  entities: Array<{ quantity: number; resolvedItem: ResolvedItem }>,
): ExecutionResult => {
  const cartStore = useCartStore.getState();
  const inventoryStore = useInventoryStore.getState();

  switch (intent) {
    case 'ADD':
      for (const entity of entities) {
        const item = inventoryStore.items.find(i => i.item_id === entity.resolvedItem.item_id);
        if (!item) continue;
        for (let i = 0; i < entity.quantity; i++) {
          cartStore.addToCart({
            item_id: item.item_id,
            name: item.name,
            retail_price: item.retail_price,
            cost_price: item.cost_price,
            stock_available: item.quantity,
            unit_type: item.unit_type,
            category: item.category,
          });
        }
      }
      return { success: true, message: `Added ${entities.length} item(s) to cart` };

    case 'REMOVE':
      for (const entity of entities) {
        cartStore.removeFromCart(entity.resolvedItem.item_id);
      }
      return { success: true, message: `Removed ${entities.length} item(s) from cart` };

    case 'CHECKOUT':
      // Trigger checkout flow — open the CheckoutModal
      return { success: true, message: 'Opening checkout...' };

    case 'QUERY':
      const totals = cartStore.getTotal();
      return { success: true, message: `Current total: ₱${totals.toFixed(2)}` };

    default:
      return { success: false, message: 'Unrecognized command' };
  }
};
```

### 2.6 Complete Lite Mode Pipeline (End-to-End)

```
User presses 🎤 on POS screen
        │
        ▼
┌─────────────────────────────┐
│  SpeechRecognizer (offline) │
│  "Dalawang itlog at isang   │
│   coke"                     │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  ML Kit Translate (offline) │
│  "Two eggs and one coke"    │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  Normalize Text             │
│  "2 eggs and 1 coke"        │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  Classify Intent → ADD      │
│  Extract Entities:          │
│    [{ qty:2, item:"eggs" }, │
│     { qty:1, item:"coke" }] │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  Fuzzy Item Resolution      │
│    "eggs" → item_id: 45     │
│    "coke" → item_id: 5      │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  Execute:                   │
│  cartStore.addToCart(45, 2)  │
│  cartStore.addToCart(5, 1)   │
└────────────┬────────────────┘
             │
             ▼
   POS UI reactively updates
   Toast: "✓ Added 2× Eggs, 1× Coke"
```

---

## 3. Gemma Mode — LLM-Powered Conversational AI

### 3.1 Model Setup & Management

The Gemma Mode uses on-device LLM inference via **Gemma 4 e2b** weights.

**Settings → AI Model Manager:**
- Detects whether model weights exist on local storage.
- If missing, displays a download manager with:
  - Model size estimate (~2–4 GB)
  - Download progress bar with percentage and ETA
  - Pause/Resume capability
  - Storage space check before initiating download
- Once downloaded, the model loads into memory on demand (lazy initialization).

### 3.2 Chat Interface (Dedicated Tab)

The AI Chat tab (`chat.tsx`) serves as the Gemma Mode's primary interface.
Should have an option to load and offload model, with setting to put it to sleep if no input for more than 5 minutes (changeable)
**Layout:**
- **Chat History:** `FlatList` with inverted scroll. Messages render as bubbles (user = right-aligned accent, AI = left-aligned surface).
- **Rich Responses:** When the AI retrieves data (e.g., stock levels, sales comparisons), render inline mini-cards within the AI's chat bubble — not raw text.
- **Input Bar:** Text input (full-width) + microphone toggle (right icon). Voice input uses the same `SpeechRecognizer` pipeline as Lite Mode but feeds the transcript into the LLM instead of the regex engine.

### 3.3 LLM Processing Pipeline

```typescript
// services/gemmaService.ts

const SYSTEM_PROMPT = `You are an AI inventory assistant for a sari-sari store.
You have access to the following tools:

1. add_to_cart(item_name: string, quantity: number) — Adds items to the POS cart.
2. remove_from_cart(item_name: string) — Removes an item from the cart.
3. checkout() — Opens the checkout flow.
4. query_inventory(item_name?: string) — Returns current stock levels.
5. query_sales(period: "today"|"week"|"month", item_name?: string) — Returns sales data.
6. query_analytics(metric: string) — Returns business metrics.

Respond with a JSON tool call when the user requests an action:
{"tool": "add_to_cart", "params": {"item_name": "Coca-Cola 1.5L", "quantity": 2}}

For analytical questions, use query tools and formulate a conversational answer.
If the request is casual conversation, respond naturally without tool calls.`;
```

**Structured Output & Fallbacks:**
- Primary: Parse the LLM's response as JSON tool calls.
- Fallback 1: Regex extraction of JSON blocks from mixed text/JSON output.
- Fallback 2: If the LLM outputs malformed JSON, display the raw text as a conversational response and log the parse failure.

### 3.4 Gemma Mode Execution Flow

```
User types or speaks a message
        │
        ▼
┌─────────────────────────────┐
│  (Optional) SpeechRecognizer│
│  → raw transcript           │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  Gemma 4 LLM Inference      │
│  System Prompt + History     │
│  + User Message              │
│                              │
│  Output: JSON tool call      │
│  or conversational text      │
└────────────┬────────────────┘
             │
        ┌────┴────┐
        │         │
   Tool Call   Plain Text
        │         │
        ▼         ▼
┌──────────┐  ┌──────────┐
│ Parse &  │  │ Display  │
│ Execute  │  │ in chat  │
│ via same │  │ bubble   │
│ stores   │  └──────────┘
└──────┬───┘
       │
       ▼
  Zustand updates → UI re-renders
  AI responds: "Done! Added 2× Coke to your cart."
```

### 3.5 Chat State Management

```typescript
// store/chatStore.ts
import { create } from 'zustand';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  toolCall?: { tool: string; params: Record<string, any> };
  richData?: any; // For inline cards (stock tables, sales charts)
}

interface ChatState {
  messages: ChatMessage[];
  isProcessing: boolean;
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  clearHistory: () => void;
  setProcessing: (val: boolean) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  isProcessing: false,

  addMessage: (msg) => set((state) => ({
    messages: [...state.messages, {
      ...msg,
      id: Date.now().toString(),
      timestamp: Date.now(),
    }],
  })),

  clearHistory: () => set({ messages: [] }),
  setProcessing: (val) => set({ isProcessing: val }),
}));
```

---

## 4. Mode Selection & UI Integration

### 4.1 Where Each Mode Lives

| Mode | UI Location | Activation |
|:---|:---|:---|
| **Lite Mode** | POS screen — microphone button in header | Tap mic → speak → auto-execute |
| **Gemma Mode** | Dedicated Chat tab (between Dashboard and POS) | Open tab → type or speak |

### 4.2 POS Screen Modifications for Lite Mode

Add to the existing `pos.tsx` sticky header:

- **Microphone FAB:** A circular accent-colored button (`48×48`) positioned at the right edge of the search bar row. Icon: `Mic` from `lucide-react-native`.
- **States:**
  - *Idle:* Static mic icon, accent background.
  - *Listening:* Pulsating ring animation (scale 1.0→1.3, 800ms loop), icon switches to waveform.
  - *Processing:* Spinner replaces mic icon. Text below: *"Processing..."*
  - *Result:* Brief toast showing the parsed command and result.

### 4.3 Settings — AI Configuration

Add an AI section to the app's Settings (or a dedicated Settings tab):

| Setting | Description |
|:---|:---|
| **AI Mode** | Toggle: `Lite Only` / `Gemma Only` / `Both` (default) |
| **Language Packs** | Status of ML Kit offline packs (Downloaded ✓ / Download Now) |
| **Gemma Model** | Status of LLM weights (Downloaded ✓ / Download Now / Size: X GB) | Should also include a button to manually load and offload model. and their status
| **Voice Language** | Default speech recognition locale (`fil-PH`, `en-US`) |
| **Auto-Execute Threshold** | Confidence slider (0.5–1.0) for fuzzy match auto-execution |

---

## 5. Edge Cases & Defensive Logic

| Scenario | Handling |
|:---|:---|
| **Speech not recognized** | Toast: *"Couldn't understand. Please try again."* Mic returns to idle. |
| **ML Kit packs not downloaded** | Block Lite Mode. Show download prompt with size estimate. |
| **Translation fails** | Fall back to raw transcript. Attempt regex on original string. |
| **No item match found** | Toast: *"Item 'xyz' not found in inventory."* No action taken. |
| **Multiple ambiguous matches** | Show a picker dialog listing top 3 candidates with confidence scores. |
| **Gemma outputs malformed JSON** | Regex fallback to extract tool params. If that fails, display raw text as chat message. |
| **Gemma hallucinates non-existent item** | Validate all `item_name` against live inventory before executing. Respond: *"I couldn't find that item."* |
| **Voice command while cart is in checkout** | Block new voice commands. Toast: *"Complete or cancel checkout first."* |
| **Rapid successive voice commands** | Queue commands. Process sequentially with debounce (500ms). |
| **Device has no microphone** | Hide mic button entirely. Lite Mode unavailable; show info in Settings. |
| **Low memory during Gemma inference** | Catch OOM errors. Toast: *"Not enough memory for AI. Close other apps."* Graceful fallback. |

---

## 6. Component File Structure

```
temp_app/
├── store/
│   ├── inventoryStore.ts      ← EXISTING (untouched)
│   ├── cartStore.ts           ← EXISTING (untouched)
│   └── chatStore.ts           ← NEW (Gemma chat history state)
├── services/
│   ├── speechService.ts       ← NEW (SpeechRecognizer wrapper)
│   ├── translationService.ts  ← NEW (ML Kit Tagalog→English)
│   ├── nluEngine.ts           ← NEW (normalize, intent classify, regex extract)
│   ├── itemResolver.ts        ← NEW (fuzzy match against inventory)
│   ├── commandExecutor.ts     ← NEW (maps parsed intent → store calls)
│   └── gemmaService.ts        ← NEW (LLM inference, prompt, JSON parsing)
├── app/(tabs)/
│   ├── pos.tsx                ← MODIFY (add mic button for Lite Mode)
│   ├── chat.tsx               ← NEW (Gemma Mode chat interface)
│   └── _layout.tsx            ← MODIFY (add Chat tab)
├── components/
│   ├── VoiceFeedback.tsx      ← NEW (pulsating mic animation overlay)
│   ├── ChatBubble.tsx         ← NEW (message bubble with rich data support)
│   ├── LanguagePackPrompt.tsx ← NEW (first-launch download modal)
│   └── ModelManager.tsx       ← NEW (Gemma weight download/status UI)
```

---

## 7. Why This Architecture Works

### 7.1 The AI Never Touches SQLite Directly

Both Lite Mode and Gemma Mode produce the same output: an **intent + item ID + quantity**. They call `cartStore.addToCart()`, `cartStore.removeFromCart()`, or `inventoryStore.adjustStock()` — the identical methods the manual POS touch interface uses. The AI is a thin input translator, not a database client.

### 7.2 Lite Mode vs Gemma Mode — When to Use Each

| Scenario | Recommended Mode |
|:---|:---|
| Clerk processing a line of customers quickly | **Lite** — voice is faster than tapping a grid |
| Owner asking *"What sold the most this week?"* | **Gemma** — requires SQL aggregation + natural language response |
| Adding 5 different items at once by voice | **Lite** — handles multi-item via "and" splitting |
| *"Compare Pepsi vs Coke sales this month"* | **Gemma** — complex analytical query |
| *"Dalawang yelo at tatlong itlog"* | **Lite** — translate → parse → execute in <1 second |
| *"Why is my margin dropping?"* | **Gemma** — requires trend analysis and reasoning |

### 7.3 Shared Execution Guarantee

```
Manual Tap on POS Grid  ──┐
                          │
Lite Mode Voice Command ──┼──→  cartStore.addToCart()  ──→  Same UI Update
                          │                                  Same SQLite Write
Gemma Chat Tool Call    ──┘                                  Same Toast Feedback
```

All three input methods are functionally identical at the execution layer. The POS screen's `FlatList`, `CartBar`, and `CheckoutModal` react to the same Zustand state mutations regardless of whether the trigger was a finger tap, a voice command, or an LLM tool call.
