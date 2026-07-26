import { InventoryItem } from '../store/inventoryStore';
import levenshtein from 'fast-levenshtein';

export interface ResolvedItem {
  item_id: number;
  name: string;
  confidence: number; // 0–1 match score
}

export const resolveItem = (query: string, items: InventoryItem[]): ResolvedItem | null => {
  const queryLower = query.toLowerCase();
  let bestMatch: ResolvedItem | null = null;
  let bestScore = 0;

  for (const item of items) {
    const nameLower = item.name.toLowerCase();

    if (nameLower.includes(queryLower) || queryLower.includes(nameLower)) {
      const score = Math.min(queryLower.length / nameLower.length, 1);
      if (score > bestScore || !bestMatch) {
        bestMatch = { item_id: item.item_id, name: item.name, confidence: score };
        bestScore = score;
      }
    } else {
      const distance = levenshtein.get(queryLower, nameLower);
      const maxLen = Math.max(queryLower.length, nameLower.length);
      const similarity = 1 - distance / maxLen;
      
      if (similarity > 0.5 && similarity > bestScore) {
        bestMatch = { item_id: item.item_id, name: item.name, confidence: similarity };
        bestScore = similarity;
      }
    }
  }

  return bestMatch;
};
