## 2026-07-28T00:50:47Z
You are worker_task4 assigned to implement Task 4 of the AI-Powered POS Taglish NLU Pipeline.

Working directory: e:\GIT\AI-Powered_Inventory_System\.agents\worker_task4

Objective: Rewrite `temp_app/services/itemResolver.ts` to implement token-based fuzzy matching.

Refer to full specifications in `e:\GIT\AI-Powered_Inventory_System\AI_NLP_implementation_plan.md` (TASK 4: Item Resolver Upgrade).

Exact Requirements:
1. Export `resolveItems(query: string, items: InventoryItem[], maxResults: number = 5): ResolvedItem[]`.
2. Implement token-based scoring algorithm (`scoreMatch(query, itemName)`):
   - Tokenize both query and item name (lowercase, strip non-alphanumeric except spaces/hyphens, split on whitespace/hyphens).
   - Priority 1: Exact match (`qt === nt`) -> 1.0
   - Priority 2: Prefix match (`nt.startsWith(qt)` and `qt.length >= 3`) -> 0.85
   - Priority 3: Substring match (`nt.includes(qt)` and `qt.length >= 3`) -> 0.75
   - Priority 4: Token Levenshtein distance (if `Math.abs(qt.length - nt.length) <= 3`, similarity `1 - dist/maxLen` >= 0.65 -> `similarity * 0.8`).
   - Average best token scores across all query tokens.
3. Filter matches with confidence >= 0.45. Sort descending by confidence. Slice top `maxResults`.
