export type Intent = 'ADD' | 'REMOVE' | 'PAY' | 'CHECKOUT' | 'QUERY';

const WORD_TO_DIGIT: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  twenty: 20, thirty: 30, fifty: 50, hundred: 100,
};

const INTENT_KEYWORDS: Record<Intent, string[]> = {
  ADD:      ['add', 'get', 'sold', 'give me', 'buy', 'want', 'need'],
  REMOVE:   ['remove', 'subtract', 'cancel', 'delete', 'take out'],
  PAY:      ['pay', 'payment', 'cash', 'here is', 'bayad'],
  CHECKOUT: ['checkout', 'check out', 'done', 'finish', 'total'],
  QUERY:    ['how much', 'how many', 'price of', 'stock of'],
};

export interface ParsedEntity {
  quantity: number;
  itemString: string;
}

export const normalizeText = (text: string): string => {
  let normalized = text.toLowerCase().trim();
  for (const [word, digit] of Object.entries(WORD_TO_DIGIT)) {
    normalized = normalized.replace(new RegExp(`\\b${word}\\b`, 'g'), String(digit));
  }
  return normalized;
};

export const classifyIntent = (text: string): Intent => {
  for (const [intent, keywords] of Object.entries(INTENT_KEYWORDS)) {
    if (keywords.some(kw => text.includes(kw))) {
      return intent as Intent;
    }
  }
  return 'ADD'; // Default intent
};

export const extractEntities = (text: string): ParsedEntity[] => {
  // Remove intent keywords
  let cleaned = text;
  for (const keywords of Object.values(INTENT_KEYWORDS)) {
    for (const kw of keywords) {
      cleaned = cleaned.replace(new RegExp(`\\b${kw}\\b`, 'g'), '');
    }
  }

  // Handle Tagalog conj "at" alongside English "and"
  const segments = cleaned.split(/\band\b|\bat\b/).map(s => s.trim()).filter(Boolean);
  const entities: ParsedEntity[] = [];

  for (const segment of segments) {
    const match = segment.match(/(\d+)\s+(.+)/);
    const matchReverse = segment.match(/(.+)\s+(\d+)/);

    if (match) {
      entities.push({ quantity: parseInt(match[1]), itemString: match[2].trim() });
    } else if (matchReverse) {
      entities.push({ quantity: parseInt(matchReverse[2]), itemString: matchReverse[1].trim() });
    } else if (segment.trim().length > 0) {
      entities.push({ quantity: 1, itemString: segment.trim() });
    }
  }

  return entities;
};
