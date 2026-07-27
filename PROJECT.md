# Project: AI-Powered POS Offline Taglish NLU Upgrade

## Architecture
- Client application (React Native / Expo) in `temp_app/`
- Service layer: `nlpConstants.ts`, `nluEngine.ts`, `itemResolver.ts`, `commandExecutor.ts`
- Store layer (Zustand): `cartStore.ts`, `chatStore.ts`, `inventoryStore.ts`
- UI Layer: `temp_app/app/(tabs)/ai.tsx`
- Test Suite: `temp_app/tests/nlu.test.ts`

## Code Layout
- `temp_app/services/nlpConstants.ts` - All NLU types, constants, keyword maps, filler words, numbers, synonyms
- `temp_app/services/nluEngine.ts` - Text normalization & lexical state machine parser
- `temp_app/services/itemResolver.ts` - Token-based fuzzy matcher & scoring
- `temp_app/services/commandExecutor.ts` - Intent execution handlers (17 intents) & undo support
- `temp_app/store/cartStore.ts` - Cart state with qty manipulation & 10-deep undo stack
- `temp_app/store/chatStore.ts` - Chat state & disambiguation pendingContext
- `temp_app/app/(tabs)/ai.tsx` - Chat screen UI & Slash command overlay
- `temp_app/tests/nlu.test.ts` - Jest/Vitest automated NLU verification test suite

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| 1 | Task 1: nlpConstants | `temp_app/services/nlpConstants.ts` | None | PLANNED |
| 2 | Task 2: cartStore | `temp_app/store/cartStore.ts` | None | PLANNED |
| 3 | Task 5: chatStore | `temp_app/store/chatStore.ts` | None | PLANNED |
| 4 | Task 3: nluEngine | `temp_app/services/nluEngine.ts` | Task 1 | PLANNED |
| 5 | Task 4: itemResolver | `temp_app/services/itemResolver.ts` | Task 1 | PLANNED |
| 6 | Task 6: commandExecutor | `temp_app/services/commandExecutor.ts` | Tasks 1, 2, 3, 4, 5 | PLANNED |
| 7 | Task 7: ai.tsx Integration | `temp_app/app/(tabs)/ai.tsx` | Task 6 | PLANNED |
| 8 | Task 8: Slash Commands UI | `temp_app/app/(tabs)/ai.tsx` overlay | Task 7 | PLANNED |
| 9 | Task 9: nlu.test.ts | `temp_app/tests/nlu.test.ts` | Tasks 1-8 | PLANNED |

## Interface Contracts
- `Intent`: 19 union types (ADD, REMOVE, CHANGE_QUANTITY, SWAP, CLEAR_CART, CHECKOUT, QUERY_PRICE, QUERY_TOTAL, QUERY_STOCK, QUERY_LOW_STOCK, SEARCH_CATEGORY, COMPARE_PRICE, ANALYTICS_SALES, ANALYTICS_BEST_SELLER, QUERY_LAST_TRANSACTION, UNDO, HELP, UNKNOWN)
- `normalizeText`: `(input: string) => { text: string, protectedPhrases: Map<string, string> }`
- `parseCommands`: `(normalizedText: string) => ParsedCommand[]`
- `resolveItems`: `(query: string, items: InventoryItem[], maxResults?: number) => ResolvedItem[]`
- `executeCommand`: `(command: ParsedCommand, resolvedItems: ResolvedItem[], cartStore: CartStore, inventoryStore: InventoryStore) => Promise<CommandResult>`
