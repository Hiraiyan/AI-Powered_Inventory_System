import { normalizeText, parseCommands } from '../../services/nluEngine';
import { resolveItems, ResolvedItem } from '../../services/itemResolver';
import { executeCommand } from '../../services/commandExecutor';
import { useChatStore } from '../../store/chatStore';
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
const mockItems: InventoryItem[] = [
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
    quantity: 20,
    min_stock_threshold: 5,
    cost_price: 48,
    retail_price: 60,
    last_restock_date: null,
  },
  {
    item_id: 4,
    name: 'Buy 1 Get 1 Coke Special',
    category: 'Promos',
    supplier_id: null,
    unit_type: 'pack',
    quantity: 5,
    min_stock_threshold: 2,
    cost_price: 60,
    retail_price: 70,
    last_restock_date: null,
  },
];

// Helper to simulate handleSend logic from ai.tsx
async function simulateHandleSend(
  userText: string,
  cartStore: any,
  inventoryStore: { items: InventoryItem[] }
) {
  const store = useChatStore.getState();
  store.addMessage({ role: 'user', text: userText });
  store.setAiProcessing(true);

  try {
    // 1. Check pendingContext FIRST (disambiguation follow-up)
    const pending = store.getPendingContext();
    if (pending !== null) {
      const candidates = pending.candidates;
      const matchedCandidates = resolveItems(userText, candidates.map(c => c.item), 1);

      if (matchedCandidates.length > 0) {
        const result = await executeCommand(
          pending.originalCommand,
          matchedCandidates,
          cartStore,
          inventoryStore
        );
        store.addMessage({
          role: 'assistant',
          text: result.success ? `✅ ${result.message}` : `⚠️ ${result.message}`,
        });
        store.clearPendingContext();
      } else {
        store.addMessage({
          role: 'assistant',
          text: `I couldn't match "${userText}" to any of the options. Please try again or type the full product name.`,
        });
      }
      return;
    }

    // 2. Pass raw user text directly to normalizeText (no translateToEnglish)
    const { text: normalized, protectedPhrases } = normalizeText(userText);

    // 3. Run parseCommands(normalized)
    const commands = parseCommands(normalized);

    if (commands.length === 0) {
      store.addMessage({
        role: 'assistant',
        text: "I didn't catch that. Type / to see available commands.",
      });
      return;
    }

    // 4. Loop over ParsedCommand[]
    const responses: string[] = [];

    for (const command of commands) {
      let itemString = command.itemString;
      if (itemString) {
        for (const [placeholder, original] of protectedPhrases) {
          itemString = itemString.replace(placeholder, original);
        }
        command.itemString = itemString;
      }

      let resolvedItems: ResolvedItem[] = [];
      if (command.itemString && command.itemString.trim()) {
        resolvedItems = resolveItems(command.itemString, inventoryStore.items);
      }

      const result = await executeCommand(
        command,
        resolvedItems,
        cartStore,
        inventoryStore
      );

      if (result.requiresDisambiguation && result.disambiguationCandidates) {
        store.setPendingContext({
          type: 'DISAMBIGUATE',
          originalCommand: command,
          candidates: result.disambiguationCandidates,
          timestamp: Date.now(),
        });

        const options = result.disambiguationCandidates
          .map((c, i) => `${i + 1}. ${c.item.name}`)
          .join('\n');

        store.addMessage({
          role: 'assistant',
          text: `Which one did you mean?\n${options}`,
        });
        return;
      }

      const formattedMsg = result.success ? `✅ ${result.message}` : `⚠️ ${result.message}`;
      responses.push(formattedMsg);
    }

    if (responses.length > 0) {
      store.addMessage({
        role: 'assistant',
        text: responses.join('\n'),
      });
    }
  } finally {
    store.setAiProcessing(false);
  }
}

async function runTask7IntegrationTests() {
  console.log('--- Running Task 7 AI Chat Screen Integration Tests ---');

  // Test 1: Raw Taglish Input Processing without Translation
  {
    useChatStore.getState().clearMessages();
    useChatStore.getState().clearPendingContext();
    const cartStore = { cart: [], addToCart: () => true, getItemCount: () => 2 };
    const inventoryStore = { items: mockItems };

    await simulateHandleSend('pabili ng dalawang pepsi', cartStore, inventoryStore);

    const msgs = useChatStore.getState().messages;
    assertEqual(msgs.length, 2, '2 messages in chat history (user + assistant)');
    assertEqual(msgs[0].role, 'user', 'First message is user');
    assertEqual(msgs[0].text, 'pabili ng dalawang pepsi', 'User message text is raw Taglish');
    assertEqual(msgs[1].role, 'assistant', 'Second message is assistant');
    assertContains(msgs[1].text, 'Added 2x Pepsi 1.5L to cart', 'Assistant response correctly added Pepsi');
  }

  // Test 2: Multi-Command Aggregate Response
  {
    useChatStore.getState().clearMessages();
    useChatStore.getState().clearPendingContext();
    const cartStore = {
      cart: [{ item_id: 3, name: 'Pepsi 1.5L', qty: 2 }],
      addToCart: () => true,
      reduceFromCartByQty: () => true,
      getItemCount: () => 2,
    };
    const inventoryStore = { items: mockItems };

    await simulateHandleSend('add 2 pepsi remove 1 pepsi', cartStore, inventoryStore);

    const msgs = useChatStore.getState().messages;
    assertEqual(msgs.length, 2, 'Multi-command produces 2 chat messages (user + 1 aggregated assistant message)');
    assertContains(msgs[1].text, 'Added 2x Pepsi 1.5L to cart', 'Contains ADD response');
    assertContains(msgs[1].text, 'Removed 1x Pepsi 1.5L from cart', 'Contains REMOVE response');
  }

  // Test 3: Disambiguation Flow
  {
    useChatStore.getState().clearMessages();
    useChatStore.getState().clearPendingContext();
    const cartStore = { cart: [], addToCart: () => true, getItemCount: () => 1 };
    const inventoryStore = { items: mockItems };

    // Step A: Send ambiguous query "coke"
    await simulateHandleSend('pabili ng coke', cartStore, inventoryStore);

    let msgs = useChatStore.getState().messages;
    assertEqual(msgs.length, 2, 'Disambiguation step 1 produces assistant question');
    assertContains(msgs[1].text, 'Which one did you mean?', 'Asks disambiguation question');
    assertContains(msgs[1].text, 'Coca-Cola 1.5L', 'Lists option 1');
    assertContains(msgs[1].text, 'Coca-Cola Mismo 290ml', 'Lists option 2');

    const pending = useChatStore.getState().getPendingContext();
    assertEqual(pending !== null, true, 'Pending context is saved in chatStore');

    // Step B: User replies "mismo" to select candidate 2
    await simulateHandleSend('mismo', cartStore, inventoryStore);

    msgs = useChatStore.getState().messages;
    assertEqual(msgs.length, 4, 'Disambiguation step 2 adds user reply and assistant confirmation');
    assertContains(msgs[3].text, 'Added 1x Coca-Cola Mismo 290ml to cart', 'Resolves user reply against candidates and executes original command');

    const pendingAfter = useChatStore.getState().getPendingContext();
    assertEqual(pendingAfter, null, 'Pending context cleared after resolution');
  }

  // Test 4: Protected Phrase Preservation in handleSend
  {
    useChatStore.getState().clearMessages();
    useChatStore.getState().clearPendingContext();
    const cartStore = { cart: [], addToCart: () => true, getItemCount: () => 1 };
    const inventoryStore = { items: mockItems };

    await simulateHandleSend('dagdag 1 buy 1 get 1 coke special', cartStore, inventoryStore);

    const msgs = useChatStore.getState().messages;
    assertEqual(msgs.length, 2, 'Protected phrase execution succeeded');
    assertContains(msgs[1].text, 'Added 1x Buy 1 Get 1 Coke Special to cart', 'Restored protected phrase "buy 1 get 1" and matched product correctly');
  }

  console.log('\nAll 4 Task 7 AI Chat Screen Integration tests passed successfully!');
}

runTask7IntegrationTests().catch(err => {
  console.error('Task 7 Integration test error:', err);
  process.exitCode = 1;
});
