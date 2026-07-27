# Council Critique: NLP Architecture Review

## 1. Executive Summary
A multi-agent council (comprising an NLP Architectural Critic and an Adversarial Edge-Case Tester) has rigorously reviewed the proposed NLU pipeline detailed in `REFERENCE_implementation_plan.md` for the Offline POS AI system. 

**Overall Assessment**: The current NLU design has severe architectural flaws. Destructive intent matching, strict regex anchors, and blind conjunction splitting will cause the system to fail catastrophically in real-world Taglish (Tagalog/English) environments.

## 2. Key Architectural Flaws & Code-Level Recommendations

### A. Destructive Intent Keyword Removal
**Flaw**: The `nluEngine` strips intent keywords from the raw string via a global regex replace (`cleaned.replace(new RegExp('\\b' + kw + '\\b', 'gi'), '')`). If an intent keyword is part of a valid product name (e.g., "Payless Noodles" containing "pay", or "bawas timbang tea" containing "bawas"), the product name is corrupted to "less Noodles".
**Recommendation**: Scoped intent removal. Only strip intent keywords if they appear at the start of the command.
```typescript
const allKeywords = Object.values(INTENT_KEYWORDS).flat().sort((a, b) => b.length - a.length);
for (const kw of allKeywords) {
  const startRegex = new RegExp(`^\\b${escapeRegex(kw)}\\b\\s*`, 'i');
  if (startRegex.test(cleaned)) {
    cleaned = cleaned.replace(startRegex, '');
    break;
  }
}
```

### B. Strict Regex Anchors vs. Tagalog Stop Words
**Flaw**: The extraction regex uses strict start anchors `^(\d+)\s+(.+)$`. In Tagalog, quantities are often preceded by plural markers ("mga") or linkers ("ng", "po"). A phrase like "Pabili ng 2 coke" drops "Pabili", leaving " ng 2 coke", which fails the regex because it doesn't start with a digit.
**Recommendation**: Relax regex anchors to skip optional Tagalog prefixes before the digit.
```typescript
const matchQtyFirst = segment.match(/^(?:(?:mga|ng|po|na)\s+)*(\d+)\s+(.+)$/i);
```

### C. Conjunction Blind Splitting
**Flaw**: The pipeline splits items unconditionally on conjunctions like `\band\b|\bat\b|\btapos\b`. Product names containing conjunctions (e.g., "Pork and Beans") are mistakenly severed into two distinct items.
**Recommendation**: Instead of blind regex splits, validate splits by ensuring both sides contain quantities, or implement a tokenizer that checks against a known product dictionary before severing the string.

### D. Lack of Disambiguation State
**Flaw**: The system executes immediately upon finding a fuzzy match above a 0.5 threshold. A generic input like "Coke" arbitrarily triggers the top match among "Coke Mismo", "Coke Sakto", etc.
**Recommendation**: Introduce a `NEEDS_CLARIFICATION` state if multiple items have very similar scores, prompting the user via UI/TTS to specify which one.


## 3. Verification Through Edge Cases (Test Cases & Logical Traces)

### Test Case 1: Stop Words Breaking Anchored Regex
*   **Input**: *"Pabili ng 2 coke"*
*   **Current Failing Trace**:
    1. "Pabili" (ADD intent) is stripped. String becomes `" ng 2 coke"`.
    2. Strict match `^(\d+)\s+(.+)$` is applied.
    3. The string starts with `" ng "`, not a digit. Regex fails.
    4. Code falls back to default quantity 1.
    *Result*: `{ qty: 1, itemString: 'ng 2 coke' }`. Quantity lost, item string polluted.
*   **Proposed Fix Trace**:
    1. "Pabili" is stripped at the start. String becomes `"ng 2 coke"`.
    2. Relaxed regex `^(?:(?:mga|ng|po|na)\s+)*(\d+)\s+(.+)$/i` is applied.
    3. Regex correctly matches the prefix `"ng "`, the digit `"2"`, and the item `"coke"`.
    *Result*: `{ qty: 2, itemString: 'coke' }`. Fully resolved.

### Test Case 2: Intent Keywords as Standalone Words in Product Names
*   **Input**: *"Add 1 Buy 1 Get 1 Coke promo"*
*   **Current Failing Trace**:
    1. Global intent removal iterates over keywords (`\bbuy\b`, `\bget\b`, etc.).
    2. Matches "Add" -> `" 1 Buy 1 Get 1 Coke promo"`.
    3. Matches "Buy" (ADD intent) -> `" 1  1 Get 1 Coke promo"`.
    4. Matches "Get" (ADD intent) -> `" 1  1  1 Coke promo"`.
    5. Segment is trimmed to `"1  1  1 Coke promo"`.
    6. Quantity extraction regex `^(\d+)\s+(.+)$` matches the first `"1"`.
    *Result*: `{ qty: 1, itemString: '1  1 Coke promo' }`. The product name is heavily corrupted.
*   **Proposed Fix Trace**:
    1. Scoped removal checks start of string only. "Add" matches the start and is removed -> `"1 Buy 1 Get 1 Coke promo"`.
    2. Intent stripping loop breaks. "Buy" and "Get" are NOT removed because they are not at the start.
    3. Quantity extraction regex runs on `"1 Buy 1 Get 1 Coke promo"`.
    *Result*: `{ qty: 1, itemString: 'Buy 1 Get 1 Coke promo' }`. Product name is preserved.

### Test Case 3: Keyword Overlap & Sub-string Masking
*   **Input**: *"tapos na 2 coke"* (translates to "already done with 2 coke" or "finally 2 coke")
*   **Current Failing Trace**:
    1. `INTENT_KEYWORDS.CHECKOUT` contains both `"tapos"` and `"tapos na"`.
    2. The code iterates in array order. If `"tapos"` is checked first, it replaces `"tapos"` -> `" na 2 coke"`.
    3. Checks for `"tapos na"`, no match.
    4. Regex `^(\d+)` fails on `" na 2 coke"`.
    *Result*: `{ qty: 1, itemString: 'na 2 coke' }`.
*   **Proposed Fix Trace**:
    1. Code flattens and sorts keywords by length descending (`"tapos na"` before `"tapos"`).
    2. `"tapos na"` matches the start of the string and is stripped.
    3. String becomes `"2 coke"`.
    4. Regex `^(\d+)` perfectly matches `"2 coke"`.
    *Result*: `{ qty: 2, itemString: 'coke' }`. Correct quantity and item.
