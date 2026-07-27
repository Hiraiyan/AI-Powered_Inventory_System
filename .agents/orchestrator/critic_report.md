# NLP Architecture Critique Report
**Target File**: `services/nluEngine.ts` (as defined in `REFERENCE_implementation_plan.md`)
**Reviewer**: NLP Architecture Critic (Agent)

## 1. Executive Summary
The proposed NLP pipeline in `REFERENCE_implementation_plan.md` presents a commendable offline-first approach tailored for Tagalog/English. However, deep analysis of the `nluEngine.ts` code logic uncovers several non-trivial flaws in tokenization, keyword removal, and regex extraction. If implemented as-is, the pipeline will heavily distort valid product names, fail to parse quantities accurately in natural Filipino speech, and introduce false positives.

## 2. Critical Logical Flaws & Edge Cases

### Flaw A: Destructive Global Intent Keyword Removal
**Observation**: 
`extractEntities` removes intent keywords globally using `cleaned = cleaned.replace(new RegExp('\\b' + kw + '\\b', 'gi'), '')`.
**Edge Case**: 
If an intent keyword is a valid part of a product name, it will be erroneously stripped out.
- *Example*: `INTENT_KEYWORDS.PAY` includes "pay". If a user says, "add 1 payless noodles", the word "pay" could be stripped depending on word boundaries, mutating the string to "less noodles".
- *Tagalog Example*: "bili" is an `ADD` intent, and "bawas" is a `REMOVE` intent. If the store sells a hypothetical item "bawas timbang tea" (weight-loss tea) or "bili-bili", they get mutated into " timbang tea" and "-".
- *Impact*: The fuzzy matcher (`itemResolver`) will receive corrupted `itemString` values, degrading accuracy and causing mismatch failures.

### Flaw B: Stop Words / Prefixes Breaking Anchored Quantity Regex
**Observation**:
The regex for quantity extraction is strictly anchored at the start: `^(\d+)\s+(.+)$`.
**Edge Case**:
In natural Tagalog, quantities are often preceded by plural markers ("mga") or politeness/linker words ("po", "ng", "na") which were not stripped.
- *Example*: User says, "add mga 5 coke" (add about 5 cokes).
- *Execution Trace*: 
  1. Intent "add" is removed -> `cleaned = " mga 5 coke"`
  2. Split/trim -> segment = `"mga 5 coke"`
  3. The regex `^(\d+)` expects a digit at the *exact start*. "mga" prevents a match.
  4. The code falls through to the default condition: `quantity: 1, itemString: "mga 5 coke"`.
- *Impact*: User asks for 5 units, but the system adds 1 unit of a non-existent item named "mga 5 coke".

### Flaw C: Keyword Overlap & Sub-string Masking
**Observation**:
`INTENT_KEYWORDS.CHECKOUT` contains both `"tapos"` and `"tapos na"`. The engine iterates over `Object.values(INTENT_KEYWORDS)` arrays in order.
**Edge Case**:
If the code replaces the shorter `"tapos"` before `"tapos na"`, the string `"tapos na 2 coke"` becomes `" na 2 coke"`. The subsequent iteration check for `"tapos na"` will find no match, leaving the dangling `" na"` as part of the parsed utterance.
- *Impact*: The regex `^(\d+)` fails to match because the string now starts with `" na"`. Result: `quantity: 1, itemString: "na 2 coke"`.

### Flaw D: Indiscriminate Stop Word Removal (If Added as a naive fix)
**Observation**:
If developers attempt to fix Flaw B by adding a global stop word strip for "ng" or "mga", it will corrupt Tagalog product names.
**Edge Case**: 
Product: "Sabaw ng Baka". If "ng" is globally removed to help regex parsing, the product string becomes "Sabaw Baka".
- *Impact*: Loss of exact string match fidelity, increasing reliance on the fuzzy matcher to guess the intent.

## 3. Concrete Code-Level Solutions

### Solution 1: Regex Redesign (Fixing Flaw B)
Instead of anchoring strictly to the beginning (`^`), allow optional non-digit prefix tokens in the regex, capturing the first numeric sequence.

```typescript
// Replace matchQtyFirst regex with:
// Matches optional stop words like "mga ", "ng ", "po " before the digit
const matchQtyFirst = segment.match(/^(?:(?:mga|ng|po|na)\s+)*(\d+)\s+(.+)$/i);
```
Alternatively, search for the first digit block flexibly:
```typescript
const matchQtyFirst = segment.match(/.*?(\d+)\s+(.+)$/);
```

### Solution 2: Scoped Intent Removal & Length Sorting (Fixing Flaw A & C)
Do NOT replace intent keywords globally across the entire utterance. 
1. **Sort by length**: Always sort keywords descending by length before regex building.
2. **Anchor removal**: Only remove intent keywords if they appear at the *start* or *end* of the command, rather than globally in the middle of item names.

```typescript
// Improved Intent Keyword Removal
export const extractEntities = (text: string): ParsedEntity[] => {
  let cleaned = text.trim();
  
  // 1. Gather all keywords, sort by length descending to prevent sub-string masking
  const allKeywords = Object.values(INTENT_KEYWORDS)
    .flat()
    .sort((a, b) => b.length - a.length);

  // 2. Only remove if the keyword is at the START of the sentence
  for (const kw of allKeywords) {
    const startRegex = new RegExp(`^\\b${escapeRegex(kw)}\\b\\s*`, 'i');
    if (startRegex.test(cleaned)) {
      cleaned = cleaned.replace(startRegex, '');
      break; // Only strip the primary intent at the start
    }
  }
  // ... rest of logic
}
```

### Solution 3: Handle Tagalog Linkers cleanly in Entity Extraction
`WORD_TO_DIGIT` handles ligatures like `isang: 1`, which is correct. However, `isa ng coke` becomes `1 ng coke` due to spacing.
To prevent "ng" from slipping into the item name and reducing fuzzy match confidence, modify the `itemString` extraction to trim leading Tagalog linkers specifically from the extracted item string, NOT globally.

```typescript
if (matchQtyFirst) {
  let itemStr = matchQtyFirst[2].trim();
  // Cleanly remove leading linker if present (e.g. "ng coke" -> "coke")
  itemStr = itemStr.replace(/^(ng|na|mga)\s+/i, '');
  entities.push({
    quantity: parseInt(matchQtyFirst[1], 10),
    itemString: itemStr,
  });
}
```

## 4. Conclusion
The current `nluEngine.ts` is brittle when faced with real-world conversational Tagalog. Implementing scoped intent removal (anchored to string start), sorting keywords by length, and relaxing the quantity regex to tolerate Tagalog prefixes (`mga`, `ng`, `po`) are mandatory fixes required before production deployment.
