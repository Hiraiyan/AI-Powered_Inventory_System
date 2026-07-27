import { InventoryItem } from '../store/inventoryStore';

export type Intent =
  // Cart Actions
  | 'ADD'
  | 'REMOVE'
  | 'CHANGE_QUANTITY'
  | 'SWAP'
  | 'CLEAR_CART'
  | 'CHECKOUT'
  // Queries
  | 'QUERY_PRICE'
  | 'QUERY_TOTAL'
  | 'QUERY_STOCK'
  | 'QUERY_LOW_STOCK'
  | 'SEARCH_CATEGORY'
  | 'COMPARE_PRICE'
  // Analytics
  | 'ANALYTICS_SALES'
  | 'ANALYTICS_BEST_SELLER'
  | 'QUERY_LAST_TRANSACTION'
  // System
  | 'UNDO'
  | 'HELP'
  | 'UNKNOWN';

export interface ParsedCommand {
  intent: Intent;
  quantity: number;       // default 1
  itemString: string;     // raw extracted item text (pre-resolution)
  itemString2?: string;   // only for SWAP and COMPARE_PRICE (second item)
}

export interface ResolvedItem {
  item: InventoryItem;    // the matched product from database
  confidence: number;     // 0.0 to 1.0
}

export const INTENT_KEYWORDS: Record<Intent, string[]> = {
  ADD: ['dagdag', 'pabili', 'pakuha', 'kumuha', 'add', 'get me'],
  REMOVE: ['tanggalin', 'tanggal', 'alisin', 'bawasan', 'bawas', 'remove', 'take out', 'subtract'],
  CHANGE_QUANTITY: ['gawing', 'palitan ang bilang', 'baguhin', 'change qty', 'set qty', 'make it'],
  SWAP: ['palitan', 'ipalit', 'palit', 'swap', 'replace', 'switch'],
  CLEAR_CART: ['clear cart', 'burahin lahat', 'tanggal lahat', 'clear', 'cancel all', 'empty cart'],
  CHECKOUT: ['checkout', 'check out', 'tapos na', 'bayad na', 'bayad', 'done', 'finish', 'total na'],
  QUERY_PRICE: ['magkano', 'presyo', 'how much', 'price of', 'price'],
  QUERY_TOTAL: ['magkano lahat', 'total', 'how much total', 'kabuuan'],
  QUERY_STOCK: ['may stock pa', 'ilan pa', 'how many left', 'stock of', 'stock', 'ilan'],
  QUERY_LOW_STOCK: ['malapit na maubos', 'low stock', 'mauubos na', 'running low', 'almost out'],
  SEARCH_CATEGORY: ['ano mga', 'listahan ng', 'ano meron', 'list all', 'show all', 'what', 'category'],
  COMPARE_PRICE: ['ano mas mura', 'mas mura', 'alin mas mura', 'cheaper', 'compare price', 'compare'],
  ANALYTICS_SALES: ['benta kahapon', 'benta ngayon', 'sales today', 'sales yesterday', 'sales', 'benta'],
  ANALYTICS_BEST_SELLER: ['pinaka mabenta', 'best seller', 'top seller', 'most sold', 'pinakasikat'],
  QUERY_LAST_TRANSACTION: ['last transaction', 'last sale', 'huling benta', 'recent sale', 'transaction'],
  UNDO: ['undo', 'ibalik'],
  HELP: [],
  UNKNOWN: [],
};

export const FILLER_WORDS: string[] = [
  'po', 'ho', 'nga', 'naman', 'lang', 'daw', 'raw',
  'ba', 'din', 'rin', 'pala', 'kasi', 'eh', 'ah',
  'yung', 'yun', 'itong', 'ang', 'ng', 'sa', 'ni',
  'ko', 'mo', 'niya', 'natin', 'namin',
  'mga', 'na', 'pa', 'si', 'ni',
  'please', 'pls', 'plz', 'just', 'some', 'the',
  'a', 'an', 'me', 'my', 'i', 'want', 'need',
  'can', 'could', 'would', 'give', 'ill', 'take',
  'paki', 'pakibigay', 'pakikuha',
];

export const TAGALOG_NUMBERS: Record<string, number> = {
  'isa': 1, 'isang': 1,
  'dalawa': 2, 'dalawang': 2,
  'tatlo': 3, 'tatlong': 3,
  'apat': 4, 'apat na': 4,
  'lima': 5, 'limang': 5,
  'anim': 6, 'anim na': 6,
  'pito': 7, 'pitong': 7,
  'walo': 8, 'walong': 8,
  'siyam': 9, 'siyam na': 9,
  'sampu': 10, 'sampung': 10,
};

export const FMCG_SYNONYMS: Record<string, string> = {
  'coke': 'coca-cola',
  'cocacola': 'coca-cola',
  'zest-o': 'zesto',
  'mismo': 'mismo',
  'sakto': 'sakto',
  'litro': '1.5l',
  'maliit': '250ml',
  'malaki': '1.5l',
  'pancit': 'pancit canton',
  'canton': 'pancit canton',
  'lucky me': 'lucky me',
  'lucky': 'lucky me',
  'noodles': 'noodles',
  'kape': 'coffee',
  'gatas': 'milk',
  'tubig': 'water',
  'sabaw': 'soup',
  'asin': 'salt',
  'asukal': 'sugar',
  'suka': 'vinegar',
  'toyo': 'soy sauce',
  'mantika': 'cooking oil',
};

export const SWAP_TRANSITION_WORDS: string[] = ['into', 'to', 'with', 'ng', 'sa', 'nang'];
export const COMPARE_TRANSITION_WORDS: string[] = ['or', 'o', 'versus', 'vs', 'kaysa', 'kesa'];
export const PROTECTED_PHRASES: string[] = [
  'buy 1 get 1',
  'buy 1 take 1',
  'buy one get one',
  'buy one take one',
  '3 in 1',
  '3in1',
  'all in one',
];
