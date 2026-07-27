import {
  Intent,
  ParsedCommand,
  INTENT_KEYWORDS,
  FILLER_WORDS,
  TAGALOG_NUMBERS,
  FMCG_SYNONYMS,
  SWAP_TRANSITION_WORDS,
  COMPARE_TRANSITION_WORDS,
  PROTECTED_PHRASES,
} from './nlpConstants';

const ENGLISH_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  fifty: 50,
  hundred: 100,
};

// Combine Tagalog and English number words
const NUMBER_WORDS: Record<string, number> = {
  ...TAGALOG_NUMBERS,
  ...ENGLISH_NUMBERS,
};

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Pre-sort protected phrases by length descending
const SORTED_PROTECTED_PHRASES = [...PROTECTED_PHRASES].sort((a, b) => b.length - a.length);

// Pre-sort number word keys by length descending
const SORTED_NUMBER_KEYS = Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length);

// Collect multi-word intent phrases to avoid stripping their words during filler removal
const MULTI_WORD_INTENT_PHRASES: string[] = [];
for (const keywords of Object.values(INTENT_KEYWORDS)) {
  for (const kw of keywords) {
    if (kw.includes(' ')) {
      MULTI_WORD_INTENT_PHRASES.push(kw.toLowerCase());
    }
  }
}

// Collect multi-word synonym targets
const SYNONYM_TARGET_VALUES = new Set<string>();
for (const target of Object.values(FMCG_SYNONYMS)) {
  if (target.includes(' ')) {
    SYNONYM_TARGET_VALUES.add(target.toLowerCase());
  }
}

export function normalizeText(input: string): { text: string; protectedPhrases: Map<string, string> } {
  const protectedMap = new Map<string, string>();
  if (!input || !input.trim()) {
    return { text: '', protectedPhrases: protectedMap };
  }

  // Step 1: Lowercase & strip sentence punctuation & trim input
  let text = input.toLowerCase().replace(/[?!.,;:]/g, ' ').trim();

  // Step 2: Protect multi-word product patterns from PROTECTED_PHRASES
  let protIndex = 0;
  for (const phrase of SORTED_PROTECTED_PHRASES) {
    const escaped = escapeRegex(phrase);
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    if (regex.test(text)) {
      const placeholder = `__PROT_${protIndex}__`;
      protectedMap.set(placeholder, phrase);
      text = text.replace(regex, placeholder);
      protIndex++;
    }
  }

  // Step 3: Strip filler words matching FILLER_WORDS (exact word match / boundary split)
  const protectedIntentWords = new Set<string>();
  for (const multiKw of MULTI_WORD_INTENT_PHRASES) {
    if (text.includes(multiKw)) {
      for (const w of multiKw.split(' ')) {
        protectedIntentWords.add(w);
      }
    }
  }

  const hasSwapKeyword = INTENT_KEYWORDS.SWAP.some(kw => text.includes(kw));
  const hasCompareKeyword = INTENT_KEYWORDS.COMPARE_PRICE.some(kw => text.includes(kw));
  if (hasSwapKeyword) {
    for (const tw of SWAP_TRANSITION_WORDS) {
      protectedIntentWords.add(tw);
    }
  }
  if (hasCompareKeyword) {
    for (const tw of COMPARE_TRANSITION_WORDS) {
      protectedIntentWords.add(tw);
    }
  }

  const fillerSet = new Set(FILLER_WORDS.map(f => f.toLowerCase()));
  const rawWords = text.split(/\s+/).filter(Boolean);
  const filteredWords = rawWords.filter(w => {
    if (fillerSet.has(w) && !protectedIntentWords.has(w)) {
      return false;
    }
    return true;
  });
  text = filteredWords.join(' ');

  // Step 4: Convert number words (English + Tagalog) to digits with word boundaries
  for (const wordKey of SORTED_NUMBER_KEYS) {
    const digit = NUMBER_WORDS[wordKey];
    const escaped = escapeRegex(wordKey);
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    text = text.replace(regex, String(digit));
  }

  // Step 5: Normalize FMCG synonyms using FMCG_SYNONYMS (token-based scanning)
  const tokens = text.split(/\s+/).filter(Boolean);
  const normalizedTokens: string[] = [];
  let i = 0;
  while (i < tokens.length) {
    if (i + 1 < tokens.length) {
      const twoWord = `${tokens[i]} ${tokens[i + 1]}`;
      if (FMCG_SYNONYMS[twoWord]) {
        normalizedTokens.push(FMCG_SYNONYMS[twoWord]);
        i += 2;
        continue;
      }
      if (SYNONYM_TARGET_VALUES.has(twoWord)) {
        normalizedTokens.push(twoWord);
        i += 2;
        continue;
      }
    }
    const oneWord = tokens[i];
    if (FMCG_SYNONYMS[oneWord]) {
      normalizedTokens.push(FMCG_SYNONYMS[oneWord]);
      i += 1;
      continue;
    }
    normalizedTokens.push(oneWord);
    i += 1;
  }
  text = normalizedTokens.join(' ');

  // Step 6: Collapse extra whitespace
  text = text.replace(/\s+/g, ' ').trim();

  return { text, protectedPhrases: protectedMap };
}

const ITEMLESS_INTENTS = new Set<Intent>([
  'CLEAR_CART',
  'CHECKOUT',
  'QUERY_TOTAL',
  'QUERY_LOW_STOCK',
  'ANALYTICS_SALES',
  'ANALYTICS_BEST_SELLER',
  'QUERY_LAST_TRANSACTION',
  'UNDO',
  'HELP',
]);

function isItemlessIntent(intent: Intent): boolean {
  return ITEMLESS_INTENTS.has(intent);
}

interface KeywordMatchEntry {
  intent: Intent;
  keyword: string;
  tokens: string[];
  tokenCount: number;
}

const KEYWORD_MATCH_LIST: KeywordMatchEntry[] = [];

for (const [intentKey, keywords] of Object.entries(INTENT_KEYWORDS)) {
  const intent = intentKey as Intent;
  for (const kw of keywords) {
    if (!kw) continue;
    const kwLower = kw.toLowerCase();
    const tokens = kwLower.split(/\s+/).filter(Boolean);
    KEYWORD_MATCH_LIST.push({
      intent,
      keyword: kwLower,
      tokens,
      tokenCount: tokens.length,
    });
  }
}

// Sort: highest tokenCount first, then longest keyword string length first
KEYWORD_MATCH_LIST.sort((a, b) => {
  if (b.tokenCount !== a.tokenCount) {
    return b.tokenCount - a.tokenCount;
  }
  return b.keyword.length - a.keyword.length;
});

function matchIntentKeyword(tokens: string[], startIndex: number): { matchedIntent: Intent | null; tokensConsumed: number } {
  for (const entry of KEYWORD_MATCH_LIST) {
    if (startIndex + entry.tokenCount <= tokens.length) {
      let matches = true;
      for (let k = 0; k < entry.tokenCount; k++) {
        if (tokens[startIndex + k] !== entry.tokens[k]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        return { matchedIntent: entry.intent, tokensConsumed: entry.tokenCount };
      }
    }
  }
  return { matchedIntent: null, tokensConsumed: 0 };
}

export function parseCommands(normalizedText: string): ParsedCommand[] {
  if (!normalizedText || !normalizedText.trim()) {
    return [];
  }

  const tokens = normalizedText.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return [];
  }

  const commands: ParsedCommand[] = [];

  let currentIntent: Intent = 'UNKNOWN';
  let currentQty = 1;
  let itemTokens: string[] = [];
  let item2Tokens: string[] = [];
  let gatheringSecondItem = false;
  let intentWasExplicit = false;

  function flushCommand() {
    const itemString = itemTokens.join(' ').trim();
    const itemString2 = item2Tokens.join(' ').trim();
    const intent = currentIntent === 'UNKNOWN' ? 'ADD' : currentIntent;

    if (itemString.length > 0 || itemString2.length > 0 || isItemlessIntent(intent)) {
      const cmd: ParsedCommand = {
        intent,
        quantity: currentQty,
        itemString,
      };
      if (itemString2) {
        cmd.itemString2 = itemString2;
      }
      commands.push(cmd);
    }

    currentQty = 1;
    itemTokens = [];
    item2Tokens = [];
    gatheringSecondItem = false;
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    // Check if this token starts an intent keyword match
    const { matchedIntent, tokensConsumed } = matchIntentKeyword(tokens, i);

    if (matchedIntent !== null) {
      if (intentWasExplicit || itemTokens.length > 0 || item2Tokens.length > 0) {
        flushCommand();
      }
      currentIntent = matchedIntent;
      intentWasExplicit = true;
      i += (tokensConsumed - 1);
      continue;
    }

    // Check if token is numeric quantity
    if (/^\d+(\.\d+)?$/.test(token)) {
      if (itemTokens.length > 0 || item2Tokens.length > 0) {
        flushCommand();
        intentWasExplicit = false;
        currentIntent = 'ADD';
      }
      currentQty = parseFloat(token);
      continue;
    }

    // Check if token is a SWAP or COMPARE_PRICE transition word
    const isSwapTransition = currentIntent === 'SWAP' && SWAP_TRANSITION_WORDS.includes(token);
    const isCompareTransition = currentIntent === 'COMPARE_PRICE' && COMPARE_TRANSITION_WORDS.includes(token);

    if ((isSwapTransition || isCompareTransition) && itemTokens.length > 0) {
      gatheringSecondItem = true;
      continue;
    }

    // Accumulate item token
    if (gatheringSecondItem) {
      item2Tokens.push(token);
    } else {
      itemTokens.push(token);
    }
  }

  if (intentWasExplicit || itemTokens.length > 0 || item2Tokens.length > 0) {
    flushCommand();
  }

  if (commands.length === 0 && tokens.length > 0) {
    commands.push({
      intent: 'ADD',
      quantity: 1,
      itemString: tokens.join(' '),
    });
  }

  return commands;
}

// Legacy wrappers for backward compatibility
export function classifyIntent(text: string): Intent {
  const norm = normalizeText(text);
  const cmds = parseCommands(norm.text);
  return cmds[0]?.intent || 'ADD';
}

export interface ParsedEntity {
  quantity: number;
  itemString: string;
}

export function extractEntities(text: string): ParsedEntity[] {
  const norm = normalizeText(text);
  const cmds = parseCommands(norm.text);
  return cmds.map(c => ({
    quantity: c.quantity,
    itemString: c.itemString,
  }));
}
