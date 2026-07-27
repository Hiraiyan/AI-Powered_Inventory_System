# NLP Architecture Critique & Handoff Report

## 1. Observation

I reviewed the NLU pipeline architecture defined in `e:\GIT\AI-Powered_Inventory_System\REFERENCE_implementation_plan.md` (specifically Section 7: Offline NLU Voice Pipeline). The pipeline relies on a custom `services/nluEngine.ts` and `services/itemResolver.ts`.

Key observed code snippets and strategies:
- **Normalization**: Maps English and Tagalog numbers to digits (`WORD_TO_DIGIT`).
- **Intent Matching**: Strips intent keywords from the raw string via global regex replace: `cleaned.replace(new RegExp('\\b' + escapeRegex(kw) + '\\b', 'gi'), '')`.
- **Entity Extraction**: 
  - Splits strings by conjunctions: `.split(/\band\b|\bat\b|\btapos\b/i)`
  - Uses strict regex anchoring for quantity and item: `^(\d+)\s+(.+)$` and `^(.+?)\s+(\d+)$`
- **Fuzzy Matching**: Recommends `fast-levenshtein` with a confidence threshold of 0.5.
- **Execution State**: `executeCommand` maps intents directly to Zustand actions (e.g., `ADD` triggers `cartStore.addToCart`), with no intermediate conversational state.

## 2. Logic Chain & Analysis

### A. Stopwords/Stemming
**Flaw**: The current normalization does not remove common Tagalog/English stopwords (e.g., "ng", "mga", "pieces", "yung").
**Impact**: If a user says "pabili ng 2 coke", the word "pabili" is stripped (intent keyword), leaving "ng 2 coke". Because the extraction regex uses the strict start anchor `^(\d+)`, it will fail to parse "2" as the quantity because the string starts with "ng ". It will fallback to `{ quantity: 1, itemString: 'ng 2 coke' }`.

### B. Intent Matching
**Flaw**: Intent keywords are stripped out of the string via `.replace()`.
**Impact**: This destructive mutation can corrupt valid product names if they contain intent keywords. For example, if a store sells "Payless Noodles" or "Gusto Chocolate", the words "pay" and "gusto" will be deleted, leaving "less Noodles" and "Chocolate", completely breaking the fuzzy matcher. 

### C. Entity Extraction Regex
**Flaw**: Unconditional splitting on conjunctions (`\band\b|\bat\b|\btapos\b`).
**Impact**: Products containing conjunctions (e.g., "Pork and Beans", "Head and Shoulders") will be erroneously split into two separate entities: "Pork" and "Beans". 

### D. Disambiguation State
**Flaw**: The pipeline assumes a one-shot execution model. If a match is found, it's executed immediately.
**Impact**: If the user says "Coke" and the inventory contains "Coke 1L", "Coke Mismo", and "Coke Sakto", the system will arbitrarily pick the one with the highest exact similarity score (or the first one) and add it to the cart. This will frustrate users who wanted a different variant. There is no conversational "hold" state to clarify ambiguity.

### E. Token-Based Fuzzy Matching
**Flaw**: Using `fast-levenshtein` on the entire string length.
**Impact**: Levenshtein distance is extremely brittle for partial matches. If the utterance is "coke" (4 chars) and the DB item is "Coca-Cola 1.5L" (14 chars), the edit distance is at least 10, yielding a very low confidence score (e.g., `4/14 = 0.28`). This falls below the 0.5 threshold, meaning valid queries will be ignored.

## 3. Code-Level Recommendations

1. **Fix Regex and Stopwords**:
   Update `extractEntities` to handle optional stopwords and remove strict anchors.
   ```typescript
   // Do not split blindly. Instead, use a regex iterator to find patterns:
   const itemPattern = /(?:ng\s+|mga\s+)?(\d+)\s+(?:pcs\s+|piraso\s+)?(.+?)(?=\s+(?:at|tapos)\s+\d+|$)/gi;
   ```

2. **Non-Destructive Intent Matching**:
   Do not delete intent keywords from the string. Instead, classify the intent independently, and extract entities from the original string.
   ```typescript
   // Classify intent based on presence, but keep original string for entity extraction
   const intent = classifyIntent(normalized); 
   const entities = extractEntities(normalized); // original string
   ```

3. **Protect Conjunctions in Product Names**:
   Use a tokenizer or whitelist known products with conjunctions before splitting, or rely purely on quantity boundaries (`1 x at 2 y`) rather than conjunction boundaries.

4. **Add Disambiguation State**:
   Modify `useVoicePipeline.ts` and `commandExecutor.ts` to support a `NEEDS_CLARIFICATION` state.
   ```typescript
   if (matches.length > 1 && topConfidence - secondConfidence < 0.1) {
      return { success: false, state: 'DISAMBIGUATE', options: matches };
   }
   ```

5. **Upgrade to Token-Based Fuzzy Matching**:
   Ditch pure Levenshtein. Use a token-based approach like Jaccard similarity, or an established library like `Fuse.js` which handles substring matching, tokenization, and weights natively.
   ```typescript
   // Instead of fast-levenshtein
   import Fuse from 'fuse.js';
   const fuse = new Fuse(items, { keys: ['name'], includeScore: true, threshold: 0.4 });
   const result = fuse.search(entity.itemString);
   ```

## 4. Caveats
- I did not test the exact NLU pipeline in runtime as this is an architectural review of the markdown specification.
- I assumed typical Sari-Sari store inventory names (e.g., "Pork and Beans", "Coca-Cola 1.5L") to highlight the regex and Levenshtein weaknesses.

## 5. Conclusion
The current NLU design will fail frequently in real-world Tagalog/English mix usage due to brittle regex anchors interacting poorly with unhandled stopwords, destructive intent stripping, and full-string Levenshtein matching. Implementing Fuse.js (or token-based matching) and non-destructive entity extraction are mandatory for this to work reliably.

## 6. Verification Method
- **Code Inspection**: Review `services/nluEngine.ts` and `services/itemResolver.ts` in the target repository.
- **Unit Testing**: Write a Jest test: `expect(extractEntities("pabili ng 2 coke at 1 pork and beans")).toEqual([{qty: 2, item: "coke"}, {qty: 1, item: "pork and beans"}])`. The current architecture will fail this test.
