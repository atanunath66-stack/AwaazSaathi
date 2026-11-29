import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  buildConfirmationPrompt,
  buildFollowUpQuestion,
  parseVoiceCommandLocal,
} from '../src/lib/nlu';
import type {
  AssistantIntent,
  LanguageCode,
  ParsedCommand,
  ParsedLineItem,
  Product,
} from '../src/lib/types';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface GeminiParsedShape {
  intent: AssistantIntent;
  items?: Array<{
    product: string;
    quantity: number | null;
    unit: string | null;
    price: number | null;
  }>;
  customerName?: string | null;
  amount?: number | null;
}

export async function parseVoiceCommandSmart(
  transcript: string,
  catalog: Product[],
  lang: LanguageCode,
): Promise<ParsedCommand> {
  // Always run local deterministic rule-based parser first (fast, offline-capable)
  const localResult = parseVoiceCommandLocal(transcript, catalog, lang);

  // If local parser succeeded with high confidence, return immediately for snappy voice UX
  if (localResult.intent !== 'unknown' && localResult.confidence >= 0.85) {
    return localResult;
  }

  // Optional server-side Gemini enhancement when GEMINI_API_KEY is configured
  const ai = getGeminiClient();
  if (!ai) {
    return localResult;
  }

  try {
    const catalogSummary = catalog
      .map(
        (p) =>
          `${p.name} (unit: ${p.unit}, stock: ${p.stockQty}, price: ${p.pricePerUnit ?? 'unknown'}, aliases: ${p.aliases.join(', ')})`,
      )
      .join('; ');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Shop catalog: [${catalogSummary}]\nUser language: ${lang}\nShopkeeper said: "${transcript}"`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          'You extract structured kirana shop commands from Indian languages (Hindi, Hinglish, English, Kannada, Bengali, Tamil, Telugu). NEVER invent a quantity or price if the speaker did not say it — return null instead. Match products to the shop catalog names whenever clearly referring to them (e.g., chawal -> Rice, doodh -> Milk, cheeni -> Sugar).',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: {
              type: Type.STRING,
              description:
                'One of: record_sale, add_stock, add_product, record_credit, record_payment, check_sales, check_credit, check_stock, unknown',
            },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  product: { type: Type.STRING },
                  quantity: { type: Type.NUMBER, nullable: true },
                  unit: { type: Type.STRING, nullable: true },
                  price: { type: Type.NUMBER, nullable: true },
                },
              },
            },
            customerName: { type: Type.STRING, nullable: true },
            amount: { type: Type.NUMBER, nullable: true },
          },
          required: ['intent'],
        },
      },
    });

    const rawJson = (response.text ?? '').trim();
    if (!rawJson) return localResult;

    const parsed = JSON.parse(rawJson) as GeminiParsedShape;
    const validIntents = new Set<AssistantIntent>([
      'record_sale',
      'add_stock',
      'add_product',
      'record_credit',
      'record_payment',
      'check_sales',
      'check_credit',
      'check_stock',
      'unknown',
    ]);

    if (!validIntents.has(parsed.intent) || parsed.intent === 'unknown') {
      return localResult;
    }

    if (
      parsed.intent === 'check_sales' ||
      parsed.intent === 'check_credit' ||
      parsed.intent === 'check_stock'
    ) {
      return {
        intent: parsed.intent,
        rawTranscript: transcript,
        items: [],
        customerName: parsed.customerName ?? null,
        amount: null,
        missingField: null,
        followUpQuestion: null,
        confirmationPrompt: null,
        confidence: 0.9,
        source: 'gemini',
      };
    }

    if (parsed.intent === 'record_credit' || parsed.intent === 'record_payment') {
      const customerName = parsed.customerName?.trim() || null;
      const amount =
        typeof parsed.amount === 'number' && parsed.amount > 0 ? parsed.amount : null;
      if (!customerName) {
        return {
          intent: parsed.intent,
          rawTranscript: transcript,
          items: [],
          customerName: null,
          amount,
          missingField: 'customer_name',
          followUpQuestion: buildFollowUpQuestion('customer_name', lang),
          confirmationPrompt: null,
          confidence: 0.85,
          source: 'gemini',
        };
      }
      if (!amount) {
        return {
          intent: parsed.intent,
          rawTranscript: transcript,
          items: [],
          customerName,
          amount: null,
          missingField: 'amount',
          followUpQuestion: buildFollowUpQuestion('amount', lang, { customerName }),
          confirmationPrompt: null,
          confidence: 0.85,
          source: 'gemini',
        };
      }
      return {
        intent: parsed.intent,
        rawTranscript: transcript,
        items: [],
        customerName,
        amount,
        missingField: null,
        followUpQuestion: null,
        confirmationPrompt: buildConfirmationPrompt(
          parsed.intent,
          [],
          customerName,
          amount,
          lang,
        ),
        confidence: 0.92,
        source: 'gemini',
      };
    }

    // Reconcile items with actual shop catalog (never trust AI for IDs or invented prices)
    const items: ParsedLineItem[] = (parsed.items ?? []).map((it) => {
      const nameClean = (it.product || '').trim();
      const matched = catalog.find(
        (p) =>
          p.name.toLowerCase() === nameClean.toLowerCase() ||
          p.aliases.some((a) => a.toLowerCase() === nameClean.toLowerCase()),
      );
      const qty =
        typeof it.quantity === 'number' && Number.isFinite(it.quantity) && it.quantity > 0
          ? it.quantity
          : null;
      const explicitPrice =
        typeof it.price === 'number' && Number.isFinite(it.price) && it.price > 0
          ? it.price
          : null;

      return {
        productName: matched ? matched.name : nameClean,
        matchedProductId: matched ? matched.id : null,
        matchedProductName: matched ? matched.name : null,
        quantity: qty,
        unit: it.unit || matched?.unit || 'packet',
        unitPrice: explicitPrice ?? matched?.pricePerUnit ?? null,
        isUnknownProduct: !matched,
        availableStock: matched ? matched.stockQty : null,
      };
    });

    if (items.length === 0) return localResult;

    const unknownItem = items.find((i) => i.isUnknownProduct);
    if (parsed.intent === 'record_sale' && unknownItem) {
      return {
        intent: 'record_sale',
        rawTranscript: transcript,
        items,
        customerName: null,
        amount: null,
        missingField: 'unknown_product',
        followUpQuestion: buildFollowUpQuestion('unknown_product', lang, {
          itemName: unknownItem.productName,
        }),
        confirmationPrompt: null,
        confidence: 0.85,
        source: 'gemini',
      };
    }

    const missingQty = items.find((i) => i.quantity === null);
    if (missingQty) {
      return {
        intent: parsed.intent,
        rawTranscript: transcript,
        items,
        customerName: null,
        amount: null,
        missingField: 'quantity',
        followUpQuestion: buildFollowUpQuestion('quantity', lang, {
          itemName: missingQty.productName,
          unit: missingQty.unit,
          intent: parsed.intent,
        }),
        confirmationPrompt: null,
        confidence: 0.85,
        source: 'gemini',
      };
    }

    const missingPrice = items.find((i) => i.unitPrice === null);
    if ((parsed.intent === 'record_sale' || parsed.intent === 'add_product') && missingPrice) {
      return {
        intent: parsed.intent,
        rawTranscript: transcript,
        items,
        customerName: null,
        amount: null,
        missingField: 'price',
        followUpQuestion: buildFollowUpQuestion('price', lang, {
          itemName: missingPrice.productName,
          unit: missingPrice.unit,
        }),
        confirmationPrompt: null,
        confidence: 0.88,
        source: 'gemini',
      };
    }

    return {
      intent: parsed.intent,
      rawTranscript: transcript,
      items,
      customerName: null,
      amount: null,
      missingField: null,
      followUpQuestion: null,
      confirmationPrompt: buildConfirmationPrompt(parsed.intent, items, null, null, lang),
      confidence: 0.92,
      source: 'gemini',
    };
  } catch {
    // Graceful fallback to local deterministic NLU parser if upstream Gemini fails
    return localResult;
  }
}
