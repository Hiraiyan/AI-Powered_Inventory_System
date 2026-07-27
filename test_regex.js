const INTENT_KEYWORDS = {
  ADD: ['add', 'get', 'buy', 'bili', 'pabili', 'kuha'],
  CHECKOUT: ['checkout', 'done', 'tapos', 'tapos na', 'total']
};

const extractEntities = (text) => {
  let cleaned = text;
  for (const keywords of Object.values(INTENT_KEYWORDS)) {
    for (const kw of keywords) {
      cleaned = cleaned.replace(new RegExp(`\\b${kw}\\b`, 'gi'), '');
    }
  }

  const segments = cleaned
    .split(/\band\b|\bat\b|\btapos\b/i)
    .map(s => s.trim())
    .filter(s => s.length > 0);

  const entities = [];
  for (const segment of segments) {
    const matchQtyFirst = segment.match(/^(\d+)\s+(.+)$/);
    const matchQtyLast = segment.match(/^(.+?)\s+(\d+)$/);

    if (matchQtyFirst) {
      entities.push({ quantity: parseInt(matchQtyFirst[1], 10), itemString: matchQtyFirst[2].trim() });
    } else if (matchQtyLast) {
      entities.push({ quantity: parseInt(matchQtyLast[2], 10), itemString: matchQtyLast[1].trim() });
    } else {
      entities.push({ quantity: 1, itemString: segment.trim() });
    }
  }
  return entities;
};

console.log("TC1 (Conjunction Overwrite):", extractEntities("2 coke tapos 2 sprite"));
console.log("TC2 (Filler words):", extractEntities("pabili ng 2 coke"));
console.log("TC3 (Decimals):", extractEntities("1.5 kilo bigas"));
