import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { LanguageCode } from '../src/lib/types';
import { DEMO_SHOP_ID } from './db';

export interface LiveSessionTicket {
  token: string;
  shopId: string;
  ownerUid: string | null;
  language: LanguageCode;
  expiresAt: number;
}

const TICKET_TTL_MS = 60_000; // 60-second short-lived single-use session token
const activeTickets = new Map<string, LiveSessionTicket>();

function loadFirebaseWebApiKey(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      apiKey?: string;
    };
    return typeof raw.apiKey === 'string' && raw.apiKey.trim()
      ? raw.apiKey.trim()
      : null;
  } catch {
    return null;
  }
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

/**
 * Verifies a Firebase Auth ID token directly against Google Identity Toolkit
 * (no service account private key needed) to enforce strict server-side shop isolation.
 */
export async function verifyFirebaseIdToken(
  idToken: string,
): Promise<VerifiedFirebaseUser | null> {
  const token = idToken.trim();
  if (!token || token.length < 40) return null;

  const apiKey = loadFirebaseWebApiKey();
  if (!apiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
        signal: controller.signal,
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      email: user.email ?? null,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Authorizes a request targeting shopId.
 * - demo-shop is accessible for Demo Mode.
 * - Any real shop requires a verified Firebase ID token whose uid === shopId.
 */
export async function authorizeShopRequest(
  shopId: string,
  authorizationHeader?: string,
): Promise<{ ok: true; ownerUid: string | null } | { ok: false; status: number; error: string }> {
  const cleanShopId = shopId.trim();
  if (!cleanShopId || !/^[a-zA-Z0-9_-]{1,128}$/.test(cleanShopId)) {
    return { ok: false, status: 400, error: 'Invalid shop identifier.' };
  }

  if (cleanShopId === DEMO_SHOP_ID) {
    return { ok: true, ownerUid: null };
  }

  const header = authorizationHeader?.trim() || '';
  if (!header.toLowerCase().startsWith('bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'Authentication required to access this shop voice assistant.',
    };
  }

  const idToken = header.slice(7).trim();
  const verified = await verifyFirebaseIdToken(idToken);
  if (!verified) {
    return {
      ok: false,
      status: 401,
      error: 'Your sign-in session could not be verified. Please sign in again.',
    };
  }

  if (verified.uid !== cleanShopId) {
    return {
      ok: false,
      status: 403,
      error: 'Access denied: you can only access your own shop.',
    };
  }

  return { ok: true, ownerUid: verified.uid };
}

function pruneExpiredTickets(now = Date.now()): void {
  for (const [key, ticket] of activeTickets.entries()) {
    if (ticket.expiresAt <= now) {
      activeTickets.delete(key);
    }
  }
}

export function issueLiveSessionTicket(input: {
  shopId: string;
  ownerUid: string | null;
  language: LanguageCode;
}): LiveSessionTicket {
  pruneExpiredTickets();
  const token = crypto.randomBytes(32).toString('base64url');
  const ticket: LiveSessionTicket = {
    token,
    shopId: input.shopId,
    ownerUid: input.ownerUid,
    language: input.language,
    expiresAt: Date.now() + TICKET_TTL_MS,
  };
  activeTickets.set(token, ticket);
  return ticket;
}

export function consumeLiveSessionTicket(token: string): LiveSessionTicket | null {
  pruneExpiredTickets();
  const clean = token.trim();
  if (!clean) return null;
  const ticket = activeTickets.get(clean);
  if (!ticket) return null;
  activeTickets.delete(clean); // Single-use consumption
  if (ticket.expiresAt <= Date.now()) return null;
  return ticket;
}
