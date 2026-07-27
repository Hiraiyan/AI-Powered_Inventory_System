import assert from 'assert';
import { useCartStore } from '../cartStore';

function resetStore() {
  useCartStore.setState({
    cart: [],
    _undoStack: [],
    isProcessing: false,
  });
}

const mockItem1 = {
  item_id: 101,
  name: 'Coca-Cola 1.5L',
  retail_price: 65,
  cost_price: 50,
  stock_available: 10,
  unit_type: 'bottle',
  category: 'Beverages',
};

const mockItem2 = {
  item_id: 102,
  name: 'Pepsi 1.5L',
  retail_price: 60,
  cost_price: 45,
  stock_available: 5,
  unit_type: 'bottle',
  category: 'Beverages',
};

export function runCartStoreTests() {
  console.log('Running cartStore unit tests...');

  // Test 1: reduceFromCartByQty reduces quantity
  resetStore();
  useCartStore.getState().addToCart(mockItem1);
  useCartStore.getState().updateCartItemQty(101, 5);
  let ok = useCartStore.getState().reduceFromCartByQty(101, 2);
  assert.strictEqual(ok, true);
  assert.strictEqual(useCartStore.getState().getCartItem(101)?.qty, 3);

  // Test 2: reduceFromCartByQty removes item when newQty <= 0
  ok = useCartStore.getState().reduceFromCartByQty(101, 3);
  assert.strictEqual(ok, true);
  assert.strictEqual(useCartStore.getState().getCartItem(101), undefined);

  // Test 3: reduceFromCartByQty returns false for non-existent item
  ok = useCartStore.getState().reduceFromCartByQty(999, 1);
  assert.strictEqual(ok, false);

  // Test 4: updateCartItemQty sets exact quantity
  resetStore();
  useCartStore.getState().addToCart(mockItem1);
  ok = useCartStore.getState().updateCartItemQty(101, 4);
  assert.strictEqual(ok, true);
  assert.strictEqual(useCartStore.getState().getCartItem(101)?.qty, 4);

  // Test 5: updateCartItemQty removes item when newQty <= 0
  ok = useCartStore.getState().updateCartItemQty(101, 0);
  assert.strictEqual(ok, true);
  assert.strictEqual(useCartStore.getState().getCartItem(101), undefined);

  // Test 6: updateCartItemQty caps at available stock
  resetStore();
  useCartStore.getState().addToCart(mockItem1); // stock_available = 10
  ok = useCartStore.getState().updateCartItemQty(101, 20);
  assert.strictEqual(ok, true);
  assert.strictEqual(useCartStore.getState().getCartItem(101)?.qty, 10);

  // Test 7: updateCartItemQty returns false for missing item
  ok = useCartStore.getState().updateCartItemQty(999, 5);
  assert.strictEqual(ok, false);

  // Test 8: undo restores cart state from top of stack
  resetStore();
  useCartStore.getState().addToCart(mockItem1);
  useCartStore.getState().addToCart(mockItem2);
  assert.strictEqual(useCartStore.getState().cart.length, 2);
  let undoRes = useCartStore.getState().undo();
  assert.strictEqual(undoRes.success, true);
  assert.strictEqual(useCartStore.getState().cart.length, 1);
  assert.strictEqual(useCartStore.getState().cart[0].item_id, 101);

  // Test 9: undo on empty stack
  resetStore();
  undoRes = useCartStore.getState().undo();
  assert.strictEqual(undoRes.success, false);
  assert.strictEqual(undoRes.description, 'Nothing to undo');

  // Test 10: undoStack max depth 10
  resetStore();
  useCartStore.getState().addToCart(mockItem1);
  for (let i = 0; i < 15; i++) {
    useCartStore.getState().updateCartItemQty(101, (i % 5) + 1);
  }
  assert.strictEqual(useCartStore.getState()._undoStack.length, 10);

  // Test 11: all mutating actions push to undo stack
  resetStore();
  useCartStore.getState().addToCart(mockItem1);
  assert.strictEqual(useCartStore.getState()._undoStack.length, 1);
  useCartStore.getState().updateCartItemQty(101, 5);
  assert.strictEqual(useCartStore.getState()._undoStack.length, 2);
  useCartStore.getState().reduceFromCartByQty(101, 2);
  assert.strictEqual(useCartStore.getState()._undoStack.length, 3);
  useCartStore.getState().reduceFromCart(101);
  assert.strictEqual(useCartStore.getState()._undoStack.length, 4);
  useCartStore.getState().removeFromCart(101);
  assert.strictEqual(useCartStore.getState()._undoStack.length, 5);
  useCartStore.getState().clearCart();
  assert.strictEqual(useCartStore.getState()._undoStack.length, 6);

  // Test 12: getTotal and getItemCount
  resetStore();
  useCartStore.getState().addToCart(mockItem1); // 65 * 1
  useCartStore.getState().addToCart(mockItem2); // 60 * 1
  useCartStore.getState().updateCartItemQty(101, 2); // 65 * 2 = 130
  assert.strictEqual(useCartStore.getState().getItemCount(), 3);
  assert.strictEqual(useCartStore.getState().getTotal(), 190);

  console.log('All cartStore unit tests passed successfully!');
}

runCartStoreTests();
