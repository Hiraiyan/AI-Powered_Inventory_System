## 2026-07-28T00:58:21Z
You are worker_task9 assigned to implement Task 9 (Verification Test Suite) of the AI-Powered POS Taglish NLU Pipeline.

Working directory: e:\GIT\AI-Powered_Inventory_System\.agents\worker_task9

Objective: Create `temp_app/tests/nlu.test.ts` covering all required test cases for `normalizeText`, `parseCommands`, `resolveItems`, `executeCommand`, cart store operations, and regression tests.

Refer to full specifications in `e:\GIT\AI-Powered_Inventory_System\AI_NLP_implementation_plan.md` (Verification Plan) and `ORIGINAL_REQUEST.md` (R5 & Acceptance Criteria).

Exact Requirements:
1. Create `temp_app/tests/nlu.test.ts` with explicit assertions (using custom assert helpers or standard test framework) that run via `npx tsx temp_app/tests/nlu.test.ts`.
2. `normalizeText` test cases:
   - `"Pabili PO ng dalawang Coke"` -> text: `"pabili 2 coca-cola"`
   - `"Add 1 Buy 1 Get 1 Coke"` -> text: `"add 1 __PROT_0__ coca-cola"`
   - `"MAGKANO nga yung PEPSI?"` -> text: `"magkano pepsi"`
   - `"isang nescafe 3 in 1"` -> text contains normalized number and product phrase
3. `parseCommands` test cases:
   - `"add 2 coca-cola"` -> `[{intent: 'ADD', quantity: 2, itemString: 'coca-cola'}]`
   - `"coca-cola"` -> `[{intent: 'ADD', quantity: 1, itemString: 'coca-cola'}]`
   - `"add 2 coca-cola remove 1 pepsi"` -> `[{intent: 'ADD', quantity: 2, itemString: 'coca-cola'}, {intent: 'REMOVE', quantity: 1, itemString: 'pepsi'}]`
   - `"swap pepsi to coca-cola"` -> `[{intent: 'SWAP', quantity: 1, itemString: 'pepsi', itemString2: 'coca-cola'}]`
   - `"magkano pepsi"` -> `[{intent: 'QUERY_PRICE', quantity: 1, itemString: 'pepsi'}]`
   - `"checkout"` -> `[{intent: 'CHECKOUT', quantity: 1, itemString: ''}]`
   - `"add 1 __PROT_0__"` -> `[{intent: 'ADD', quantity: 1, itemString: '__PROT_0__'}]`
   - `"compare pepsi o coca-cola"` -> `[{intent: 'COMPARE_PRICE', quantity: 1, itemString: 'pepsi', itemString2: 'coca-cola'}]`
   - `"undo"` -> `[{intent: 'UNDO', quantity: 1, itemString: ''}]`
   - `"3 pepsi"` -> `[{intent: 'ADD', quantity: 3, itemString: 'pepsi'}]`
4. `resolveItems` test cases:
   - `"nescafe"` -> top match "Nescafe Original 3-in-1"
   - `"coke"` (normalized `"coca-cola"`) against multiple Coca-Cola items -> returns multiple candidates (disambiguation triggered)
   - `"knorr"` against Knorr Pork / Beef -> returns multiple candidates
   - `"pepsi"` against single Pepsi -> returns 1 match
5. End-to-End & Regression test cases:
   - `"add coke"` -> adds item to cart
   - `"add 3 pepsi"` -> adds 3 to cart
   - `"remove 1 pepsi"` with 3 in cart -> 2 remaining in cart (verifying REMOVE bug fix: not 0!)
   - `"checkout"` -> checkout response
   - `"total"` -> total response
   - `undo()` -> restores cart snapshot up to 10 deep
6. Run `npx tsx temp_app/tests/nlu.test.ts` and verify 100% pass rate.
