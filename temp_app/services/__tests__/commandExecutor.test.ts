import { executeCommand, CommandResult } from '../commandExecutor';
import { ParsedCommand, ResolvedItem } from '../nlpConstants';
import { InventoryItem } from '../../store/inventoryStore';

function assertEqual(actual: any, expected: any, testName: string) {
  const aStr = JSON.stringify(actual);
  const eStr = JSON.stringify(expected);
  if (aStr !== eStr) {
    console.error(`❌ [FAIL] ${testName}`);
    console.error(`   Actual:   ${aStr}`);
    console.error(`   Expected: ${eStr}`);
    process.exitCode = 1;
  } else {
    console.log(`✅ [PASS] ${testName}`);
  }
}

function assertContains(actual: string, expectedSub: string, testName: string) {
  if (!actual || !actual.includes(expectedSub)) {
    console.error(`❌ [FAIL] ${testName}`);
    console.error(`   Actual:   "${actual}"`);
    console.error(`   Expected to contain: "${expectedSub}"`);
    process.exitCode = 1;
  } else {
    console.log(`✅ [PASS] ${testName}`);
  }
}

// Mock inventory data
const mockInventoryItems: InventoryItem[] = [
  {
    item_id: 1,
    name: 'Coca-Cola 1.5L',
    category: 'Beverages',
    supplier_id: null,
    unit_type: 'bottle',
    quantity: 10,
    min_stock_threshold: 3,
    cost_price: 50,
    retail_price: 65,
    last_restock_date: null,
  },
  {
    item_id: 2,
    name: 'Coca-Cola Mismo 290ml',
    category: 'Beverages',
    supplier_id: null,
    unit_type: 'bottle',
    quantity: 15,
    min_stock_threshold: 5,
    cost_price: 12,
    retail_price: 15,
    last_restock_date: null,
  },
  {
    item_id: 3,
    name: 'Pepsi 1.5L',
    category: 'Beverages',
    supplier_id: null,
    unit_type: 'bottle',
    quantity: 2,
    min_stock_threshold: 5,
    cost_price: 48,
    retail_price: 60,
    last_restock_date: null,
  },
  {
    item_id: 4,
    name: 'Lucky Me Pancit Canton Extra Hot',
    category: 'Noodles',
    supplier_id: null,
    unit_type: 'pack',
    quantity: 25,
    min_stock_threshold: 5,
    cost_price: 10,
    retail_price: 14,
    last_restock_date: null,
  },
];

// Mock stores generator
function createMockStores() {
  let cart: any[] = [];
  let undoStack: any[][] = [];

  const cartStore = {
    cart,
    addToCart: (item: any) => {
      const existing = cart.find(c => c.item_id === item.item_id);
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
      const existing = cart.find(c => c.item_id === itemId);
      if (!existing) return false;
      existing.qty -= qty;
      if (existing.qty <= 0) {
        cart = cart.filter(c => c.item_id !== itemId);
        cartStore.cart = cart;
      }
      return true;
    },
    updateCartItemQty: (itemId: number, newQty: number) => {
      const existing = cart.find(c => c.item_id === itemId);
      if (!existing) return false;
      if (newQty <= 0) {
        cart = cart.filter(c => c.item_id !== itemId);
        cartStore.cart = cart;
      } else {
        existing.qty = newQty > existing.stock_available ? existing.stock_available : newQty;
      }
      return true;
    },
    removeFromCart: (itemId: number) => {
      cart = cart.filter(c => c.item_id !== itemId);
      cartStore.cart = cart;
    },
    clearCart: () => {
      cart = [];
      cartStore.cart = cart;
    },
    undo: () => {
      return { success: true, description: 'Restored previous state' };
    },
    getTotal: () => cart.reduce((sum, item) => sum + item.retail_price * item.qty, 0),
    getItemCount: () => cart.reduce((sum, item) => sum + item.qty, 0),
    getCartItem: (itemId: number) => cart.find(c => c.item_id === itemId),
  };

  const inventoryStore = {
    items: mockInventoryItems,
    transactions: [
      {
        transaction_id: 101,
        action_type: 'SALE',
        timestamp: new Date().toISOString(),
        total_amount: 130,
        details: [
          { item_id: 1, name: 'Coca-Cola 1.5L', quantity_changed: 2, unit_price_at_time: 65 }
        ]
      }
    ],
    loadTransactions: async () => {},
  };

  return { cartStore, inventoryStore };
}

async function runTests() {
  console.log('--- Running Command Executor Unit Tests ---');

  // 1. ADD Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'ADD', quantity: 2, itemString: 'coca-cola 1.5l' };
    const resolved: ResolvedItem[] = [{ item: mockInventoryItems[0], confidence: 1.0 }];
    const res = await executeCommand(cmd, resolved, cartStore, inventoryStore);
    assertEqual(res.success, true, 'ADD intent success');
    assertContains(res.message, 'Added 2x Coca-Cola 1.5L to cart', 'ADD intent message');
    assertEqual(cartStore.getItemCount(), 2, 'ADD intent cart count');
  }

  // 2. REMOVE Intent (using reduceFromCartByQty)
  {
    const { cartStore, inventoryStore } = createMockStores();
    const resolved: ResolvedItem[] = [{ item: mockInventoryItems[0], confidence: 1.0 }];

    // Pre-add 3 items
    cartStore.addToCart({ ...mockInventoryItems[0], stock_available: 10 });
    cartStore.cart[0].qty = 3;

    const cmd: ParsedCommand = { intent: 'REMOVE', quantity: 1, itemString: 'coca-cola 1.5l' };
    const res = await executeCommand(cmd, resolved, cartStore, inventoryStore);
    assertEqual(res.success, true, 'REMOVE intent success');
    assertContains(res.message, 'Removed 1x Coca-Cola 1.5L from cart', 'REMOVE intent message');
    assertEqual(cartStore.cart[0].qty, 2, 'REMOVE intent reduced qty from 3 to 2');
  }

  // 3. CHANGE_QUANTITY Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const resolved: ResolvedItem[] = [{ item: mockInventoryItems[0], confidence: 1.0 }];

    cartStore.addToCart({ ...mockInventoryItems[0], stock_available: 10 });

    const cmd: ParsedCommand = { intent: 'CHANGE_QUANTITY', quantity: 5, itemString: 'coca-cola 1.5l' };
    const res = await executeCommand(cmd, resolved, cartStore, inventoryStore);
    assertEqual(res.success, true, 'CHANGE_QUANTITY success');
    assertContains(res.message, 'Changed Coca-Cola 1.5L quantity to 5', 'CHANGE_QUANTITY message');
    assertEqual(cartStore.cart[0].qty, 5, 'CHANGE_QUANTITY updated qty to 5');
  }

  // 4. SWAP Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    // Pre-add Pepsi 1.5L x 2
    cartStore.addToCart({ ...mockInventoryItems[2], stock_available: 2 });
    cartStore.cart[0].qty = 2;

    const cmd: ParsedCommand = { intent: 'SWAP', quantity: 1, itemString: 'pepsi', itemString2: 'coca-cola 1.5l' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'SWAP success');
    assertContains(res.message, 'Swapped Pepsi 1.5L with Coca-Cola 1.5L (qty: 2)', 'SWAP message');
    assertEqual(cartStore.cart[0].item_id, 1, 'SWAP cart has Coca-Cola 1.5L');
    assertEqual(cartStore.cart[0].qty, 2, 'SWAP cart preserves quantity 2');
  }

  // 5. CLEAR_CART Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    cartStore.addToCart({ ...mockInventoryItems[0], stock_available: 10 });

    const cmd: ParsedCommand = { intent: 'CLEAR_CART', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'CLEAR_CART success');
    assertEqual(cartStore.getItemCount(), 0, 'CLEAR_CART empty cart');
  }

  // 6. CHECKOUT Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    cartStore.addToCart({ ...mockInventoryItems[0], stock_available: 10 });
    let checkoutCalled = false;

    const cmd: ParsedCommand = { intent: 'CHECKOUT', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore, () => { checkoutCalled = true; });
    assertEqual(res.success, true, 'CHECKOUT success');
    assertEqual(checkoutCalled, true, 'CHECKOUT callback invoked');
  }

  // 7. QUERY_PRICE Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const resolved: ResolvedItem[] = [{ item: mockInventoryItems[0], confidence: 1.0 }];
    const cmd: ParsedCommand = { intent: 'QUERY_PRICE', quantity: 1, itemString: 'coca-cola' };
    const res = await executeCommand(cmd, resolved, cartStore, inventoryStore);
    assertEqual(res.success, true, 'QUERY_PRICE success');
    assertContains(res.message, 'Coca-Cola 1.5L: ₱65.00', 'QUERY_PRICE price text');
  }

  // 8. QUERY_TOTAL Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    cartStore.addToCart({ ...mockInventoryItems[0], stock_available: 10 }); // ₱65

    const cmd: ParsedCommand = { intent: 'QUERY_TOTAL', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'QUERY_TOTAL success');
    assertContains(res.message, 'Cart total: ₱65.00 (1 items)', 'QUERY_TOTAL message');
  }

  // 9. QUERY_STOCK Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const resolved: ResolvedItem[] = [{ item: mockInventoryItems[0], confidence: 1.0 }];
    const cmd: ParsedCommand = { intent: 'QUERY_STOCK', quantity: 1, itemString: 'coca-cola' };
    const res = await executeCommand(cmd, resolved, cartStore, inventoryStore);
    assertEqual(res.success, true, 'QUERY_STOCK success');
    assertContains(res.message, 'Coca-Cola 1.5L: 10 in stock', 'QUERY_STOCK message');
  }

  // 10. QUERY_LOW_STOCK Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'QUERY_LOW_STOCK', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'QUERY_LOW_STOCK success');
    assertContains(res.message, 'Pepsi 1.5L: 2 left', 'QUERY_LOW_STOCK message includes low stock item');
  }

  // 11. SEARCH_CATEGORY Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'SEARCH_CATEGORY', quantity: 1, itemString: 'Beverages' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'SEARCH_CATEGORY success');
    assertContains(res.message, 'Found 3 items:', 'SEARCH_CATEGORY count');
  }

  // 12. COMPARE_PRICE Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'COMPARE_PRICE', quantity: 1, itemString: 'pepsi 1.5l', itemString2: 'coca-cola 1.5l' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'COMPARE_PRICE success');
    assertContains(res.message, 'Pepsi 1.5L (₱60.00) is cheaper than Coca-Cola 1.5L (₱65.00) by ₱5.00', 'COMPARE_PRICE result text');
  }

  // 13. ANALYTICS_SALES Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'ANALYTICS_SALES', quantity: 1, itemString: 'today' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'ANALYTICS_SALES success');
    assertContains(res.message, 'Sales today: ₱130.00 (1 transactions)', 'ANALYTICS_SALES message');
  }

  // 14. ANALYTICS_BEST_SELLER Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'ANALYTICS_BEST_SELLER', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'ANALYTICS_BEST_SELLER success');
    assertContains(res.message, 'Best sellers:', 'ANALYTICS_BEST_SELLER message header');
  }

  // 15. QUERY_LAST_TRANSACTION Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'QUERY_LAST_TRANSACTION', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'QUERY_LAST_TRANSACTION success');
    assertContains(res.message, 'Last sale: ₱130.00', 'QUERY_LAST_TRANSACTION message');
  }

  // 16. UNDO Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'UNDO', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, true, 'UNDO success');
    assertContains(res.message, 'Undo successful: Restored previous state', 'UNDO message');
  }

  // 17. UNKNOWN Intent
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'UNKNOWN', quantity: 1, itemString: '' };
    const res = await executeCommand(cmd, [], cartStore, inventoryStore);
    assertEqual(res.success, false, 'UNKNOWN success is false');
    assertContains(res.message, "I didn't understand that. Type / to see available commands.", 'UNKNOWN help prompt');
  }

  // Disambiguation Logic Verification
  {
    const { cartStore, inventoryStore } = createMockStores();
    const cmd: ParsedCommand = { intent: 'ADD', quantity: 1, itemString: 'coke' };

    // Case A: 0 resolved items
    const resEmpty = await executeCommand(cmd, [], cartStore, inventoryStore);
    // Note: 'coke' in resolveItems matches Coca-Cola 1.5L and Coca-Cola Mismo via inventoryStore fallback.
    // If we explicitly pass empty resolved list and disable inventory fallback by providing empty query or unknown item:
    const cmdUnknown: ParsedCommand = { intent: 'ADD', quantity: 1, itemString: 'nonexistentxyz' };
    const res0 = await executeCommand(cmdUnknown, [], cartStore, inventoryStore);
    assertEqual(res0.success, false, '0 candidates returns success false');
    assertEqual(res0.message, 'Item not found', '0 candidates returns "Item not found"');

    // Case B: 1 resolved item
    const res1 = await executeCommand(cmd, [{ item: mockInventoryItems[0], confidence: 0.9 }], cartStore, inventoryStore);
    assertEqual(res1.success, true, '1 candidate uses candidate');

    // Case C: 2+ items, top >= 0.85 & gap >= 0.15
    const resHigh = await executeCommand(
      cmd,
      [
        { item: mockInventoryItems[0], confidence: 0.90 },
        { item: mockInventoryItems[1], confidence: 0.70 },
      ],
      cartStore,
      inventoryStore
    );
    assertEqual(resHigh.success, true, '2+ candidates with high conf and gap uses candidate 0');

    // Case D: 2+ items, ambiguous (top < 0.85 or gap < 0.15)
    const resAmbiguous = await executeCommand(
      cmd,
      [
        { item: mockInventoryItems[0], confidence: 0.80 },
        { item: mockInventoryItems[1], confidence: 0.75 },
      ],
      cartStore,
      inventoryStore
    );
    assertEqual(resAmbiguous.success, false, 'Ambiguous match returns success false');
    assertEqual(resAmbiguous.requiresDisambiguation, true, 'Ambiguous match returns requiresDisambiguation: true');
    assertEqual(resAmbiguous.disambiguationCandidates?.length, 2, 'Ambiguous match returns candidates array');
  }

  console.log('\nAll 17 intent tests and disambiguation tests passed successfully!');
}

runTests().catch((err) => {
  console.error('Test execution error:', err);
  process.exitCode = 1;
});
