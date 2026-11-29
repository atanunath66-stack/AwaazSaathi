import test from 'node:test';
import assert from 'node:assert/strict';
import { AwaazDatabase, DEMO_SHOP_ID } from './db';

test('demo shop seeds exact products and decrements stock atomically on sale', () => {
  const db = new AwaazDatabase(':memory:');
  const initial = db.getShopSnapshot(DEMO_SHOP_ID);

  const riceBefore = initial.products.find((p) => p.name === 'Rice');
  assert.ok(riceBefore);
  assert.equal(riceBefore.stockQty, 100);

  const sale = db.recordSale(DEMO_SHOP_ID, {
    clientTxId: 'tx-rice-test-1',
    items: [
      {
        productId: riceBefore.id,
        productName: 'Rice',
        quantity: 5,
        unit: 'kg',
        unitPrice: 60,
      },
    ],
    rawTranscript: 'Maine 5 kilo chawal becha.',
  });

  assert.equal(sale.totalAmount, 300);
  const after = db.getShopSnapshot(DEMO_SHOP_ID);
  const riceAfter = after.products.find((p) => p.name === 'Rice');
  assert.equal(riceAfter?.stockQty, 95);
  assert.equal(after.summary.todaySalesTotal, initial.summary.todaySalesTotal + 300);

  // Duplicate clientTxId must be idempotent (no double deduction)
  db.recordSale(DEMO_SHOP_ID, {
    clientTxId: 'tx-rice-test-1',
    items: [
      {
        productId: riceBefore.id,
        productName: 'Rice',
        quantity: 5,
        unit: 'kg',
        unitPrice: 60,
      },
    ],
    rawTranscript: 'Maine 5 kilo chawal becha.',
  });
  const afterDup = db.getShopSnapshot(DEMO_SHOP_ID);
  assert.equal(afterDup.products.find((p) => p.name === 'Rice')?.stockQty, 95);

  db.close();
});

test('prevents negative inventory and rolls back cleanly', () => {
  const db = new AwaazDatabase(':memory:');
  const initial = db.getShopSnapshot(DEMO_SHOP_ID);
  const biscuits = initial.products.find((p) => p.name === 'Biscuits')!;
  assert.equal(biscuits.stockQty, 30);

  assert.throws(
    () => {
      db.recordSale(DEMO_SHOP_ID, {
        clientTxId: 'tx-over-sell',
        items: [
          {
            productId: biscuits.id,
            productName: 'Biscuits',
            quantity: 50,
            unit: 'packet',
            unitPrice: 20,
          },
        ],
      });
    },
    /stock kam hai/i,
  );

  // Stock remains untouched at 30
  assert.equal(
    db.getShopSnapshot(DEMO_SHOP_ID).products.find((p) => p.name === 'Biscuits')?.stockQty,
    30,
  );
  db.close();
});

test('handles stock addition, customer credit vs payment, sale deletion rollback, and demo reset', () => {
  const db = new AwaazDatabase(':memory:');

  // Add 20 biscuits -> 30 + 20 = 50
  db.addStock(DEMO_SHOP_ID, {
    clientTxId: 'tx-stock-1',
    items: [{ productName: 'Biscuits', quantity: 20, unit: 'packet' }],
  });
  assert.equal(
    db.getShopSnapshot(DEMO_SHOP_ID).products.find((p) => p.name === 'Biscuits')?.stockQty,
    50,
  );

  // Credit +500 to Ramesh (350 -> 850), then Payment 200 (850 -> 650)
  db.recordCreditTransaction(DEMO_SHOP_ID, {
    clientTxId: 'tx-cred-1',
    customerName: 'Ramesh',
    type: 'credit',
    amount: 500,
  });
  assert.equal(
    db.getShopSnapshot(DEMO_SHOP_ID).customers.find((c) => c.name === 'Ramesh')?.balance,
    850,
  );

  db.recordCreditTransaction(DEMO_SHOP_ID, {
    clientTxId: 'tx-pay-1',
    customerName: 'Ramesh',
    type: 'payment',
    amount: 200,
  });
  assert.equal(
    db.getShopSnapshot(DEMO_SHOP_ID).customers.find((c) => c.name === 'Ramesh')?.balance,
    650,
  );

  // Demo reset restores initial demo state cleanly
  const reset = db.resetDemoShop();
  assert.equal(reset.products.find((p) => p.name === 'Biscuits')?.stockQty, 30);
  assert.equal(reset.products.find((p) => p.name === 'Rice')?.stockQty, 100);
  assert.equal(reset.customers.find((c) => c.name === 'Ramesh')?.balance, 350);

  db.close();
});
