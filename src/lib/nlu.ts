import type {
  AssistantIntent,
  LanguageCode,
  ParsedCommand,
  ParsedLineItem,
  Product,
} from './types';

// Multi-script Indian numeral normalization (Devanagari, Kannada, Bengali, Tamil, Telugu)
const INDIC_DIGITS: Record<string, string> = {
  // Devanagari
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
  // Kannada
  '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4', '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9',
  // Bengali
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
  // Tamil
  '௦': '0', '௧': '1', '௨': '2', '௩': '3', '௪': '4', '௫': '5', '௬': '6', '௭': '7', '௮': '8', '௯': '9',
  // Telugu
  '౦': '0', '౧': '1', '౨': '2', '౩': '3', '౪': '4', '౫': '5', '౬': '6', '౭': '7', '౮': '8', '౯': '9',
};

const WORD_NUMBERS: Record<string, number> = {
  // English / Hinglish / Hindi
  aadha: 0.5, adha: 0.5, half: 0.5, ಅರ್ಧ: 0.5, আধা: 0.5,
  ek: 1, one: 1, एक: 1, ಒಂದು: 1, এক: 1, ஒன்று: 1, ఒకటి: 1,
  do: 2, two: 2, दो: 2, ಎರಡು: 2, দুই: 2, இரண்டு: 2, రెండు: 2,
  teen: 3, three: 3, तीन: 3, ಮೂರು: 3, তিন: 3, மூன்று: 3, మూడు: 3,
  chaar: 4, char: 4, four: 4, चार: 4, ನಾಲ್ಕು: 4, চার: 4, நான்கு: 4, నాలుగు: 4,
  paanch: 5, panch: 5, five: 5, पांच: 5, पाँच: 5, ಐದು: 5, পাঁচ: 5, ஐந்து: 5, ఐదు: 5,
  chhe: 6, cheh: 6, six: 6, छह: 6, ಆರು: 6, ছয়: 6, ஆறு: 6, ఆరు: 6,
  saat: 7, seven: 7, सात: 7, ಏಳು: 7, সাত: 7, ஏழு: 7, ఏడు: 7,
  aath: 8, eight: 8, आठ: 8, ಎಂಟು: 8, আট: 8, எட்டு: 8, ఎనిమిది: 8,
  nau: 9, nine: 9, नौ: 9, ಒಂಬತ್ತು: 9, নয়: 9, ஒன்பது: 9, తొమ్మిది: 9,
  das: 10, ten: 10, दस: 10, ಹತ್ತು: 10, দশ: 10, பத்து: 10, పది: 10,
  gyarah: 11, eleven: 11,
  barah: 12, twelve: 12,
  pandrah: 15, fifteen: 15, ಹದಿನೈದು: 15, পনেরো: 15,
  bees: 20, bis: 20, twenty: 20, बीस: 20, ಇಪ್ಪತ್ತು: 20, বিশ: 20, কুড়ি: 20, இருபது: 20, ఇరవై: 20,
  pachees: 25, pachis: 25, twentyfive: 25,
  tees: 30, thirty: 30, तीस: 30, ಮೂವತ್ತು: 30, ত্রিশ: 30,
  chalis: 40, forty: 40, ನಲವತ್ತು: 40, চল্লিশ: 40,
  pachaas: 50, pachas: 50, fifty: 50, पचास: 50, ಐವತ್ತು: 50, পঞ্চাশ: 50, ஐம்பது: 50, యాభై: 50,
  saath: 60, sixty: 60,
  sattar: 70, seventy: 70,
  assi: 80, eighty: 80,
  nabbe: 90, ninety: 90,
  sau: 100, hundred: 100, सौ: 100, ನೂರು: 100, একশ: 100,
  hazaar: 1000, hajar: 1000, thousand: 1000, हजार: 1000, ಸಾವಿರ: 1000, হাজার: 1000,
};

interface KnownProductAlias {
  canonical: string;
  defaultUnit: string;
  aliases: string[];
}

const KNOWN_PRODUCT_ALIASES: KnownProductAlias[] = [
  {
    canonical: 'Milk',
    defaultUnit: 'packet',
    aliases: ['milk', 'doodh', 'dudh', 'dood', 'दूध', 'ಹಾಲು', 'haalu', 'দুধ', 'dudh', 'பால்', 'paal', 'పాలు', 'paalu'],
  },
  {
    canonical: 'Rice',
    defaultUnit: 'kg',
    aliases: ['rice', 'chawal', 'chaawal', 'चावल', 'ಅಕ್ಕಿ', 'akki', 'চাল', 'chal', 'அரிசி', 'arisi', 'బియ్యం', 'biyyam'],
  },
  {
    canonical: 'Biscuits',
    defaultUnit: 'packet',
    aliases: ['biscuits', 'biscuit', 'biskut', 'बिस्कुट', 'बिस्किट', 'ಬಿಸ್ಕೆಟ್', 'ಬಿಸ್ಕಟ್', 'বিস্কুট', 'பிஸ்கட்', 'బిస్కెట్', 'parle', 'parle-g'],
  },
  {
    canonical: 'Sugar',
    defaultUnit: 'kg',
    aliases: ['sugar', 'cheeni', 'chini', 'shakkar', 'चीनी', 'शक्कर', 'ಸಕ್ಕರೆ', 'sakkare', 'চিনি', 'சர்க்கரை', 'చక్కెర'],
  },
  {
    canonical: 'Chai Patti',
    defaultUnit: 'packet',
    aliases: ['chai patti', 'chaipatti', 'tea powder', 'tea', 'chai', 'चाय पत्ती', 'चाय', 'ಚಹಾ ಪುಡಿ', 'ಟೀ ಪುಡಿ', 'চা পাতা', 'டீ தூள்', 'టీ పొడి'],
  },
  {
    canonical: 'Atta',
    defaultUnit: 'kg',
    aliases: ['atta', 'aata', 'flour', 'आटा', 'ಗೋಧಿ ಹಿಟ್ಟು', 'ಹಿಟ್ಟು', 'আটা', 'கோதுமை மாவு', 'గోధుమ పిండి'],
  },
  {
    canonical: 'Cooking Oil',
    defaultUnit: 'litre',
    aliases: ['cooking oil', 'oil', 'tel', 'तेल', 'ಅಡುಗೆ ಎಣ್ಣೆ', 'ಎಣ್ಣೆ', 'তেল', 'எண்ணெய்', 'నూనె', 'refined'],
  },
  {
    canonical: 'Salt',
    defaultUnit: 'packet',
    aliases: ['salt', 'namak', 'नमक', 'ಉಪ್ಪು', 'নুন', 'লবণ', 'உப்பு', 'ఉప్పు'],
  },
  {
    canonical: 'Dal',
    defaultUnit: 'kg',
    aliases: ['dal', 'daal', 'दाल', 'ಬೇಳೆ', 'ತೊಗರಿ ಬೇಳೆ', 'ডাল', 'பருப்பு', 'పప్పు', 'toor dal', 'moong dal'],
  },
  {
    canonical: 'Soap',
    defaultUnit: 'piece',
    aliases: ['soap', 'sabun', 'साबुन', 'ಸಾಬೂನು', 'সাবান', 'சோப்பு', 'సబ్బు'],
  },
  {
    canonical: 'Bread',
    defaultUnit: 'packet',
    aliases: ['bread', 'ब्रेड', 'pav', 'ಬ್ರೆಡ್', 'পাউরুটি', 'பிரெட்', 'బ్రెడ్'],
  },
  {
    canonical: 'Eggs',
    defaultUnit: 'piece',
    aliases: ['eggs', 'egg', 'anda', 'ande', 'अंडा', 'अंडे', 'ಮೊಟ್ಟೆ', 'ডিম', 'முட்டை', 'గుడ్లు'],
  },
];

const UNIT_MAP: Record<string, string> = {
  kg: 'kg',
  kgs: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  किलो: 'kg',
  किलोग्राम: 'kg',
  ಕೆಜಿ: 'kg',
  ಕಿಲೋ: 'kg',
  ಕಿಲೋಗ್ರಾಂ: 'kg',
  কেজি: 'kg',
  কিলো: 'kg',
  কিলোগ্রাম: 'kg',
  கிலோ: 'kg',
  கி: 'kg',
  కిలో: 'kg',
  కిలోల: 'kg',
  gram: 'gram',
  grams: 'gram',
  gm: 'gram',
  ग्राम: 'gram',
  ಗ್ರಾಂ: 'gram',
  গ্রাম: 'gram',
  packet: 'packet',
  packets: 'packet',
  pkt: 'packet',
  pack: 'packet',
  packs: 'packet',
  पैकेट: 'packet',
  ಪ್ಯಾಕೆಟ್: 'packet',
  প্যাকেট: 'packet',
  பாக்கெட்: 'packet',
  ప్యాకెట్: 'packet',
  litre: 'litre',
  litres: 'litre',
  liter: 'litre',
  liters: 'litre',
  ltr: 'litre',
  लीटर: 'litre',
  ಲೀಟರ್: 'litre',
  লিটার: 'litre',
  லிட்டர்: 'litre',
  లీటర్: 'litre',
  piece: 'piece',
  pieces: 'piece',
  pcs: 'piece',
  pc: 'piece',
  nag: 'piece',
  पीस: 'piece',
  ಪೀಸ್: 'piece',
  পিস: 'piece',
  bottle: 'bottle',
  bottles: 'bottle',
  बोतल: 'bottle',
  ಬಾಟಲ್: 'bottle',
  বোতল: 'bottle',
  box: 'box',
  boxes: 'box',
  dabba: 'box',
  bag: 'bag',
  bags: 'bag',
  bori: 'bag',
  ಚೀಲ: 'bag',
  বস্তা: 'bag',
};

export function normalizeDigitsAndNumbers(input: string): string {
  let text = input
    .replace(/[०-९೦-೯০-৯௦-௯౦-౯]/g, (d) => INDIC_DIGITS[d] ?? d)
    .replace(/[₹]/g, ' rupaye ')
    .replace(/rs\.?/gi, ' rupaye ')
    .replace(/\s+/g, ' ')
    .trim();

  // Handle compound Hindi/English numbers like "paanch sau" -> 500, "do sau" -> 200
  text = text.replace(
    /\b(ek|do|teen|chaar|char|paanch|panch|chhe|saat|aath|nau|one|two|three|four|five|six|seven|eight|nine)\s+(sau|hundred|सौ)\b/gi,
    (_, mult: string) => String((WORD_NUMBERS[mult.toLowerCase()] ?? 1) * 100),
  );
  text = text.replace(
    /\b(ek|do|teen|chaar|char|paanch|panch|das|one|two|three|four|five|ten)\s+(hazaar|hajar|thousand|हजार)\b/gi,
    (_, mult: string) => String((WORD_NUMBERS[mult.toLowerCase()] ?? 1) * 1000),
  );

  // Replace standalone number words carefully (preserve original words for names/products)
  const tokens = text.split(' ').map((tok) => {
    const clean = tok.toLowerCase().replace(/[.,!?।]/g, '');
    if (clean in WORD_NUMBERS && clean !== 'a') {
      return String(WORD_NUMBERS[clean]);
    }
    return tok;
  });

  return tokens.join(' ');
}

function matchProductInCatalog(
  segmentLower: string,
  catalog: Product[],
): { product: Product | null; canonicalName: string | null; defaultUnit: string } {
  const catalogCandidates: Array<{ product: Product; term: string }> = [];
  for (const p of catalog) {
    catalogCandidates.push({ product: p, term: p.name.toLowerCase() });
    for (const a of p.aliases) {
      if (a.trim()) {
        catalogCandidates.push({ product: p, term: a.toLowerCase() });
      }
    }
    const known = KNOWN_PRODUCT_ALIASES.find(
      (k) =>
        k.canonical.toLowerCase() === p.name.toLowerCase() ||
        k.aliases.includes(p.name.toLowerCase()),
    );
    if (known) {
      for (const a of known.aliases) {
        catalogCandidates.push({ product: p, term: a.toLowerCase() });
      }
    }
  }

  catalogCandidates.sort((a, b) => b.term.length - a.term.length);
  for (const cand of catalogCandidates) {
    if (segmentLower.includes(cand.term)) {
      return {
        product: cand.product,
        canonicalName: cand.product.name,
        defaultUnit: cand.product.unit,
      };
    }
  }

  const knownCandidates: Array<{ entry: KnownProductAlias; term: string }> = [];
  for (const entry of KNOWN_PRODUCT_ALIASES) {
    for (const alias of entry.aliases) {
      knownCandidates.push({ entry, term: alias });
    }
  }
  knownCandidates.sort((a, b) => b.term.length - a.term.length);
  for (const cand of knownCandidates) {
    if (segmentLower.includes(cand.term)) {
      return {
        product: null,
        canonicalName: cand.entry.canonical,
        defaultUnit: cand.entry.defaultUnit,
      };
    }
  }

  return { product: null, canonicalName: null, defaultUnit: 'packet' };
}

function extractUnit(segmentLower: string, fallbackUnit: string): string {
  const words = segmentLower.replace(/[,.;!?।]/g, ' ').split(/\s+/);
  for (const w of words) {
    if (w in UNIT_MAP) {
      return UNIT_MAP[w];
    }
  }
  return fallbackUnit;
}

function extractPriceFromText(text: string): number | null {
  const normalized = normalizeDigitsAndNumbers(text).toLowerCase();
  const priceRegexes = [
    /(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rupee|rs|रुपये|रुपए|ರೂಪಾಯಿ|টাকা|ரூபாய்|రూపాయలు|₹)\s*(?:per|har|ek|prati|ka|ke|ki)?/i,
    /(?:daam|rate|price|kimat|दाम|कीमत|ಬೆಲೆ|দাম|விலை|ధర)\s*(?:hai|is|:)?\s*(\d+(?:\.\d+)?)/i,
    /@\s*(\d+(?:\.\d+)?)/,
  ];
  for (const rx of priceRegexes) {
    const m = normalized.match(rx);
    if (m?.[1]) {
      const val = Number(m[1]);
      if (Number.isFinite(val) && val > 0) return val;
    }
  }
  return null;
}

function extractCustomerName(rawText: string): string | null {
  const cleaned = rawText.trim();
  const nameChar = '[A-Za-z\\u0900-\\u097F\\u0980-\\u09FF\\u0B80-\\u0BFF\\u0C00-\\u0C7F\\u0C80-\\u0CFF]';
  const patterns = [
    new RegExp(`^(${nameChar}+(?:\\s+${nameChar}+)?)\\s+(?:ne|ka|ke|ki|ko|ने|का|के|की|को|ಅವರ|ಅವರು|এর|took|paid|gave)`, 'i'),
    new RegExp(`(?:customer|grahak|naam|for|to|from|ಗ್ರಾಹಕ)\\s+(${nameChar}+(?:\\s+${nameChar}+)?)`, 'i'),
    // Kannada/Bengali/Tamil/Telugu: "<Name> 500 ರೂಪಾಯಿ ಸಾಲ..."
    new RegExp(`^(${nameChar}+)\\s+\\d+`, 'i'),
  ];
  const stopWords = new Set([
    'aaj', 'kal', 'maine', 'main', 'humne', 'kis', 'kitna', 'kiska', 'total',
    'samaan', 'udhaar', 'udhar', 'credit', 'naya', 'add', 'record', 'show',
    'check', 'which', 'who', 'today', 'i', 'sold', 'added',
    'आज', 'मैंने', 'किस', 'कितना',
    'ನಾನು', 'ಇಂದು', 'ಯಾವ', 'ಎಷ್ಟು', 'ಸಾಲ', 'ಹೊಸ',
    'আমি', 'আজ', 'কোন', 'কত', 'বাকি',
    'நான்', 'இன்று', 'எந்த', 'எவ்வளவு',
    'నేను', 'ఈరోజు', 'ఏ', 'ఎంత',
  ]);
  for (const rx of patterns) {
    const m = cleaned.match(rx);
    if (m?.[1]) {
      const candidate = m[1].trim();
      const firstWord = candidate.split(/\s+/)[0].toLowerCase();
      if (!stopWords.has(firstWord) && candidate.length >= 2) {
        return candidate.replace(/\b[a-z]/g, (c) => c.toUpperCase());
      }
    }
  }
  return null;
}

function extractUnknownProductName(segment: string): string | null {
  const stripped = normalizeDigitsAndNumbers(segment)
    .replace(/\d+(?:\.\d+)?/g, ' ')
    .replace(
      /(?:^|\s)(?:aaj|kal|maine|main|humne|becha|beche|bechi|bikri|sold|sell|sale|of|aaye|aaya|aayi|hain|hai|stock|mein|me|add|added|karo|karna|kar|naya|new|samaan|item|product|list|rupaye|rupees|rupee|rs|per|ek|ka|ke|ki|ko|se|aur|and|to|in|kg|kgs|kilo|kilos|kilogram|kilograms|packet|packets|litre|litres|liter|liters|piece|pieces|box|bag|daam|price|rate|please|आज|मैंने|बेचा|बेचे|आए|हैं|जोड़ो|ऐड|करो|नया|सामान|रुपये|पैकेट|किलो|ನಾನು|ಇಂದು|ಮಾರಿದ್ದೇನೆ|ಮಾರಿದೆ|ಮಾರಾಟ|ಬಂದಿದೆ|ಸೇರಿಸಿ|ಹೊಸ|ಸರಕು|ರೂಪಾಯಿ|ಕೆಜಿ|ಕಿಲೋ|ಪ್ಯಾಕೆಟ್|ಲೀಟರ್|আমি|আজ|বিক্রি|করেছি|বেচেছি|এসেছে|যোগ|করুন|নতুন|মাল|টাকা|কেজি|প্যাকেট|நான்|விற்றேன்|வந்தது|சேர்|புதிய|சரக்கு|கிலோ|பாக்கெட்|ரூபாய்|నేను|అమ్మాను|వచ్చింది|చేర్చండి|కొత్త|సరుకు|కిలో|ప్యాకెట్|రూపాయలు)(?=\s|$|[.,!?।])/gi,
      ' ',
    )
    .replace(/[,.;:!?।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (stripped.length >= 2 && stripped.length <= 40) {
    // Preserve native scripts as spoken; title-case Latin product names
    return /^[a-z0-9\s-]+$/i.test(stripped)
      ? stripped.replace(/\b[a-z]/g, (c) => c.toUpperCase())
      : stripped;
  }
  return null;
}

export function buildFollowUpQuestion(
  field: NonNullable<ParsedCommand['missingField']>,
  lang: LanguageCode,
  ctx: {
    itemName?: string;
    unit?: string;
    customerName?: string;
    intent?: AssistantIntent;
  } = {},
): string {
  const item = ctx.itemName ?? '';
  const unit = ctx.unit ?? 'packet';
  const customer = ctx.customerName ?? '';

  if (field === 'unknown_product') {
    switch (lang) {
      case 'english':
        return `"${item}" is not in your shop list yet. Would you like to add it?`;
      case 'hindi':
        return `यह सामान (${item}) अभी लिस्ट में नहीं है। क्या इसे जोड़ना है?`;
      case 'kannada':
        return `${item} ಇನ್ನೂ ನಿಮ್ಮ ಅಂಗಡಿ ಪಟ್ಟಿಯಲ್ಲಿ ಇಲ್ಲ. ಇದನ್ನು ಸೇರಿಸಬೇಕೇ?`;
      case 'bengali':
        return `${item} এখনো আপনার দোকানের তালিকায় নেই। এটি যোগ করতে চান?`;
      case 'tamil':
        return `${item} உங்கள் கடை பட்டியலில் இல்லை. இதை சேர்க்கலாமா?`;
      case 'telugu':
        return `${item} ఇంకా మీ దుకాణం జాబితాలో లేదు. దీన్ని చేర్చాలా?`;
      default:
        return `Yeh samaan (${item}) abhi list mein nahi hai. Kya ise add karna hai?`;
    }
  }

  if (field === 'quantity') {
    const isSale = ctx.intent === 'record_sale';
    switch (lang) {
      case 'english':
        return `How many ${unit} of ${item}?`;
      case 'hindi':
        return isSale ? `कितने ${unit} ${item} बेचे थे?` : `कितने ${unit} ${item} जोड़ने हैं?`;
      case 'kannada':
        return isSale ? `ಎಷ್ಟು ${unit} ${item} ಮಾರಿದ್ದೀರಿ?` : `ಎಷ್ಟು ${unit} ${item} ಸೇರಿಸಬೇಕು?`;
      case 'bengali':
        return isSale ? `কত ${unit} ${item} বিক্রি করেছেন?` : `কত ${unit} ${item} যোগ করতে হবে?`;
      case 'tamil':
        return `எத்தனை ${unit} ${item}?`;
      case 'telugu':
        return `ఎన్ని ${unit} ${item}?`;
      default:
        return isSale ? `Kitne ${unit} ${item} beche the?` : `Kitne ${unit} ${item} add karne hain?`;
    }
  }

  if (field === 'price') {
    switch (lang) {
      case 'english':
        return `What is the price of 1 ${unit} of ${item}?`;
      case 'hindi':
        return `एक ${unit} ${item} का दाम कितना है?`;
      case 'kannada':
        return `1 ${unit} ${item} ಬೆಲೆ ಎಷ್ಟು ರೂಪಾಯಿ?`;
      case 'bengali':
        return `১ ${unit} ${item}-এর দাম কত টাকা?`;
      case 'tamil':
        return `1 ${unit} ${item} விலை எவ்வளவு?`;
      case 'telugu':
        return `1 ${unit} ${item} ధర ఎంత?`;
      default:
        return `Ek ${unit} ${item} ka daam kitna hai?`;
    }
  }

  if (field === 'product') {
    switch (lang) {
      case 'english':
        return 'Which item would you like to add? Tell me the item name, quantity, and price.';
      case 'hindi':
        return 'कौन सा सामान जोड़ना है? नाम, मात्रा और दाम बताएँ।';
      case 'kannada':
        return 'ಯಾವ ಹೊಸ ಸರಕು ಸೇರಿಸಬೇಕು? ಹೆಸರು, ಪ್ರಮಾಣ ಮತ್ತು ಬೆಲೆ ಹೇಳಿ.';
      case 'bengali':
        return 'কোন নতুন মাল যোগ করতে চান? নাম, পরিমাণ এবং দাম বলুন।';
      case 'tamil':
        return 'எந்த புதிய பொருள் சேர்க்க வேண்டும்? பெயர், அளவு மற்றும் விலை சொல்லுங்கள்.';
      case 'telugu':
        return 'ఏ కొత్త సరుకు చేర్చాలి? పేరు, పరిమాణం మరియు ధర చెప్పండి.';
      default:
        return 'Kaun sa samaan add karna hai? Naam, ginti aur daam batayein (jaise: Chai patti, 20 packet, 50 rupaye).';
    }
  }

  if (field === 'customer_name') {
    switch (lang) {
      case 'english':
        return 'Which customer name should I save this under?';
      case 'hindi':
        return 'किस ग्राहक के नाम पर लिखना है?';
      case 'kannada':
        return 'ಯಾವ ಗ್ರಾಹಕರ ಹೆಸರಿನಲ್ಲಿ ಬರೆಯಬೇಕು?';
      case 'bengali':
        return 'কোন কাস্টমারের নামে লিখব?';
      case 'tamil':
        return 'எந்த வாடிக்கையாளர் பெயரில் பதிவு செய்ய வேண்டும்?';
      case 'telugu':
        return 'ఏ కస్టమర్ పేరు మీద రాయాలి?';
      default:
        return 'Kis customer ke naam par likhna hai?';
    }
  }

  // amount
  switch (lang) {
    case 'english':
      return `How many rupees for ${customer}?`;
    case 'hindi':
      return `${customer} के कितने रुपये लिखने हैं?`;
    case 'kannada':
      return `${customer} ಅವರ ಎಷ್ಟು ರೂಪಾಯಿ ಬರೆಯಬೇಕು?`;
    case 'bengali':
      return `${customer}-এর কত টাকা লিখব?`;
    case 'tamil':
      return `${customer} பெயரில் எவ்வளவு ரூபாய்?`;
    case 'telugu':
      return `${customer} పేరు మీద ఎంత రూపాయలు రాయాలి?`;
    default:
      return `${customer} ke kitne rupaye likhne hain?`;
  }
}

export function buildConfirmationPrompt(
  intent: AssistantIntent,
  items: ParsedLineItem[],
  customerName: string | null,
  amount: number | null,
  lang: LanguageCode,
): string {
  const joinWord =
    lang === 'english'
      ? ' and '
      : lang === 'kannada'
        ? ' ಮತ್ತು '
        : lang === 'bengali'
          ? ' এবং '
          : lang === 'tamil'
            ? ' மற்றும் '
            : lang === 'telugu'
              ? ' మరియు '
              : lang === 'hindi'
                ? ' और '
                : ' aur ';

  const formatItems = () =>
    items
      .map((it) => {
        const name = it.matchedProductName ?? it.productName;
        const qty = it.quantity ?? 0;
        const pricePart =
          it.unitPrice != null ? ` (₹${it.unitPrice}/${it.unit})` : '';
        return `${qty} ${it.unit} ${name}${pricePart}`;
      })
      .join(joinWord);

  if (intent === 'record_sale') {
    const total = items.reduce(
      (sum, it) =>
        it.quantity != null && it.unitPrice != null
          ? sum + it.quantity * it.unitPrice
          : sum,
      0,
    );
    const hasAllPrices = items.every((it) => it.unitPrice != null);
    const hasTotal = hasAllPrices && total > 0;

    switch (lang) {
      case 'english':
        return `Got it! You sold ${formatItems()}${hasTotal ? ` for ₹${total}` : ''}. Should I save this sale?`;
      case 'hindi':
        return `अच्छा! आपने ${formatItems()}${hasTotal ? `, कुल ₹${total}` : ''} बेचा। क्या मैं इसे सेव कर दूँ?`;
      case 'kannada':
        return `ಸರಿ! ನೀವು ${formatItems()}${hasTotal ? `, ಒಟ್ಟು ₹${total}` : ''} ಮಾರಿದ್ದೀರಿ. ಇದನ್ನು ಉಳಿಸಬೇಕೇ?`;
      case 'bengali':
        return `ঠিক আছে! আপনি ${formatItems()}${hasTotal ? `, মোট ₹${total}` : ''} বিক্রি করেছেন। এটি কি সেভ করব?`;
      case 'tamil':
        return `சரி! நீங்கள் ${formatItems()}${hasTotal ? `, மொத்தம் ₹${total}` : ''} விற்றீர்கள். சேமிக்கலாமா?`;
      case 'telugu':
        return `సరే! మీరు ${formatItems()}${hasTotal ? `, మొత్తం ₹${total}` : ''} అమ్మారు. సేవ్ చేయాలా?`;
      default:
        return `Achha! Aapne ${formatItems()}${hasTotal ? ` (Kul ₹${total})` : ''} becha. Kya main ise save kar doon?`;
    }
  }

  if (intent === 'add_stock') {
    switch (lang) {
      case 'english':
        return `Add ${formatItems()} to your stock?`;
      case 'hindi':
        return `${formatItems()} स्टॉक में जोड़ दूँ?`;
      case 'kannada':
        return `${formatItems()} ಅಂಗಡಿ ಸರಕಿಗೆ ಸೇರಿಸಬೇಕೇ?`;
      case 'bengali':
        return `${formatItems()} স্টকে যোগ করব?`;
      case 'tamil':
        return `${formatItems()} சரக்கில் சேர்க்கலாமா?`;
      case 'telugu':
        return `${formatItems()} స్టాక్‌లో చేర్చాలా?`;
      default:
        return `${formatItems()} stock mein add kar doon?`;
    }
  }

  if (intent === 'add_product') {
    const it = items[0];
    const name = it?.productName ?? 'Item';
    const qty = it?.quantity ?? 0;
    const unit = it?.unit ?? 'packet';
    const price = it?.unitPrice;
    switch (lang) {
      case 'english':
        return `Add new item ${name}, ${qty} ${unit}${price ? ` at ₹${price} per ${unit}` : ''}. Save it?`;
      case 'hindi':
        return `नया सामान ${name}, ${qty} ${unit}${price ? `, ₹${price} प्रति ${unit}` : ''} जोड़ दूँ?`;
      case 'kannada':
        return `ಹೊಸ ಸರಕು ${name}, ${qty} ${unit}${price ? `, ₹${price} ಪ್ರತಿ ${unit}` : ''} ಪಟ್ಟಿಗೆ ಸೇರಿಸಬೇಕೇ?`;
      case 'bengali':
        return `নতুন মাল ${name}, ${qty} ${unit}${price ? `, ₹${price} প্রতি ${unit}` : ''} যোগ করব?`;
      case 'tamil':
        return `புதிய பொருள் ${name}, ${qty} ${unit}${price ? `, ₹${price}` : ''} சேர்க்கலாமா?`;
      case 'telugu':
        return `కొత్త సరుకు ${name}, ${qty} ${unit}${price ? `, ₹${price}` : ''} చేర్చాలా?`;
      default:
        return `Naya samaan ${name} (${qty} ${unit}${price ? `, ₹${price} per ${unit}` : ''}) list mein add kar doon?`;
    }
  }

  if (intent === 'record_credit') {
    switch (lang) {
      case 'english':
        return `Add ₹${amount ?? 0} pending credit under ${customerName ?? 'customer'}?`;
      case 'hindi':
        return `${customerName ?? 'ग्राहक'} के नाम ₹${amount ?? 0} उधार जोड़ दूँ?`;
      case 'kannada':
        return `${customerName ?? 'ಗ್ರಾಹಕ'} ಅವರ ಹೆಸರಿನಲ್ಲಿ ₹${amount ?? 0} ಸಾಲ ಉಳಿಸಬೇಕೇ?`;
      case 'bengali':
        return `${customerName ?? 'কাস্টমার'}-এর নামে ₹${amount ?? 0} বাকি লিখব?`;
      case 'tamil':
        return `${customerName ?? 'வாடிக்கையாளர்'} பெயரில் ₹${amount ?? 0} கடன் சேமிக்கலாமா?`;
      case 'telugu':
        return `${customerName ?? 'కస్టమర్'} పేరు మీద ₹${amount ?? 0} అప్పు సేవ్ చేయాలా?`;
      default:
        return `${customerName ?? 'Customer'} ke naam ₹${amount ?? 0} udhaar add kar doon?`;
    }
  }

  if (intent === 'record_payment') {
    switch (lang) {
      case 'english':
        return `Record ₹${amount ?? 0} payment received from ${customerName ?? 'customer'}?`;
      case 'hindi':
        return `${customerName ?? 'ग्राहक'} से ₹${amount ?? 0} जमा हुए, सेव कर दूँ?`;
      case 'kannada':
        return `${customerName ?? 'ಗ್ರಾಹಕ'} ಅವರಿಂದ ₹${amount ?? 0} ಜಮಾ ಆಗಿದೆ, ಉಳಿಸಬೇಕೇ?`;
      case 'bengali':
        return `${customerName ?? 'কাস্টমার'}-এর কাছ থেকে ₹${amount ?? 0} জমা হয়েছে, সেভ করব?`;
      case 'tamil':
        return `${customerName ?? 'வாடிக்கையாளர்'} ₹${amount ?? 0} செலுத்தினார், சேமிக்கலாமா?`;
      case 'telugu':
        return `${customerName ?? 'కస్టమర్'} నుండి ₹${amount ?? 0} అందింది, సేవ్ చేయాలా?`;
      default:
        return `${customerName ?? 'Customer'} se ₹${amount ?? 0} jama hue, save kar doon?`;
    }
  }

  return lang === 'english'
    ? 'Please confirm if you want to save this.'
    : lang === 'kannada'
      ? 'ಇದನ್ನು ಉಳಿಸಬೇಕೇ ಎಂದು ದೃಢೀಕರಿಸಿ.'
      : 'Kya main ise save kar doon?';
}

export function parseVoiceCommandLocal(
  rawTranscript: string,
  catalog: Product[],
  lang: LanguageCode = 'hinglish',
): ParsedCommand {
  const trimmed = rawTranscript.trim();
  if (!trimmed) {
    return {
      intent: 'unknown',
      rawTranscript,
      items: [],
      customerName: null,
      amount: null,
      missingField: null,
      followUpQuestion:
        lang === 'english'
          ? 'No worries! Please speak once more.'
          : lang === 'kannada'
            ? 'ಪರವಾಗಿಲ್ಲ! ದಯವಿಟ್ಟು ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.'
            : 'Koi baat nahi! Ek baar phir boliye.',
      confirmationPrompt: null,
      confidence: 0,
      source: 'local',
    };
  }

  const normalized = normalizeDigitsAndNumbers(trimmed);
  const lower = normalized.toLowerCase();

  const hasSaleActionWord =
    /(?:becha|beche|bechi|sold|sell|bika|bike|बेचा|बेचे|बिका|ಮಾರಿದ್ದೇನೆ|ಮಾರಿದೆ|ಮಾರಿದ್ದೆ|বিক্রি করেছি|বেচেছি|விற்றேன்|అమ్మాను)/i.test(
      lower,
    );

  // 1. CHECK DAILY SALES intent
  const isCheckSales =
    /(?:aaj|today|आज|ಇಂದಿನ|ಇಂದು|আজকের|আজ|இன்றைய|ఈరోజు).*(?:kitni|kya|batao|total|show|check|how much|कितनी|बताओ|ಎಷ್ಟು|ಹೇಳಿ|ಕೊಡಿ|কত|দেখাও|எவ்வளவு|ఎంత).*(?:bikri|sale|sales|kamai|कमाई|बिक्री|ಮಾರಾಟ|বিক্রি|விற்பனை|అమ్మకాలు)/i.test(
      lower,
    ) ||
    /(?:bikri|sale|sales|बिक्री|ಮಾರಾಟ|বিক্রি|விற்பனை|అమ్మకాలు).*(?:batao|kitni|hui|show|total|check|बताओ|कितनी|ಎಷ್ಟು|ತೋರಿಸಿ|কত|எவ்வளவு|ఎంత)/i.test(
      lower,
    ) ||
    /(?:aaj ki bikri|today.?s? sales?|daily sales|hisaab batao|आज की बिक्री|ಇಂದಿನ ಮಾರಾಟ|আজকের বিক্রি|இன்றைய விற்பனை|ఈరోజు అమ్మకాలు)/i.test(
      lower,
    );

  if (isCheckSales && !hasSaleActionWord) {
    return {
      intent: 'check_sales',
      rawTranscript: trimmed,
      items: [],
      customerName: null,
      amount: null,
      missingField: null,
      followUpQuestion: null,
      confirmationPrompt: null,
      confidence: 0.95,
      source: 'local',
    };
  }

  // 2. CHECK CREDIT intent
  const isCheckCredit =
    /(?:kis|kiska|kitna|which|who|show|check|list|batao|किस|कितना|किसका|ಯಾವ|ಯಾರ|ಎಷ್ಟು|কোন|কার|কত|எந்த|யார்|ఏ|ఎవరి).*(?:udhaar|udhar|credit|baaki|baki|pending|उधार|बाकी|ಸಾಲ|ಬಾಕಿ|বাকি|ধার|கடன்|பாக்கி|అప్పు|బాకీ)/i.test(
      lower,
    ) ||
    /(?:udhaar|udhar|credit|उधार|ಸಾಲ|বাকি|கடன்|అప్పు).*(?:baaki|baki|kitna|batao|list|pending|बाकी|कितना|ಬಾಕಿ|ಎಷ್ಟು|আছে|কত|உள்ளது|ఉంది)/i.test(
      lower,
    );

  if (
    isCheckCredit &&
    !/(?:liya|diya|add|jama|paid|payment|took|लिया|दिया|जमा|ತೆಗೆದುಕೊಂಡ|ಕೊಟ್ಟರು|ಜಮಾ|নিয়েছে|দিয়েছে|வாங்கினார்|తీసుకున్నారు)/i.test(
      lower,
    )
  ) {
    return {
      intent: 'check_credit',
      rawTranscript: trimmed,
      items: [],
      customerName: extractCustomerName(trimmed),
      amount: null,
      missingField: null,
      followUpQuestion: null,
      confirmationPrompt: null,
      confidence: 0.95,
      source: 'local',
    };
  }

  // 3. CHECK STOCK intent
  const isCheckStock =
    /(?:kitna|how much|check|show|batao|कितना|ಎಷ್ಟು|কত|எவ்வளவு|ఎంత).*(?:stock|samaan|inventory|baaki|स्टॉक|सामान|ಸರಕು|ಸ್ಟಾಕ್|মাল|স্টক|சரக்கு|సరుకు)/i.test(
      lower,
    ) && !/(?:add|aaye|aaya|jodo|लाया|आए|जोड़ो|ऐड|ಸೇರಿಸಿ|ಬಂದಿದೆ|যোগ|এসেছে|சேர்|చేర్చండి)/i.test(lower);

  if (isCheckStock) {
    const matched = matchProductInCatalog(lower, catalog);
    return {
      intent: 'check_stock',
      rawTranscript: trimmed,
      items: matched.product
        ? [
            {
              productName: matched.product.name,
              matchedProductId: matched.product.id,
              matchedProductName: matched.product.name,
              quantity: matched.product.stockQty,
              unit: matched.product.unit,
              unitPrice: matched.product.pricePerUnit,
              isUnknownProduct: false,
              availableStock: matched.product.stockQty,
            },
          ]
        : [],
      customerName: null,
      amount: null,
      missingField: null,
      followUpQuestion: null,
      confirmationPrompt: null,
      confidence: 0.9,
      source: 'local',
    };
  }

  // 4. CUSTOMER CREDIT / PAYMENT intent
  const isPayment =
    /(?:jama|wapas|vapas|paid|payment|diya|diye|chukaya|जमा|वापस|दिए|दिया|ಜಮಾ|ವಾಪಸ್|ಕೊಟ್ಟರು|জমা|দিয়েছে|செலுத்தினார்|చెల్లించారు)/i.test(
      lower,
    ) &&
    /(?:udhaar|udhar|credit|rupaye|rupees|rs|रुपये|उधार|jama|paid|ಸಾಲ|ರೂಪಾಯಿ|ಜಮಾ|বাকি|টাকা|கடன்|ரூபாய்|అప్పు|రూపాయలు)/i.test(
      lower,
    );

  const isCredit =
    /(?:udhaar|udhar|credit|khata|baaki likh|उधार|खाता|ಸಾಲ|বাকি|ধার|கடன்|అప్పు)/i.test(lower) &&
    !isPayment;

  if (isCredit || isPayment) {
    const intent: AssistantIntent = isPayment ? 'record_payment' : 'record_credit';
    const customerName = extractCustomerName(trimmed);
    const amountMatch = lower.match(/(\d+(?:\.\d+)?)/);
    const amount = amountMatch ? Number(amountMatch[1]) : null;

    if (!customerName) {
      return {
        intent,
        rawTranscript: trimmed,
        items: [],
        customerName: null,
        amount,
        missingField: 'customer_name',
        followUpQuestion: buildFollowUpQuestion('customer_name', lang),
        confirmationPrompt: null,
        confidence: 0.85,
        source: 'local',
      };
    }

    if (!amount || amount <= 0) {
      return {
        intent,
        rawTranscript: trimmed,
        items: [],
        customerName,
        amount: null,
        missingField: 'amount',
        followUpQuestion: buildFollowUpQuestion('amount', lang, { customerName }),
        confirmationPrompt: null,
        confidence: 0.85,
        source: 'local',
      };
    }

    return {
      intent,
      rawTranscript: trimmed,
      items: [],
      customerName,
      amount,
      missingField: null,
      followUpQuestion: null,
      confirmationPrompt: buildConfirmationPrompt(intent, [], customerName, amount, lang),
      confidence: 0.94,
      source: 'local',
    };
  }

  // 5. Determine whether ADD PRODUCT, ADD STOCK, or RECORD SALE
  const explicitAddProduct =
    /(?:naya samaan|new item|new product|नया सामान|ಹೊಸ ಸರಕು|নতুন মাল|புதிய சரக்கு|కొత్త సరుకు)/i.test(
      lower,
    ) ||
    (/(?:add karo|jodo|ऐड करो|जोड़ो|add|ಸೇರಿಸಿ|যোগ|சேர்|చేర్చండి)/i.test(lower) &&
      /(?:per|prati|rupaye|rupees|rs|daam|price|rate|रुपये|ರೂಪಾಯಿ|টাকা|ரூபாய்|రూపాయలు)/i.test(lower));

  const explicitAddStock =
    /(?:aaye hain|aaya hai|aayi hai|stock mein|add stock|add new stock|added|restock|kharida|mangwaya|आए हैं|आया है|स्टॉक में|स्टॉक जोड़ो|stock add|ಬಂದಿದೆ|ಸ್ಟಾಕ್ ಸೇರಿಸಿ|এসেছে|স্টক যোগ|வந்தது|వచ్చింది)/i.test(
      lower,
    ) ||
    (/(?:add karo|add|jodo|ऐड करो|ಸೇರಿಸಿ|যোগ|சேர்|చేర్చండి)/i.test(lower) && !hasSaleActionWord);

  const explicitSale =
    hasSaleActionWord || /(?:bikri|sale|ಮಾರಾಟ|বিক্রি|விற்பனை|అమ్మకం)/i.test(lower);

  // Split multi-item commands by localized conjunctions
  const rawSegments = normalized
    .split(/\s+(?:aur|and|और|ಮತ್ತು|এবং|আর|மற்றும்|మరియు|\+)\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const globalPrice = extractPriceFromText(normalized);

  const parsedItems: ParsedLineItem[] = [];
  for (const seg of rawSegments) {
    const segLower = seg.toLowerCase();
    // Strip price clause before extracting quantity so unit price never overrides quantity
    const segWithoutPrice = segLower
      .replace(
        /(\d+(?:\.\d+)?)\s*(?:rupaye|rupees|rupee|rs|रुपये|रुपए|ರೂಪಾಯಿ|টাকা|ரூபாய்|రూపాయలు|₹)\s*(?:per|har|ek|prati|ka|ke|ki)?\s*(?:kg|kilo|packet|packets|litre|liter|piece|pieces|पैकेट|किलो|ಕೆಜಿ|ಪ್ಯಾಕೆಟ್|কেজি|প্যাকেট)?/gi,
        ' ',
      )
      .replace(/(?:daam|rate|price|kimat|दाम|कीमत|ಬೆಲೆ|দাম)\s*(?:hai|is|:)?\s*\d+(?:\.\d+)?/gi, ' ');

    const qtyMatch = segWithoutPrice.match(/(\d+(?:\.\d+)?)/);
    const quantity = qtyMatch ? Number(qtyMatch[1]) : null;
    const matched = matchProductInCatalog(segLower, catalog);
    const segPrice = extractPriceFromText(seg) ?? globalPrice;

    if (matched.product) {
      const unit = extractUnit(segWithoutPrice, matched.product.unit);
      parsedItems.push({
        productName: matched.product.name,
        matchedProductId: matched.product.id,
        matchedProductName: matched.product.name,
        quantity,
        unit,
        unitPrice: segPrice ?? matched.product.pricePerUnit,
        isUnknownProduct: false,
        availableStock: matched.product.stockQty,
      });
    } else if (matched.canonicalName) {
      const unit = extractUnit(segWithoutPrice, matched.defaultUnit);
      parsedItems.push({
        productName: matched.canonicalName,
        matchedProductId: null,
        matchedProductName: null,
        quantity,
        unit,
        unitPrice: segPrice,
        isUnknownProduct: true,
        availableStock: null,
      });
    } else {
      const extractedName = extractUnknownProductName(segWithoutPrice);
      if (extractedName) {
        const unit = extractUnit(segWithoutPrice, 'packet');
        parsedItems.push({
          productName: extractedName,
          matchedProductId: null,
          matchedProductName: null,
          quantity,
          unit,
          unitPrice: segPrice,
          isUnknownProduct: true,
          availableStock: null,
        });
      }
    }
  }

  let intent: AssistantIntent = 'unknown';
  if (explicitAddProduct) {
    intent =
      parsedItems.length === 1 && !parsedItems[0].isUnknownProduct
        ? 'add_stock'
        : 'add_product';
  } else if (explicitSale) {
    intent = 'record_sale';
  } else if (explicitAddStock) {
    intent =
      parsedItems.length === 1 && parsedItems[0].isUnknownProduct
        ? 'add_product'
        : 'add_stock';
  } else if (parsedItems.length > 0 && parsedItems.some((it) => it.quantity !== null)) {
    intent = 'record_sale';
  }

  // Case: user simply said "Naya samaan add karo" / "ಹೊಸ ಸರಕು ಸೇರಿಸಿ" with no item details yet
  if ((intent === 'add_product' || intent === 'add_stock') && parsedItems.length === 0) {
    return {
      intent: 'add_product',
      rawTranscript: trimmed,
      items: [],
      customerName: null,
      amount: null,
      missingField: 'product',
      followUpQuestion: buildFollowUpQuestion('product', lang),
      confirmationPrompt: null,
      confidence: 0.85,
      source: 'local',
    };
  }

  if (intent === 'unknown' || parsedItems.length === 0) {
    const fallbackHint =
      lang === 'english'
        ? 'No worries! Please speak once more, for example: "I sold 5 kilograms of rice."'
        : lang === 'kannada'
          ? 'ಪರವಾಗಿಲ್ಲ! ದಯವಿಟ್ಟು ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ. ಉದಾಹರಣೆಗೆ: "ನಾನು 5 ಕೆಜಿ ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ."'
          : lang === 'hindi'
            ? 'कोई बात नहीं! एक बार फिर बोलिए। जैसे: "मैंने 5 किलो चावल बेचा।"'
            : lang === 'bengali'
              ? 'কোনো ব্যাপার না! আবার বলুন। যেমন: "আমি ৫ কেজি চাল বিক্রি করেছি।"'
              : 'Koi baat nahi! Ek baar phir boliye. Jaise: "Maine 5 kilo chawal becha."';
    return {
      intent: 'unknown',
      rawTranscript: trimmed,
      items: [],
      customerName: null,
      amount: null,
      missingField: null,
      followUpQuestion: fallbackHint,
      confirmationPrompt: null,
      confidence: 0.2,
      source: 'local',
    };
  }

  // Check if product is unknown during a sale
  const unknownItem = parsedItems.find((it) => it.isUnknownProduct);
  if (intent === 'record_sale' && unknownItem) {
    return {
      intent: 'record_sale',
      rawTranscript: trimmed,
      items: parsedItems,
      customerName: null,
      amount: null,
      missingField: 'unknown_product',
      followUpQuestion: buildFollowUpQuestion('unknown_product', lang, {
        itemName: unknownItem.productName,
      }),
      confirmationPrompt: null,
      confidence: 0.8,
      source: 'local',
    };
  }

  // Check if quantity is missing on any item (never invent quantity!)
  const missingQtyItem = parsedItems.find(
    (it) => it.quantity === null || it.quantity <= 0,
  );
  if (missingQtyItem) {
    const itemName = missingQtyItem.matchedProductName ?? missingQtyItem.productName;
    return {
      intent,
      rawTranscript: trimmed,
      items: parsedItems,
      customerName: null,
      amount: null,
      missingField: 'quantity',
      followUpQuestion: buildFollowUpQuestion('quantity', lang, {
        itemName,
        unit: missingQtyItem.unit,
        intent,
      }),
      confirmationPrompt: null,
      confidence: 0.85,
      source: 'local',
    };
  }

  // Check if price is missing on an item during sale or new product (never invent price!)
  const missingPriceItem = parsedItems.find((it) => it.unitPrice === null);
  if ((intent === 'record_sale' || intent === 'add_product') && missingPriceItem) {
    const itemName = missingPriceItem.matchedProductName ?? missingPriceItem.productName;
    return {
      intent,
      rawTranscript: trimmed,
      items: parsedItems,
      customerName: null,
      amount: null,
      missingField: 'price',
      followUpQuestion: buildFollowUpQuestion('price', lang, {
        itemName,
        unit: missingPriceItem.unit,
      }),
      confirmationPrompt: null,
      confidence: 0.88,
      source: 'local',
    };
  }

  return {
    intent,
    rawTranscript: trimmed,
    items: parsedItems,
    customerName: null,
    amount: null,
    missingField: null,
    followUpQuestion: null,
    confirmationPrompt: buildConfirmationPrompt(intent, parsedItems, null, null, lang),
    confidence: 0.93,
    source: 'local',
  };
}
