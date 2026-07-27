## Challenge Summary

**Overall risk assessment**: HIGH

The proposed NLU strategy in `implementation_plan.md` has critical flaws in its regex parsing and keyword handling. It attempts a naive keyword-stripping and regex-matching approach that fails catastrophically when exposed to natural Filipino speech patterns (linkers), decimal weights, and overloaded words.

## Challenges

### [High] Challenge 1: The "Tapos" Intent vs Conjunction Conflict
- **Assumption challenged**: Intent keywords and entity conjunctions can be processed sequentially without interference.
- **Attack scenario**: User says: "Bili ako ng coke tapos tubig" (I'll buy coke then water).
- **Logic Chain**:
  1. `tapos` is a common Tagalog conjunction ("and then"), but is also listed as a `CHECKOUT` intent keyword (meaning "done/finish").
  2. `extractEntities` first iterates over all intent keywords and strips them from the string: `cleaned.replace(/\btapos\b/gi, '')`.
  3. The string becomes `" ako ng coke tubig"`.
  4. Next, the code attempts to split multiple items using `cleaned.split(/\band\b|\bat\b|\btapos\b/i)`.
  5. Because `tapos` was already deleted in the intent-stripping phase, the split fails.
- **Blast radius**: Multi-item voice commands using "tapos" will merge into a single invalid item string (e.g. `itemString: 'coke tubig'`), causing the fuzzy matcher to fail and the entire checkout intent to abort.
- **Mitigation**: Separate intent classification from entity extraction, or use a tokenizer that tags words rather than destructively deleting them.

### [High] Challenge 2: Tagalog Linkers Break Strict Regex Anchors
- **Assumption challenged**: The quantity will always appear at the absolute beginning or end of a segment.
- **Attack scenario**: User says: "Pabili ng 2 coke" (Buy 2 cokes).
- **Logic Chain**:
  1. `pabili` is stripped as an `ADD` intent keyword.
  2. The string becomes `" ng 2 coke"` (where "ng" is the Tagalog preposition/linker).
  3. The `matchQtyFirst` regex is `^(\d+)\s+(.+)$`, which uses the `^` anchor to demand the segment starts with a digit.
  4. Because the segment starts with `"ng"`, the regex fails.
  5. The fallback logic assigns a default quantity of `1` to the entire remaining string.
- **Blast radius**: Any natural Tagalog sentence using "ng", "mga", or "yung" before a quantity will ignore the spoken quantity and pollute the item string (e.g. parsed as `qty: 1, itemString: 'ng 2 coke'`). This leads to severe inventory and cart errors.
- **Mitigation**: Relax the regex to search for digits within the string `(?:^|\s)(\d+)\s+(.+)`, and strip common Filipino linkers ("ng", "mga") before entity extraction.

### [Medium] Challenge 3: Decimal/Fractional Weights Fail Integer Regex
- **Assumption challenged**: Quantities are always whole integers.
- **Attack scenario**: User says: "1.5 kilo ng bigas" (1.5 kg of rice) or "Coke 1.5".
- **Logic Chain**:
  1. The regexes for quantity extraction use `\d+` (e.g., `^(\d+)\s+(.+)$`).
  2. `\d+` only matches contiguous integers. It stops at the decimal point `.`.
  3. For `"1.5 kilo"`, `\d+` matches `1`, but requires `\s+` immediately after. Since the next character is `.`, the match fails entirely.
  4. The code falls back to assigning a default quantity of `1`.
- **Blast radius**: Sari-sari stores commonly sell goods by weight (e.g. 0.5 kg sugar) or volume (1.5L Coke). These inputs will be incorrectly parsed as `qty: 1`, charging the customer the wrong amount and ruining inventory tracking.
- **Mitigation**: Update the quantity regex to support decimals: `^(\d+(?:\.\d+)?)\s+(.+)$` and use `parseFloat` instead of `parseInt`.

## Verification Method
- **Code to Inspect**: Review `extractEntities` in `services/nluEngine.ts` inside `REFERENCE_implementation_plan.md` (lines 786-829). 
- **Invalidation Condition**: If `parseInt` is replaced with `parseFloat`, or if `^` anchors are removed from the regex, or if `tapos` is removed from `CHECKOUT` intents.
