/**
 * Bộ máy tìm kiếm gần đúng (Fuzzy & Approximate Search) phía Backend API
 * Đồng bộ thuật toán chấm điểm với Frontend để GET /api/products?q=... và GET /api/articles?q=...
 * luôn xếp kết quả khớp tên đúng nhất lên đầu và gần đúng ở sau.
 */

const GENERIC_DEVICE_WORDS = new Set([
  "module",
  "board",
  "kit",
  "hat",
  "with",
  "and",
  "for",
  "the",
  "pro",
  "digital",
  "devkit",
  "devkitc",
  "v1",
  "v2",
  "v3",
  "mach",
  "cam",
  "bien",
  "linh",
  "kien",
]);

const HARDWARE_CONCEPT_MAP = {
  esp32: ["wifi", "ble", "bluetooth", "iot", "espressif", "ota", "mqtt", "gpio"],
  esp32s3: ["esp32", "wifi", "ble", "iot", "espressif", "ai", "tflite"],
  esp8266: ["esp32", "wifi", "nodemcu", "iot", "mqtt", "espressif", "wireless"],
  nodemcu: ["esp8266", "esp32", "wifi", "iot", "mqtt"],
  lora: ["lora32", "sx1276", "esp32", "wireless", "iot", "rf"],
  lora32: ["esp32", "lora", "wireless", "iot", "oled", "mqtt"],
  sx1276: ["lora", "esp32", "wireless", "iot"],
  arduino: ["uno", "nano", "r3", "r4", "gpio", "pwm", "microcontroller", "ide"],
  nano: ["arduino", "atmega", "uno", "microcontroller", "gpio", "pwm"],
  ov7670: ["camera", "i2c", "vision", "ai", "tflite", "esp32", "sensor"],
  camera: ["ov7670", "i2c", "ai", "tflite", "esp32"],
  bms: ["power", "battery", "lithium", "lipo", "voltage", "current", "optimize", "iot"],
  lipo: ["battery", "power", "bms", "voltage"],
  rd6006: ["power", "supply", "voltage", "current", "hardware", "soldering"],
  psu: ["power", "supply", "voltage", "current"],
  power: ["battery", "bms", "voltage", "current", "optimize"],
  servo: ["mg996r", "pwm", "motor", "robot", "robotics", "arm", "control"],
  mg996r: ["servo", "pwm", "motor", "robot", "arm", "control"],
  stepper: ["nema", "motor", "robot", "robotics", "arm", "pwm", "control"],
  nema: ["stepper", "motor", "robot", "arm"],
  motor: ["servo", "stepper", "pwm", "robot", "arm"],
  oled: ["sh1106", "i2c", "spi", "display", "screen", "protocol"],
  sh1106: ["oled", "i2c", "spi", "display", "protocol"],
  tft: ["ili9341", "spi", "display", "screen", "touch", "protocol"],
  ili9341: ["tft", "spi", "display", "protocol"],
  lcd: ["i2c", "hd44780", "display", "screen", "protocol"],
  epaper: ["spi", "display", "power", "low", "hat"],
  i2c: ["spi", "uart", "protocol", "lcd", "oled", "sensor"],
  spi: ["i2c", "uart", "protocol", "tft", "oled", "epaper"],
  uart: ["i2c", "spi", "serial", "protocol"],
  logic: ["analyzer", "saleae", "i2c", "spi", "uart", "protocol", "signal"],
  analyzer: ["logic", "i2c", "spi", "uart", "protocol"],
  multimeter: ["ut61e", "voltage", "current", "soldering", "hardware", "debug", "tools"],
  ut61e: ["multimeter", "voltage", "soldering", "hardware", "tools"],
  heatgun: ["soldering", "rework", "858d", "solder", "smd", "pcb", "hardware"],
  rework: ["soldering", "solder", "858d", "smd", "pcb", "hot", "air"],
  "858d": ["soldering", "solder", "rework", "hot", "air", "smd", "pcb"],
};

export function normalizeSearchText(input) {
  if (!input) return "";
  return String(input)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/×/g, "x")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactAlphaNum(normStr) {
  return normStr.replace(/\s+/g, "");
}

function tokenizeSearch(normStr) {
  if (!normStr) return [];
  return normStr.split(" ").filter(Boolean);
}

function editDistance(a, b) {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 3) return 99;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const prev = new Array(lb + 1);
  const curr = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;

  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= lb; j++) prev[j] = curr[j];
  }
  return prev[lb];
}

function bigramSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;

  const bigramsA = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }

  let matches = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      bigramsA.set(bg, count - 1);
      matches += 1;
    }
  }

  return (2 * matches) / (a.length - 1 + (b.length - 1));
}

function bestTokenWordScore(qToken, targetWords) {
  if (!qToken || targetWords.length === 0) return 0;
  let best = 0;

  for (const word of targetWords) {
    if (word === qToken) return 1.0;
    if (word.startsWith(qToken) && qToken.length >= 2) {
      best = Math.max(best, 0.88);
      continue;
    }
    if (qToken.startsWith(word) && word.length >= 3) {
      best = Math.max(best, 0.82);
      continue;
    }
    if (word.includes(qToken) && qToken.length >= 3) {
      best = Math.max(best, 0.76);
      continue;
    }

    if (qToken.length >= 4 && word.length >= 4) {
      const dist = editDistance(qToken, word);
      if (dist === 1) {
        best = Math.max(best, 0.72);
        continue;
      }
      if (dist === 2 && qToken.length >= 6 && word.length >= 5) {
        best = Math.max(best, 0.58);
        continue;
      }

      const dice = bigramSimilarity(qToken, word);
      if (dice >= 0.65) {
        best = Math.max(best, dice * 0.75);
      }
    }
  }

  return best;
}

export function scoreProductMatch(product, rawQuery) {
  const normQ = normalizeSearchText(rawQuery);
  if (!normQ) return 1;

  const compactQ = compactAlphaNum(normQ);
  const qTokens = tokenizeSearch(normQ);

  const normName = normalizeSearchText(product?.name);
  const compactName = compactAlphaNum(normName);
  const nameWords = tokenizeSearch(normName);

  const normBrand = normalizeSearchText(product?.brand);
  const brandWords = tokenizeSearch(normBrand);

  const normCat = normalizeSearchText(product?.category || product?.categoryKey);
  const normSpecs = normalizeSearchText(product?.specs);
  const specWords = tokenizeSearch(`${normCat} ${normSpecs}`);

  let score = 0;

  if (normName === normQ || (compactQ.length >= 3 && compactName === compactQ)) {
    score += 1200;
  } else if (normName.startsWith(normQ) || (compactQ.length >= 3 && compactName.startsWith(compactQ))) {
    score += 950;
  } else if (` ${normName} `.includes(` ${normQ} `)) {
    score += 830;
  } else if (normName.includes(normQ) || (compactQ.length >= 3 && compactName.includes(compactQ))) {
    score += 700;
  }

  let matchedCoreInName = 0;
  let coreTokenCount = 0;
  let anyMeaningfulMatch = score > 0;

  for (const qt of qTokens) {
    const isGeneric = GENERIC_DEVICE_WORDS.has(qt) || qt.length <= 1;
    const weight = isGeneric ? 0.35 : 1.0;
    if (!isGeneric) coreTokenCount += 1;

    const nameMatch = bestTokenWordScore(qt, nameWords);
    const brandMatch = bestTokenWordScore(qt, brandWords);
    const specMatch = bestTokenWordScore(qt, specWords);

    if (nameMatch > 0) {
      score += Math.round(nameMatch * 220 * weight);
      if (!isGeneric && nameMatch >= 0.7) matchedCoreInName += 1;
      if (nameMatch >= 0.58) anyMeaningfulMatch = true;
    } else if (brandMatch > 0) {
      score += Math.round(brandMatch * 130 * weight);
      if (brandMatch >= 0.7) anyMeaningfulMatch = true;
    } else if (specMatch > 0) {
      score += Math.round(specMatch * 85 * weight);
      if (!isGeneric && specMatch >= 0.72) anyMeaningfulMatch = true;
    }
  }

  if (coreTokenCount > 1 && matchedCoreInName === coreTokenCount) {
    score += 240;
  }

  if (compactQ.length >= 3 && compactName.length >= 3) {
    const wholeDice = bigramSimilarity(compactQ, compactName);
    if (wholeDice >= 0.45) {
      score += Math.round(wholeDice * 160);
      anyMeaningfulMatch = true;
    }
  }

  if (!anyMeaningfulMatch) {
    const expanded = new Set();
    for (const qt of qTokens) {
      (HARDWARE_CONCEPT_MAP[qt] || []).forEach((kw) => expanded.add(kw));
    }
    if (HARDWARE_CONCEPT_MAP[compactQ]) {
      HARDWARE_CONCEPT_MAP[compactQ].forEach((kw) => expanded.add(kw));
    }

    let conceptHits = 0;
    for (const kw of expanded) {
      if (nameWords.includes(kw)) conceptHits += 2;
      else if (brandWords.includes(kw) || specWords.includes(kw)) conceptHits += 1;
    }
    if (conceptHits > 0) {
      score += Math.min(95, conceptHits * 22);
      anyMeaningfulMatch = true;
    }
  }

  return anyMeaningfulMatch && score >= 35 ? score : 0;
}

export function rankProductsByQuery(products, rawQuery) {
  const list = Array.isArray(products) ? products : [];
  if (!rawQuery || !String(rawQuery).trim()) return list;

  return list
    .map((item, index) => ({
      item,
      index,
      score: scoreProductMatch(item, rawQuery),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item);
}

export function scoreArticleMatch(article, rawQuery) {
  const normQ = normalizeSearchText(rawQuery);
  if (!normQ) return 1;

  const compactQ = compactAlphaNum(normQ);
  const qTokens = tokenizeSearch(normQ);

  const normTitle = normalizeSearchText(article?.title);
  const compactTitle = compactAlphaNum(normTitle);
  const titleWords = tokenizeSearch(normTitle);

  const normTags = normalizeSearchText(
    Array.isArray(article?.tags) ? article.tags.join(" ") : article?.tags || ""
  );
  const normCat = normalizeSearchText(
    `${article?.category || ""} ${article?.catLabel || article?.cat_label || ""}`
  );
  const tagWords = tokenizeSearch(`${normTags} ${normCat}`);

  const normExcerpt = normalizeSearchText(article?.excerpt);
  const excerptWords = tokenizeSearch(normExcerpt);

  let score = 0;

  if (normTitle === normQ || (compactQ.length >= 3 && compactTitle === compactQ)) {
    score += 1200;
  } else if (normTitle.startsWith(normQ) || (compactQ.length >= 3 && compactTitle.startsWith(compactQ))) {
    score += 960;
  } else if (` ${normTitle} `.includes(` ${normQ} `)) {
    score += 840;
  } else if (normTitle.includes(normQ) || (compactQ.length >= 3 && compactTitle.includes(compactQ))) {
    score += 720;
  }

  let matchedCoreInTitle = 0;
  let coreTokenCount = 0;
  let anyDirectOrFuzzy = score > 0;

  for (const qt of qTokens) {
    if (qt.length <= 1) continue;
    const isGeneric = GENERIC_DEVICE_WORDS.has(qt) || /^\d+$/.test(qt);
    const weight = isGeneric ? 0.25 : 1.0;
    if (!isGeneric) coreTokenCount += 1;

    const titleMatch = bestTokenWordScore(qt, titleWords);
    const tagMatch = bestTokenWordScore(qt, tagWords);
    const excerptMatch = bestTokenWordScore(qt, excerptWords);

    if (titleMatch > 0) {
      score += Math.round(titleMatch * 260 * weight);
      if (!isGeneric && titleMatch >= 0.7) matchedCoreInTitle += 1;
      if (!isGeneric && titleMatch >= 0.58) anyDirectOrFuzzy = true;
      else if (isGeneric && titleMatch >= 0.85 && qTokens.length === 1) anyDirectOrFuzzy = true;
    } else if (tagMatch > 0) {
      score += Math.round(tagMatch * 170 * weight);
      if (!isGeneric && tagMatch >= 0.68) anyDirectOrFuzzy = true;
    } else if (excerptMatch > 0) {
      score += Math.round(excerptMatch * 105 * weight);
      if (!isGeneric && excerptMatch >= 0.72) anyDirectOrFuzzy = true;
    }
  }

  if (coreTokenCount > 1 && matchedCoreInTitle === coreTokenCount) {
    score += 240;
  }

  const expandedConcepts = new Set();
  for (const qt of qTokens) {
    (HARDWARE_CONCEPT_MAP[qt] || []).forEach((kw) => expandedConcepts.add(kw));
    const alphaPrefix = qt.match(/^[a-z]{3,}/)?.[0];
    if (alphaPrefix && HARDWARE_CONCEPT_MAP[alphaPrefix]) {
      expandedConcepts.add(alphaPrefix);
      HARDWARE_CONCEPT_MAP[alphaPrefix].forEach((kw) => expandedConcepts.add(kw));
    }
  }
  if (HARDWARE_CONCEPT_MAP[compactQ]) {
    HARDWARE_CONCEPT_MAP[compactQ].forEach((kw) => expandedConcepts.add(kw));
  }

  let conceptScore = 0;
  for (const kw of expandedConcepts) {
    if (titleWords.includes(kw)) conceptScore += 45;
    else if (tagWords.includes(kw)) conceptScore += 32;
    else if (excerptWords.includes(kw)) conceptScore += 18;
  }

  if (conceptScore > 0) {
    score += Math.min(150, conceptScore);
  }

  return anyDirectOrFuzzy || conceptScore >= 30 ? score : 0;
}

export function rankArticlesByQuery(articles, rawQuery) {
  const list = Array.isArray(articles) ? articles : [];
  if (!rawQuery || !String(rawQuery).trim()) return list;

  return list
    .map((item, index) => ({
      item,
      index,
      score: scoreArticleMatch(item, rawQuery),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || (b.item?.reads || 0) - (a.item?.reads || 0) || a.index - b.index)
    .map((entry) => entry.item);
}
