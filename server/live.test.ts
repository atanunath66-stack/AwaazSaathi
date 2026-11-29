import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  base64ToFloat32Pcm,
  buildLiveWebSocketUrl,
  classifyLiveMediaError,
  computeRmsLevel,
  downsampleFloat32ToInt16,
  int16ToBase64,
} from '../src/lib/liveAudio';
import {
  authorizeShopRequest,
  consumeLiveSessionTicket,
  issueLiveSessionTicket,
} from './authVerify';
import { AwaazDatabase, DEMO_SHOP_ID } from './db';
import {
  buildShopkeeperSystemInstruction,
  buildTranscriptionPrompt,
  executeShopkeeperTool,
  LIVE_AUDIO_MODEL,
  TRANSCRIBE_MODEL,
} from './livePrompt';

function createTempDb(): { db: AwaazDatabase; cleanup: () => void } {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'awaazsaathi-live-test-'));
  const dbPath = path.join(tmpDir, 'test.sqlite');
  const db = new AwaazDatabase(dbPath);
  return {
    db,
    cleanup: () => {
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // Ignore cleanup errors
      }
    },
  };
}

test('official Gemini Live and Transcribe model constants are configured', () => {
  assert.equal(LIVE_AUDIO_MODEL, 'gemini-3.8-live');
  assert.equal(TRANSCRIBE_MODEL, 'gemini-3.5-transcribe');
});

test('PCM audio encoding, downsampling, base64 roundtrip, and RMS level work accurately', () => {
  // 48kHz -> 16kHz downsampling (3:1 ratio)
  const input48k = new Float32Array(480);
  for (let i = 0; i < input48k.length; i += 1) {
    input48k[i] = 0.5;
  }
  const pcm16 = downsampleFloat32ToInt16(input48k, 48000, 16000);
  assert.equal(pcm16.length, 160);
  assert.ok(pcm16[0] > 16000 && pcm16[0] < 16600);

  // Base64 -> Float32 PCM roundtrip
  const b64 = int16ToBase64(pcm16);
  assert.ok(b64.length > 0);
  const decoded = base64ToFloat32Pcm(b64);
  assert.equal(decoded.length, 160);
  assert.ok(Math.abs(decoded[0] - 0.5) < 0.01);

  // RMS level is 0 for silence and positive bounded [0, 1] for speech amplitude
  assert.equal(computeRmsLevel(new Float32Array(128)), 0);
  const loudLevel = computeRmsLevel(input48k);
  assert.ok(loudLevel > 0.5 && loudLevel <= 1);
});

test('buildLiveWebSocketUrl upgrades protocol cleanly and encodes ticket', () => {
  const secureUrl = buildLiveWebSocketUrl(
    { protocol: 'https:', host: 'shop.example.com' },
    '/api/live-voice',
    'tok+123/abc',
  );
  assert.equal(
    secureUrl,
    'wss://shop.example.com/api/live-voice?ticket=tok%2B123%2Fabc',
  );

  const localUrl = buildLiveWebSocketUrl(
    { protocol: 'http:', host: 'localhost:3000' },
    '/api/live-voice',
    'abc',
  );
  assert.equal(localUrl, 'ws://localhost:3000/api/live-voice?ticket=abc');
});

test('classifyLiveMediaError distinguishes permission denied and missing microphone', () => {
  const denied = classifyLiveMediaError(
    Object.assign(new Error('denied'), { name: 'NotAllowedError' }),
  );
  assert.equal(denied.kind, 'permission_denied');

  const noMic = classifyLiveMediaError(
    Object.assign(new Error('missing'), { name: 'NotFoundError' }),
  );
  assert.equal(noMic.kind, 'no_microphone');
});

test('buildShopkeeperSystemInstruction respects Kannada, Hindi, and English languages', () => {
  const { db, cleanup } = createTempDb();
  try {
    const snap = db.getShopSnapshot(DEMO_SHOP_ID);
    const enPrompt = buildShopkeeperSystemInstruction(snap, 'english');
    assert.ok(enPrompt.includes('Natural Indian English'));
    assert.ok(enPrompt.includes(snap.shop.shopName));

    const knPrompt = buildShopkeeperSystemInstruction(snap, 'kannada');
    assert.ok(knPrompt.includes('Kannada (ಕನ್ನಡ)'));
    assert.ok(knPrompt.includes('without forcing English replies'));

    const hiPrompt = buildShopkeeperSystemInstruction(snap, 'hindi');
    assert.ok(hiPrompt.includes('Hindi (हिंदी)'));

    const txPrompt = buildTranscriptionPrompt('kannada', snap.products);
    assert.ok(txPrompt.includes('kannada'));
    assert.ok(txPrompt.includes('Rice'));
  } finally {
    cleanup();
  }
});

test('executeShopkeeperTool performs accurate math and proposes writes without mutating DB', () => {
  const { db, cleanup } = createTempDb();
  try {
    const before = db.getShopSnapshot(DEMO_SHOP_ID);
    const beforeSalesCount = before.summary.todaySalesCount;

    // 1. Read summary tool
    const summaryRes = executeShopkeeperTool(
      db,
      DEMO_SHOP_ID,
      'english',
      'get_shop_summary',
      {},
    );
    assert.equal(summaryRes.pendingCommand, undefined);
    assert.equal(
      summaryRes.response.todaySalesTotal,
      before.summary.todaySalesTotal,
    );

    // 2. Exact math: 5 kg rice @ ₹60 + 2 kg sugar @ ₹45 = ₹390
    const mathRes = executeShopkeeperTool(
      db,
      DEMO_SHOP_ID,
      'english',
      'calculate_business_math',
      {
        operation: 'line_items_total',
        items: [
          { name: 'Rice', quantity: 5, unitPrice: 60 },
          { name: 'Sugar', quantity: 2, unitPrice: 45 },
        ],
      },
    );
    assert.equal(mathRes.response.grandTotal, 390);

    // 3. Profit calculation: cost ₹50, sell ₹65, qty 10 -> ₹150 total profit
    const profitRes = executeShopkeeperTool(
      db,
      DEMO_SHOP_ID,
      'english',
      'calculate_business_math',
      {
        operation: 'profit_calc',
        costPrice: 50,
        sellingPrice: 65,
        quantity: 10,
      },
    );
    assert.equal(profitRes.response.totalProfit, 150);

    // 4. Propose sale returns pendingCommand and NEVER mutates DB before confirmation
    const saleRes = executeShopkeeperTool(
      db,
      DEMO_SHOP_ID,
      'english',
      'propose_sale',
      {
        items: [{ productName: 'Rice', quantity: 5, unit: 'kg', unitPrice: 60 }],
        rawSummary: 'Sold 5 kg rice at 60 rupees per kg',
      },
    );
    assert.ok(saleRes.pendingCommand);
    assert.equal(saleRes.pendingCommand?.intent, 'record_sale');
    assert.equal(saleRes.pendingCommand?.amount, 300);
    assert.equal(saleRes.response.status, 'awaiting_shopkeeper_confirmation');

    const after = db.getShopSnapshot(DEMO_SHOP_ID);
    assert.equal(after.summary.todaySalesCount, beforeSalesCount);

    // 5. Propose credit entry
    const creditRes = executeShopkeeperTool(
      db,
      DEMO_SHOP_ID,
      'english',
      'propose_credit_or_payment',
      {
        customerName: 'Ramesh',
        type: 'credit',
        amount: 250,
      },
    );
    assert.equal(creditRes.pendingCommand?.intent, 'record_credit');
    assert.equal(creditRes.pendingCommand?.customerName, 'Ramesh');
    assert.equal(creditRes.pendingCommand?.amount, 250);
  } finally {
    cleanup();
  }
});

test('session tickets are single-use and authorizeShopRequest isolates real shops', async () => {
  const ticket = issueLiveSessionTicket({
    shopId: DEMO_SHOP_ID,
    ownerUid: null,
    language: 'english',
  });
  const first = consumeLiveSessionTicket(ticket.token);
  assert.ok(first);
  assert.equal(first?.shopId, DEMO_SHOP_ID);
  assert.equal(consumeLiveSessionTicket(ticket.token), null);

  // Demo shop allowed without bearer token
  const demoAuth = await authorizeShopRequest(DEMO_SHOP_ID, undefined);
  assert.equal(demoAuth.ok, true);

  // Real shop blocked without authentication
  const realAuth = await authorizeShopRequest('owner-uid-12345', undefined);
  assert.equal(realAuth.ok, false);
  if (!realAuth.ok) {
    assert.equal(realAuth.status, 401);
  }

  // Invalid shop ID rejected
  const badAuth = await authorizeShopRequest('../etc/passwd', undefined);
  assert.equal(badAuth.ok, false);
  if (!badAuth.ok) {
    assert.equal(badAuth.status, 400);
  }
});
