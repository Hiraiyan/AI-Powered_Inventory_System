import { useCartStore } from '../store/cartStore';
import { useInventoryStore } from '../store/inventoryStore';
import { Intent } from './nluEngine';
import { ResolvedItem } from './itemResolver';

export interface ExecutionResult {
  success: boolean;
  message: string;
}

export const executeCommand = (
  intent: Intent,
  entities: Array<{ quantity: number; resolvedItem: ResolvedItem }>,
  onCheckoutIntent?: () => void
): ExecutionResult => {
  const cartStore = useCartStore.getState();
  const inventoryStore = useInventoryStore.getState();

  switch (intent) {
    case 'ADD': {
      let addedCount = 0;
      for (const entity of entities) {
        const item = inventoryStore.items.find(i => i.item_id === entity.resolvedItem.item_id);
        if (!item) continue;
        for (let i = 0; i < entity.quantity; i++) {
          const success = cartStore.addToCart({
            item_id: item.item_id,
            name: item.name,
            retail_price: item.retail_price,
            cost_price: item.cost_price,
            stock_available: item.quantity,
            unit_type: item.unit_type,
            category: item.category,
          });
          if (success) addedCount++;
        }
      }
      return { success: addedCount > 0, message: addedCount > 0 ? `Added ${addedCount} item(s) to cart` : 'Not enough stock' };
    }

    case 'REMOVE': {
      let removedCount = 0;
      for (const entity of entities) {
        cartStore.removeFromCart(entity.resolvedItem.item_id);
        removedCount++;
      }
      return { success: removedCount > 0, message: `Removed ${removedCount} item(s) from cart` };
    }

    case 'PAY':
    case 'CHECKOUT': {
      if (onCheckoutIntent) onCheckoutIntent();
      return { success: true, message: 'Opening checkout...' };
    }

    case 'QUERY': {
      const totals = cartStore.getTotal();
      return { success: true, message: `Current total: ₱${totals.toFixed(2)}` };
    }

    default:
      return { success: false, message: 'Unrecognized command' };
  }
};
