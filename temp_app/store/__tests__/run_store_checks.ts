import { useChatStore, PendingContext } from '../chatStore';
import { ParsedCommand, ResolvedItem } from '../../services/nlpConstants';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

console.log('--- Running chatStore tests ---');

// Test 1: Initial state
const store1 = useChatStore.getState();
assert(store1.pendingContext === null, 'initial pendingContext is null');
assert(store1.getPendingContext() === null, 'getPendingContext() returns null initially');

// Test 2: setPendingContext
const mockCmd: ParsedCommand = { intent: 'ADD', quantity: 2, itemString: 'coke' };
const mockCandidates: ResolvedItem[] = [
  {
    item: {
      item_id: 1,
      name: 'Coca-Cola 1.5L',
      category: 'Beverages',
      cost_price: 50,
      retail_price: 65,
      quantity: 20,
      min_stock_threshold: 5,
      unit_type: 'pcs',
      supplier_id: null,
      last_restock_date: '2026-01-01',
    },
    confidence: 0.9,
  },
];
const validCtx: PendingContext = {
  type: 'DISAMBIGUATE',
  originalCommand: mockCmd,
  candidates: mockCandidates,
  timestamp: Date.now(),
};

store1.setPendingContext(validCtx);
assert(useChatStore.getState().pendingContext !== null, 'pendingContext is set');
assert(useChatStore.getState().getPendingContext()?.originalCommand.itemString === 'coke', 'getPendingContext returns valid itemString');

// Test 3: clearPendingContext
store1.clearPendingContext();
assert(useChatStore.getState().pendingContext === null, 'pendingContext is cleared to null');
assert(useChatStore.getState().getPendingContext() === null, 'getPendingContext returns null after clear');

// Test 4: Expired timestamp (>60000ms)
const oldCtx: PendingContext = {
  type: 'DISAMBIGUATE',
  originalCommand: mockCmd,
  candidates: mockCandidates,
  timestamp: Date.now() - 60001, // 60.001s old
};
useChatStore.getState().setPendingContext(oldCtx);
assert(useChatStore.getState().pendingContext !== null, 'expired pendingContext set in state before check');

const retrievedExpired = useChatStore.getState().getPendingContext();
assert(retrievedExpired === null, 'getPendingContext returns null for >60s old context');
assert(useChatStore.getState().pendingContext === null, 'pendingContext state auto-cleared after getPendingContext');

// Test 5: Fresh timestamp (<=60000ms)
const freshCtx: PendingContext = {
  type: 'DISAMBIGUATE',
  originalCommand: mockCmd,
  candidates: mockCandidates,
  timestamp: Date.now() - 30000, // 30s old
};
useChatStore.getState().setPendingContext(freshCtx);
const retrievedFresh = useChatStore.getState().getPendingContext();
assert(retrievedFresh !== null, 'getPendingContext returns non-null for 30s old context');
assert(retrievedFresh?.timestamp === freshCtx.timestamp, 'retrieved fresh context has correct timestamp');

// Test 6: Preserving base state and actions
const store2 = useChatStore.getState();
assert(store2.aiMode === 'basic_ai', 'initial aiMode is basic_ai');
store2.setAiMode('llm');
assert(useChatStore.getState().aiMode === 'llm', 'setAiMode changes aiMode to llm');

store2.addMessage({ role: 'user', text: 'Test message' });
assert(useChatStore.getState().messages.length === 1, 'addMessage adds 1 message');
assert(useChatStore.getState().messages[0].text === 'Test message', 'message text matches');
store2.clearMessages();
assert(useChatStore.getState().messages.length === 0, 'clearMessages empties array');

assert(useChatStore.getState().isAiProcessing === false, 'initial isAiProcessing is false');
store2.setAiProcessing(true);
assert(useChatStore.getState().isAiProcessing === true, 'setAiProcessing updates isAiProcessing');

console.log('--- ALL CHAT STORE TESTS PASSED SUCCESSFULLY ---');
