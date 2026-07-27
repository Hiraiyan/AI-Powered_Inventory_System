import type { InventoryItem, Transaction } from '../store/inventoryStore';
import { ParsedCommand, Intent, ResolvedItem } from './nlpConstants';
import { resolveItems, scoreMatch } from './itemResolver';

export interface CommandResult {
  success: boolean;
  message: string;
  data?: any;
  requiresDisambiguation?: boolean;
  disambiguationCandidates?: ResolvedItem[];
  originalCommand?: ParsedCommand;
}

export type ExecutionResult = CommandResult;

function resolveCandidate(
  command: ParsedCommand,
  providedResolvedItems: ResolvedItem[],
  inventoryStore: any,
  itemQueryOverride?: string
): { item?: InventoryItem; disambiguationResult?: CommandResult } {
  const query = itemQueryOverride !== undefined ? itemQueryOverride : command.itemString;

  let candidates: ResolvedItem[] = [];
  if (itemQueryOverride === undefined && Array.isArray(providedResolvedItems) && providedResolvedItems.length > 0) {
    candidates = providedResolvedItems;
  } else if (query && query.trim() && inventoryStore && Array.isArray(inventoryStore.items)) {
    candidates = resolveItems(query, inventoryStore.items);
  }

  if (!candidates || candidates.length === 0) {
    return {
      disambiguationResult: {
        success: false,
        message: 'Item not found',
      },
    };
  }

  if (candidates.length === 1) {
    return { item: candidates[0].item };
  }

  // candidates.length >= 2
  const top = candidates[0];
  const second = candidates[1];

  if (top.confidence >= 0.85 && (top.confidence - second.confidence) >= 0.15) {
    return { item: top.item };
  }

  return {
    disambiguationResult: {
      success: false,
      message: 'Disambiguation required',
      requiresDisambiguation: true,
      disambiguationCandidates: candidates.slice(0, 5),
      originalCommand: command,
    },
  };
}

export async function executeCommand(
  commandOrIntent: ParsedCommand | Intent,
  resolvedItemsOrEntities: ResolvedItem[] | any = [],
  cartStoreParam?: any,
  inventoryStoreParam?: any,
  onCheckoutIntent?: () => void
): Promise<CommandResult> {
  let command: ParsedCommand;

  // Handle legacy signature where first arg is intent string or second arg is entities array
  if (typeof commandOrIntent === 'string') {
    const legacyEntities = Array.isArray(resolvedItemsOrEntities) ? resolvedItemsOrEntities : [];
    const firstEntity = legacyEntities[0];
    const resolvedItemObj = firstEntity?.resolvedItem || firstEntity;
    const resolvedList: ResolvedItem[] = resolvedItemObj?.item
      ? [resolvedItemObj]
      : resolvedItemObj
      ? [{ item: resolvedItemObj, confidence: 1.0 }]
      : [];

    command = {
      intent: commandOrIntent as Intent,
      quantity: firstEntity?.quantity || 1,
      itemString: resolvedItemObj?.item?.name || resolvedItemObj?.name || '',
    };
    resolvedItemsOrEntities = resolvedList;
  } else {
    command = commandOrIntent;
  }

  let cartStore = cartStoreParam;
  if (!cartStore) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { useCartStore } = require('../store/cartStore');
      cartStore = useCartStore.getState();
    } catch (e) {
      // fallback mock or empty
      cartStore = { cart: [], addToCart: () => false };
    }
  }

  let inventoryStore = inventoryStoreParam;
  if (!inventoryStore) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { useInventoryStore } = require('../store/inventoryStore');
      inventoryStore = useInventoryStore.getState();
    } catch (e) {
      inventoryStore = { items: [], transactions: [] };
    }
  }

  const resolvedItems: ResolvedItem[] = Array.isArray(resolvedItemsOrEntities) ? resolvedItemsOrEntities : [];

  switch (command.intent) {
    case 'ADD': {
      const res = resolveCandidate(command, resolvedItems, inventoryStore);
      if (res.disambiguationResult) return res.disambiguationResult;
      const item = res.item!;

      const qty = Math.max(1, command.quantity || 1);
      let addedCount = 0;

      for (let i = 0; i < qty; i++) {
        const success = cartStore.addToCart({
          item_id: item.item_id,
          name: item.name,
          retail_price: item.retail_price,
          cost_price: item.cost_price,
          stock_available: item.quantity,
          unit_type: item.unit_type,
          category: item.category,
        });
        if (success) {
          addedCount++;
        } else {
          break;
        }
      }

      if (addedCount === qty) {
        return {
          success: true,
          message: `Added ${qty}x ${item.name} to cart`,
          data: { item, addedQty: qty },
        };
      } else if (addedCount > 0) {
        return {
          success: true,
          message: `Only ${addedCount} ${item.name} in stock, added ${addedCount}`,
          data: { item, addedQty: addedCount },
        };
      } else {
        return {
          success: false,
          message: `Out of stock: ${item.name}`,
          data: { item, addedQty: 0 },
        };
      }
    }

    case 'REMOVE': {
      const res = resolveCandidate(command, resolvedItems, inventoryStore);
      if (res.disambiguationResult) return res.disambiguationResult;
      const item = res.item!;

      const qty = Math.max(1, command.quantity || 1);
      const reduced = cartStore.reduceFromCartByQty(item.item_id, qty);

      if (!reduced) {
        return {
          success: false,
          message: `(${item.name} is not in the cart)`,
        };
      }

      return {
        success: true,
        message: `Removed ${qty}x ${item.name} from cart`,
        data: { item, removedQty: qty },
      };
    }

    case 'CHANGE_QUANTITY': {
      const res = resolveCandidate(command, resolvedItems, inventoryStore);
      if (res.disambiguationResult) return res.disambiguationResult;
      const item = res.item!;

      const cartItem = cartStore.getCartItem
        ? cartStore.getCartItem(item.item_id)
        : (cartStore.cart || []).find((c: any) => c.item_id === item.item_id);

      if (!cartItem) {
        return {
          success: false,
          message: `(${item.name} is not in the cart)`,
        };
      }

      const newQty = command.quantity;
      if (newQty > cartItem.stock_available) {
        cartStore.updateCartItemQty(item.item_id, newQty);
        return {
          success: true,
          message: `Set ${item.name} to ${cartItem.stock_available} (max stock)`,
          data: { item, newQty: cartItem.stock_available },
        };
      }

      cartStore.updateCartItemQty(item.item_id, newQty);
      return {
        success: true,
        message: `Changed ${item.name} quantity to ${newQty}`,
        data: { item, newQty },
      };
    }

    case 'SWAP': {
      // Resolve item 1 to remove
      const res1 = resolveCandidate(command, resolvedItems, inventoryStore, command.itemString);
      if (res1.disambiguationResult) return res1.disambiguationResult;
      const item1 = res1.item!;

      // Resolve item 2 to add
      const res2 = resolveCandidate(command, [], inventoryStore, command.itemString2);
      if (res2.disambiguationResult) return res2.disambiguationResult;
      const item2 = res2.item!;

      const cartItem1 = cartStore.getCartItem
        ? cartStore.getCartItem(item1.item_id)
        : (cartStore.cart || []).find((c: any) => c.item_id === item1.item_id);

      if (!cartItem1) {
        return {
          success: false,
          message: `(${item1.name} is not in the cart)`,
        };
      }

      const qty1 = cartItem1.qty;
      cartStore.removeFromCart(item1.item_id);

      let added2 = 0;
      for (let i = 0; i < qty1; i++) {
        const ok = cartStore.addToCart({
          item_id: item2.item_id,
          name: item2.name,
          retail_price: item2.retail_price,
          cost_price: item2.cost_price,
          stock_available: item2.quantity,
          unit_type: item2.unit_type,
          category: item2.category,
        });
        if (ok) added2++;
      }

      return {
        success: true,
        message: `Swapped ${item1.name} with ${item2.name} (qty: ${qty1})`,
        data: { item1, item2, qty: qty1, addedQty: added2 },
      };
    }

    case 'CLEAR_CART': {
      const count = cartStore.getItemCount ? cartStore.getItemCount() : (cartStore.cart || []).length;
      if (count === 0) {
        return {
          success: true,
          message: 'Cart is already empty',
        };
      }

      cartStore.clearCart();
      return {
        success: true,
        message: 'Cart cleared',
      };
    }

    case 'CHECKOUT': {
      const count = cartStore.getItemCount ? cartStore.getItemCount() : (cartStore.cart || []).length;
      if (count === 0) {
        return {
          success: false,
          message: 'Cart is empty, nothing to checkout',
        };
      }

      if (typeof onCheckoutIntent === 'function') {
        onCheckoutIntent();
      }

      return {
        success: true,
        message: 'Processing checkout...',
      };
    }

    case 'QUERY_PRICE': {
      const res = resolveCandidate(command, resolvedItems, inventoryStore);
      if (res.disambiguationResult) return res.disambiguationResult;
      const item = res.item!;

      return {
        success: true,
        message: `${item.name}: ₱${item.retail_price.toFixed(2)}`,
        data: { price: item.retail_price, item },
      };
    }

    case 'QUERY_TOTAL': {
      const total = cartStore.getTotal ? cartStore.getTotal() : 0;
      const count = cartStore.getItemCount
        ? cartStore.getItemCount()
        : (cartStore.cart || []).reduce((acc: number, i: any) => acc + (i.qty || 1), 0);

      if (count === 0) {
        return {
          success: true,
          message: 'Cart is empty',
          data: { total: 0, count: 0 },
        };
      }

      return {
        success: true,
        message: `Cart total: ₱${total.toFixed(2)} (${count} items)`,
        data: { total, count },
      };
    }

    case 'QUERY_STOCK': {
      const res = resolveCandidate(command, resolvedItems, inventoryStore);
      if (res.disambiguationResult) return res.disambiguationResult;
      const item = res.item!;

      return {
        success: true,
        message: `${item.name}: ${item.quantity} in stock`,
        data: { stock: item.quantity, item },
      };
    }

    case 'QUERY_LOW_STOCK': {
      const items: InventoryItem[] = inventoryStore?.items || [];
      let lowStockItems = items.filter((i) => {
        const threshold = i.min_stock_threshold !== undefined && i.min_stock_threshold !== null
          ? i.min_stock_threshold
          : 5;
        return i.quantity <= threshold;
      });

      if (command.itemString && command.itemString.trim()) {
        const filter = command.itemString.toLowerCase().trim();
        lowStockItems = lowStockItems.filter(
          (i) =>
            (i.category && i.category.toLowerCase().includes(filter)) ||
            i.name.toLowerCase().includes(filter)
        );
      }

      if (lowStockItems.length === 0) {
        return {
          success: true,
          message: 'All items are well-stocked',
          data: [],
        };
      }

      const list = lowStockItems
        .slice(0, 10)
        .map((i) => `${i.name}: ${i.quantity} left`)
        .join('\n');

      return {
        success: true,
        message: `Low stock items:\n${list}`,
        data: lowStockItems,
      };
    }

    case 'SEARCH_CATEGORY': {
      const items: InventoryItem[] = inventoryStore?.items || [];
      const query = (command.itemString || '').toLowerCase().trim();

      if (!query) {
        return {
          success: false,
          message: 'Please specify a category or keyword to search',
        };
      }

      const matches = items.filter((i) => {
        const catMatch = i.category && i.category.toLowerCase().includes(query);
        const nameScore = scoreMatch(query, i.name);
        return catMatch || nameScore >= 0.5;
      });

      if (matches.length === 0) {
        return {
          success: true,
          message: `No items found for '${command.itemString}'`,
          data: [],
        };
      }

      const list = matches
        .slice(0, 10)
        .map((i) => `${i.name} - ₱${i.retail_price.toFixed(2)} (${i.quantity} in stock)`)
        .join('\n');

      return {
        success: true,
        message: `Found ${matches.length} items:\n${list}`,
        data: matches,
      };
    }

    case 'COMPARE_PRICE': {
      const res1 = resolveCandidate(command, resolvedItems, inventoryStore, command.itemString);
      if (res1.disambiguationResult) return res1.disambiguationResult;

      const res2 = resolveCandidate(command, [], inventoryStore, command.itemString2);
      if (res2.disambiguationResult) return res2.disambiguationResult;

      const item1 = res1.item!;
      const item2 = res2.item!;
      const p1 = item1.retail_price;
      const p2 = item2.retail_price;

      if (p1 < p2) {
        const diff = p2 - p1;
        return {
          success: true,
          message: `${item1.name} (₱${p1.toFixed(2)}) is cheaper than ${item2.name} (₱${p2.toFixed(2)}) by ₱${diff.toFixed(2)}`,
          data: { cheaper: item1, expensive: item2, diff },
        };
      } else if (p2 < p1) {
        const diff = p1 - p2;
        return {
          success: true,
          message: `${item2.name} (₱${p2.toFixed(2)}) is cheaper than ${item1.name} (₱${p1.toFixed(2)}) by ₱${diff.toFixed(2)}`,
          data: { cheaper: item2, expensive: item1, diff },
        };
      } else {
        return {
          success: true,
          message: `${item1.name} and ${item2.name} are the same price: ₱${p1.toFixed(2)}`,
          data: { item1, item2, price: p1 },
        };
      }
    }

    case 'ANALYTICS_SALES': {
      if (inventoryStore?.loadTransactions && (!inventoryStore.transactions || inventoryStore.transactions.length === 0)) {
        try {
          await inventoryStore.loadTransactions();
        } catch (e) {
          // ignore error if db unavailable
        }
      }

      const transactions: Transaction[] = inventoryStore?.transactions || [];
      const query = (command.itemString || '').toLowerCase();
      const isYesterday = query.includes('kahapon') || query.includes('yesterday');
      const period = isYesterday ? 'yesterday' : 'today';

      const targetDate = isYesterday
        ? new Date(Date.now() - 86400000).toISOString().slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      const filtered = transactions.filter((t) => {
        const matchesAction = !t.action_type || t.action_type === 'SALE';
        const dateStr = t.timestamp ? t.timestamp.slice(0, 10) : '';
        return matchesAction && dateStr === targetDate;
      });

      if (filtered.length === 0) {
        return {
          success: true,
          message: `No sales recorded for ${period}`,
          data: { total: 0, count: 0 },
        };
      }

      const total = filtered.reduce((sum, t) => sum + (t.total_amount || 0), 0);
      const count = filtered.length;

      return {
        success: true,
        message: `Sales ${period}: ₱${total.toFixed(2)} (${count} transactions)`,
        data: { total, count },
      };
    }

    case 'ANALYTICS_BEST_SELLER': {
      try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const { getDb } = require('../database/db');
        const db = await getDb();
        const rows = await db.getAllAsync(`
          SELECT i.name, SUM(ABS(td.quantity_changed)) as qty_sold
          FROM transaction_details td
          JOIN inventory_items i ON td.item_id = i.item_id
          JOIN transactions t ON td.transaction_id = t.transaction_id
          WHERE t.action_type = 'SALE'
          GROUP BY i.item_id
          ORDER BY qty_sold DESC
          LIMIT 5
        `);

        if (rows && rows.length > 0) {
          const list = rows
            .map((r: any, idx: number) => `${idx + 1}. ${r.name} (${r.qty_sold} sold)`)
            .join('\n');
          return {
            success: true,
            message: `Best sellers:\n${list}`,
            data: rows,
          };
        }
      } catch (e) {
        // DB not available or table empty, fallback to memory
      }

      // Memory fallback from transactions list
      const transactions: Transaction[] = inventoryStore?.transactions || [];
      if (transactions.length === 0) {
        return {
          success: true,
          message: 'No sales data available',
          data: [],
        };
      }

      const sales = transactions.filter((t) => !t.action_type || t.action_type === 'SALE');
      if (sales.length === 0) {
        return {
          success: true,
          message: 'No sales data available',
          data: [],
        };
      }

      // If details exist on transactions object
      const itemCounts: Record<string, number> = {};
      for (const t of sales) {
        if (Array.isArray(t.details)) {
          for (const d of t.details) {
            const name = d.name || d.item_name || `Item ${d.item_id}`;
            const qty = Math.abs(d.quantity_changed || d.qty || 1);
            itemCounts[name] = (itemCounts[name] || 0) + qty;
          }
        }
      }

      const sorted = Object.entries(itemCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

      if (sorted.length === 0) {
        return {
          success: true,
          message: 'No sales data available',
          data: [],
        };
      }

      const list = sorted
        .map(([name, qtySold], idx) => `${idx + 1}. ${name} (${qtySold} sold)`)
        .join('\n');

      return {
        success: true,
        message: `Best sellers:\n${list}`,
        data: sorted,
      };
    }

    case 'QUERY_LAST_TRANSACTION': {
      if (inventoryStore?.loadTransactions && (!inventoryStore.transactions || inventoryStore.transactions.length === 0)) {
        try {
          await inventoryStore.loadTransactions();
        } catch (e) {
          // ignore DB error
        }
      }

      const transactions: Transaction[] = inventoryStore?.transactions || [];
      if (transactions.length === 0) {
        return {
          success: true,
          message: 'No transactions recorded',
        };
      }

      const lastTx = transactions[0];
      const itemCount = Array.isArray(lastTx.details) ? lastTx.details.length : 1;
      const timeStr = lastTx.timestamp ? new Date(lastTx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'recent';

      return {
        success: true,
        message: `Last sale: ₱${lastTx.total_amount.toFixed(2)} — ${itemCount} items — ${timeStr}`,
        data: lastTx,
      };
    }

    case 'UNDO': {
      const res = cartStore.undo();
      if (res.success) {
        return {
          success: true,
          message: `Undo successful: ${res.description}`,
        };
      } else {
        return {
          success: false,
          message: res.description || 'Nothing to undo',
        };
      }
    }

    case 'UNKNOWN':
    case 'HELP':
    default: {
      return {
        success: false,
        message: "I didn't understand that. Type / to see available commands.",
      };
    }
  }
}
