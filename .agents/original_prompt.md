## 2026-07-28T00:49:35Z

# Teamwork Project Prompt — Masterplan Execution

Upgrade the AI-Powered POS NLU pipeline to a non-LLM, 100% offline Tagalog/English (Taglish) system supporting multi-intent parsing, fuzzy product matching, disambiguation, cart undo, and slash commands.

Working directory: e:\GIT\AI-Powered_Inventory_System
Integrity mode: development

## Primary Reference Specification
Refer to full step-by-step specifications, code snippets, and algorithms in:
e:\GIT\AI-Powered_Inventory_System\AI_NLP_implementation_plan.md

### Dependency & Parallelization Rules
Follow the strict execution order from the specification document:
- **Phase 1 (Parallel)**: Task 1 (nlpConstants.ts), Task 2 (cartStore.ts), and Task 5 (chatStore.ts) have no inter-dependencies and should be executed in parallel.
- **Phase 2 (Parallel)**: Task 3 (nluEngine.ts) and Task 4 (itemResolver.ts) both depend on Task 1 and can be executed in parallel once Task 1 is complete.
- **Phase 3 (Sequential)**: Task 6 (commandExecutor.ts), Task 7 (ai.tsx Integration), Task 8 (Slash Commands UI), and Task 9 (nlu.test.ts) must run sequentially after Tasks 1-5 are ready.

## Requirements

### R1. Remove Translation Service & Establish NLP Constants & Cart Store Capabilities
- Remove the `translateToEnglish` call from `ai.tsx` so raw Taglish text reaches the NLU pipeline directly.
- Create `temp_app/services/nlpConstants.ts` defining 19 `Intent` types, `INTENT_KEYWORDS` (sorted length descending), `FILLER_WORDS`, `TAGALOG_NUMBERS`, `FMCG_SYNONYMS`, transition words, and `PROTECTED_PHRASES`.
- Modify `temp_app/store/cartStore.ts` to support `reduceFromCartByQty`, `updateCartItemQty`, and an undo snapshot stack with up to 10 historical cart states (`undo()`).

### R2. Non-LLM NLU Engine & Lexical State Machine
- Implement `temp_app/services/nluEngine.ts` with `normalizeText(input)` (lowercasing, protected phrase token replacement, filler word stripping, number word conversion, FMCG synonym normalization) and `parseCommands(normalizedText)` lexical state machine.
- Parse multi-intent commands (e.g. `"add 2 coke remove 1 pepsi"`), quantities, item strings, and secondary items for `SWAP` and `COMPARE_PRICE`.

### R3. Token-Based Fuzzy Item Resolver & Disambiguation Context
- Implement `temp_app/services/itemResolver.ts` using token-based fuzzy scoring (exact match, prefix match, substring match, Levenshtein token distance).
- Update `temp_app/store/chatStore.ts` with `pendingContext` state and auto-expiring timer (60s) for handling multi-candidate disambiguation choices.

### R4. Command Executor Overhaul & AI Screen Integration
- Rewrite `temp_app/services/commandExecutor.ts` to handle 17 intents (`ADD`, `REMOVE`, `CHANGE_QUANTITY`, `SWAP`, `CLEAR_CART`, `CHECKOUT`, `QUERY_PRICE`, `QUERY_TOTAL`, `QUERY_STOCK`, `QUERY_LOW_STOCK`, `SEARCH_CATEGORY`, `COMPARE_PRICE`, `ANALYTICS_SALES`, `ANALYTICS_BEST_SELLER`, `QUERY_LAST_TRANSACTION`, `UNDO`, `UNKNOWN`).
- Integrate pipeline into `temp_app/app/(tabs)/ai.tsx` with disambiguation follow-up state machine and interactive Slash Commands UI overlay (`SLASH_COMMANDS`).

### R5. Verification Test Suite
- Create automated test file `temp_app/tests/nlu.test.ts` covering `normalizeText`, `parseCommands`, `resolveItems`, and regression behavior for existing working commands.

## Acceptance Criteria

### NLU & State Machine Verification
- [ ] `temp_app/tests/nlu.test.ts` exists and passes all test suites for normalization, state machine parsing, item resolution, and regression cases.
- [ ] `translateToEnglish` is disconnected from `ai.tsx` execution path.
- [ ] `parseCommands` accurately extracts multiple commands from a single input string without external API calls.

### Cart & Disambiguation Functionality
- [ ] `cartStore.undo()` restores cart state up to 10 deep.
- [ ] Ambiguous queries (e.g. `"knorr"`) trigger `pendingContext` and present selectable choices to the user.
- [ ] Slash command overlay appears when input starts with `/` and filters as user types.
