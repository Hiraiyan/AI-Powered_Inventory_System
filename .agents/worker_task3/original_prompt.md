## 2026-07-28T00:50:47Z

You are worker_task3 assigned to implement Task 3 of the AI-Powered POS Taglish NLU Pipeline.

Working directory: e:\GIT\AI-Powered_Inventory_System\.agents\worker_task3

Objective: Rewrite `temp_app/services/nluEngine.ts` to implement text normalization and the non-LLM lexical state machine parser.

Refer to full specifications in `e:\GIT\AI-Powered_Inventory_System\AI_NLP_implementation_plan.md` (TASK 3: NLU Engine Rewrite).

Exact Requirements:
1. Import all necessary types, maps, and constants from `./nlpConstants`.
2. Export `normalizeText(input: string): { text: string; protectedPhrases: Map<string, string> }`:
   - Step 1: Lowercase & trim input.
   - Step 2: Protect multi-word product patterns from `PROTECTED_PHRASES` by replacing with placeholders (`__PROT_0__`, etc.) and storing mapping in a Map.
   - Step 3: Strip filler words matching `FILLER_WORDS` (exact word match / boundary split).
   - Step 4: Convert number words (English + Tagalog from `NUMBER_WORDS`) to digits with word boundaries.
   - Step 5: Normalize FMCG synonyms using `FMCG_SYNONYMS`.
   - Step 6: Collapse extra whitespace.
   - Return `{ text, protectedPhrases }`.
3. Export `parseCommands(normalizedText: string): ParsedCommand[]`:
   - Lexical state machine scanning tokens left-to-right.
   - Detect intent keywords (multi-word matching first, then single-word) via `INTENT_KEYWORDS`.
   - Detect numeric tokens as quantity.
   - Handle SWAP and COMPARE_PRICE transition words (`SWAP_TRANSITION_WORDS`, `COMPARE_TRANSITION_WORDS`) to gather `itemString` and `itemString2`.
   - Support itemless intents (`CLEAR_CART`, `CHECKOUT`, `QUERY_TOTAL`, `QUERY_LOW_STOCK`, `ANALYTICS_SALES`, `ANALYTICS_BEST_SELLER`, `QUERY_LAST_TRANSACTION`, `UNDO`, `HELP`).
   - Default to `ADD` intent if no explicit keyword is found but tokens exist.
   - Handle edge cases listed in Section 3B of implementation plan (`""` -> `[]`, `"coke"` -> `ADD 1 coke`, `"2 coke"` -> `ADD 2 coke`, `"add 2 coke remove 1 pepsi"` -> 2 commands, `"swap pepsi to coke"` -> `SWAP 1 pepsi item2: coke`, etc.).

DO NOT CHEAT. All implementations must be genuine. DO NOT hardcode test results, create dummy/facade implementations, or circumvent the intended task. A Forensic Auditor will independently verify your work. Integrity violations WILL be detected and your work WILL be rejected.

When finished, write a handoff report in `e:\GIT\AI-Powered_Inventory_System\.agents\worker_task3\handoff.md` and send a message back with your status.
