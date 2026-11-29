import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { authorizeShopRequest, issueLiveSessionTicket } from './server/authVerify';
import { AppError, AwaazDatabase, DEMO_SHOP_ID } from './server/db';
import { parseVoiceCommandSmart } from './server/geminiNlu';
import {
  attachLiveVoiceWebSocket,
  isGeminiConfigured,
  transcribeAudioWithGemini,
} from './server/liveBridge';
import { LIVE_AUDIO_MODEL, TRANSCRIBE_MODEL } from './server/livePrompt';
import type { LanguageCode } from './src/lib/types';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const db = new AwaazDatabase();

  app.use(express.json({ limit: '8mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'awaazsaathi',
      aiEnhanced: isGeminiConfigured(),
      liveVoiceModel: LIVE_AUDIO_MODEL,
      transcribeModel: TRANSCRIBE_MODEL,
    });
  });

  // Issue a short-lived single-use session ticket for Gemini Live WebSocket
  app.post('/api/live-voice/session', async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!isGeminiConfigured()) {
        throw new AppError(
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
          503,
          'GEMINI_NOT_CONFIGURED',
        );
      }

      const shopId = typeof req.body?.shopId === 'string' ? req.body.shopId.trim() : '';
      const language = (
        typeof req.body?.language === 'string' ? req.body.language : 'english'
      ) as LanguageCode;

      const authCheck = await authorizeShopRequest(shopId, req.headers.authorization);
      if (!authCheck.ok) {
        throw new AppError(authCheck.error, authCheck.status, 'UNAUTHORIZED');
      }

      // Ensure the target shop exists in local ledger before issuing a ticket
      db.getShop(shopId);

      const ticket = issueLiveSessionTicket({
        shopId,
        ownerUid: authCheck.ownerUid,
        language,
      });

      res.status(201).json({
        ticket: ticket.token,
        expiresAt: ticket.expiresAt,
        model: LIVE_AUDIO_MODEL,
        wsPath: '/api/live-voice',
      });
    } catch (err) {
      next(err);
    }
  });

  // Dedicated audio transcription endpoint powered by gemini-3.5-transcribe
  app.post(
    '/api/shops/:shopId/transcribe',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        if (!isGeminiConfigured()) {
          throw new AppError(
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.',
            503,
            'GEMINI_NOT_CONFIGURED',
          );
        }

        const shopId = req.params.shopId;
        const authCheck = await authorizeShopRequest(shopId, req.headers.authorization);
        if (!authCheck.ok) {
          throw new AppError(authCheck.error, authCheck.status, 'UNAUTHORIZED');
        }

        const audioBase64 =
          typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
        const mimeType =
          typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';

        if (!audioBase64 || audioBase64.length < 64) {
          throw new AppError('No audio clip received for transcription.', 400, 'EMPTY_AUDIO');
        }

        const shop = db.getShop(shopId);
        const products = db.getProducts(shopId);
        const language: LanguageCode =
          typeof req.body?.language === 'string'
            ? (req.body.language as LanguageCode)
            : shop.language;

        const result = await transcribeAudioWithGemini({
          audioBase64,
          mimeType,
          language,
          catalog: products,
        });

        res.json(result);
      } catch (err) {
        next(err);
      }
    },
  );

  // Get Demo Shop snapshot directly
  app.get('/api/shops/demo', (_req: Request, res: Response, next: NextFunction) => {
    try {
      db.ensureDemoShopSeeded();
      res.json(db.getShopSnapshot(DEMO_SHOP_ID));
    } catch (err) {
      next(err);
    }
  });

  // Create a new real shop from onboarding
  app.post('/api/shops', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { ownerName, shopName, language } = req.body ?? {};
      const snapshot = db.createShop({
        ownerName: typeof ownerName === 'string' ? ownerName : 'Shop Owner',
        shopName: typeof shopName === 'string' ? shopName : 'My Shop',
        language: (language as LanguageCode) || 'english',
      });
      res.status(201).json(snapshot);
    } catch (err) {
      next(err);
    }
  });

  // Idempotently ensure a Firestore-authenticated shop ledger exists locally
  app.post('/api/shops/ensure', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id, ownerName, shopName, language } = req.body ?? {};
      const snapshot = db.ensureShop({
        id: typeof id === 'string' ? id : '',
        ownerName: typeof ownerName === 'string' ? ownerName : 'Shop Owner',
        shopName: typeof shopName === 'string' ? shopName : 'My Shop',
        language: (language as LanguageCode) || 'english',
      });
      res.status(200).json(snapshot);
    } catch (err) {
      next(err);
    }
  });

  // Get complete shop snapshot (shop, products, sales, customers, credit, stock, summary)
  app.get('/api/shops/:shopId', (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json(db.getShopSnapshot(req.params.shopId));
    } catch (err) {
      next(err);
    }
  });

  // Update shop profile / language
  app.patch('/api/shops/:shopId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { ownerName, shopName, language } = req.body ?? {};
      const shop = db.updateShop(req.params.shopId, {
        ownerName: typeof ownerName === 'string' ? ownerName : undefined,
        shopName: typeof shopName === 'string' ? shopName : undefined,
        language: typeof language === 'string' ? (language as LanguageCode) : undefined,
      });
      res.json({ shop });
    } catch (err) {
      next(err);
    }
  });

  // Reset demo shop cleanly
  app.post('/api/shops/:shopId/reset-demo', (req: Request, res: Response, next: NextFunction) => {
    try {
      if (req.params.shopId !== DEMO_SHOP_ID) {
        throw new AppError('Demo reset is only available on the Demo shop', 400);
      }
      const snapshot = db.resetDemoShop();
      res.json(snapshot);
    } catch (err) {
      next(err);
    }
  });

  // Parse voice command (local rule engine + optional server-side Gemini enhancement)
  app.post('/api/shops/:shopId/parse', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const shopId = req.params.shopId;
      const transcript = typeof req.body?.transcript === 'string' ? req.body.transcript : '';
      const shop = db.getShop(shopId);
      const products = db.getProducts(shopId);
      const lang: LanguageCode =
        typeof req.body?.language === 'string'
          ? (req.body.language as LanguageCode)
          : shop.language;

      const parsed = await parseVoiceCommandSmart(transcript, products, lang);
      res.json(parsed);
    } catch (err) {
      next(err);
    }
  });

  // Add or update product
  app.post('/api/shops/:shopId/products', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { name, unit, stockQty, pricePerUnit, aliases, clientTxId, rawTranscript } =
        req.body ?? {};
      const product = db.addOrUpdateProduct(req.params.shopId, {
        name: String(name ?? ''),
        unit: String(unit ?? 'packet'),
        stockQty: Number(stockQty ?? 0),
        pricePerUnit:
          pricePerUnit === null || pricePerUnit === undefined || pricePerUnit === ''
            ? null
            : Number(pricePerUnit),
        aliases: Array.isArray(aliases) ? aliases.map(String) : [],
        clientTxId: typeof clientTxId === 'string' ? clientTxId : undefined,
        rawTranscript: typeof rawTranscript === 'string' ? rawTranscript : undefined,
      });
      res.status(201).json({
        product,
        snapshot: db.getShopSnapshot(req.params.shopId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Add stock to existing or new product(s)
  app.post('/api/shops/:shopId/stock', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { clientTxId, items, rawTranscript } = req.body ?? {};
      const movements = db.addStock(req.params.shopId, {
        clientTxId: String(clientTxId ?? ''),
        items: Array.isArray(items) ? items : [],
        rawTranscript: typeof rawTranscript === 'string' ? rawTranscript : '',
      });
      res.status(201).json({
        movements,
        snapshot: db.getShopSnapshot(req.params.shopId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Record a confirmed sale (transactional inventory decrement)
  app.post('/api/shops/:shopId/sales', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { clientTxId, items, rawTranscript } = req.body ?? {};
      const sale = db.recordSale(req.params.shopId, {
        clientTxId: String(clientTxId ?? ''),
        items: Array.isArray(items) ? items : [],
        rawTranscript: typeof rawTranscript === 'string' ? rawTranscript : '',
      });
      res.status(201).json({
        sale,
        snapshot: db.getShopSnapshot(req.params.shopId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Correct a sale item quantity
  app.patch('/api/shops/:shopId/sales/:saleId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const saleId = Number(req.params.saleId);
      const itemId = Number(req.body?.itemId);
      const quantity = Number(req.body?.quantity);
      const sale = db.updateSaleQuantity(req.params.shopId, saleId, itemId, quantity);
      res.json({
        sale,
        snapshot: db.getShopSnapshot(req.params.shopId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Delete a sale (reverses inventory atomically)
  app.delete('/api/shops/:shopId/sales/:saleId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const saleId = Number(req.params.saleId);
      db.deleteSale(req.params.shopId, saleId);
      res.json({
        ok: true,
        snapshot: db.getShopSnapshot(req.params.shopId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Record customer credit (udhaar) or payment (jama)
  app.post('/api/shops/:shopId/credits', (req: Request, res: Response, next: NextFunction) => {
    try {
      const { clientTxId, customerName, type, amount, note, rawTranscript } = req.body ?? {};
      const transaction = db.recordCreditTransaction(req.params.shopId, {
        clientTxId: String(clientTxId ?? ''),
        customerName: String(customerName ?? ''),
        type: type === 'payment' ? 'payment' : 'credit',
        amount: Number(amount),
        note: typeof note === 'string' ? note : '',
        rawTranscript: typeof rawTranscript === 'string' ? rawTranscript : '',
      });
      res.status(201).json({
        transaction,
        snapshot: db.getShopSnapshot(req.params.shopId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Delete a credit transaction (reverses customer balance atomically)
  app.delete('/api/shops/:shopId/credits/:txId', (req: Request, res: Response, next: NextFunction) => {
    try {
      const txId = Number(req.params.txId);
      db.deleteCreditTransaction(req.params.shopId, txId);
      res.json({
        ok: true,
        snapshot: db.getShopSnapshot(req.params.shopId),
      });
    } catch (err) {
      next(err);
    }
  });

  // Central API error handler
  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    res.status(500).json({ error: message, code: 'INTERNAL_ERROR' });
  });

  const httpServer = http.createServer(app);

  // Attach Gemini Live WebSocket bridge on /api/live-voice before Vite middleware
  attachLiveVoiceWebSocket(httpServer, db);

  // Serve frontend: Vite dev middleware in dev, dist/ static in production
  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AwaazSaathi running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AwaazSaathi server:', err);
  process.exit(1);
});
