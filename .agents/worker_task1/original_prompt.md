## 2026-07-28T00:49:59Z
You are worker_task1 assigned to implement Task 1 of the AI-Powered POS Taglish NLU Pipeline.

Working directory: e:\GIT\AI-Powered_Inventory_System\.agents\worker_task1

Objective: Create `temp_app/services/nlpConstants.ts` containing all NLU constants, types, and data maps.

Refer to full specifications in `e:\GIT\AI-Powered_Inventory_System\AI_NLP_implementation_plan.md` (TASK 1: NLP Constants & Types).

Exact Requirements:
1. Export `Intent` type with 19 intents:
   'ADD' | 'REMOVE' | 'CHANGE_QUANTITY' | 'SWAP' | 'CLEAR_CART' | 'CHECKOUT' | 'QUERY_PRICE' | 'QUERY_TOTAL' | 'QUERY_STOCK' | 'QUERY_LOW_STOCK' | 'SEARCH_CATEGORY' | 'COMPARE_PRICE' | 'ANALYTICS_SALES' | 'ANALYTICS_BEST_SELLER' | 'QUERY_LAST_TRANSACTION' | 'UNDO' | 'HELP' | 'UNKNOWN'
2. Export `ParsedCommand` interface:
   `{ intent: Intent; quantity: number; itemString: string; itemString2?: string; }`
3. Export `ResolvedItem` interface:
   `{ item: any; confidence: number; }` (Import `InventoryItem` from `../store/inventoryStore` if available, or define/import appropriately)
4. Export `INTENT_KEYWORDS: Record<Intent, string[]>` with all intent keyword arrays sorted by string length descending.
5. Export `FILLER_WORDS: string[]` containing Tagalog/English conversational fillers and request prefixes (paki, pakibigay, etc.). Do NOT include number words, 'at', 'o'/'or', 'to'/'into'/'sa'.
6. Export `TAGALOG_NUMBERS: Record<string, number>` and `NUMBER_WORDS: Record<string, number>` merging Tagalog number words ('isa'..'sampu') and English number words ('one'..'ten').
7. Export `FMCG_SYNONYMS: Record<string, string>` (coke -> coca-cola, cocacola -> coca-cola, kape -> coffee, gatas -> milk, etc.).
8. Export `SWAP_TRANSITION_WORDS: string[]` ('into', 'to', 'with', 'ng', 'sa', 'nang').
9. Export `COMPARE_TRANSITION_WORDS: string[]` ('or', 'o', 'versus', 'vs', 'kaysa', 'kesa').
10. Export `PROTECTED_PHRASES: string[]` ('buy 1 get 1', 'buy 1 take 1', 'buy one get one', 'buy one take one', '3 in 1', '3in1', 'all in one').

DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

When finished, write a handoff report in `e:\GIT\AI-Powered_Inventory_System\.agents\worker_task1\handoff.md` and send a message back with your status.
