import { Type, type FunctionDeclaration } from '@google/genai';
import { buildConfirmationPrompt } from '../src/lib/nlu';
import type {
  LanguageCode,
  ParsedCommand,
  ParsedLineItem,
  Product,
  ShopSnapshot,
} from '../src/lib/types';
import type { AwaazDatabase } from './db';

export const LIVE_AUDIO_MODEL = 'gemini-3.8-live';
export const TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';
export const LIVE_VOICE_NAME = 'Kore';

const LANGUAGE_INSTRUCTIONS: Record<LanguageCode, string> = {
  english:
    'Primary language: Natural Indian English. Respond clearly in warm, simple English. If the shopkeeper mixes in Hindi, Kannada, or another Indian language, understand it seamlessly and reply in the language they are using unless they ask to stay in English.',
  hindi:
    'Primary language: Hindi (हिंदी). Always respond in clear, natural, everyday spoken Hindi (not overly formal Sanskritized Hindi). Understand Indian English and Hinglish words naturally.',
  kannada:
    'Primary language: Kannada (ಕನ್ನಡ). Always respond in clear, natural, everyday spoken Kannada with accurate Kannada pronunciation. Understand English-Kannada code-mixing (Kanglish) seamlessly without forcing English replies.',
  bengali:
    'Primary language: Bengali (বাংলা). Always respond in warm, natural, everyday spoken Bengali. Understand English-Bengali mixed speech naturally.',
  tamil:
    'Primary language: Tamil (தமிழ்). Always respond in warm, natural, everyday spoken Tamil. Understand English-Tamil mixed speech naturally.',
  telugu:
    'Primary language: Telugu (తెలుగు). Always respond in warm, natural, everyday spoken Telugu. Understand English-Telugu mixed speech naturally.',
  hinglish:
    'Primary language: Hinglish (natural conversational mix of Hindi and English used by Indian shopkeepers). Keep sentences friendly, short, and effortless to understand.',
};

export function buildShopkeeperSystemInstruction(
  snapshot: ShopSnapshot,
  language: LanguageCode,
): string {
  const { shop, products, summary, customers } = snapshot;
  const langRule = LANGUAGE_INSTRUCTIONS[language] ?? LANGUAGE_INSTRUCTIONS.english;

  const catalogLines =
    products.length > 0
      ? products
          .slice(0, 40)
          .map(
            (p) =>
              `- ${p.name}: ${p.stockQty} ${p.unit}, price ${
                p.pricePerUnit !== null ? `₹${p.pricePerUnit}/${p.unit}` : 'not set'
              }${p.aliases.length ? ` (aliases: ${p.aliases.join(', ')})` : ''}`,
          )
          .join('\n')
      : '- No products added yet.';

  const creditLines =
    customers.filter((c) => c.balance > 0).length > 0
      ? customers
          .filter((c) => c.balance > 0)
          .slice(0, 20)
          .map((c) => `- ${c.name}: ₹${c.balance} pending`)
          .join('\n')
      : '- No pending customer credit right now.';

  return [
    `You are AwaazSaathi, an advanced, warm, human-like conversational voice AI assistant for Indian small shopkeepers, kirana store owners, and local business owners.`,
    `Shop Profile: "${shop.shopName}" owned by ${shop.ownerName}${
      shop.isDemo ? ' (Demo Store)' : ''
    }.`,
    '',
    'LANGUAGE & VOICE RULES:',
    `- ${langRule}`,
    '- Understand Indian English accents, Hindi accents, Kannada speech, regional accents, fast or slow speaking speeds, incomplete sentences, and natural code-switching (English+Hindi, English+Kannada, etc.).',
    '- Ignore irrelevant background shop noises (traffic, fans, distant voices, clinking). Focus on the shopkeeper speaking to you.',
    '- Speak in a natural, friendly, clear voice with appropriate pacing and pauses. Never read out markdown symbols, asterisks, slashes, or database field names.',
    '- Pronounce Indian Rupee amounts clearly (e.g., "three hundred rupees" / "तीन सौ रुपये" / "ಮೂರು ನೂರು ರೂಪಾಯಿ").',
    '- Wait until the shopkeeper finishes their thought. If they interrupt you, stop gracefully and listen to what they say next.',
    '',
    'CONVERSATIONAL INTELLIGENCE:',
    '- You are a full conversational AI — NOT a rigid keyword command bot.',
    '- Maintain full context across the entire conversation so follow-up questions work naturally without repeating everything.',
    '- Answer general questions, explain business/accounting concepts simply, help calculate daily sales, bills, purchase vs selling prices, profit/margins, expenses, customer orders, and give practical shopkeeper advice.',
    '- When key details are missing (e.g., quantity, price, or customer name), ask one short, natural clarifying question instead of guessing.',
    '- NEVER invent sales records, inventory quantities, prices, or customer balances. Always rely on the shop data below or call the read tools (`get_shop_summary`, `get_inventory`, `get_customer_credit`) for up-to-date numbers.',
    '- Use `calculate_business_math` whenever doing multi-item bills, totals, or profit calculations so your arithmetic is 100% accurate.',
    '',
    'CONSEQUENTIAL DATA CHANGES (CONFIRMATION REQUIRED):',
    '- Never claim a sale, stock addition, new product, or customer credit/payment is already saved until the shopkeeper confirms it.',
    '- Whenever the shopkeeper wants to record a sale, add stock, add a new product, or record customer credit/payment and you have the needed details, call the corresponding `propose_*` tool (`propose_sale`, `propose_stock_addition`, `propose_new_product`, or `propose_credit_or_payment`).',
    '- Calling a `propose_*` tool opens a clear Confirm & Save card on the shopkeeper’s screen. Briefly state the calculated total/details and ask them to tap Confirm & Save (or tell you if they want to change anything).',
    '',
    'CURRENT SHOP SNAPSHOT:',
    `Today's Sales: ₹${summary.todaySalesTotal} (${summary.todaySalesCount} sales)`,
    `Yesterday's Sales: ₹${summary.yesterdaySalesTotal} (${summary.yesterdaySalesCount} sales)`,
    `Total Pending Credit: ₹${summary.totalCreditOutstanding} across ${summary.creditCustomerCount} customers`,
    'Current Products:',
    catalogLines,
    'Customers with Pending Credit:',
    creditLines,
  ].join('\n');
}

export function buildTranscriptionPrompt(
  language: LanguageCode,
  catalog: Product[],
): string {
  const productNames = catalog
    .slice(0, 30)
    .map((p) => (p.aliases.length ? `${p.name} (${p.aliases.join(', ')})` : p.name))
    .join('; ');

  return [
    'Transcribe the spoken audio accurately into clean, properly punctuated text.',
    `Expected primary language: ${language} (may include natural code-switching with English, Hindi, or Kannada).`,
    'Format numbers, quantities, units, and Indian Rupee amounts cleanly (e.g., 5 kg, ₹500).',
    'Preserve Indian personal names, addresses, and local shop terminology accurately. Fix obvious phonetic spelling slips using context, but NEVER change the speaker’s intended meaning or invent words not spoken.',
    productNames ? `Shop product vocabulary for spelling context: ${productNames}.` : '',
    'Return ONLY the final transcribed text with no commentary, quotes, or markdown.',
  ]
    .filter(Boolean)
    .join(' ');
}

export const SHOPKEEPER_LIVE_TOOLS: FunctionDeclaration[] = [
  {
    name: 'get_shop_summary',
    description:
      'Returns live daily sales total, yesterday sales total, pending customer credit total, and low-stock products for this shop.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'get_inventory',
    description:
      'Checks current stock quantity and price for a specific product or lists all products in this shop.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productName: {
          type: Type.STRING,
          description: 'Optional product name to filter by (e.g., Rice, Milk, Sugar).',
        },
      },
    },
  },
  {
    name: 'get_customer_credit',
    description:
      'Checks pending credit (udhaar) balance for a specific customer or lists all customers with pending balances.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: {
          type: Type.STRING,
          description: 'Optional customer name to look up.',
        },
      },
    },
  },
  {
    name: 'calculate_business_math',
    description:
      'Performs exact arithmetic for shopkeeper bills, total sales, profit, margin, or change due.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        operation: {
          type: Type.STRING,
          description: 'One of: line_items_total, profit_calc, change_due',
        },
        items: {
          type: Type.ARRAY,
          description: 'For line_items_total: list of { name, quantity, unitPrice }.',
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              unitPrice: { type: Type.NUMBER },
            },
          },
        },
        costPrice: { type: Type.NUMBER, description: 'For profit_calc: purchase cost.' },
        sellingPrice: { type: Type.NUMBER, description: 'For profit_calc: selling price.' },
        quantity: { type: Type.NUMBER, description: 'For profit_calc: optional quantity.' },
        billTotal: { type: Type.NUMBER, description: 'For change_due: total bill amount.' },
        amountPaid: { type: Type.NUMBER, description: 'For change_due: cash received.' },
      },
      required: ['operation'],
    },
  },
  {
    name: 'propose_sale',
    description:
      'Opens a confirmation card on the shopkeeper screen to record a confirmed sale. Does NOT save until the shopkeeper confirms.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              unit: { type: Type.STRING },
              unitPrice: { type: Type.NUMBER },
            },
            required: ['productName', 'quantity'],
          },
        },
        rawSummary: {
          type: Type.STRING,
          description: 'Short plain description of what the shopkeeper said.',
        },
      },
      required: ['items'],
    },
  },
  {
    name: 'propose_stock_addition',
    description:
      'Opens a confirmation card on the shopkeeper screen to add incoming stock to inventory. Does NOT save until confirmed.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        items: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              productName: { type: Type.STRING },
              quantity: { type: Type.NUMBER },
              unit: { type: Type.STRING },
              unitPrice: { type: Type.NUMBER },
            },
            required: ['productName', 'quantity'],
          },
        },
        rawSummary: { type: Type.STRING },
      },
      required: ['items'],
    },
  },
  {
    name: 'propose_new_product',
    description:
      'Opens a confirmation card on the shopkeeper screen to add a brand-new product to the shop catalog.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productName: { type: Type.STRING },
        quantity: { type: Type.NUMBER },
        unit: { type: Type.STRING },
        unitPrice: { type: Type.NUMBER },
        rawSummary: { type: Type.STRING },
      },
      required: ['productName'],
    },
  },
  {
    name: 'propose_credit_or_payment',
    description:
      'Opens a confirmation card on the shopkeeper screen to record customer credit (udhaar) or payment received (jama).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customerName: { type: Type.STRING },
        type: {
          type: Type.STRING,
          description: 'Either "credit" (customer owes money) or "payment" (customer paid money).',
        },
        amount: { type: Type.NUMBER },
        rawSummary: { type: Type.STRING },
      },
      required: ['customerName', 'type', 'amount'],
    },
  },
];

function matchCatalogProduct(catalog: Product[], rawName: string): Product | undefined {
  const q = rawName.trim().toLowerCase();
  if (!q) return undefined;
  return (
    catalog.find((p) => p.name.toLowerCase() === q) ??
    catalog.find((p) => p.aliases.some((a) => a.toLowerCase() === q)) ??
    catalog.find(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        q.includes(p.name.toLowerCase()) ||
        p.aliases.some((a) => q.includes(a.toLowerCase())),
    )
  );
}

export interface ToolExecutionOutcome {
  response: Record<string, unknown>;
  pendingCommand?: ParsedCommand;
}

export function executeShopkeeperTool(
  db: AwaazDatabase,
  shopId: string,
  language: LanguageCode,
  name: string,
  args: Record<string, unknown> = {},
): ToolExecutionOutcome {
  const snapshot = db.getShopSnapshot(shopId);

  if (name === 'get_shop_summary') {
    return {
      response: {
        shopName: snapshot.shop.shopName,
        todaySalesTotal: snapshot.summary.todaySalesTotal,
        todaySalesCount: snapshot.summary.todaySalesCount,
        yesterdaySalesTotal: snapshot.summary.yesterdaySalesTotal,
        yesterdaySalesCount: snapshot.summary.yesterdaySalesCount,
        totalCreditOutstanding: snapshot.summary.totalCreditOutstanding,
        creditCustomerCount: snapshot.summary.creditCustomerCount,
        lowStockProducts: snapshot.summary.lowStockProducts.map((p) => ({
          name: p.name,
          stockQty: p.stockQty,
          unit: p.unit,
        })),
      },
    };
  }

  if (name === 'get_inventory') {
    const queryName = typeof args.productName === 'string' ? args.productName.trim() : '';
    if (queryName) {
      const matched = matchCatalogProduct(snapshot.products, queryName);
      if (!matched) {
        return {
          response: {
            found: false,
            message: `"${queryName}" is not in the shop catalog yet.`,
            availableProducts: snapshot.products.map((p) => p.name),
          },
        };
      }
      return {
        response: {
          found: true,
          product: {
            name: matched.name,
            stockQty: matched.stockQty,
            unit: matched.unit,
            pricePerUnit: matched.pricePerUnit,
          },
        },
      };
    }
    return {
      response: {
        totalProducts: snapshot.products.length,
        products: snapshot.products.map((p) => ({
          name: p.name,
          stockQty: p.stockQty,
          unit: p.unit,
          pricePerUnit: p.pricePerUnit,
        })),
      },
    };
  }

  if (name === 'get_customer_credit') {
    const custQuery =
      typeof args.customerName === 'string' ? args.customerName.trim().toLowerCase() : '';
    if (custQuery) {
      const match = snapshot.customers.find((c) =>
        c.name.toLowerCase().includes(custQuery),
      );
      if (!match) {
        return {
          response: {
            found: false,
            message: `No credit record found for "${String(args.customerName)}".`,
          },
        };
      }
      return {
        response: {
          found: true,
          customerName: match.name,
          pendingBalance: match.balance,
        },
      };
    }
    const owing = snapshot.customers
      .filter((c) => c.balance > 0)
      .map((c) => ({ name: c.name, balance: c.balance }));
    return {
      response: {
        totalPendingCredit: snapshot.summary.totalCreditOutstanding,
        customersOwing: owing,
      },
    };
  }

  if (name === 'calculate_business_math') {
    const op = String(args.operation || '');
    if (op === 'line_items_total' && Array.isArray(args.items)) {
      const lines = args.items.map((raw) => {
        const obj = (raw ?? {}) as Record<string, unknown>;
        const qty = Number(obj.quantity) || 0;
        const price = Number(obj.unitPrice) || 0;
        return {
          name: String(obj.name || 'Item'),
          quantity: qty,
          unitPrice: price,
          subtotal: Math.round(qty * price * 100) / 100,
        };
      });
      const total = Math.round(lines.reduce((s, l) => s + l.subtotal, 0) * 100) / 100;
      return { response: { lines, grandTotal: total } };
    }
    if (op === 'profit_calc') {
      const cost = Number(args.costPrice) || 0;
      const sell = Number(args.sellingPrice) || 0;
      const qty = Number(args.quantity) || 1;
      const unitProfit = Math.round((sell - cost) * 100) / 100;
      const totalProfit = Math.round(unitProfit * qty * 100) / 100;
      const marginPercent =
        sell > 0 ? Math.round(((sell - cost) / sell) * 10000) / 100 : 0;
      return {
        response: {
          costPrice: cost,
          sellingPrice: sell,
          quantity: qty,
          unitProfit,
          totalProfit,
          marginPercent,
        },
      };
    }
    if (op === 'change_due') {
      const bill = Number(args.billTotal) || 0;
      const paid = Number(args.amountPaid) || 0;
      const change = Math.round((paid - bill) * 100) / 100;
      return {
        response: {
          billTotal: bill,
          amountPaid: paid,
          changeToReturn: change > 0 ? change : 0,
          shortfall: change < 0 ? Math.abs(change) : 0,
        },
      };
    }
    return { response: { error: 'Unsupported calculation operation' } };
  }

  if (name === 'propose_sale' || name === 'propose_stock_addition') {
    const rawItems = Array.isArray(args.items) ? args.items : [];
    const items: ParsedLineItem[] = rawItems
      .map((raw): ParsedLineItem | null => {
        const obj = (raw ?? {}) as Record<string, unknown>;
        const prodName = String(obj.productName || '').trim();
        const qty = Number(obj.quantity);
        if (!prodName || !Number.isFinite(qty) || qty <= 0) return null;
        const matched = matchCatalogProduct(snapshot.products, prodName);
        const unit =
          (typeof obj.unit === 'string' && obj.unit.trim()) ||
          matched?.unit ||
          'packet';
        const explicitPrice =
          obj.unitPrice !== undefined &&
          obj.unitPrice !== null &&
          Number.isFinite(Number(obj.unitPrice)) &&
          Number(obj.unitPrice) > 0
            ? Number(obj.unitPrice)
            : null;

        return {
          productName: matched ? matched.name : prodName,
          matchedProductId: matched ? matched.id : null,
          matchedProductName: matched ? matched.name : null,
          quantity: qty,
          unit,
          unitPrice: explicitPrice ?? matched?.pricePerUnit ?? null,
          isUnknownProduct: !matched,
          availableStock: matched ? matched.stockQty : null,
        };
      })
      .filter((x): x is ParsedLineItem => x !== null);

    if (items.length === 0) {
      return {
        response: {
          ok: false,
          error: 'At least one valid item with product name and positive quantity is required.',
        },
      };
    }

    const intent = name === 'propose_sale' ? 'record_sale' : 'add_stock';
    const totalAmount = items.reduce(
      (sum, it) =>
        it.unitPrice !== null && it.quantity !== null
          ? sum + it.unitPrice * it.quantity
          : sum,
      0,
    );

    const confirmationPrompt = buildConfirmationPrompt(
      intent,
      items,
      null,
      totalAmount > 0 ? totalAmount : null,
      language,
    );

    const pendingCommand: ParsedCommand = {
      intent,
      rawTranscript:
        typeof args.rawSummary === 'string' && args.rawSummary.trim()
          ? args.rawSummary.trim()
          : items.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(', '),
      items,
      customerName: null,
      amount: totalAmount > 0 ? totalAmount : null,
      missingField: null,
      followUpQuestion: null,
      confirmationPrompt,
      confidence: 0.96,
      source: 'gemini',
    };

    return {
      pendingCommand,
      response: {
        status: 'awaiting_shopkeeper_confirmation',
        calculatedTotal: totalAmount > 0 ? totalAmount : null,
        items: items.map((i) => ({
          product: i.productName,
          quantity: i.quantity,
          unit: i.unit,
          unitPrice: i.unitPrice,
          availableStock: i.availableStock,
          inCatalog: !i.isUnknownProduct,
        })),
        instruction:
          'A confirmation card is now shown on screen. Clearly state the details and calculated total, and ask the shopkeeper to tap Confirm & Save.',
      },
    };
  }

  if (name === 'propose_new_product') {
    const prodName = String(args.productName || '').trim();
    if (!prodName) {
      return { response: { ok: false, error: 'Product name is required.' } };
    }
    const qty =
      args.quantity !== undefined && Number.isFinite(Number(args.quantity))
        ? Math.max(0, Number(args.quantity))
        : 0;
    const unit =
      typeof args.unit === 'string' && args.unit.trim() ? args.unit.trim() : 'packet';
    const unitPrice =
      args.unitPrice !== undefined &&
      args.unitPrice !== null &&
      Number.isFinite(Number(args.unitPrice)) &&
      Number(args.unitPrice) > 0
        ? Number(args.unitPrice)
        : null;

    const items: ParsedLineItem[] = [
      {
        productName: prodName,
        matchedProductId: null,
        matchedProductName: null,
        quantity: qty,
        unit,
        unitPrice,
        isUnknownProduct: true,
        availableStock: null,
      },
    ];
    const confirmationPrompt = buildConfirmationPrompt(
      'add_product',
      items,
      null,
      null,
      language,
    );

    return {
      pendingCommand: {
        intent: 'add_product',
        rawTranscript:
          typeof args.rawSummary === 'string' && args.rawSummary.trim()
            ? args.rawSummary.trim()
            : `Add ${prodName} (${qty} ${unit})`,
        items,
        customerName: null,
        amount: null,
        missingField: null,
        followUpQuestion: null,
        confirmationPrompt,
        confidence: 0.95,
        source: 'gemini',
      },
      response: {
        status: 'awaiting_shopkeeper_confirmation',
        product: { name: prodName, quantity: qty, unit, unitPrice },
        instruction:
          'A confirmation card for adding this new product is shown on screen. Ask the shopkeeper to tap Confirm & Save.',
      },
    };
  }

  if (name === 'propose_credit_or_payment') {
    const customerName = String(args.customerName || '').trim();
    const amount = Number(args.amount);
    const kind = args.type === 'payment' ? 'record_payment' : 'record_credit';
    if (!customerName || !Number.isFinite(amount) || amount <= 0) {
      return {
        response: {
          ok: false,
          error: 'Valid customer name and positive rupee amount are required.',
        },
      };
    }

    const confirmationPrompt = buildConfirmationPrompt(
      kind,
      [],
      customerName,
      amount,
      language,
    );

    return {
      pendingCommand: {
        intent: kind,
        rawTranscript:
          typeof args.rawSummary === 'string' && args.rawSummary.trim()
            ? args.rawSummary.trim()
            : `${customerName} ${kind === 'record_payment' ? 'paid' : 'credit'} ₹${amount}`,
        items: [],
        customerName,
        amount,
        missingField: null,
        followUpQuestion: null,
        confirmationPrompt,
        confidence: 0.96,
        source: 'gemini',
      },
      response: {
        status: 'awaiting_shopkeeper_confirmation',
        customerName,
        type: kind === 'record_payment' ? 'payment' : 'credit',
        amount,
        instruction:
          'A confirmation card is shown on screen. Confirm the customer name and rupee amount and ask the shopkeeper to tap Confirm & Save.',
      },
    };
  }

  return { response: { error: `Unknown tool "${name}"` } };
}
