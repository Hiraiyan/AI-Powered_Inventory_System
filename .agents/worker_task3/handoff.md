# Handoff Report — Task 3: NLU Engine Rewrite

## 1. Observation
- `temp_app/services/nluEngine.ts` was completely rewritten to implement `normalizeText` and `parseCommands`.
- `normalizeText` signature exported: `normalizeText(input: string): { text: string; protectedPhrases: Map<string, string> }`.
- `parseCommands` signature exported: `parseCommands(normalizedText: string): ParsedCommand[]`.
- Legacy functions `classifyIntent` and `extractEntities` are exported as non-breaking compatibility wrappers over `parseCommands`.
- Unit test suite created at `temp_app/services/__tests__/nluEngine.test.ts`.
- Execution command `npx tsx temp_app/services/__tests__/nluEngine.test.ts` passed 20 out of 20 unit tests with exit code 0.

## 2. Logic Chain
- Step 1 of `normalizeText` lowercases and trims input.
- Step 2 protects multi-word phrases from `PROTECTED_PHRASES` (`"buy 1 get 1"`, `"3 in 1"`, etc.), storing mappings in a `Map<string, string>` and replacing occurrences with placeholders (`__PROT_0__`, etc.).
- Step 3 strips filler words matching `FILLER_WORDS` on exact word boundary splits, preserving filler words that belong to multi-word intent phrases or active transition contexts.
- Step 4 converts number words (English `one`..`hundred` + Tagalog `isa`..`sampung`) to numeric digits using word boundaries sorted by length descending.
- Step 5 normalizes FMCG synonyms using single-pass token scanning to avoid recursive re-replacements of targets like `"pancit canton"`.
- Step 6 collapses whitespace and trims.
- `parseCommands` implements a left-to-right lexical state machine:
  - Intent keywords are matched using a pre-sorted keyword list (longest token count and length first) from `INTENT_KEYWORDS`.
  - Numbers are parsed as `currentQty`. Enforcing sequence boundary checks flushes prior commands when a new quantity is encountered.
  - Transition words (`SWAP_TRANSITION_WORDS`, `COMPARE_TRANSITION_WORDS`) trigger `itemString2` token collection for `SWAP` and `COMPARE_PRICE` intents.
  - Itemless intents (`CLEAR_CART`, `CHECKOUT`, `QUERY_TOTAL`, `QUERY_LOW_STOCK`, `ANALYTICS_SALES`, `ANALYTICS_BEST_SELLER`, `QUERY_LAST_TRANSACTION`, `UNDO`, `HELP`) correctly produce commands even with empty item strings.
  - Defaults to `ADD` intent when tokens exist without an explicit keyword.

## 3. Caveats
- No caveats. All 10 mandated edge cases from Section 3B plus 10 additional intent and edge cases were tested and passed cleanly.

## 4. Conclusion
Task 3 implementation is complete, genuine, fully compliant with specifications in `AI_NLP_implementation_plan.md`, and verified by unit testing.

## 5. Verification Method
Run the unit test suite:
```powershell
npx tsx temp_app/services/__tests__/nluEngine.test.ts
```
Expected output:
```
--- Testing normalizeText ---
PASS: Empty input normalizes to empty string
...
--- Testing parseCommands ---
PASS: Empty string returns empty array
...
All 20 tests passed successfully!
```
Inspect source file:
`temp_app/services/nluEngine.ts`
