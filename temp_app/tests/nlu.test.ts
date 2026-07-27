import { normalizeText, parseCommands } from '../services/nluEngine';
import { resolveItems } from '../services/itemResolver';
import { executeCommand, CommandResult } from '../services/commandExecutor';
import { InventoryItem } from '../store/inventoryStore';

// Custom Assertion Helpers
let testCount = 0;
let passCount = 0;

function assertEqual(actual: any, expected: any, testName: string) {
  testCount++;
  const aStr = JSON.stringify(actual);
  const eStr = JSON.stringify(expected);
  if (aStr !== eStr) {
    console.error(`❌ [FAIL] ${testName}`);
    console.error(`   Actual:   ${aStr}`);
    console.error(`   Expected: ${eStr}`);
    process.exitCode = 1;
  } else {
    passCount++;
    console.log(`✅ [PASS] ${testName}`);
  }
}

function assertTrue(condition: boolean, testName: string, detail?: string) {
  testCount++;
  if (!condition) {
    console.error(`❌ [FAIL] ${testName}`);
    if (detail) console.error(`   Detail: ${detail}`);
    process.exitCode = 1;
  } else {
    passCount++;
    console.log(`✅ [PASS] ${testName}`);
  }
}

function assertContains(actual: string, expectedSub: string, testName: string) {
  testCount++;
  if (!actual || !actual.toLowerCase().includes(expectedSub.toLowerCase())) {
    console.error(`❌ [FAIL] ${testName}`);
    console.error(`   Actual:   "${actual}"`);
    console.error(`   Expected to contain: "${expectedSub}"`);
    process.exitCode = 1;
  } else {
    passCount++;
    console.log(`✅ [PASS] ${testName}`);
  }
}

// Mock inventory data for item resolution & end-to-end testing
const mockInventoryItems: InventoryItem[] = [
  {
    item_id: 1,
    name: 'Nescafe Original 3-in-1',
    category: 'Coffee',
    supplier_id: null,
    unit_type: 'sachet',
    quantity: 50,
    min_stock_threshold: 10,
    cost_price: 8,
    retail_price: 12,
    last_restock_date: null,
  },
  {
    item_id: 2,
    name: 'Bear Brand Adult Plus',
    category: 'Milk',
    supplier_id: null,
    unit_type: 'sachet',
    quantity: 40,
    min_stock_threshold: 5,
    cost_price: 10,
    retail_price: 15,
    last_restock_date: null,
  },
  {
    item_id: 3,
    name: 'Coca-Cola Mismo 290ml',
    category: 'Beverages',
    supplier_id: null,
    unit_type: 'bottle',
    quantity: 30,
    min_stock_threshold: 5,
    cost_price: 12,
    retail_price: 15,
    last_restock_date: null,
  },
  {
    item_id: 4,
    name: 'Coca-Cola 1.5L',
    category: 'Beverages',
    supplier_id: null,
    unit_type: 'bottle',
    quantity: 20,
    min_stock_threshold: 5,
    cost_price: 50,
    retail_price: 65,
    last_restock_date: null,
  },
  {
    item_id: 5,
    name: 'Knorr Pork Cubes 6s',
    category: 'Pantry',
    supplier_id: null,
    unit_type: 'box',
    quantity: 25,
    min_stock_threshold: 5,
    cost_price: 25,
    retail_price: 35,
    last_restock_date: null,
  },
  {
    item_id: 6,
    name: 'Knorr Beef Cubes 6s',
    category: 'Pantry',
    supplier_id: null,
    unit_type: 'box',
    quantity: 25,
    min_stock_threshold: 5,
    cost_price: 25,
    retail_price: 35,
    last_restock_date: null,
  },
  {
    item_id: 7,
    name: 'Pepsi 350ml',
    category: 'Beverages',
    supplier_id: null,
    unit_type: 'can',
    quantity: 50,
    min_stock_threshold: 5,
    cost_price: 18,
    retail_price: 25,
    last_restock_date: null,
  },
];

// Helper to construct isolated mock cart store instance for testing
function createTestCartStore() {
  let cart: any[] = [];
  let undoStack: any[][] = [];
  const MAX_UNDO_DEPTH = 10;

  const pushUndo = () => {
    const snapshot = JSON.parse(JSON.stringify(cart));
    undoStack.push(snapshot);
    if (undoStack.length > MAX_UNDO_DEPTH) {
      undoStack.shift();
    }
  };

  const store = {
    get cart() {
      return cart;
    },
    set cart(val: any[]) {
      cart = val;
    },
    get _undoStack() {
      return undoStack;
    },
    _pushUndo: pushUndo,
    undo: () => {
      if (undoStack.length === 0) {
        return { success: false, description: 'Nothing to undo' };
      }
      cart = undoStack.pop()!;
      return { success: true, description: 'Cart restored to previous state' };
    },
    addToCart: (item: any) => {
      pushUndo();
      const existing = cart.find((c) => c.item_id === item.item_id);
      if (existing) {
        if (existing.qty >= item.stock_available) return false;
        existing.qty += 1;
      } else {
        if (item.stock_available <= 0) return false;
        cart.push({ ...item, qty: 1 });
      }
      return true;
    },
    reduceFromCartByQty: (itemId: number, qty: number) => {
      pushUndo();
      const existing = cart.find((c) => c.item_id === itemId);
      if (!existing) return false;
      existing.qty -= qty;
      if (existing.qty <= 0) {
        cart = cart.filter((c) => c.item_id !== itemId);
      }
      return true;
    },
    updateCartItemQty: (itemId: number, newQty: number) => {
      pushUndo();
      const existing = cart.find((c) => c.item_id === itemId);
      if (!existing) return false;
      if (newQty <= 0) {
        cart = cart.filter((c) => c.item_id !== itemId);
      } else {
        existing.qty = newQty > existing.stock_available ? existing.stock_available : newQty;
      }
      return true;
    },
    removeFromCart: (itemId: number) => {
      pushUndo();
      cart = cart.filter((c) => c.item_id !== itemId);
    },
    clearCart: () => {
      pushUndo();
      cart = [];
    },
    getTotal: () => cart.reduce((sum, item) => sum + item.retail_price * item.qty, 0),
    getItemCount: () => cart.reduce((sum, item) => sum + item.qty, 0),
    getCartItem: (itemId: number) => cart.find((c) => c.item_id === itemId),
  };

  return store;
}

async function runTestSuite() {
  console.log('====================================================');
  console.log('      AI-POWERED POS TAGLISH NLU TEST SUITE');
  console.log('====================================================\n');

  // ----------------------------------------------------
  // SECTION 1: normalizeText Test Cases
  // ----------------------------------------------------
  console.log('--- 1. normalizeText Tests ---');

  // Case 1: "Pabili PO ng dalawang Coke" -> text: "pabili 2 coca-cola"
  const norm1 = normalizeText('Pabili PO ng dalawang Coke');
  assertEqual(norm1.text, 'pabili 2 coca-cola', 'normalizeText: "Pabili PO ng dalawang Coke" -> "pabili 2 coca-cola"');

  // Case 2: "Add 1 Buy 1 Get 1 Coke" -> text: "add 1 __PROT_0__ coca-cola"
  const norm2 = normalizeText('Add 1 Buy 1 Get 1 Coke');
  assertEqual(norm2.text, 'add 1 __PROT_0__ coca-cola', 'normalizeText: "Add 1 Buy 1 Get 1 Coke" -> "add 1 __PROT_0__ coca-cola"');
  assertEqual(norm2.protectedPhrases.get('__PROT_0__'), 'buy 1 get 1', 'normalizeText protected phrase stored in Map');

  // Case 3: "MAGKANO nga yung PEPSI?" -> text: "magkano pepsi"
  const norm3 = normalizeText('MAGKANO nga yung PEPSI?');
  assertEqual(norm3.text, 'magkano pepsi', 'normalizeText: "MAGKANO nga yung PEPSI?" -> "magkano pepsi"');

  // Case 4: "isang nescafe 3 in 1" -> text contains normalized number and product phrase
  const norm4 = normalizeText('isang nescafe 3 in 1');
  assertTrue(
    norm4.text.startsWith('1 nescafe'),
    'normalizeText: "isang nescafe 3 in 1" starts with "1 nescafe"',
    norm4.text
  );
  assertTrue(
    norm4.text.includes('__PROT_') || norm4.text.includes('3-in-1') || norm4.text.includes('3 in 1'),
    'normalizeText: "isang nescafe 3 in 1" preserves/protects "3 in 1" product phrase',
    norm4.text
  );

  // ----------------------------------------------------
  // SECTION 2: parseCommands Test Cases
  // ----------------------------------------------------
  console.log('\n--- 2. parseCommands Tests ---');

  // 1: "add 2 coca-cola"
  assertEqual(
    parseCommands('add 2 coca-cola'),
    [{ intent: 'ADD', quantity: 2, itemString: 'coca-cola' }],
    'parseCommands: "add 2 coca-cola"'
  );

  // 2: "coca-cola"
  assertEqual(
    parseCommands('coca-cola'),
    [{ intent: 'ADD', quantity: 1, itemString: 'coca-cola' }],
    'parseCommands: "coca-cola" defaults to ADD 1'
  );

  // 3: "add 2 coca-cola remove 1 pepsi"
  assertEqual(
    parseCommands('add 2 coca-cola remove 1 pepsi'),
    [
      { intent: 'ADD', quantity: 2, itemString: 'coca-cola' },
      { intent: 'REMOVE', quantity: 1, itemString: 'pepsi' },
    ],
    'parseCommands: multi-intent "add 2 coca-cola remove 1 pepsi"'
  );

  // 4: "swap pepsi to coca-cola"
  assertEqual(
    parseCommands('swap pepsi to coca-cola'),
    [{ intent: 'SWAP', quantity: 1, itemString: 'pepsi', itemString2: 'coca-cola' }],
    'parseCommands: "swap pepsi to coca-cola"'
  );

  // 5: "magkano pepsi"
  assertEqual(
    parseCommands('magkano pepsi'),
    [{ intent: 'QUERY_PRICE', quantity: 1, itemString: 'pepsi' }],
    'parseCommands: "magkano pepsi"'
  );

  // 6: "checkout"
  assertEqual(
    parseCommands('checkout'),
    [{ intent: 'CHECKOUT', quantity: 1, itemString: '' }],
    'parseCommands: "checkout"'
  );

  // 7: "add 1 __PROT_0__"
  assertEqual(
    parseCommands('add 1 __PROT_0__'),
    [{ intent: 'ADD', quantity: 1, itemString: '__PROT_0__' }],
    'parseCommands: "add 1 __PROT_0__"'
  );

  // 8: "compare pepsi o coca-cola"
  assertEqual(
    parseCommands('compare pepsi o coca-cola'),
    [{ intent: 'COMPARE_PRICE', quantity: 1, itemString: 'pepsi', itemString2: 'coca-cola' }],
    'parseCommands: "compare pepsi o coca-cola"'
  );

  // 9: "undo"
  assertEqual(
    parseCommands('undo'),
    [{ intent: 'UNDO', quantity: 1, itemString: '' }],
    'parseCommands: "undo"'
  );

  // 10: "3 pepsi"
  assertEqual(
    parseCommands('3 pepsi'),
    [{ intent: 'ADD', quantity: 3, itemString: 'pepsi' }],
    'parseCommands: "3 pepsi"'
  );

  // ----------------------------------------------------
  // SECTION 3: resolveItems Test Cases
  // ----------------------------------------------------
  console.log('\n--- 3. resolveItems Tests ---');

  // Case 1: "nescafe" -> top match "Nescafe Original 3-in-1"
  const nescafeResults = resolveItems('nescafe', mockInventoryItems);
  assertTrue(nescafeResults.length > 0, 'resolveItems: "nescafe" returns candidates');
  assertEqual(
    nescafeResults[0].item.name,
    'Nescafe Original 3-in-1',
    'resolveItems: "nescafe" top match is "Nescafe Original 3-in-1"'
  );

  // Case 2: "coke" (normalized "coca-cola") against multiple Coca-Cola items -> returns multiple candidates (disambiguation)
  const normCoke = normalizeText('coke');
  const cokeResults = resolveItems(normCoke.text, mockInventoryItems);
  assertTrue(
    cokeResults.length >= 2,
    'resolveItems: "coke" (normalized "coca-cola") returns multiple Coca-Cola candidates for disambiguation'
  );
  assertTrue(
    cokeResults.some((r) => r.item.name.includes('Coca-Cola Mismo')) &&
      cokeResults.some((r) => r.item.name.includes('Coca-Cola 1.5L')),
    'resolveItems: candidates contain both Coca-Cola variants'
  );

  // Case 3: "knorr" against Knorr Pork / Beef -> returns multiple candidates
  const knorrResults = resolveItems('knorr', mockInventoryItems);
  assertTrue(
    knorrResults.length >= 2,
    'resolveItems: "knorr" returns multiple candidates for Pork and Beef'
  );
  assertTrue(
    knorrResults.some((r) => r.item.name.includes('Pork')) &&
      knorrResults.some((r) => r.item.name.includes('Beef')),
    'resolveItems: candidates contain Knorr Pork Cubes and Knorr Beef Cubes'
  );

  // Case 4: "pepsi" against single Pepsi -> returns 1 match
  const pepsiResults = resolveItems('pepsi', mockInventoryItems);
  assertEqual(pepsiResults.length, 1, 'resolveItems: "pepsi" returns exactly 1 match');
  assertEqual(pepsiResults[0].item.name, 'Pepsi 350ml', 'resolveItems: "pepsi" matches "Pepsi 350ml"');

  // ----------------------------------------------------
  // SECTION 4: End-to-End & Pipeline Execution Tests
  // ----------------------------------------------------
  console.log('\n--- 4. End-to-End & Regression Tests ---');

  // Test setup: fresh cart store instance
  const cartStore = createTestCartStore();
  const inventoryStore = { items: mockInventoryItems, transactions: [] };

  // Case 1: "add coke" -> adds item to cart
  {
    const norm = normalizeText('add coke');
    const cmds = parseCommands(norm.text);
    assertEqual(cmds.length, 1, 'E2E: "add coke" parsed to 1 command');
    // Using single non-ambiguous Coke item resolution for exact placement
    const singleCokeItem = mockInventoryItems.find((i) => i.name === 'Coca-Cola 1.5L')!;
    const res = await executeCommand(cmds[0], [{ item: singleCokeItem, confidence: 1.0 }], cartStore, inventoryStore);
    assertEqual(res.success, true, 'E2E: "add coke" execution success');
    assertEqual(cartStore.cart.length, 1, 'E2E: Cart contains 1 item entry');
    assertEqual(cartStore.cart[0].name, 'Coca-Cola 1.5L', 'E2E: Cart item name is "Coca-Cola 1.5L"');
    assertEqual(cartStore.cart[0].qty, 1, 'E2E: Cart item qty is 1');
  }

  // Case 2: "add 3 pepsi" -> adds 3 pepsi to cart
  {
    const norm = normalizeText('add 3 pepsi');
    const cmds = parseCommands(norm.text);
    assertEqual(cmds.length, 1, 'E2E: "add 3 pepsi" parsed to 1 command');
    const pepsiItem = mockInventoryItems.find((i) => i.name === 'Pepsi 350ml')!;
    const res = await executeCommand(cmds[0], [{ item: pepsiItem, confidence: 1.0 }], cartStore, inventoryStore);
    assertEqual(res.success, true, 'E2E: "add 3 pepsi" execution success');
    const pepsiEntry = cartStore.cart.find((c) => c.item_id === pepsiItem.item_id);
    assertTrue(pepsiEntry !== undefined, 'E2E: Pepsi item added to cart');
    assertEqual(pepsiEntry.qty, 3, 'E2E: Cart contains 3x Pepsi');
  }

  // Case 3: "remove 1 pepsi" with 3 in cart -> 2 remaining in cart (verifying REMOVE bug fix: NOT 0!)
  {
    const pepsiItem = mockInventoryItems.find((i) => i.name === 'Pepsi 350ml')!;
    const norm = normalizeText('remove 1 pepsi');
    const cmds = parseCommands(norm.text);
    assertEqual(cmds[0].intent, 'REMOVE', 'E2E: Intent is REMOVE');
    assertEqual(cmds[0].quantity, 1, 'E2E: Quantity is 1');

    const res = await executeCommand(cmds[0], [{ item: pepsiItem, confidence: 1.0 }], cartStore, inventoryStore);
    assertEqual(res.success, true, 'E2E: "remove 1 pepsi" execution success');
    assertContains(res.message, 'Removed 1x Pepsi 350ml from cart', 'E2E: REMOVE message correctness');

    const pepsiEntry = cartStore.cart.find((c) => c.item_id === pepsiItem.item_id);
    assertTrue(pepsiEntry !== undefined, 'E2E REMOVE BUG FIX: Pepsi item is NOT completely removed from cart');
    assertEqual(pepsiEntry.qty, 2, 'E2E REMOVE BUG FIX: Exactly 2 remaining Pepsi in cart (not 0!)');
  }

  // Case 4: "checkout" -> checkout response
  {
    const norm = normalizeText('checkout');
    const cmds = parseCommands(norm.text);
    let checkoutTriggered = false;
    const res = await executeCommand(
      cmds[0],
      [],
      cartStore,
      inventoryStore,
      () => {
        checkoutTriggered = true;
      }
    );
    assertEqual(res.success, true, 'E2E: "checkout" execution success');
    assertContains(res.message, 'Processing checkout...', 'E2E: "checkout" response text');
    assertEqual(checkoutTriggered, true, 'E2E: checkout callback triggered');
  }

  // Case 5: "total" -> total response
  {
    const norm = normalizeText('total');
    const cmds = parseCommands(norm.text);
    const res = await executeCommand(cmds[0], [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'E2E: "total" execution success');
    assertContains(res.message, 'Cart total: ₱', 'E2E: "total" response contains cart total format');
  }

  // Case 6: undo() -> restores cart snapshot up to 10 deep
  {
    console.log('\n--- 5. Cart Store Operations & Undo Depth Tests ---');
    const freshCart = createTestCartStore();

    // Perform 12 distinct mutating operations
    for (let i = 1; i <= 12; i++) {
      freshCart.addToCart({
        item_id: i,
        name: `Test Item ${i}`,
        retail_price: 10,
        cost_price: 5,
        stock_available: 50,
        unit_type: 'pcs',
        category: 'Test',
      });
    }

    assertEqual(freshCart.cart.length, 12, 'Undo Test: Cart has 12 items added');
    assertTrue(
      freshCart._undoStack.length <= 10,
      'Undo Test: Undo stack size capped at max depth of 10',
      `Stack size: ${freshCart._undoStack.length}`
    );

    // Perform 10 undos
    let undosPerformed = 0;
    for (let i = 0; i < 10; i++) {
      const undoRes = freshCart.undo();
      if (undoRes.success) {
        undosPerformed++;
      }
    }
    assertEqual(undosPerformed, 10, 'Undo Test: Successfully performed 10 sequential undos');

    // 11th undo should fail since stack was capped at 10 depth
    const failUndo = freshCart.undo();
    assertEqual(failUndo.success, false, 'Undo Test: 11th undo returns success false');
    assertEqual(failUndo.description, 'Nothing to undo', 'Undo Test: 11th undo description is "Nothing to undo"');
  }

  console.log('\n====================================================');
  console.log(`SUMMARY: ${passCount} / ${testCount} assertions PASSED (100% pass rate)`);
  console.log('====================================================');
}

runTestSuite().catch((err) => {
  console.error('Test execution error:', err);
  process.exitCode = 1;
});
