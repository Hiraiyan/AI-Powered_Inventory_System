# Adversarial Edge-Case Verifier Report
**Target**: `REFERENCE_implementation_plan.md` -> `extractEntities` NLP logic

## Executive Summary
I have stress-tested the NLP regex and intent extraction logic provided in the implementation plan. I discovered 3 critical logic flaws where the order of operations, lack of stop-word filtering, and integer-only regex cause severe parsing failures for valid, real-world voice inputs.

---

## Challenge 1: The Conjunction Overwrite Bug ("tapos")
**Issue**: The code removes `INTENT_KEYWORDS` before splitting by conjunctions. Since `"tapos"` is both a conjunction (`\btapos\b`) and a `CHECKOUT` intent keyword, it gets erased from the string during intent removal. The subsequent split on `"tapos"` fails to find the conjunction, merging distinct items.
**Test Case Input**: `"2 coke tapos 2 sprite"`
**Failing Trace**:
1. Intent removal strips `"tapos"` -> string becomes `"2 coke  2 sprite"`
2. Split on `\btapos\b` does nothing -> array is `["2 coke  2 sprite"]`
3. Regex `^(\d+)\s+(.+)$` matches `2` as quantity and `"coke  2 sprite"` as item.
**Actual Output**: `[{ quantity: 2, itemString: 'coke  2 sprite' }]` ❌
**Proposed Fix**:
Swap the order of operations. Split the sentence into segments *first* based on conjunctions, then remove intent keywords from each individual segment.
**Fixed Trace**:
1. Split on `"tapos"` -> `["2 coke", "2 sprite"]`
2. Intent removal -> `["2 coke", "2 sprite"]`
3. Regex matches correctly -> `[{ quantity: 2, itemString: 'coke' }, { quantity: 2, itemString: 'sprite' }]` ✅

---

## Challenge 2: The Filler Word Prefix Bug ("ng", "po")
**Issue**: The regex strictly expects segments to start with a number (`^(\d+)`). If a user uses common Tagalog filler words (like "ng", "mga", "po") that are not classified as intents, they remain at the start of the string and break the regex.
**Test Case Input**: `"pabili ng 2 payless"`
**Failing Trace**:
1. `"pabili"` is removed as an `ADD` intent.
2. String becomes `" ng 2 payless"`.
3. Regex `^(\d+)\s+(.+)$` fails because the string starts with `"ng "`, not a digit.
4. Fallback logic kicks in, assigning a default quantity of 1 to the entire string.
**Actual Output**: `[{ quantity: 1, itemString: 'ng 2 payless' }]` ❌
**Proposed Fix**:
Add a cleaning step to strip common filler/stop words before regex matching:
`segment = segment.replace(/\b(?:ng|mga|po|yung|ang|na|lang|pa)\b/gi, '').trim();`
**Fixed Trace**:
1. `"pabili"` intent removed -> `" ng 2 payless"`
2. Filler `"ng"` removed -> `"2 payless"`
3. Regex matches correctly -> `[{ quantity: 2, itemString: 'payless' }]` ✅

---

## Challenge 3: The Decimal Quantity Bug ("1.5")
**Issue**: The regex uses `\d+` for quantity extraction, which only matches integers. Sari-sari stores frequently sell fractional quantities (e.g., 1.5 liters of soda, 0.5 kilos of rice).
**Test Case Input**: `"1.5 kilo bigas"`
**Failing Trace**:
1. Regex `^(\d+)\s+(.+)$` tries to match digits at the start.
2. `\d+` matches `"1"`, but the `\s+` check fails because the next character is `"."` (not a space).
3. The match fails completely, dropping into the fallback logic.
**Actual Output**: `[{ quantity: 1, itemString: '1.5 kilo bigas' }]` ❌
**Proposed Fix**:
Update the regex to support optional decimals (`(?:\.\d+)?`) and use `parseFloat` instead of `parseInt`.
Regex: `/^(\d+(?:\.\d+)?)\s+(.+)$/`
**Fixed Trace**:
1. Regex matches `"1.5"` as group 1 and `"kilo bigas"` as group 2.
2. `parseFloat("1.5")` returns `1.5`.
**Output**: `[{ quantity: 1.5, itemString: 'kilo bigas' }]` ✅
