import { tokenize, scoreMatch, resolveItems, resolveItem } from '../itemResolver';
import { InventoryItem } from '../../store/inventoryStore';

const dummyItems: InventoryItem[] = [
  {
    item_id: 1,
    name: 'Coca-Cola 1.5L',
    category: 'Beverages',
    supplier_id: null,
    unit_type: 'bottle',
    quantity: 10,
    min_stock_threshold: 2,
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
    quantity: 8,
    min_stock_threshold: 2,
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
  {
    item_id: 5,
    name: 'Nescafe Original 3-in-1',
    category: 'Coffee',
    supplier_id: null,
    unit_type: 'sachet',
    quantity: 50,
    min_stock_threshold: 10,
    cost_price: 6,
    retail_price: 8,
    last_restock_date: null,
  },
];

function assertEqual(actual: any, expected: any, testName: string) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) {
    console.log(`✅ [PASS] ${testName}`);
  } else {
    console.error(`❌ [FAIL] ${testName}`);
    console.error(`   Actual:`, actual);
    console.error(`   Expected:`, expected);
    process.exitCode = 1;
  }
}

console.log('--- Running Item Resolver Unit Tests ---');

// Test 1: Tokenizer
assertEqual(tokenize("Nescafe Original 3-in-1!"), ['nescafe', 'original', '3', 'in', '1'], 'Tokenizer removes non-alphanumeric & splits hyphens/spaces');

// Test 2: Priority 1 - Exact Match (1.0)
assertEqual(scoreMatch("coca", "coca"), 1.0, 'Priority 1: Exact match gives 1.0');

// Test 3: Priority 2 - Prefix Match (0.85)
assertEqual(scoreMatch("nes", "nescafe"), 0.85, 'Priority 2: Prefix match (len >= 3) gives 0.85');

// Test 4: Priority 3 - Substring Match non-prefix (0.75)
assertEqual(scoreMatch("rig", "nescafe original"), 0.75, 'Priority 3: Substring non-prefix match (len >= 3) gives 0.75');

// Test 5: Priority 4 - Token Levenshtein distance
const levScore = scoreMatch("pepso", "pepsi");
assertEqual(Math.abs(levScore - 0.64) < 0.001, true, 'Priority 4: Token Levenshtein sim (1 - 1/5)*0.8 = 0.64');

// Test 6: Multi-token query averaging best token scores
assertEqual(scoreMatch("coca cola", "Coca-Cola 1.5L"), 1.0, 'Multi-token averaging: exact matches for both tokens gives 1.0');

// Test 7: Threshold Filtering (< 0.45 filtered out)
assertEqual(resolveItems("xyz", dummyItems).length, 0, 'Items under 0.45 confidence threshold are filtered out');

// Test 8: Sorting descending by confidence & maxResults slicing
const results = resolveItems("coca", dummyItems, 1);
assertEqual(results.length, 1, 'maxResults slicing respects limit of 1');
assertEqual(results[0].item.item_id, 1, 'Top confidence match is returned first');

// Test 9: Legacy resolveItem function
const legacyRes = resolveItem("coca-cola", dummyItems);
assertEqual(legacyRes?.item.item_id, 1, 'resolveItem wrapper returns top match correctly');

console.log('\nAll unit tests finished!');
