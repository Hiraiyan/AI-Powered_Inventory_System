import { normalizeText, parseCommands } from '../nluEngine';

function assertEqual(actual: any, expected: any, message: string) {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    console.error(`FAIL: ${message}`);
    console.error(`  Expected: ${expectedJson}`);
    console.error(`  Actual:   ${actualJson}`);
    process.exit(1);
  } else {
    console.log(`PASS: ${message}`);
  }
}

console.log('--- Testing normalizeText ---');

// Case 1: Empty input
const norm1 = normalizeText('');
assertEqual(norm1.text, '', 'Empty input normalizes to empty string');
assertEqual(norm1.protectedPhrases.size, 0, 'Empty input has no protected phrases');

// Case 2: Lowercase & trim
const norm2 = normalizeText('  COKE  ');
assertEqual(norm2.text, 'coca-cola', 'Lowercase & trim & FMCG synonym');

// Case 3: Protected phrases
const norm3 = normalizeText('add 1 buy 1 get 1');
assertEqual(norm3.text, 'add 1 __PROT_0__', 'Protected phrase replaced with placeholder');
assertEqual(norm3.protectedPhrases.get('__PROT_0__'), 'buy 1 get 1', 'Protected phrase stored in Map');

// Case 4: Filler words removal (exact match vs sub-word)
const norm4 = normalizeText('pabili ng palaman po');
assertEqual(norm4.text, 'pabili palaman', 'Filler words removed while sub-words preserved');

// Case 5: Number words conversion
const norm5 = normalizeText('dalawang coke');
assertEqual(norm5.text, '2 coca-cola', 'Tagalog number dalawang converted to 2');

const norm5b = normalizeText('apat na pepsi');
assertEqual(norm5b.text, '4 pepsi', 'Tagalog number apat na converted to 4');

// Case 6: FMCG Synonyms
const norm6 = normalizeText('pancit canton');
assertEqual(norm6.text, 'pancit canton', 'FMCG synonym pancit canton preserved without double replacement');

const norm6b = normalizeText('canton');
assertEqual(norm6b.text, 'pancit canton', 'FMCG synonym canton expanded to pancit canton');

const norm6c = normalizeText('toyo');
assertEqual(norm6c.text, 'soy sauce', 'Tagalog synonym toyo converted to soy sauce');

console.log('\n--- Testing parseCommands ---');

// Edge Case 1: "" -> []
assertEqual(parseCommands(''), [], 'Empty string returns empty array');

// Edge Case 2: "coke" -> ADD 1 coca-cola
const normCoke = normalizeText('coke');
assertEqual(parseCommands(normCoke.text), [
  { intent: 'ADD', quantity: 1, itemString: 'coca-cola' }
], '"coke" parses to ADD 1 coca-cola');

// Edge Case 3: "2 coke" -> ADD 2 coca-cola
const norm2Coke = normalizeText('2 coke');
assertEqual(parseCommands(norm2Coke.text), [
  { intent: 'ADD', quantity: 2, itemString: 'coca-cola' }
], '"2 coke" parses to ADD 2 coca-cola');

// Edge Case 4: "add 2 coke remove 1 pepsi" -> 2 commands
const normMulti = normalizeText('add 2 coke remove 1 pepsi');
assertEqual(parseCommands(normMulti.text), [
  { intent: 'ADD', quantity: 2, itemString: 'coca-cola' },
  { intent: 'REMOVE', quantity: 1, itemString: 'pepsi' }
], '"add 2 coke remove 1 pepsi" parses to 2 commands');

// Edge Case 5: "checkout" -> CHECKOUT
const normCheckout = normalizeText('checkout');
assertEqual(parseCommands(normCheckout.text), [
  { intent: 'CHECKOUT', quantity: 1, itemString: '' }
], '"checkout" parses to CHECKOUT command with empty itemString');

// Edge Case 6: "swap pepsi to coke" -> SWAP 1 pepsi item2: coca-cola
const normSwap = normalizeText('swap pepsi to coke');
assertEqual(parseCommands(normSwap.text), [
  { intent: 'SWAP', quantity: 1, itemString: 'pepsi', itemString2: 'coca-cola' }
], '"swap pepsi to coke" parses to SWAP command with itemString2');

// Edge Case 7: "magkano coca-cola" -> QUERY_PRICE
const normPrice = normalizeText('magkano coca-cola');
assertEqual(parseCommands(normPrice.text), [
  { intent: 'QUERY_PRICE', quantity: 1, itemString: 'coca-cola' }
], '"magkano coca-cola" parses to QUERY_PRICE command');

// Edge Case 8: "add 1 __PROT_0__" -> ADD 1 __PROT_0__
const normProt = normalizeText('add 1 buy 1 get 1');
assertEqual(parseCommands(normProt.text), [
  { intent: 'ADD', quantity: 1, itemString: '__PROT_0__' }
], '"add 1 buy 1 get 1" parses to ADD 1 __PROT_0__');

// Edge Case 9: "compare pepsi or coke" -> COMPARE_PRICE
const normCompare = normalizeText('compare pepsi or coke');
assertEqual(parseCommands(normCompare.text), [
  { intent: 'COMPARE_PRICE', quantity: 1, itemString: 'pepsi', itemString2: 'coca-cola' }
], '"compare pepsi or coke" parses to COMPARE_PRICE command');

// Edge Case 10: "undo" -> UNDO
const normUndo = normalizeText('undo');
assertEqual(parseCommands(normUndo.text), [
  { intent: 'UNDO', quantity: 1, itemString: '' }
], '"undo" parses to UNDO command');

// Additional Edge Case 11: "2 coke 1 pepsi" -> 2 implicit ADD commands
const normImplicitMulti = normalizeText('2 coke 1 pepsi');
assertEqual(parseCommands(normImplicitMulti.text), [
  { intent: 'ADD', quantity: 2, itemString: 'coca-cola' },
  { intent: 'ADD', quantity: 1, itemString: 'pepsi' }
], '"2 coke 1 pepsi" parses to 2 implicit ADD commands');

// Additional Edge Case 12: "magkano lahat" vs "magkano coke"
const normTotal = normalizeText('magkano lahat');
assertEqual(parseCommands(normTotal.text), [
  { intent: 'QUERY_TOTAL', quantity: 1, itemString: '' }
], '"magkano lahat" parses to QUERY_TOTAL');

// Additional Edge Case 13: "gawing 5 coke" -> CHANGE_QUANTITY
const normChangeQty = normalizeText('gawing 5 coke');
assertEqual(parseCommands(normChangeQty.text), [
  { intent: 'CHANGE_QUANTITY', quantity: 5, itemString: 'coca-cola' }
], '"gawing 5 coke" parses to CHANGE_QUANTITY 5 coca-cola');

// Additional Edge Case 14: "benta ngayon" -> ANALYTICS_SALES
const normSales = normalizeText('benta ngayon');
assertEqual(parseCommands(normSales.text), [
  { intent: 'ANALYTICS_SALES', quantity: 1, itemString: '' }
], '"benta ngayon" parses to ANALYTICS_SALES');

// Additional Edge Case 15: "clear cart" -> CLEAR_CART
const normClear = normalizeText('clear cart');
assertEqual(parseCommands(normClear.text), [
  { intent: 'CLEAR_CART', quantity: 1, itemString: '' }
], '"clear cart" parses to CLEAR_CART');

console.log('\nAll 20 tests passed successfully!');
