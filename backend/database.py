import json
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

DEMO_SHOP_ID = "demo-shop"
ALLOWED_LANGUAGES = {
    "hinglish",
    "hindi",
    "english",
    "kannada",
    "bengali",
    "tamil",
    "telugu",
}


class AppError(Exception):
    def __init__(self, message: str, status_code: int = 400, code: str = "BAD_REQUEST"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


class AwaazDatabase:
    def __init__(self, db_path: Optional[str] = None):
        self.db_path = db_path or os.getenv("DATABASE_PATH", "./data/awaazsaathi.db")
        if self.db_path != ":memory:":
            os.makedirs(os.path.dirname(os.path.abspath(self.db_path)), exist_ok=True)
        self.init_schema()
        self.ensure_demo_seeded()

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    @contextmanager
    def transaction(self):
        conn = self._connect()
        try:
            conn.execute("BEGIN IMMEDIATE")
            yield conn
            conn.execute("COMMIT")
        except Exception:
            try:
                conn.execute("ROLLBACK")
            except Exception:
                pass
            raise
        finally:
            conn.close()

    def init_schema(self) -> None:
        conn = self._connect()
        try:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS shops (
                  id TEXT PRIMARY KEY,
                  owner_name TEXT NOT NULL,
                  shop_name TEXT NOT NULL,
                  language TEXT NOT NULL DEFAULT 'hinglish',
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
                """
            )
        finally:
            conn.close()

    def ensure_demo_seeded(self) -> None:
        conn = self._connect()
        try:
            row = conn.execute(
                "SELECT id FROM shops WHERE id = ?", (DEMO_SHOP_ID,)
            ).fetchone()
        finally:
            conn.close()
        if not row:
            self.reset_demo_shop()

    def reset_demo_shop(self) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        now_iso = now.isoformat()
        today_morning = (now - timedelta(hours=2)).isoformat()
        yesterday = (now - timedelta(hours=25)).isoformat()

        with self.transaction() as conn:
            conn.execute("DELETE FROM shops WHERE id = ?", (DEMO_SHOP_ID,))
            conn.execute(
                """INSERT INTO shops (id, owner_name, shop_name, language, is_demo, created_at)
                   VALUES (?, ?, ?, 'hinglish', 1, ?)""",
                (DEMO_SHOP_ID, "Rameshwar Ji", "Apna Kirana Store (Demo)", now_iso),
            )

            seed_products = [
                ("Milk", ["doodh", "dudh", "दूध"], "packet", 50.0, 30.0),
                ("Rice", ["chawal", "chaawal", "चावल"], "kg", 100.0, 60.0),
                ("Biscuits", ["biscuit", "biskut", "बिस्कुट", "parle"], "packet", 30.0, 20.0),
                ("Sugar", ["cheeni", "chini", "shakkar", "चीनी"], "kg", 40.0, 45.0),
            ]
            pids: Dict[str, int] = {}
            for name, aliases, unit, qty, price in seed_products:
                cur = conn.execute(
                    """INSERT INTO products (shop_id, name, aliases, unit, stock_qty, price_per_unit, is_demo, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, 1, ?)""",
                    (DEMO_SHOP_ID, name, json.dumps(aliases), unit, qty, price, yesterday),
                )
                pid = int(cur.lastrowid)
                pids[name] = pid
                conn.execute(
                    """INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
                       VALUES (?, ?, ?, ?, ?, 'initial', ?, 'Demo opening stock', 1, ?)""",
                    (DEMO_SHOP_ID, pid, f"demo-init-{name.lower()}", qty, unit, price, yesterday),
                )

            cur = conn.execute(
                """INSERT INTO sales (shop_id, client_tx_id, total_amount, raw_transcript, status, is_demo, created_at)
                   VALUES (?, 'demo-sale-today-1', 420, 'Demo sample: 10 milk packets aur 2 kg rice', 'saved', 1, ?)""",
                (DEMO_SHOP_ID, today_morning),
            )
            sale_today_id = int(cur.lastrowid)
            conn.execute(
                """INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal)
                   VALUES (?, ?, 'Milk', 10, 'packet', 30, 300), (?, ?, 'Rice', 2, 'kg', 60, 120)""",
                (sale_today_id, pids["Milk"], sale_today_id, pids["Rice"]),
            )

            cur = conn.execute(
                """INSERT INTO sales (shop_id, client_tx_id, total_amount, raw_transcript, status, is_demo, created_at)
                   VALUES (?, 'demo-sale-yest-1', 590, 'Demo sample: 5 kg sugar, 10 biscuits, 2.75 kg rice', 'saved', 1, ?)""",
                (DEMO_SHOP_ID, yesterday),
            )
            sale_yest_id = int(cur.lastrowid)
            conn.execute(
                """INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal)
                   VALUES (?, ?, 'Sugar', 5, 'kg', 45, 225), (?, ?, 'Biscuits', 10, 'packet', 20, 200), (?, ?, 'Rice', 2.75, 'kg', 60, 165)""",
                (sale_yest_id, pids["Sugar"], sale_yest_id, pids["Biscuits"], sale_yest_id, pids["Rice"]),
            )

            ramesh_id = int(
                conn.execute(
                    """INSERT INTO customers (shop_id, name, phone, balance, is_demo, updated_at)
                       VALUES (?, 'Ramesh', NULL, 350, 1, ?)""",
                    (DEMO_SHOP_ID, today_morning),
                ).lastrowid
            )
            conn.execute(
                """INSERT INTO credit_transactions (shop_id, customer_id, client_tx_id, type, amount, note, raw_transcript, is_demo, created_at)
                   VALUES (?, ?, 'demo-credit-ramesh-1', 'credit', 350, 'Sample demo credit', 'Ramesh ne 350 rupaye ka samaan udhaar liya', 1, ?)""",
                (DEMO_SHOP_ID, ramesh_id, today_morning),
            )

            sunita_id = int(
                conn.execute(
                    """INSERT INTO customers (shop_id, name, phone, balance, is_demo, updated_at)
                       VALUES (?, 'Sunita Devi', NULL, 180, 1, ?)""",
                    (DEMO_SHOP_ID, yesterday),
                ).lastrowid
            )
            conn.execute(
                """INSERT INTO credit_transactions (shop_id, customer_id, client_tx_id, type, amount, note, raw_transcript, is_demo, created_at)
                   VALUES (?, ?, 'demo-credit-sunita-1', 'credit', 180, 'Sample demo credit', 'Sunita Devi ne 180 rupaye ka samaan udhaar liya', 1, ?)""",
                (DEMO_SHOP_ID, sunita_id, yesterday),
            )
            conn.execute(
                """INSERT INTO customers (shop_id, name, phone, balance, is_demo, updated_at)
                   VALUES (?, 'Mahesh', NULL, 0, 1, ?)""",
                (DEMO_SHOP_ID, yesterday),
            )

        return self.get_shop_snapshot(DEMO_SHOP_ID)

    def create_shop(self, owner_name: str, shop_name: str, language: str) -> Dict[str, Any]:
        lang = language if language in ALLOWED_LANGUAGES else "hinglish"
        shop_id = f"shop-{uuid.uuid4().hex[:8]}"
        now_iso = datetime.now(timezone.utc).isoformat()
        with self.transaction() as conn:
            conn.execute(
                """INSERT INTO shops (id, owner_name, shop_name, language, is_demo, created_at)
                   VALUES (?, ?, ?, ?, 0, ?)""",
                (shop_id, (owner_name or "Dukaandar")[:80], (shop_name or "Meri Dukaan")[:100], lang, now_iso),
            )
            for name, aliases, unit, qty, price in [
                ("Milk", ["doodh", "dudh", "दूध"], "packet", 20.0, 30.0),
                ("Rice", ["chawal", "chaawal", "चावल"], "kg", 50.0, 60.0),
                ("Biscuits", ["biscuit", "biskut", "बिस्कुट"], "packet", 20.0, 20.0),
                ("Sugar", ["cheeni", "chini", "चीनी"], "kg", 25.0, 45.0),
            ]:
                conn.execute(
                    """INSERT INTO products (shop_id, name, aliases, unit, stock_qty, price_per_unit, is_demo, updated_at)
                       VALUES (?, ?, ?, ?, ?, ?, 0, ?)""",
                    (shop_id, name, json.dumps(aliases), unit, qty, price, now_iso),
                )
        return self.get_shop_snapshot(shop_id)

    def update_shop(self, shop_id: str, owner_name: Optional[str], shop_name: Optional[str], language: Optional[str]) -> Dict[str, Any]:
        snap = self.get_shop_snapshot(shop_id)
        current = snap["shop"]
        next_owner = (owner_name.strip()[:80] if owner_name else current["ownerName"])
        next_shop = (shop_name.strip()[:100] if shop_name else current["shopName"])
        next_lang = language if language in ALLOWED_LANGUAGES else current["language"]
        with self.transaction() as conn:
            conn.execute(
                "UPDATE shops SET owner_name = ?, shop_name = ?, language = ? WHERE id = ?",
                (next_owner, next_shop, next_lang, shop_id),
            )
        return self.get_shop_snapshot(shop_id)["shop"]

    def record_sale(self, shop_id: str, client_tx_id: str, items: List[Dict[str, Any]], raw_transcript: str = "") -> Dict[str, Any]:
        if not client_tx_id:
            raise AppError("Transaction ID required")
        if not items:
            raise AppError("At least one sale item is required")

        now_iso = datetime.now(timezone.utc).isoformat()
        with self.transaction() as conn:
            dup = conn.execute(
                "SELECT id FROM sales WHERE client_tx_id = ? AND shop_id = ?",
                (client_tx_id, shop_id),
            ).fetchone()
            if dup:
                return self.get_shop_snapshot(shop_id)

            resolved = []
            for item in items:
                qty = float(item.get("quantity", 0))
                if qty <= 0:
                    raise AppError("Quantity must be greater than zero")
                prod = None
                if item.get("productId"):
                    prod = conn.execute(
                        "SELECT * FROM products WHERE id = ? AND shop_id = ?",
                        (item["productId"], shop_id),
                    ).fetchone()
                if not prod:
                    prod = conn.execute(
                        "SELECT * FROM products WHERE shop_id = ? AND lower(name) = lower(?)",
                        (shop_id, str(item.get("productName", "")).strip()),
                    ).fetchone()
                if not prod:
                    raise AppError(f"{item.get('productName')} list mein nahi hai.", 404, "PRODUCT_NOT_FOUND")
                if float(prod["stock_qty"]) < qty:
                    raise AppError(
                        f"{prod['name']} ka stock kam hai — sirf {prod['stock_qty']} {prod['unit']} bacha hai.",
                        409,
                        "INSUFFICIENT_STOCK",
                    )
                unit_price = item.get("unitPrice")
                if unit_price is None:
                    unit_price = prod["price_per_unit"]
                subtotal = round(float(unit_price) * qty, 2) if unit_price is not None else None
                resolved.append((prod, qty, item.get("unit") or prod["unit"], unit_price, subtotal))

            has_price = any(r[4] is not None for r in resolved)
            total_amt = round(sum(r[4] or 0 for r in resolved), 2) if has_price else None

            sale_cur = conn.execute(
                """INSERT INTO sales (shop_id, client_tx_id, total_amount, raw_transcript, status, is_demo, created_at)
                   VALUES (?, ?, ?, ?, 'saved', 0, ?)""",
                (shop_id, client_tx_id, total_amt, raw_transcript[:500], now_iso),
            )
            sale_id = int(sale_cur.lastrowid)
            for prod, qty, unit, unit_price, subtotal in resolved:
                conn.execute(
                    """INSERT INTO sale_items (sale_id, product_id, product_name, quantity, unit, unit_price, subtotal)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    (sale_id, prod["id"], prod["name"], qty, unit, unit_price, subtotal),
                )
                upd = conn.execute(
                    """UPDATE products SET stock_qty = ROUND(stock_qty - ?, 4), updated_at = ?
                       WHERE id = ? AND shop_id = ? AND stock_qty >= ?""",
                    (qty, now_iso, prod["id"], shop_id, qty),
                )
                if upd.rowcount == 0:
                    raise AppError("Insufficient stock", 409, "INSUFFICIENT_STOCK")
                conn.execute(
                    """INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
                       VALUES (?, ?, ?, ?, ?, 'sale', ?, ?, 0, ?)""",
                    (shop_id, prod["id"], f"{client_tx_id}-sale-{prod['id']}", -qty, unit, unit_price, raw_transcript[:500], now_iso),
                )

        return self.get_shop_snapshot(shop_id)

    def add_stock(self, shop_id: str, client_tx_id: str, items: List[Dict[str, Any]], raw_transcript: str = "") -> Dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self.transaction() as conn:
            dup = conn.execute(
                "SELECT id FROM stock_movements WHERE shop_id = ? AND client_tx_id = ?",
                (shop_id, client_tx_id),
            ).fetchone()
            if dup:
                return self.get_shop_snapshot(shop_id)

            for item in items:
                qty = float(item.get("quantity", 0))
                if qty <= 0:
                    raise AppError("Quantity must be greater than zero")
                name = str(item.get("productName", "")).strip()[:80]
                unit = str(item.get("unit", "packet")).strip()[:24]
                price = item.get("unitPrice")
                prod = conn.execute(
                    "SELECT id, stock_qty FROM products WHERE shop_id = ? AND lower(name) = lower(?)",
                    (shop_id, name),
                ).fetchone()
                if prod:
                    pid = int(prod["id"])
                    conn.execute(
                        "UPDATE products SET stock_qty = ROUND(stock_qty + ?, 4), price_per_unit = COALESCE(?, price_per_unit), updated_at = ? WHERE id = ?",
                        (qty, price, now_iso, pid),
                    )
                else:
                    cur = conn.execute(
                        """INSERT INTO products (shop_id, name, aliases, unit, stock_qty, price_per_unit, is_demo, updated_at)
                           VALUES (?, ?, '[]', ?, ?, ?, 0, ?)""",
                        (shop_id, name, unit, qty, price, now_iso),
                    )
                    pid = int(cur.lastrowid)

                conn.execute(
                    """INSERT INTO stock_movements (shop_id, product_id, client_tx_id, change_qty, unit, reason, unit_price, raw_transcript, is_demo, created_at)
                       VALUES (?, ?, ?, ?, ?, 'restock', ?, ?, 0, ?)""",
                    (shop_id, pid, client_tx_id, qty, unit, price, raw_transcript[:500], now_iso),
                )
        return self.get_shop_snapshot(shop_id)

    def record_credit(self, shop_id: str, client_tx_id: str, customer_name: str, tx_type: str, amount: float, note: str = "", raw_transcript: str = "") -> Dict[str, Any]:
        if amount <= 0:
            raise AppError("Amount must be positive")
        if tx_type not in ("credit", "payment"):
            raise AppError("Invalid credit type")
        now_iso = datetime.now(timezone.utc).isoformat()
        with self.transaction() as conn:
            dup = conn.execute(
                "SELECT id FROM credit_transactions WHERE shop_id = ? AND client_tx_id = ?",
                (shop_id, client_tx_id),
            ).fetchone()
            if dup:
                return self.get_shop_snapshot(shop_id)

            cust = conn.execute(
                "SELECT id, balance FROM customers WHERE shop_id = ? AND lower(name) = lower(?)",
                (shop_id, customer_name.strip()),
            ).fetchone()
            if not cust:
                cur = conn.execute(
                    "INSERT INTO customers (shop_id, name, phone, balance, is_demo, updated_at) VALUES (?, ?, NULL, 0, 0, ?)",
                    (shop_id, customer_name.strip()[:80], now_iso),
                )
                cid, cur_bal = int(cur.lastrowid), 0.0
            else:
                cid, cur_bal = int(cust["id"]), float(cust["balance"])

            next_bal = round(cur_bal + amount, 2) if tx_type == "credit" else max(0.0, round(cur_bal - amount, 2))
            conn.execute(
                "UPDATE customers SET balance = ?, updated_at = ? WHERE id = ?",
                (next_bal, now_iso, cid),
            )
            conn.execute(
                """INSERT INTO credit_transactions (shop_id, customer_id, client_tx_id, type, amount, note, raw_transcript, is_demo, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)""",
                (shop_id, cid, client_tx_id, tx_type, amount, note or ("Udhaar (unpaid credit)" if tx_type == "credit" else "Jama (payment received)"), raw_transcript[:500], now_iso),
            )
        return self.get_shop_snapshot(shop_id)

    def delete_sale(self, shop_id: str, sale_id: int) -> Dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self.transaction() as conn:
            items = conn.execute(
                "SELECT product_id, quantity FROM sale_items WHERE sale_id = ?", (sale_id,)
            ).fetchall()
            for it in items:
                if it["product_id"]:
                    conn.execute(
                        "UPDATE products SET stock_qty = ROUND(stock_qty + ?, 4), updated_at = ? WHERE id = ? AND shop_id = ?",
                        (float(it["quantity"]), now_iso, it["product_id"], shop_id),
                    )
            conn.execute("DELETE FROM sales WHERE id = ? AND shop_id = ?", (sale_id, shop_id))
        return self.get_shop_snapshot(shop_id)

    def update_sale_quantity(self, shop_id: str, sale_id: int, item_id: int, quantity: float) -> Dict[str, Any]:
        if quantity <= 0:
            raise AppError("Quantity must be greater than zero")
        now_iso = datetime.now(timezone.utc).isoformat()
        with self.transaction() as conn:
            item = conn.execute(
                "SELECT * FROM sale_items WHERE id = ? AND sale_id = ?", (item_id, sale_id)
            ).fetchone()
            if not item:
                raise AppError("Sale item not found", 404)
            delta = quantity - float(item["quantity"])
            if item["product_id"] and delta != 0:
                prod = conn.execute(
                    "SELECT stock_qty FROM products WHERE id = ? AND shop_id = ?",
                    (item["product_id"], shop_id),
                ).fetchone()
                if prod:
                    next_stock = float(prod["stock_qty"]) - delta
                    if next_stock < 0:
                        raise AppError("Insufficient stock", 409, "INSUFFICIENT_STOCK")
                    conn.execute(
                        "UPDATE products SET stock_qty = ROUND(?, 4), updated_at = ? WHERE id = ?",
                        (next_stock, now_iso, item["product_id"]),
                    )
            subtotal = round(float(item["unit_price"]) * quantity, 2) if item["unit_price"] is not None else None
            conn.execute("UPDATE sale_items SET quantity = ?, subtotal = ? WHERE id = ?", (quantity, subtotal, item_id))
            all_items = conn.execute("SELECT subtotal FROM sale_items WHERE sale_id = ?", (sale_id,)).fetchall()
            has_price = any(i["subtotal"] is not None for i in all_items)
            total = round(sum(float(i["subtotal"] or 0) for i in all_items), 2) if has_price else None
            conn.execute("UPDATE sales SET total_amount = ?, status = 'corrected' WHERE id = ? AND shop_id = ?", (total, sale_id, shop_id))
        return self.get_shop_snapshot(shop_id)

    def delete_credit(self, shop_id: str, tx_id: int) -> Dict[str, Any]:
        now_iso = datetime.now(timezone.utc).isoformat()
        with self.transaction() as conn:
            tx = conn.execute(
                "SELECT * FROM credit_transactions WHERE id = ? AND shop_id = ?", (tx_id, shop_id)
            ).fetchone()
            if not tx:
                raise AppError("Credit transaction not found", 404)
            cust = conn.execute("SELECT balance FROM customers WHERE id = ?", (tx["customer_id"],)).fetchone()
            if cust:
                delta = -float(tx["amount"]) if tx["type"] == "credit" else float(tx["amount"])
                next_bal = max(0.0, round(float(cust["balance"]) + delta, 2))
                conn.execute("UPDATE customers SET balance = ?, updated_at = ? WHERE id = ?", (next_bal, now_iso, tx["customer_id"]))
            conn.execute("DELETE FROM credit_transactions WHERE id = ? AND shop_id = ?", (tx_id, shop_id))
        return self.get_shop_snapshot(shop_id)

    def get_shop_snapshot(self, shop_id: str) -> Dict[str, Any]:
        conn = self._connect()
        try:
            shop_row = conn.execute("SELECT * FROM shops WHERE id = ?", (shop_id,)).fetchone()
            if not shop_row:
                raise AppError("Shop not found", 404, "SHOP_NOT_FOUND")

            shop = {
                "id": shop_row["id"],
                "ownerName": shop_row["owner_name"],
                "shopName": shop_row["shop_name"],
                "language": shop_row["language"],
                "isDemo": bool(shop_row["is_demo"]),
                "createdAt": shop_row["created_at"],
            }

            products = [
                {
                    "id": r["id"],
                    "shopId": r["shop_id"],
                    "name": r["name"],
                    "aliases": json.loads(r["aliases"] or "[]"),
                    "unit": r["unit"],
                    "stockQty": float(r["stock_qty"]),
                    "pricePerUnit": float(r["price_per_unit"]) if r["price_per_unit"] is not None else None,
                    "isDemo": bool(r["is_demo"]),
                    "updatedAt": r["updated_at"],
                }
                for r in conn.execute("SELECT * FROM products WHERE shop_id = ? ORDER BY name ASC", (shop_id,)).fetchall()
            ]

            sales_rows = conn.execute(
                "SELECT * FROM sales WHERE shop_id = ? ORDER BY created_at DESC, id DESC LIMIT 100",
                (shop_id,),
            ).fetchall()
            sales = []
            for s in sales_rows:
                items = [
                    {
                        "id": i["id"],
                        "productId": i["product_id"],
                        "productName": i["product_name"],
                        "quantity": float(i["quantity"]),
                        "unit": i["unit"],
                        "unitPrice": float(i["unit_price"]) if i["unit_price"] is not None else None,
                        "subtotal": float(i["subtotal"]) if i["subtotal"] is not None else None,
                    }
                    for i in conn.execute("SELECT * FROM sale_items WHERE sale_id = ?", (s["id"],)).fetchall()
                ]
                sales.append(
                    {
                        "id": s["id"],
                        "shopId": s["shop_id"],
                        "clientTxId": s["client_tx_id"],
                        "totalAmount": float(s["total_amount"]) if s["total_amount"] is not None else None,
                        "rawTranscript": s["raw_transcript"],
                        "status": s["status"],
                        "isDemo": bool(s["is_demo"]),
                        "createdAt": s["created_at"],
                        "items": items,
                    }
                )

            customers = [
                {
                    "id": c["id"],
                    "shopId": c["shop_id"],
                    "name": c["name"],
                    "phone": c["phone"],
                    "balance": float(c["balance"]),
                    "isDemo": bool(c["is_demo"]),
                    "updatedAt": c["updated_at"],
                }
                for c in conn.execute("SELECT * FROM customers WHERE shop_id = ? ORDER BY balance DESC, name ASC", (shop_id,)).fetchall()
            ]

            credit_txs = [
                {
                    "id": ct["id"],
                    "shopId": ct["shop_id"],
                    "customerId": ct["customer_id"],
                    "customerName": ct["customer_name"],
                    "clientTxId": ct["client_tx_id"],
                    "type": ct["type"],
                    "amount": float(ct["amount"]),
                    "note": ct["note"],
                    "rawTranscript": ct["raw_transcript"],
                    "status": "saved",
                    "isDemo": bool(ct["is_demo"]),
                    "createdAt": ct["created_at"],
                }
                for ct in conn.execute(
                    """SELECT ct.*, c.name AS customer_name FROM credit_transactions ct
                       JOIN customers c ON c.id = ct.customer_id
                       WHERE ct.shop_id = ? ORDER BY ct.created_at DESC, ct.id DESC LIMIT 100""",
                    (shop_id,),
                ).fetchall()
            ]

            stock_movements = [
                {
                    "id": sm["id"],
                    "shopId": sm["shop_id"],
                    "productId": sm["product_id"],
                    "productName": sm["product_name"],
                    "clientTxId": sm["client_tx_id"],
                    "changeQty": float(sm["change_qty"]),
                    "unit": sm["unit"],
                    "reason": sm["reason"],
                    "unitPrice": float(sm["unit_price"]) if sm["unit_price"] is not None else None,
                    "rawTranscript": sm["raw_transcript"],
                    "status": "saved",
                    "isDemo": bool(sm["is_demo"]),
                    "createdAt": sm["created_at"],
                }
                for sm in conn.execute(
                    """SELECT sm.*, p.name AS product_name FROM stock_movements sm
                       JOIN products p ON p.id = sm.product_id
                       WHERE sm.shop_id = ? ORDER BY sm.created_at DESC, sm.id DESC LIMIT 100""",
                    (shop_id,),
                ).fetchall()
            ]

            now = datetime.now(timezone.utc)
            start_today = now.replace(hour=0, minute=0, second=0, microsecond=0)
            start_yest = start_today - timedelta(days=1)

            today_total = 0.0
            today_count = 0
            yest_total = 0.0
            yest_count = 0
            for s in sales:
                dt = datetime.fromisoformat(s["createdAt"].replace("Z", "+00:00"))
                if dt.tzinfo is None:
                    dt = dt.replace(tzinfo=timezone.utc)
                if dt >= start_today:
                    today_total += s["totalAmount"] or 0.0
                    today_count += 1
                elif start_yest <= dt < start_today:
                    yest_total += s["totalAmount"] or 0.0
                    yest_count += 1

            owing = [c for c in customers if c["balance"] > 0]
            summary = {
                "todaySalesTotal": round(today_total, 2),
                "todaySalesCount": today_count,
                "yesterdaySalesTotal": round(yest_total, 2),
                "yesterdaySalesCount": yest_count,
                "totalCreditOutstanding": round(sum(c["balance"] for c in owing), 2),
                "creditCustomerCount": len(owing),
                "lowStockProducts": [p for p in products if p["stockQty"] <= 10],
            }

            return {
                "shop": shop,
                "products": products,
                "sales": sales,
                "customers": customers,
                "creditTransactions": credit_txs,
                "stockMovements": stock_movements,
                "summary": summary,
            }
        finally:
            conn.close()
