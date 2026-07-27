import { InventoryItem } from '../store/inventoryStore';
import { ResolvedItem } from './nlpConstants';

export { ResolvedItem };

function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const row = new Array(a.length + 1);
  for (let i = 0; i <= a.length; i++) {
    row[i] = i;
  }

  for (let i = 1; i <= b.length; i++) {
    let prev = i;
    for (let j = 1; j <= a.length; j++) {
      let val: number;
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        val = row[j - 1];
      } else {
        val = Math.min(row[j - 1] + 1, prev + 1, row[j] + 1);
      }
      row[j - 1] = prev;
      prev = val;
    }
    row[a.length] = prev;
  }

  return row[a.length];
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s\-]/g, '')
    .split(/[\s\-]+/)
    .filter((t) => t.length > 0);
}

export function scoreMatch(query: string, itemName: string): number {
  const queryTokens = tokenize(query);
  const nameTokens = tokenize(itemName);

  if (queryTokens.length === 0 || nameTokens.length === 0) {
    return 0;
  }

  let totalScore = 0;

  for (const qt of queryTokens) {
    let bestTokenScore = 0;

    for (const nt of nameTokens) {
      if (qt === nt) {
        bestTokenScore = 1.0;
        break;
      }

      if (nt.startsWith(qt) && qt.length >= 3) {
        bestTokenScore = Math.max(bestTokenScore, 0.85);
        continue;
      }

      if (nt.includes(qt) && qt.length >= 3) {
        bestTokenScore = Math.max(bestTokenScore, 0.75);
        continue;
      }

      if (Math.abs(qt.length - nt.length) <= 3) {
        const dist = levenshteinDistance(qt, nt);
        const maxLen = Math.max(qt.length, nt.length);
        if (maxLen > 0) {
          const similarity = 1 - dist / maxLen;
          if (similarity >= 0.65) {
            bestTokenScore = Math.max(bestTokenScore, similarity * 0.8);
          }
        }
      }
    }

    totalScore += bestTokenScore;
  }

  return totalScore / queryTokens.length;
}

export function resolveItems(
  query: string,
  items: InventoryItem[],
  maxResults: number = 5
): ResolvedItem[] {
  if (!query || !query.trim() || !items || items.length === 0) {
    return [];
  }

  const results: ResolvedItem[] = [];

  for (const item of items) {
    const confidence = scoreMatch(query, item.name);
    if (confidence >= 0.45) {
      results.push({ item, confidence });
    }
  }

  results.sort((a, b) => b.confidence - a.confidence);

  return results.slice(0, maxResults);
}

export function resolveItem(
  query: string,
  items: InventoryItem[]
): ResolvedItem | null {
  const results = resolveItems(query, items, 1);
  return results.length > 0 ? results[0] : null;
}
