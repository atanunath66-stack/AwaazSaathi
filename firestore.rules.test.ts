import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { AwaazDatabase, DEMO_SHOP_ID } from './server/db';
import {
  extractFriendlyFirestoreMessage,
  isValidFirestoreId,
  mapFirebaseAuthError,
  normalizeLanguage,
  SHOP_FIELD_LIMITS,
  validateShopRegistrationInput,
} from './src/lib/shopValidation';

const ROOT = process.cwd();

describe('Firestore Security Rules & Blueprint Synchronicity', () => {
  const rulesText = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  const blueprint = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8'),
  ) as {
    entities: {
      User: { properties: Record<string, { maxLength?: number }> };
      Shop: { properties: Record<string, { maxLength?: number }> };
    };
  };

  it('enforces default-deny catch-all, email verification, and anti-privilege escalation', () => {
    assert.match(rulesText, /rules_version\s*=\s*'2'/);
    assert.match(rulesText, /match\s*\/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
    assert.match(rulesText, /request\.auth\.token\.email_verified\s*==\s*true/);
    assert.match(rulesText, /data\.role\s*==\s*'owner'/);
    assert.match(rulesText, /incoming\(\)\.role\s*==\s*existing\(\)\.role/);
    assert.match(rulesText, /allow delete:\s*if false;/);
  });

  it('enforces deterministic one-shop-per-owner create and UID-scoped queries', () => {
    assert.match(rulesText, /shopId\s*==\s*request\.auth\.uid/);
    assert.match(rulesText, /incoming\(\)\.ownerUid\s*==\s*request\.auth\.uid/);
    assert.match(rulesText, /incoming\(\)\.ownerUid\s*==\s*existing\(\)\.ownerUid/);
    assert.match(rulesText, /allow list:\s*if isSignedIn\(\) && resource\.data\.ownerUid == request\.auth\.uid;/);
    assert.match(rulesText, /incoming\(\)\.createdAt\s*==\s*request\.time/);
    assert.match(rulesText, /incoming\(\)\.updatedAt\s*==\s*request\.time/);
  });

  it('keeps frontend SHOP_FIELD_LIMITS synchronized with firebase-blueprint.json', () => {
    assert.equal(SHOP_FIELD_LIMITS.name, blueprint.entities.User.properties.name.maxLength);
    assert.equal(SHOP_FIELD_LIMITS.email, blueprint.entities.User.properties.email.maxLength);
    assert.equal(SHOP_FIELD_LIMITS.photoURL, blueprint.entities.User.properties.photoURL.maxLength);
    assert.equal(SHOP_FIELD_LIMITS.shopName, blueprint.entities.Shop.properties.shopName.maxLength);
    assert.equal(SHOP_FIELD_LIMITS.ownerName, blueprint.entities.Shop.properties.ownerName.maxLength);
    assert.equal(SHOP_FIELD_LIMITS.shopAddress, blueprint.entities.Shop.properties.shopAddress.maxLength);
    assert.equal(SHOP_FIELD_LIMITS.phoneNumber, blueprint.entities.Shop.properties.phoneNumber.maxLength);
    assert.equal(SHOP_FIELD_LIMITS.description, blueprint.entities.Shop.properties.description.maxLength);
  });
});

describe('Shop Registration Validation & English Default', () => {
  it('defaults language strictly to english when missing or invalid', () => {
    assert.equal(normalizeLanguage(undefined), 'english');
    assert.equal(normalizeLanguage(''), 'english');
    assert.equal(normalizeLanguage('unknown-lang'), 'english');
    assert.equal(normalizeLanguage('kannada'), 'kannada');
  });

  it('validates and sanitizes valid shop registration input', () => {
    const res = validateShopRegistrationInput({
      shopName: '  Lakshmi   Kirana Store  ',
      ownerName: '  Ramesh Kumar ',
      shopAddress: 'MG Road, Bengaluru',
      phoneNumber: '+91 98765 43210',
      description: 'Daily groceries and milk',
    });

    assert.equal(res.ok, true);
    assert.equal(res.data?.shopName, 'Lakshmi Kirana Store');
    assert.equal(res.data?.ownerName, 'Ramesh Kumar');
    assert.equal(res.data?.language, 'english');
  });

  it('rejects missing shopName or invalid phone number', () => {
    const badName = validateShopRegistrationInput({
      shopName: ' ',
      ownerName: 'Ramesh',
    });
    assert.equal(badName.ok, false);
    assert.ok(badName.fieldErrors?.shopName);

    const badPhone = validateShopRegistrationInput({
      shopName: 'Sri Sai Mart',
      ownerName: 'Ramesh',
      phoneNumber: 'not-a-phone!!!',
    });
    assert.equal(badPhone.ok, false);
    assert.ok(badPhone.fieldErrors?.phoneNumber);
  });

  it('blocks path-traversal IDs and maps Firebase Auth/Firestore errors clearly', () => {
    assert.equal(isValidFirestoreId('uid_12345-abc'), true);
    assert.equal(isValidFirestoreId('../admin'), false);
    assert.equal(isValidFirestoreId(''), false);

    assert.match(
      mapFirebaseAuthError({ code: 'auth/popup-closed-by-user' }),
      /closed before finishing/i,
    );
    assert.match(
      extractFriendlyFirestoreMessage(
        new Error(JSON.stringify({ error: 'Missing or insufficient permissions.' })),
      ),
      /verify access/i,
    );
  });
});

describe('Backend ensureShop for Authenticated Firestore Owners', () => {
  it('creates an empty real shop without dummy products and is idempotent on repeat logins', () => {
    const db = new AwaazDatabase(':memory:');
    try {
      const first = db.ensureShop({
        id: 'firebaseUid_Owner1',
        ownerName: 'Anita Sharma',
        shopName: 'Sharma General Store',
        language: 'english',
      });

      assert.equal(first.shop.id, 'firebaseUid_Owner1');
      assert.equal(first.shop.language, 'english');
      assert.equal(first.shop.isDemo, false);
      assert.equal(first.products.length, 0);
      assert.equal(first.sales.length, 0);
      assert.equal(first.customers.length, 0);

      // Repeat login / metadata update is idempotent and never duplicates or throws
      const second = db.ensureShop({
        id: 'firebaseUid_Owner1',
        ownerName: 'Anita Sharma',
        shopName: 'Sharma Super Mart',
        language: 'kannada',
      });

      assert.equal(second.shop.shopName, 'Sharma Super Mart');
      assert.equal(second.shop.language, 'kannada');
      assert.equal(second.products.length, 0);

      // Demo shop ID cannot be overwritten via ensureShop
      assert.throws(() =>
        db.ensureShop({
          id: DEMO_SHOP_ID,
          ownerName: 'Bad Actor',
          shopName: 'Hijacked',
          language: 'english',
        }),
      );
    } finally {
      db.close();
    }
  });
});
