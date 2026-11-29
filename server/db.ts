import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  CreditTransaction,
  Customer,
  LanguageCode,
  Product,
  SaleItem,
  SaleRecord,
  ShopDashboardSummary,
  ShopProfile,
  ShopSnapshot,
  StockMovement,
} from '../src/lib/types';

export const DEMO_SHOP_ID = 'demo-shop';

const ALLOWED_LANGUAGES = new Set<LanguageCode>([
  'hinglish',
  'hindi',
  'english',
  'kannada',
  'bengali',
  'tamil',
  'telugu',
]);

export class AppError extends Error {
  statusCode: number;
  code: string;
  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export class AwaazDatabase {
  private db: DatabaseSync;

  constructor(dbPath?: string) {
    const resolved =
      dbPath ??
      process.env.DATABASE_PATH ??
      path.resolve(process.cwd(), 'data', 'awaazsaathi.db');

    if (resolved !== ':memory:') {
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
    }

    this.db = new DatabaseSync(resolved);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
    this.ensureDemoShopSeeded();
  }

  close(): void {
    this.db.close();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS shops (
        id TEXT PRIMARY KEY,
        owner_name TEXT NOT NULL,
        shop_name TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'english',
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_id TEXT NOT NULL,
        name TEXT NOT NULL,
        aliases TEXT NOT NULL DEFAULT '[]',
        unit TEXT NOT NULL DEFAULT 'packet',
        stock_qty REAL NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
        price_per_unit REAL,
        is_demo INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        UNIQUE(shop_id, name)
      );

      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_id TEXT NOT NULL,
        client_tx_id TEXT NOT NULL UNIQUE,
        total_amount REAL,
        raw_transcript TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'saved',
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        product_id INTEGER,
        product_name TEXT NOT NULL,
        quantity REAL NOT NULL CHECK (quantity > 0),
        unit TEXT NOT NULL,
        unit_price REAL,
        subtotal REAL,
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_id TEXT NOT NULL,
        name TEXT NOT NULL,
        phone TEXT,
        balance REAL NOT NULL DEFAULT 0,
        is_demo INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        UNIQUE(shop_id, name)
      );

      CREATE TABLE IF NOT EXISTS credit_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_id TEXT NOT NULL,
        customer_id INTEGER NOT NULL,
        client_tx_id TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL CHECK (type IN ('credit', 'payment')),
        amount REAL NOT NULL CHECK (amount > 0),
        note TEXT NOT NULL DEFAULT '',
        raw_transcript TEXT NOT NULL DEFAULT '',
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS stock_movements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_id TEXT NOT NULL,
        product_id INTEGER NOT NULL,
        client_tx_id TEXT NOT NULL,
        change_qty REAL NOT NULL,
        unit TEXT NOT NULL,
        reason TEXT NOT NULL CHECK (reason IN ('restock', 'sale', 'correction', 'initial')),
        unit_price REAL,
        raw_transcript TEXT NOT NULL DEFAULT '',
        is_demo INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (shop_id) REFERENCES shops(id) ON DELETE CASCADE,
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id);
      CREATE INDEX IF NOT EXISTS idx_sales_shop_date ON sales(shop_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_customers_shop ON customers(shop_id);
      CREATE INDEX IF NOT EXISTS idx_credit_shop_date ON credit_transactions(shop_id, created_at);
      CREATE INDEX IF NOT EXISTS idx_stock_shop_date ON stock_movements(shop_id, created_at);
    `);
  }

  private runTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // already rolled back
      }
      throw err;
    }
  }

  ensureDemoShopSeeded(): void {
    const existing = this.db
      .prepare('SELECT id FROM shops WHERE id = ?')
      .get(DEMO_SHOP_ID) as { id: string } | undefined;
    if (!existing) {
      this.resetDemoShop();
    }
  }

  resetDemoShop(): ShopSnapshot {
    const now = new Date();
    const todayMorning = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
    const yesterdayDate = new Date(now.getTime() - 25 * 60 * 60 * 1000).toISOString();
    const nowIso = now.toISOString();

    this.runTransaction(() => {
      this.db.prepare('DELETE FROM shops WHERE id = ?').run(DEMO_SHOP_ID);

      this.db
        .prepare(
          `INSERT INTO shops (id, owner_name, shop_name, language, is_demo, created_at)
           VALUES (?, ?, ?, ?, 1, ?)`,
        )
        .run(DEMO_SHOP_ID, 'Rameshwar Ji', 'Apna Kirana Store (Demo)', 'english', nowIso);

      // Exact requested demo inventory: Milk 50, Rice 100, Biscuits 30, Sugar 40
      const seedProducts: Array<[string, string[], string, number, number]> = [
        ['Milk', ['doodh', 'dudh', 'दूध'], 'packet', 50, 30],
        ['Rice', ['chawal', 'chaawal', 'चावल'], 'kg', 100, 60],
        ['Biscuits', ['biscuit', 'biskut', 'बिस्कुट', 'parle'], 'packet', 30, 20],
        ['Sugar', ['cheeni', 'chini', 'shakkar', 'चीनी'], 'kg', 40, 45],
      ];

      const productIds: Record<string, number> = {};
      const insertProduct = this.db.prepare(
        `INSERT INTO products (shop_id, name, aliases, unit, stock_qty, price_per_unit, is_demo, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      );
      const insertMovement = this.db.prepare(
        `INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, 'initial', ?, 'Demo opening stock', 1, ?)`,
      );

      for (const [name, aliases, unit, qty, price] of seedProducts) {
        const res = insertProduct.run(
          DEMO_SHOP_ID,
          name,
          JSON.stringify(aliases),
          unit,
          qty,
          price,
          yesterdayDate,
        );
        const pid = Number(res.lastInsertRowid);
        productIds[name] = pid;
        insertMovement.run(
          DEMO_SHOP_ID,
          pid,
          `demo-init-${name.toLowerCase()}`,
          qty,
          unit,
          price,
          yesterdayDate,
        );
      }

      // Sample today's sale (clearly marked is_demo = 1)
      const todaySaleRes = this.db
        .prepare(
          `INSERT INTO sales (shop_id, client_tx_id, total_amount, raw_transcript, status, is_demo, created_at)
           VALUES (?, 'demo-sale-today-1', 420, 'Demo sample: 10 milk packets aur 2 kg rice', 'saved', 1, ?)`,
        )
        .run(DEMO_SHOP_ID, todayMorning);
      const todaySaleId = Number(todaySaleRes.lastInsertRowid);

      const insertSaleItem = this.db.prepare(
        `INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      insertSaleItem.run(todaySaleId, productIds['Milk'], 'Milk', 10, 'packet', 30, 300);
      insertSaleItem.run(todaySaleId, productIds['Rice'], 'Rice', 2, 'kg', 60, 120);

      // Sample yesterday's sale (clearly marked is_demo = 1)
      const yestSaleRes = this.db
        .prepare(
          `INSERT INTO sales (shop_id, client_tx_id, total_amount, raw_transcript, status, is_demo, created_at)
           VALUES (?, 'demo-sale-yest-1', 590, 'Demo sample: 5 kg sugar, 10 biscuits, 3 kg rice', 'saved', 1, ?)`,
        )
        .run(DEMO_SHOP_ID, yesterdayDate);
      const yestSaleId = Number(yestSaleRes.lastInsertRowid);
      insertSaleItem.run(yestSaleId, productIds['Sugar'], 'Sugar', 5, 'kg', 45, 225);
      insertSaleItem.run(yestSaleId, productIds['Biscuits'], 'Biscuits', 10, 'packet', 20, 200);
      insertSaleItem.run(yestSaleId, productIds['Rice'], 'Rice', 2.75, 'kg', 60, 165);

      // Clearly labelled sample customers
      const insertCustomer = this.db.prepare(
        `INSERT INTO customers (shop_id, name, phone, balance, is_demo, updated_at)
         VALUES (?, ?, ?, ?, 1, ?)`,
      );
      const insertCredit = this.db.prepare(
        `INSERT INTO credit_transactions (shop_id, customer_id, client_tx_id, type, amount, note, raw_transcript, is_demo, created_at)
         VALUES (?, ?, ?, 'credit', ?, ?, ?, 1, ?)`,
      );

      const rameshId = Number(
        insertCustomer.run(DEMO_SHOP_ID, 'Ramesh', null, 350, todayMorning).lastInsertRowid,
      );
      insertCredit.run(
        DEMO_SHOP_ID,
        rameshId,
        'demo-credit-ramesh-1',
        350,
        'Sample demo credit — monthly grocery',
        'Ramesh ne 350 rupaye ka samaan udhaar liya',
        todayMorning,
      );

      const sunitaId = Number(
        insertCustomer.run(DEMO_SHOP_ID, 'Sunita Devi', null, 180, yesterdayDate).lastInsertRowid,
      );
      insertCredit.run(
        DEMO_SHOP_ID,
        sunitaId,
        'demo-credit-sunita-1',
        180,
        'Sample demo credit — milk & sugar',
        'Sunita Devi ne 180 rupaye ka samaan udhaar liya',
        yesterdayDate,
      );

      insertCustomer.run(DEMO_SHOP_ID, 'Mahesh', null, 0, yesterdayDate);
    });

    return this.getShopSnapshot(DEMO_SHOP_ID);
  }

  createShop(input: {
    ownerName: string;
    shopName: string;
    language: LanguageCode;
  }): ShopSnapshot {
    const ownerName = (input.ownerName || 'Dukaandar').trim().slice(0, 80);
    const shopName = (input.shopName || 'Meri Dukaan').trim().slice(0, 100);
    const language: LanguageCode = ALLOWED_LANGUAGES.has(input.language)
      ? input.language
      : 'english';
    const id = `shop-${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();

    this.runTransaction(() => {
      this.db
        .prepare(
          `INSERT INTO shops (id, owner_name, shop_name, language, is_demo, created_at)
           VALUES (?, ?, ?, ?, 0, ?)`,
        )
        .run(id, ownerName, shopName, language, nowIso);
    });

    return this.getShopSnapshot(id);
  }

  /**
   * Idempotently ensures a Firestore-registered shop has its local operational
   * ledger initialized under the exact Firestore shopId, with zero dummy products.
   */
  ensureShop(input: {
    id: string;
    ownerName: string;
    shopName: string;
    language: LanguageCode;
  }): ShopSnapshot {
    const id = String(input.id || '').trim();
    if (!id || id === DEMO_SHOP_ID || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      throw new AppError('Invalid shop ID', 400, 'INVALID_SHOP_ID');
    }
    const ownerName = (input.ownerName || 'Shop Owner').trim().slice(0, 120);
    const shopName = (input.shopName || 'My Shop').trim().slice(0, 120);
    const language: LanguageCode = ALLOWED_LANGUAGES.has(input.language)
      ? input.language
      : 'english';
    const nowIso = new Date().toISOString();

    this.runTransaction(() => {
      const existing = this.db
        .prepare('SELECT id FROM shops WHERE id = ?')
        .get(id) as { id: string } | undefined;

      if (!existing) {
        this.db
          .prepare(
            `INSERT INTO shops (id, owner_name, shop_name, language, is_demo, created_at)
             VALUES (?, ?, ?, ?, 0, ?)`,
          )
          .run(id, ownerName, shopName, language, nowIso);
      } else {
        this.db
          .prepare('UPDATE shops SET owner_name = ?, shop_name = ?, language = ? WHERE id = ?')
          .run(ownerName, shopName, language, id);
      }
    });

    return this.getShopSnapshot(id);
  }

  updateShop(
    shopId: string,
    updates: Partial<{ ownerName: string; shopName: string; language: LanguageCode }>,
  ): ShopProfile {
    const current = this.getShop(shopId);
    const ownerName =
      updates.ownerName !== undefined
        ? updates.ownerName.trim().slice(0, 80) || current.ownerName
        : current.ownerName;
    const shopName =
      updates.shopName !== undefined
        ? updates.shopName.trim().slice(0, 100) || current.shopName
        : current.shopName;
    const language: LanguageCode =
      updates.language && ALLOWED_LANGUAGES.has(updates.language)
        ? updates.language
        : current.language;

    this.db
      .prepare('UPDATE shops SET owner_name = ?, shop_name = ?, language = ? WHERE id = ?')
      .run(ownerName, shopName, language, shopId);

    return this.getShop(shopId);
  }

  getShop(shopId: string): ShopProfile {
    const row = this.db
      .prepare('SELECT id, owner_name, shop_name, language, is_demo, created_at FROM shops WHERE id = ?')
      .get(shopId) as
      | {
          id: string;
          owner_name: string;
          shop_name: string;
          language: LanguageCode;
          is_demo: number;
          created_at: string;
        }
      | undefined;

    if (!row) {
      throw new AppError('Shop not found', 404, 'SHOP_NOT_FOUND');
    }
    return {
      id: row.id,
      ownerName: row.owner_name,
      shopName: row.shop_name,
      language: row.language,
      isDemo: Boolean(row.is_demo),
      createdAt: row.created_at,
    };
  }

  getProducts(shopId: string): Product[] {
    const rows = this.db
      .prepare(
        `SELECT id, shop_id, name, aliases, unit, stock_qty, price_per_unit, is_demo, updated_at
         FROM products WHERE shop_id = ? ORDER BY name ASC`,
      )
      .all(shopId) as Array<{
      id: number;
      shop_id: string;
      name: string;
      aliases: string;
      unit: string;
      stock_qty: number;
      price_per_unit: number | null;
      is_demo: number;
      updated_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      shopId: r.shop_id,
      name: r.name,
      aliases: (() => {
        try {
          return JSON.parse(r.aliases) as string[];
        } catch {
          return [];
        }
      })(),
      unit: r.unit,
      stockQty: Number(r.stock_qty),
      pricePerUnit: r.price_per_unit === null ? null : Number(r.price_per_unit),
      isDemo: Boolean(r.is_demo),
      updatedAt: r.updated_at,
    }));
  }

  addOrUpdateProduct(
    shopId: string,
    input: {
      name: string;
      unit: string;
      stockQty: number;
      pricePerUnit: number | null;
      aliases?: string[];
      clientTxId?: string;
      rawTranscript?: string;
    },
  ): Product {
    this.getShop(shopId);
    const name = input.name.trim().slice(0, 80);
    if (!name) throw new AppError('Product name is required');
    const unit = (input.unit || 'packet').trim().slice(0, 24);
    const qty = Number(input.stockQty);
    if (!Number.isFinite(qty) || qty < 0) {
      throw new AppError('Stock quantity cannot be negative');
    }
    const price =
      input.pricePerUnit === null || input.pricePerUnit === undefined
        ? null
        : Number(input.pricePerUnit);
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      throw new AppError('Price must be a valid positive number');
    }

    const nowIso = new Date().toISOString();
    const txId = input.clientTxId || `prod_${crypto.randomUUID()}`;

    const productId = this.runTransaction(() => {
      // Idempotency check on stock_movements
      if (input.clientTxId) {
        const dup = this.db
          .prepare('SELECT product_id FROM stock_movements WHERE shop_id = ? AND client_tx_id = ?')
          .get(shopId, input.clientTxId) as { product_id: number } | undefined;
        if (dup) {
          return dup.product_id;
        }
      }

      const existing = this.db
        .prepare('SELECT id, stock_qty FROM products WHERE shop_id = ? AND lower(name) = lower(?)')
        .get(shopId, name) as { id: number; stock_qty: number } | undefined;

      if (existing) {
        const newQty = Number(existing.stock_qty) + qty;
        this.db
          .prepare(
            `UPDATE products
             SET stock_qty = ?, price_per_unit = COALESCE(?, price_per_unit), unit = ?, is_demo = 0, updated_at = ?
             WHERE id = ? AND shop_id = ?`,
          )
          .run(newQty, price, unit, nowIso, existing.id, shopId);

        if (qty > 0) {
          this.db
            .prepare(
              `INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
               VALUES (?, ?, ?, ?, ?, 'restock', ?, ?, 0, ?)`,
            )
            .run(
              shopId,
              existing.id,
              txId,
              qty,
              unit,
              price,
              input.rawTranscript ?? '',
              nowIso,
            );
        }
        return existing.id;
      }

      const res = this.db
        .prepare(
          `INSERT INTO products (shop_id, name, aliases, unit, stock_qty, price_per_unit, is_demo, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
        )
        .run(
          shopId,
          name,
          JSON.stringify(input.aliases ?? []),
          unit,
          qty,
          price,
          nowIso,
        );

      const newId = Number(res.lastInsertRowid);
      if (qty > 0) {
        this.db
          .prepare(
            `INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
             VALUES (?, ?, ?, ?, ?, 'restock', ?, ?, 0, ?)`,
          )
          .run(
            shopId,
            newId,
            txId,
            qty,
            unit,
            price,
            input.rawTranscript ?? `Added new product ${name}`,
            nowIso,
          );
      }
      return newId;
    });

    const found = this.getProducts(shopId).find((p) => p.id === productId);
    if (!found) throw new AppError('Failed to save product', 500);
    return found;
  }

  addStock(
    shopId: string,
    input: {
      clientTxId: string;
      items: Array<{
        productId?: number | null;
        productName: string;
        quantity: number;
        unit: string;
        unitPrice?: number | null;
      }>;
      rawTranscript?: string;
    },
  ): StockMovement[] {
    this.getShop(shopId);
    if (!input.clientTxId?.trim()) {
      throw new AppError('Transaction identifier is required');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new AppError('At least one stock item is required');
    }

    const nowIso = new Date().toISOString();

    return this.runTransaction(() => {
      // Idempotency guard against duplicate submissions
      const existingMovements = this.db
        .prepare(
          `SELECT sm.id, sm.shop_id, sm.product_id, p.name AS product_name, sm.client_tx_id,
                  sm.change_qty, sm.unit, sm.reason, sm.unit_price, sm.raw_transcript, sm.is_demo, sm.created_at
           FROM stock_movements sm
           JOIN products p ON p.id = sm.product_id
           WHERE sm.shop_id = ? AND sm.client_tx_id = ?`,
        )
        .all(shopId, input.clientTxId) as Array<Record<string, unknown>>;

      if (existingMovements.length > 0) {
        return existingMovements.map((r) => ({
          id: Number(r.id),
          shopId: String(r.shop_id),
          productId: Number(r.product_id),
          productName: String(r.product_name),
          clientTxId: String(r.client_tx_id),
          changeQty: Number(r.change_qty),
          unit: String(r.unit),
          reason: String(r.reason) as StockMovement['reason'],
          unitPrice: r.unit_price === null ? null : Number(r.unit_price),
          rawTranscript: String(r.raw_transcript),
          isDemo: Boolean(r.is_demo),
          createdAt: String(r.created_at),
        }));
      }

      const created: StockMovement[] = [];
      for (const item of input.items) {
        const qty = Number(item.quantity);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new AppError(`Invalid quantity for ${item.productName}`);
        }
        const unit = (item.unit || 'packet').trim().slice(0, 24);
        const unitPrice =
          item.unitPrice !== undefined && item.unitPrice !== null
            ? Number(item.unitPrice)
            : null;

        let productRow = item.productId
          ? (this.db
              .prepare('SELECT id, name, stock_qty, unit FROM products WHERE id = ? AND shop_id = ?')
              .get(item.productId, shopId) as
              | { id: number; name: string; stock_qty: number; unit: string }
              | undefined)
          : undefined;

        if (!productRow) {
          productRow = this.db
            .prepare(
              'SELECT id, name, stock_qty, unit FROM products WHERE shop_id = ? AND lower(name) = lower(?)',
            )
            .get(shopId, item.productName.trim()) as
            | { id: number; name: string; stock_qty: number; unit: string }
            | undefined;
        }

        let productId: number;
        let productName: string;

        if (productRow) {
          productId = productRow.id;
          productName = productRow.name;
          const nextQty = Number(productRow.stock_qty) + qty;
          this.db
            .prepare(
              `UPDATE products
               SET stock_qty = ?, price_per_unit = COALESCE(?, price_per_unit), updated_at = ?
               WHERE id = ? AND shop_id = ?`,
            )
            .run(nextQty, unitPrice, nowIso, productId, shopId);
        } else {
          productName = item.productName.trim().slice(0, 80);
          const insertRes = this.db
            .prepare(
              `INSERT INTO products (shop_id, name, aliases, unit, stock_qty, price_per_unit, is_demo, updated_at)
               VALUES (?, ?, '[]', ?, ?, ?, 0, ?)`,
            )
            .run(shopId, productName, unit, qty, unitPrice, nowIso);
          productId = Number(insertRes.lastInsertRowid);
        }

        const movRes = this.db
          .prepare(
            `INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
             VALUES (?, ?, ?, ?, ?, 'restock', ?, ?, 0, ?)`,
          )
          .run(
            shopId,
            productId,
            input.clientTxId,
            qty,
            unit,
            unitPrice,
            input.rawTranscript ?? '',
            nowIso,
          );

        created.push({
          id: Number(movRes.lastInsertRowid),
          shopId,
          productId,
          productName,
          clientTxId: input.clientTxId,
          changeQty: qty,
          unit,
          reason: 'restock',
          unitPrice,
          rawTranscript: input.rawTranscript ?? '',
          isDemo: false,
          createdAt: nowIso,
        });
      }

      return created;
    });
  }

  recordSale(
    shopId: string,
    input: {
      clientTxId: string;
      items: Array<{
        productId?: number | null;
        productName: string;
        quantity: number;
        unit: string;
        unitPrice: number | null;
      }>;
      rawTranscript?: string;
    },
  ): SaleRecord {
    this.getShop(shopId);
    if (!input.clientTxId?.trim()) {
      throw new AppError('Transaction identifier is required');
    }
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new AppError('Sale must include at least one item');
    }

    const nowIso = new Date().toISOString();

    const saleId = this.runTransaction(() => {
      // Prevent duplicate submission
      const dup = this.db
        .prepare('SELECT id FROM sales WHERE client_tx_id = ? AND shop_id = ?')
        .get(input.clientTxId, shopId) as { id: number } | undefined;
      if (dup) {
        return dup.id;
      }

      const resolvedItems: Array<{
        productId: number;
        productName: string;
        quantity: number;
        unit: string;
        unitPrice: number | null;
        subtotal: number | null;
      }> = [];

      // Validate stock & resolve products atomically
      for (const item of input.items) {
        const qty = Number(item.quantity);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new AppError(`Invalid quantity for ${item.productName}`);
        }

        let prod = item.productId
          ? (this.db
              .prepare(
                'SELECT id, name, unit, stock_qty, price_per_unit FROM products WHERE id = ? AND shop_id = ?',
              )
              .get(item.productId, shopId) as
              | {
                  id: number;
                  name: string;
                  unit: string;
                  stock_qty: number;
                  price_per_unit: number | null;
                }
              | undefined)
          : undefined;

        if (!prod) {
          prod = this.db
            .prepare(
              'SELECT id, name, unit, stock_qty, price_per_unit FROM products WHERE shop_id = ? AND lower(name) = lower(?)',
            )
            .get(shopId, item.productName.trim()) as
            | {
                id: number;
                name: string;
                unit: string;
                stock_qty: number;
                price_per_unit: number | null;
              }
            | undefined;
        }

        if (!prod) {
          throw new AppError(
            `${item.productName} list mein nahi hai. Pehle samaan add karein.`,
            404,
            'PRODUCT_NOT_FOUND',
          );
        }

        // Prevent negative inventory!
        if (Number(prod.stock_qty) < qty) {
          throw new AppError(
            `${prod.name} ka stock kam hai — abhi sirf ${prod.stock_qty} ${prod.unit} bacha hai.`,
            409,
            'INSUFFICIENT_STOCK',
          );
        }

        const effectivePrice =
          item.unitPrice !== null && item.unitPrice !== undefined
            ? Number(item.unitPrice)
            : prod.price_per_unit !== null
              ? Number(prod.price_per_unit)
              : null;

        if (effectivePrice !== null && (!Number.isFinite(effectivePrice) || effectivePrice < 0)) {
          throw new AppError(`Invalid price for ${prod.name}`);
        }

        const subtotal =
          effectivePrice !== null ? Math.round(effectivePrice * qty * 100) / 100 : null;

        resolvedItems.push({
          productId: prod.id,
          productName: prod.name,
          quantity: qty,
          unit: item.unit || prod.unit,
          unitPrice: effectivePrice,
          subtotal,
        });
      }

      const hasAnyPrice = resolvedItems.some((i) => i.subtotal !== null);
      const totalAmount = hasAnyPrice
        ? Math.round(
            resolvedItems.reduce((sum, i) => sum + (i.subtotal ?? 0), 0) * 100,
          ) / 100
        : null;

      const saleRes = this.db
        .prepare(
          `INSERT INTO sales (shop_id, client_tx_id, total_amount, raw_transcript, status, is_demo, created_at)
           VALUES (?, ?, ?, ?, 'saved', 0, ?)`,
        )
        .run(
          shopId,
          input.clientTxId,
          totalAmount,
          (input.rawTranscript ?? '').slice(0, 500),
          nowIso,
        );

      const newSaleId = Number(saleRes.lastInsertRowid);

      const insertItem = this.db.prepare(
        `INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      const decrementStock = this.db.prepare(
        `UPDATE products
         SET stock_qty = ROUND(stock_qty - ?, 4),
             price_per_unit = COALESCE(price_per_unit, ?),
             updated_at = ?
         WHERE id = ? AND shop_id = ? AND stock_qty >= ?`,
      );
      const insertMovement = this.db.prepare(
        `INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, 'sale', ?, ?, 0, ?)`,
      );

      for (const it of resolvedItems) {
        insertItem.run(
          newSaleId,
          it.productId,
          it.productName,
          it.quantity,
          it.unit,
          it.unitPrice,
          it.subtotal,
        );
        const upd = decrementStock.run(
          it.quantity,
          it.unitPrice,
          nowIso,
          it.productId,
          shopId,
          it.quantity,
        );
        if (upd.changes === 0) {
          throw new AppError(
            `${it.productName} ka stock kam pad gaya.`,
            409,
            'INSUFFICIENT_STOCK',
          );
        }
        insertMovement.run(
          shopId,
          it.productId,
          `${input.clientTxId}-sale-${it.productId}`,
          -it.quantity,
          it.unit,
          it.unitPrice,
          input.rawTranscript ?? '',
          nowIso,
        );
      }

      return newSaleId;
    });

    const sale = this.getSales(shopId).find((s) => s.id === saleId);
    if (!sale) throw new AppError('Sale could not be retrieved', 500);
    return sale;
  }

  deleteSale(shopId: string, saleId: number): void {
    this.runTransaction(() => {
      const sale = this.db
        .prepare('SELECT id FROM sales WHERE id = ? AND shop_id = ?')
        .get(saleId, shopId) as { id: number } | undefined;
      if (!sale) {
        throw new AppError('Sale record not found', 404, 'NOT_FOUND');
      }

      const items = this.db
        .prepare('SELECT product_id, quantity FROM sale_items WHERE sale_id = ?')
        .all(saleId) as Array<{ product_id: number | null; quantity: number }>;

      const nowIso = new Date().toISOString();
      const restoreStock = this.db.prepare(
        'UPDATE products SET stock_qty = ROUND(stock_qty + ?, 4), updated_at = ? WHERE id = ? AND shop_id = ?',
      );

      for (const it of items) {
        if (it.product_id) {
          restoreStock.run(it.quantity, nowIso, it.product_id, shopId);
        }
      }

      this.db.prepare('DELETE FROM sales WHERE id = ? AND shop_id = ?').run(saleId, shopId);
    });
  }

  updateSaleQuantity(shopId: string, saleId: number, itemId: number, newQuantity: number): SaleRecord {
    const qty = Number(newQuantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new AppError('Quantity must be greater than zero');
    }

    this.runTransaction(() => {
      const sale = this.db
        .prepare('SELECT id FROM sales WHERE id = ? AND shop_id = ?')
        .get(saleId, shopId) as { id: number } | undefined;
      if (!sale) throw new AppError('Sale record not found', 404);

      const item = this.db
        .prepare(
          'SELECT id, product_id, product_name, quantity, unit, unit_price FROM sale_items WHERE id = ? AND sale_id = ?',
        )
        .get(itemId, saleId) as
        | {
            id: number;
            product_id: number | null;
            product_name: string;
            quantity: number;
            unit: string;
            unit_price: number | null;
          }
        | undefined;
      if (!item) throw new AppError('Sale item not found', 404);

      const delta = qty - Number(item.quantity); // positive means selling more -> decrease stock
      const nowIso = new Date().toISOString();

      if (item.product_id && delta !== 0) {
        const prod = this.db
          .prepare('SELECT stock_qty FROM products WHERE id = ? AND shop_id = ?')
          .get(item.product_id, shopId) as { stock_qty: number } | undefined;
        if (prod) {
          const nextStock = Number(prod.stock_qty) - delta;
          if (nextStock < 0) {
            throw new AppError(
              `${item.product_name} ka stock kam hai — sirf ${prod.stock_qty} ${item.unit} aur bacha hai.`,
              409,
              'INSUFFICIENT_STOCK',
            );
          }
          this.db
            .prepare('UPDATE products SET stock_qty = ROUND(?, 4), updated_at = ? WHERE id = ? AND shop_id = ?')
            .run(nextStock, nowIso, item.product_id, shopId);
        }
      }

      const nextSubtotal =
        item.unit_price !== null
          ? Math.round(Number(item.unit_price) * qty * 100) / 100
          : null;

      this.db
        .prepare('UPDATE sale_items SET quantity = ?, subtotal = ? WHERE id = ?')
        .run(qty, nextSubtotal, itemId);

      const allItems = this.db
        .prepare('SELECT subtotal FROM sale_items WHERE sale_id = ?')
        .all(saleId) as Array<{ subtotal: number | null }>;

      const hasPrice = allItems.some((i) => i.subtotal !== null);
      const nextTotal = hasPrice
        ? Math.round(
            allItems.reduce((sum, i) => sum + (i.subtotal ? Number(i.subtotal) : 0), 0) * 100,
          ) / 100
        : null;

      this.db
        .prepare("UPDATE sales SET total_amount = ?, status = 'corrected' WHERE id = ? AND shop_id = ?")
        .run(nextTotal, saleId, shopId);
    });

    const updated = this.getSales(shopId).find((s) => s.id === saleId);
    if (!updated) throw new AppError('Sale not found after update', 500);
    return updated;
  }

  recordCreditTransaction(
    shopId: string,
    input: {
      clientTxId: string;
      customerName: string;
      type: 'credit' | 'payment';
      amount: number;
      note?: string;
      rawTranscript?: string;
    },
  ): CreditTransaction {
    this.getShop(shopId);
    if (!input.clientTxId?.trim()) {
      throw new AppError('Transaction identifier is required');
    }
    const customerName = input.customerName.trim().slice(0, 80);
    if (!customerName) {
      throw new AppError('Customer name is required');
    }
    const amount = Number(input.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError('Amount must be greater than zero');
    }
    if (input.type !== 'credit' && input.type !== 'payment') {
      throw new AppError('Invalid credit transaction type');
    }

    const nowIso = new Date().toISOString();

    const txRowId = this.runTransaction(() => {
      const dup = this.db
        .prepare('SELECT id FROM credit_transactions WHERE client_tx_id = ? AND shop_id = ?')
        .get(input.clientTxId, shopId) as { id: number } | undefined;
      if (dup) return dup.id;

      let customer = this.db
        .prepare(
          'SELECT id, name, balance FROM customers WHERE shop_id = ? AND lower(name) = lower(?)',
        )
        .get(shopId, customerName) as
        | { id: number; name: string; balance: number }
        | undefined;

      if (!customer) {
        const res = this.db
          .prepare(
            `INSERT INTO customers (shop_id, name, phone, balance, is_demo, updated_at)
             VALUES (?, ?, NULL, 0, 0, ?)`,
          )
          .run(shopId, customerName, nowIso);
        customer = { id: Number(res.lastInsertRowid), name: customerName, balance: 0 };
      }

      // Credit increases owed balance; Payment reduces owed balance (floored at 0)
      const nextBalance =
        input.type === 'credit'
          ? Math.round((Number(customer.balance) + amount) * 100) / 100
          : Math.max(0, Math.round((Number(customer.balance) - amount) * 100) / 100);

      this.db
        .prepare('UPDATE customers SET balance = ?, updated_at = ? WHERE id = ? AND shop_id = ?')
        .run(nextBalance, nowIso, customer.id, shopId);

      const note =
        input.note?.trim() ||
        (input.type === 'credit' ? 'Udhaar (unpaid credit)' : 'Jama (payment received)');

      const txRes = this.db
        .prepare(
          `INSERT INTO credit_transactions (shop_id, customer_id, client_tx_id, type, amount, note, raw_transcript, is_demo, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)`,
        )
        .run(
          shopId,
          customer.id,
          input.clientTxId,
          input.type,
          amount,
          note.slice(0, 200),
          (input.rawTranscript ?? '').slice(0, 500),
          nowIso,
        );

      return Number(txRes.lastInsertRowid);
    });

    const found = this.getCreditTransactions(shopId).find((t) => t.id === txRowId);
    if (!found) throw new AppError('Credit transaction could not be loaded', 500);
    return found;
  }

  deleteCreditTransaction(shopId: string, txId: number): void {
    this.runTransaction(() => {
      const tx = this.db
        .prepare(
          'SELECT id, customer_id, type, amount FROM credit_transactions WHERE id = ? AND shop_id = ?',
        )
        .get(txId, shopId) as
        | { id: number; customer_id: number; type: 'credit' | 'payment'; amount: number }
        | undefined;
      if (!tx) throw new AppError('Credit record not found', 404);

      const cust = this.db
        .prepare('SELECT balance FROM customers WHERE id = ? AND shop_id = ?')
        .get(tx.customer_id, shopId) as { balance: number } | undefined;
      if (cust) {
        const delta = tx.type === 'credit' ? -Number(tx.amount) : Number(tx.amount);
        const nextBalance = Math.max(0, Math.round((Number(cust.balance) + delta) * 100) / 100);
        this.db
          .prepare('UPDATE customers SET balance = ?, updated_at = ? WHERE id = ? AND shop_id = ?')
          .run(nextBalance, new Date().toISOString(), tx.customer_id, shopId);
      }

      this.db
        .prepare('DELETE FROM credit_transactions WHERE id = ? AND shop_id = ?')
        .run(txId, shopId);
    });
  }

  getSales(shopId: string): SaleRecord[] {
    const salesRows = this.db
      .prepare(
        `SELECT id, shop_id, client_tx_id, total_amount, raw_transcript, status, is_demo, created_at
         FROM sales WHERE shop_id = ? ORDER BY created_at DESC, id DESC LIMIT 100`,
      )
      .all(shopId) as Array<{
      id: number;
      shop_id: string;
      client_tx_id: string;
      total_amount: number | null;
      raw_transcript: string;
      status: SaleRecord['status'];
      is_demo: number;
      created_at: string;
    }>;

    const itemStmt = this.db.prepare(
      `SELECT id, product_id, product_name, quantity, unit, unit_price, subtotal
       FROM sale_items WHERE sale_id = ? ORDER BY id ASC`,
    );

    return salesRows.map((s) => {
      const itemsRows = itemStmt.all(s.id) as Array<{
        id: number;
        product_id: number | null;
        product_name: string;
        quantity: number;
        unit: string;
        unit_price: number | null;
        subtotal: number | null;
      }>;
      const items: SaleItem[] = itemsRows.map((i) => ({
        id: i.id,
        productId: i.product_id,
        productName: i.product_name,
        quantity: Number(i.quantity),
        unit: i.unit,
        unitPrice: i.unit_price === null ? null : Number(i.unit_price),
        subtotal: i.subtotal === null ? null : Number(i.subtotal),
      }));

      return {
        id: s.id,
        shopId: s.shop_id,
        clientTxId: s.client_tx_id,
        totalAmount: s.total_amount === null ? null : Number(s.total_amount),
        rawTranscript: s.raw_transcript,
        status: s.status,
        isDemo: Boolean(s.is_demo),
        createdAt: s.created_at,
        items,
      };
    });
  }

  getCustomers(shopId: string): Customer[] {
    const rows = this.db
      .prepare(
        `SELECT id, shop_id, name, phone, balance, is_demo, updated_at
         FROM customers WHERE shop_id = ? ORDER BY balance DESC, name ASC`,
      )
      .all(shopId) as Array<{
      id: number;
      shop_id: string;
      name: string;
      phone: string | null;
      balance: number;
      is_demo: number;
      updated_at: string;
    }>;

    return rows.map((c) => ({
      id: c.id,
      shopId: c.shop_id,
      name: c.name,
      phone: c.phone,
      balance: Number(c.balance),
      isDemo: Boolean(c.is_demo),
      updatedAt: c.updated_at,
    }));
  }

  getCreditTransactions(shopId: string): CreditTransaction[] {
    const rows = this.db
      .prepare(
        `SELECT ct.id, ct.shop_id, ct.customer_id, c.name AS customer_name, ct.client_tx_id,
                ct.type, ct.amount, ct.note, ct.raw_transcript, ct.is_demo, ct.created_at
         FROM credit_transactions ct
         JOIN customers c ON c.id = ct.customer_id
         WHERE ct.shop_id = ?
         ORDER BY ct.created_at DESC, ct.id DESC LIMIT 100`,
      )
      .all(shopId) as Array<{
      id: number;
      shop_id: string;
      customer_id: number;
      customer_name: string;
      client_tx_id: string;
      type: 'credit' | 'payment';
      amount: number;
      note: string;
      raw_transcript: string;
      is_demo: number;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      shopId: r.shop_id,
      customerId: r.customer_id,
      customerName: r.customer_name,
      clientTxId: r.client_tx_id,
      type: r.type,
      amount: Number(r.amount),
      note: r.note,
      rawTranscript: r.raw_transcript,
      status: 'saved',
      isDemo: Boolean(r.is_demo),
      createdAt: r.created_at,
    }));
  }

  getStockMovements(shopId: string): StockMovement[] {
    const rows = this.db
      .prepare(
        `SELECT sm.id, sm.shop_id, sm.product_id, p.name AS product_name, sm.client_tx_id,
                sm.change_qty, sm.unit, sm.reason, sm.unit_price, sm.raw_transcript, sm.is_demo, sm.created_at
         FROM stock_movements sm
         JOIN products p ON p.id = sm.product_id
         WHERE sm.shop_id = ?
         ORDER BY sm.created_at DESC, sm.id DESC LIMIT 100`,
      )
      .all(shopId) as Array<{
      id: number;
      shop_id: string;
      product_id: number;
      product_name: string;
      client_tx_id: string;
      change_qty: number;
      unit: string;
      reason: StockMovement['reason'];
      unit_price: number | null;
      raw_transcript: string;
      is_demo: number;
      created_at: string;
    }>;

    return rows.map((r) => ({
      id: r.id,
      shopId: r.shop_id,
      productId: r.product_id,
      productName: r.product_name,
      clientTxId: r.client_tx_id,
      changeQty: Number(r.change_qty),
      unit: r.unit,
      reason: r.reason,
      unitPrice: r.unit_price === null ? null : Number(r.unit_price),
      rawTranscript: r.raw_transcript,
      status: 'saved',
      isDemo: Boolean(r.is_demo),
      createdAt: r.created_at,
    }));
  }

  computeSummary(
    sales: SaleRecord[],
    customers: Customer[],
    products: Product[],
  ): ShopDashboardSummary {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

    let todaySalesTotal = 0;
    let todaySalesCount = 0;
    let yesterdaySalesTotal = 0;
    let yesterdaySalesCount = 0;

    for (const s of sales) {
      const ts = new Date(s.createdAt).getTime();
      if (ts >= startOfToday) {
        todaySalesTotal += s.totalAmount ?? 0;
        todaySalesCount += 1;
      } else if (ts >= startOfYesterday && ts < startOfToday) {
        yesterdaySalesTotal += s.totalAmount ?? 0;
        yesterdaySalesCount += 1;
      }
    }

    const customersWithCredit = customers.filter((c) => c.balance > 0);
    const totalCreditOutstanding = Math.round(
      customersWithCredit.reduce((sum, c) => sum + c.balance, 0) * 100,
    ) / 100;

    const lowStockProducts = products.filter((p) => p.stockQty <= 10);

    return {
      todaySalesTotal: Math.round(todaySalesTotal * 100) / 100,
      todaySalesCount,
      yesterdaySalesTotal: Math.round(yesterdaySalesTotal * 100) / 100,
      yesterdaySalesCount,
      totalCreditOutstanding,
      creditCustomerCount: customersWithCredit.length,
      lowStockProducts,
    };
  }

  getShopSnapshot(shopId: string): ShopSnapshot {
    const shop = this.getShop(shopId);
    const products = this.getProducts(shopId);
    const sales = this.getSales(shopId);
    const customers = this.getCustomers(shopId);
    const creditTransactions = this.getCreditTransactions(shopId);
    const stockMovements = this.getStockMovements(shopId);
    const summary = this.computeSummary(sales, customers, products);

    return {
      shop,
      products,
      sales,
      customers,
      creditTransactions,
      stockMovements,
      summary,
    };
  }
}
