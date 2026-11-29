import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVoiceCommandLocal, normalizeDigitsAndNumbers } from './nlu';
import type { Product } from './types';

const DEMO_CATALOG: Product[] = [
  {
    id: 1,
    shopId: 'demo-shop',
    name: 'Milk',
    aliases: ['doodh', 'dudh', 'दूध'],
    unit: 'packet',
    stockQty: 50,
    pricePerUnit: 30,
    isDemo: true,
    updatedAt: '2026-11-29T00:00:00Z',
  },
  {
    id: 2,
    shopId: 'demo-shop',
    name: 'Rice',
    aliases: ['chawal', 'chaawal', 'चावल'],
    unit: 'kg',
    stockQty: 100,
    pricePerUnit: 60,
    isDemo: true,
    updatedAt: '2026-11-29T00:00:00Z',
  },
  {
    id: 3,
    shopId: 'demo-shop',
    name: 'Biscuits',
    aliases: ['biscuit', 'biskut', 'बिस्कुट'],
    unit: 'packet',
    stockQty: 30,
    pricePerUnit: 20,
    isDemo: true,
    updatedAt: '2026-11-29T00:00:00Z',
  },
  {
    id: 4,
    shopId: 'demo-shop',
    name: 'Sugar',
    aliases: ['cheeni', 'chini', 'चीनी'],
    unit: 'kg',
    stockQty: 40,
    pricePerUnit: 45,
    isDemo: true,
    updatedAt: '2026-11-29T00:00:00Z',
  },
];

test('normalizes Devanagari, Kannada, Bengali numerals and number words', () => {
  assert.match(normalizeDigitsAndNumbers('पांच किलो चावल'), /5/);
  assert.match(normalizeDigitsAndNumbers('paanch sau rupaye'), /500/);
  assert.match(normalizeDigitsAndNumbers('५ किलो चावल'), /5/);
  assert.match(normalizeDigitsAndNumbers('೫ ಕೆಜಿ ಅಕ್ಕಿ'), /5/);
  assert.match(normalizeDigitsAndNumbers('ಐದು ಕೆಜಿ ಅಕ್ಕಿ'), /5/);
  assert.match(normalizeDigitsAndNumbers('আমি ৫ কেজি চাল বিক্রি করেছি।'), /5/);
});

test('parses core Hinglish sale: Maine 5 kilo chawal becha', () => {
  const res = parseVoiceCommandLocal('Maine 5 kilo chawal becha.', DEMO_CATALOG, 'hinglish');
  assert.equal(res.intent, 'record_sale');
  assert.equal(res.missingField, null);
  assert.equal(res.items.length, 1);
  assert.equal(res.items[0].matchedProductName, 'Rice');
  assert.equal(res.items[0].quantity, 5);
  assert.equal(res.items[0].unit, 'kg');
  assert.equal(res.items[0].unitPrice, 60);
  assert.ok(res.confirmationPrompt?.includes('5 kg Rice'));
});

test('parses Hindi sale: मैंने 5 किलो चावल बेचा।', () => {
  const res = parseVoiceCommandLocal('मैंने 5 किलो चावल बेचा।', DEMO_CATALOG, 'hindi');
  assert.equal(res.intent, 'record_sale');
  assert.equal(res.missingField, null);
  assert.equal(res.items[0].matchedProductName, 'Rice');
  assert.equal(res.items[0].quantity, 5);
  assert.equal(res.items[0].unit, 'kg');
  assert.equal(res.rawTranscript, 'मैंने 5 किलो चावल बेचा।');
  assert.ok(res.confirmationPrompt?.includes('सेव'));
});

test('parses Kannada sale: ನಾನು 5 ಕೆಜಿ ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ.', () => {
  const res = parseVoiceCommandLocal('ನಾನು 5 ಕೆಜಿ ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ.', DEMO_CATALOG, 'kannada');
  assert.equal(res.intent, 'record_sale');
  assert.equal(res.missingField, null);
  assert.equal(res.items[0].matchedProductName, 'Rice');
  assert.equal(res.items[0].quantity, 5);
  assert.equal(res.items[0].unit, 'kg');
  assert.equal(res.items[0].unitPrice, 60);
  assert.equal(res.rawTranscript, 'ನಾನು 5 ಕೆಜಿ ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ.');
  assert.ok(res.confirmationPrompt?.includes('ಉಳಿಸಬೇಕೇ'));
});

test('parses English sale: I sold 5 kilograms of rice.', () => {
  const res = parseVoiceCommandLocal('I sold 5 kilograms of rice.', DEMO_CATALOG, 'english');
  assert.equal(res.intent, 'record_sale');
  assert.equal(res.missingField, null);
  assert.equal(res.items[0].matchedProductName, 'Rice');
  assert.equal(res.items[0].quantity, 5);
  assert.equal(res.items[0].unit, 'kg');
  assert.ok(res.confirmationPrompt?.includes('Should I save this sale?'));
});

test('parses Bengali sale: আমি ৫ কেজি চাল বিক্রি করেছি।', () => {
  const res = parseVoiceCommandLocal('আমি ৫ কেজি চাল বিক্রি করেছি।', DEMO_CATALOG, 'bengali');
  assert.equal(res.intent, 'record_sale');
  assert.equal(res.missingField, null);
  assert.equal(res.items[0].matchedProductName, 'Rice');
  assert.equal(res.items[0].quantity, 5);
  assert.equal(res.items[0].unit, 'kg');
  assert.ok(res.confirmationPrompt?.includes('সেভ'));
});

test('parses Kannada queries, stock addition, and credit accurately', () => {
  assert.equal(
    parseVoiceCommandLocal('ಇಂದಿನ ಮಾರಾಟ ಎಷ್ಟು?', DEMO_CATALOG, 'kannada').intent,
    'check_sales',
  );
  assert.equal(
    parseVoiceCommandLocal('ಯಾವ ಗ್ರಾಹಕರ ಸಾಲ ಬಾಕಿ ಇದೆ?', DEMO_CATALOG, 'kannada').intent,
    'check_credit',
  );
  const stockRes = parseVoiceCommandLocal('20 ಪ್ಯಾಕೆಟ್ ಬಿಸ್ಕೆಟ್ ಬಂದಿದೆ', DEMO_CATALOG, 'kannada');
  assert.equal(stockRes.intent, 'add_stock');
  assert.equal(stockRes.items[0].matchedProductName, 'Biscuits');
  assert.equal(stockRes.items[0].quantity, 20);

  const creditRes = parseVoiceCommandLocal('ರಮೇಶ್ 500 ರೂಪಾಯಿ ಸಾಲ ತೆಗೆದುಕೊಂಡಿದ್ದಾರೆ', DEMO_CATALOG, 'kannada');
  assert.equal(creditRes.intent, 'record_credit');
  assert.equal(creditRes.customerName, 'ರಮೇಶ್');
  assert.equal(creditRes.amount, 500);
});

test('parses multi-item sale: 10 doodh ke packet aur 5 kilo chawal becha', () => {
  const res = parseVoiceCommandLocal(
    'Aaj maine 10 doodh ke packet aur 5 kilo chawal becha.',
    DEMO_CATALOG,
    'hinglish',
  );
  assert.equal(res.intent, 'record_sale');
  assert.equal(res.items.length, 2);
  assert.equal(res.items[0].matchedProductName, 'Milk');
  assert.equal(res.items[0].quantity, 10);
  assert.equal(res.items[1].matchedProductName, 'Rice');
  assert.equal(res.items[1].quantity, 5);
});

test('parses stock addition: 20 packet biscuit aaye hain', () => {
  const res = parseVoiceCommandLocal('20 packet biscuit aaye hain.', DEMO_CATALOG, 'hinglish');
  assert.equal(res.intent, 'add_stock');
  assert.equal(res.missingField, null);
  assert.equal(res.items[0].matchedProductName, 'Biscuits');
  assert.equal(res.items[0].quantity, 20);
});

test('parses customer credit: Ramesh ne 500 rupaye ka samaan udhaar liya', () => {
  const res = parseVoiceCommandLocal(
    'Ramesh ne 500 rupaye ka samaan udhaar liya.',
    DEMO_CATALOG,
    'hinglish',
  );
  assert.equal(res.intent, 'record_credit');
  assert.equal(res.customerName, 'Ramesh');
  assert.equal(res.amount, 500);
  assert.equal(res.missingField, null);
});

test('parses daily sales check & credit check queries', () => {
  assert.equal(
    parseVoiceCommandLocal('Aaj kitni bikri hui?', DEMO_CATALOG, 'hinglish').intent,
    'check_sales',
  );
  assert.equal(
    parseVoiceCommandLocal('Kis customer ka udhaar baaki hai?', DEMO_CATALOG, 'hinglish').intent,
    'check_credit',
  );
});

test('parses adding a new product with price: Chai patti add karo, 20 packet, 50 rupaye per packet', () => {
  const res = parseVoiceCommandLocal(
    'Chai patti add karo, 20 packet, 50 rupaye per packet.',
    DEMO_CATALOG,
    'hinglish',
  );
  assert.equal(res.intent, 'add_product');
  assert.equal(res.missingField, null);
  assert.equal(res.items[0].productName, 'Chai Patti');
  assert.equal(res.items[0].quantity, 20);
  assert.equal(res.items[0].unit, 'packet');
  assert.equal(res.items[0].unitPrice, 50);
});

test('never invents missing quantity or unknown product on sale', () => {
  const noQty = parseVoiceCommandLocal('Maine chawal becha', DEMO_CATALOG, 'hinglish');
  assert.equal(noQty.missingField, 'quantity');

  const noQtyKn = parseVoiceCommandLocal('ನಾನು ಅಕ್ಕಿ ಮಾರಿದ್ದೇನೆ', DEMO_CATALOG, 'kannada');
  assert.equal(noQtyKn.missingField, 'quantity');
  assert.ok(noQtyKn.followUpQuestion?.includes('ಎಷ್ಟು'));

  const unknownProd = parseVoiceCommandLocal('5 packet chai patti becha', DEMO_CATALOG, 'hinglish');
  assert.equal(unknownProd.missingField, 'unknown_product');
});
