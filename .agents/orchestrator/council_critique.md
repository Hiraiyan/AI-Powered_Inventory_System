# Council Critique: NLP Architecture Review

## 1. Executive Summary
A multi-agent council (comprising an NLP Architectural Critic and an Adversarial Edge-Case Tester) has rigorously reviewed the proposed NLU pipeline detailed in `implementation_plan.md`. 

**Overall Assessment**: The current NLU design has severe, fundamental architectural flaws. The combination of destructive intent matching, strict regex anchors, blind conjunction splitting, and full-string Levenshtein distance will cause the system to fail catastrophically in real-world Taglish (Tagalog/English) environments.

## 2. Key Architectural Flaws & Code-Level Recommendations

### A. Destructive Intent Matching (The "Tapos" & "Payless" Conflicts)
*   **Flaw**: The `nluEngine` strips intent keywords from the raw string via a global regex replace (e.g., `cleaned.replace(/\btapos\b/gi, '')`) before entity extraction. 
*   **Impact**: 
    1. It corrupts product names containing intent keywords (e.g., "Payless Noodles" becomes "less Noodles").
    2. It deletes keywords that also serve as structural conjunctions. `tapos` is listed as a `CHECKOUT` intent keyword, but is also used to split multiple items. Once stripped as an intent, the multi-item split fails entirely.
*   **Recommendation**: Decouple intent classification from entity extraction. Classify the intent non-destructively (check for presence), and perform entity extraction on the un-mutated string.

### B. Strict Regex Anchors vs. Tagalog Linkers
*   **Flaw**: The extraction regex uses strict start/end anchors (e.g., `^(\d+)\s+(.+)$`) without removing Tagalog linkers/stopwords like "ng", "mga", or "yung". 
*   **Impact**: A phrase like "Pabili ng 2 coke" drops "pabili" and becomes "ng 2 coke". The regex `^(\d+)` fails because the string starts with "ng ". The system falls back to a quantity of 1 and pollutes the item string to `"ng 2 coke"`.
*   **Recommendation**: 
    1. Introduce an explicit stopword removal step for linkers ("ng", "mga", "mga piraso"). 
    2. Relax regex anchors to search within the string: `(?:^|\s)(\d+(?:\.\d+)?)\s+(.+)`.

### C. Integer Constraints on Decimal/Fractional Weights
*   **Flaw**: The regexes explicitly search for contiguous integers `\d+` and the code uses `parseInt`.
*   **Impact**: Sari-sari stores often sell items by weight or volume. Inputs like "1.5 kilo bigas" or "Coke 1.5" fail the regex because `\d+` stops at the decimal. The engine falls back to `qty: 1` and treats "1.5 kilo bigas" as the item string, breaking checkout calculation and inventory deduction.
*   **Recommendation**: Update quantity regex to support decimals: `(\d+(?:\.\d+)?)` and convert values using `parseFloat`. Handle units of measurement (kilo, litro) explicitly.

### D. Conjunction Blind Splitting
*   **Flaw**: The pipeline splits items unconditionally on conjunctions: `/\band\b|\bat\b|\btapos\b/i`.
*   **Impact**: Valid product names natively containing conjunctions (e.g., "Pork and Beans", "Head and Shoulders") are mistakenly severed into two distinct products. 
*   **Recommendation**: Validate splits by checking quantity boundaries (e.g., `[qty] [item] at [qty] [item]`) instead of raw conjunctions, or implement a tokenizer that checks against a known product dictionary before severing the string.

### E. Lack of Disambiguation State
*   **Flaw**: The system executes immediately upon finding a fuzzy match above a 0.5 threshold, mapping directly to a Zustand action (`ADD`).
*   **Impact**: Given multiple similar inventory items (e.g., "Coke Mismo", "Coke Sakto", "Coke 1.5L"), a generic input like "Coke" arbitrarily triggers the top match. The user has no conversational opportunity to clarify their intent, leading to wrong cart additions.
*   **Recommendation**: Introduce a `NEEDS_CLARIFICATION` conversational state. If `matches.length > 1` and the score delta is narrow (e.g., `< 0.1`), pause execution and prompt the user to disambiguate.

### F. Full-String Levenshtein Distance
*   **Flaw**: `fast-levenshtein` heavily penalizes length discrepancies.
*   **Impact**: Comparing "coke" (4 chars) to "Coca-Cola 1.5L" (14 chars) yields a massive edit distance relative to the input length, generating a confidence score well below the 0.5 threshold. 
*   **Recommendation**: Replace strict Levenshtein with token-based substring matching algorithms, such as Jaccard similarity or `Fuse.js`, which handle partial substring matches inherently.

---

## 3. Failing Test Cases & Logical Traces

### Test Case 1: Overlapping Keywords ("Tapos")
*   **Input**: *"Bili ako ng coke tapos tubig"* (I'll buy coke then water)
*   **Logical Trace**:
    1. "bili" (ADD intent) and "tapos" (CHECKOUT intent) are identified.
    2. Intent stripping destructively removes them: `cleaned.replace(/\btapos\b/gi, '')`.
    3. Remaining string: `" ako ng coke tubig"`.
    4. Conjunction splitting tries to split on `tapos`, but it no longer exists.
    5. Regex extraction fails to find a quantity.
*   **Result**: `{ qty: 1, itemString: 'ako ng coke tubig' }` (Fails to separate into two items, cart logic breaks).

### Test Case 2: Tagalog Linkers Breaking Anchors
*   **Input**: *"Pabili ng 2 coke"*
*   **Logical Trace**:
    1. "Pabili" is stripped as an intent.
    2. Remaining string: `" ng 2 coke"`.
    3. System attempts strict match `^(\d+)\s+(.+)$`.
    4. Because the string starts with `" ng "`, the digit is not at the start anchor `^`. Regex fails.
*   **Result**: `{ qty: 1, itemString: 'ng 2 coke' }` (Quantity lost, item string polluted).

### Test Case 3: Decimal Fractions
*   **Input**: *"1.5 kilo ng asukal"*
*   **Logical Trace**:
    1. String passed to extraction regex `^(\d+)\s+(.+)$`.
    2. `\d+` matches the integer `"1"`.
    3. The next character in the regex is `\s+` (space). The next character in the string is `.` (decimal). Match fails entirely.
*   **Result**: `{ qty: 1, itemString: '1.5 kilo ng asukal' }` (Incorrect quantity and polluted item string).

### Test Case 4: Blind Conjunction Splitting
*   **Input**: *"Pabili 1 pork and beans"*
*   **Logical Trace**:
    1. "Pabili" stripped. String becomes `" 1 pork and beans"`.
    2. System splits unconditionally on `" and "`.
    3. Array becomes: `[" 1 pork", "beans"]`.
    4. Extraction runs on both array items.
*   **Result**: Two items added to cart: `{ qty: 1, item: 'pork' }` and `{ qty: 1, item: 'beans' }`. (The actual product "Pork and Beans" is never matched).
