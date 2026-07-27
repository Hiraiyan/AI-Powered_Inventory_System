import { useChatStore, PendingContext } from '../chatStore';
import { ParsedCommand, ResolvedItem } from '../../services/nlpConstants';

const mockCommand: ParsedCommand = {
  intent: 'ADD',
  quantity: 2,
  itemString: 'knorr',
};

const mockCandidates: ResolvedItem[] = [
  {
    item: {
      item_id: 1,
      name: 'Knorr Pork Cubes 6s',
      category: 'Food',
      supplier_id: null,
      unit_type: 'pcs',
      quantity: 50,
      min_stock_threshold: 5,
      cost_price: 20,
      retail_price: 30,
      last_restock_date: '2026-01-01',
    },
    confidence: 0.8,
  },
  {
    item: {
      item_id: 2,
      name: 'Knorr Beef Cubes 6s',
      category: 'Food',
      supplier_id: null,
      unit_type: 'pcs',
      quantity: 40,
      min_stock_threshold: 5,
      cost_price: 20,
      retail_price: 30,
      last_restock_date: '2026-01-01',
    },
    confidence: 0.78,
  },
];

export function runChatStoreTests(): boolean {
  console.log('--- Running chatStore tests ---');

  // Reset store
  const store = useChatStore.getState();
  store.clearMessages();
  store.setAiMode('basic_ai');
  store.setAiProcessing(false);
  store.clearPendingContext();

  // Test 1: Initial state
  if (useChatStore.getState().pendingContext !== null) {
    throw new Error('Initial pendingContext should be null');
  }
  if (useChatStore.getState().getPendingContext() !== null) {
    throw new Error('Initial getPendingContext() should return null');
  }

  // Test 2: setPendingContext
  const context: PendingContext = {
    type: 'DISAMBIGUATE',
    originalCommand: mockCommand,
    candidates: mockCandidates,
    timestamp: Date.now(),
  };
  store.setPendingContext(context);
  if (useChatStore.getState().pendingContext !== context) {
    throw new Error('setPendingContext did not set pendingContext state');
  }
  if (useChatStore.getState().getPendingContext() !== context) {
    throw new Error('getPendingContext did not return active pendingContext');
  }

  // Test 3: clearPendingContext
  store.clearPendingContext();
  if (useChatStore.getState().pendingContext !== null) {
    throw new Error('clearPendingContext did not set pendingContext to null');
  }
  if (useChatStore.getState().getPendingContext() !== null) {
    throw new Error('getPendingContext did not return null after clear');
  }

  // Test 4: Expiration (>60s)
  const expiredTimestamp = Date.now() - 60001;
  const expiredContext: PendingContext = {
    type: 'DISAMBIGUATE',
    originalCommand: mockCommand,
    candidates: mockCandidates,
    timestamp: expiredTimestamp,
  };
  store.setPendingContext(expiredContext);
  if (useChatStore.getState().pendingContext !== expiredContext) {
    throw new Error('expired context was not stored');
  }
  const expiredResult = useChatStore.getState().getPendingContext();
  if (expiredResult !== null) {
    throw new Error('getPendingContext should return null for context > 60s old');
  }
  if (useChatStore.getState().pendingContext !== null) {
    throw new Error('getPendingContext did not auto-clear state for expired context');
  }

  // Test 5: Fresh context (<=60s)
  const freshTimestamp = Date.now() - 30000;
  const freshContext: PendingContext = {
    type: 'DISAMBIGUATE',
    originalCommand: mockCommand,
    candidates: mockCandidates,
    timestamp: freshTimestamp,
  };
  store.setPendingContext(freshContext);
  const freshResult = useChatStore.getState().getPendingContext();
  if (freshResult !== freshContext) {
    throw new Error('getPendingContext should return fresh context within 60s');
  }

  // Test 6: Existing chatStore state and actions preserved
  store.setAiMode('llm');
  if (useChatStore.getState().aiMode !== 'llm') {
    throw new Error('setAiMode failed');
  }

  store.addMessage({ role: 'user', text: 'Hello' });
  if (useChatStore.getState().messages.length !== 1 || useChatStore.getState().messages[0].text !== 'Hello') {
    throw new Error('addMessage failed');
  }
  store.clearMessages();
  if (useChatStore.getState().messages.length !== 0) {
    throw new Error('clearMessages failed');
  }

  store.setAiProcessing(true);
  if (useChatStore.getState().isAiProcessing !== true) {
    throw new Error('setAiProcessing failed');
  }

  console.log('✅ PASS: All chatStore tests passed');
  return true;
}

// Execute tests if run directly
runChatStoreTests();
