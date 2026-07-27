const INTENT_KEYWORDS = {
  ADD: ['add', 'get', 'buy', 'bili', 'pabili', 'kuha'],
  CHECKOUT: ['checkout', 'done', 'tapos', 'tapos na', 'total']
};

const extractEntities = (text) => {
  // 1. Split BEFORE removing keywords to protect conjunctions like 'tapos'
  const rawSegments = text
    .split(/\band\b|\bat\b|\btapos\b/i)
    .map(s => s.trim())
    .filter(s => s.length > 0);

  const entities = [];

  for (const rawSeg of rawSegments) {
    let segment = rawSeg;
    
    // 2. Remove intent keywords PER SEGMENT
    for (const keywords of Object.values(INTENT_KEYWORDS)) {
      for (const kw of keywords) {
        segment = segment.replace(new RegExp(`\\b${kw}\\b`, 'gi'), '');
      }
    }
    
    // 3. Remove Tagalog filler words
    segment = segment.replace(/\b(?:ng|mga|po|yung|ang|na|lang|pa)\b/gi, '').replace(/\s+/g, ' ').trim();

    // 4. Match with float support
    const matchQtyFirst = segment.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
    const matchQtyLast = segment.match(/^(.+?)\s+(\d+(?:\.\d+)?)$/);

    if (matchQtyFirst) {
      entities.push({ quantity: parseFloat(matchQtyFirst[1]), itemString: matchQtyFirst[2].trim() });
    } else if (matchQtyLast) {
      entities.push({ quantity: parseFloat(matchQtyLast[2]), itemString: matchQtyLast[1].trim() });
    } else if (segment.length > 0) {
      entities.push({ quantity: 1, itemString: segment.trim() });
    }
  }
  
  return entities;
};

console.log("TC1 (Conjunction Overwrite):", extractEntities("2 coke tapos 2 sprite"));
console.log("TC2 (Filler words):", extractEntities("pabili ng 2 coke"));
console.log("TC3 (Decimals):", extractEntities("1.5 kilo bigas"));
