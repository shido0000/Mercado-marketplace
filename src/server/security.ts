import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import type { Role } from '../types/mercado.js';

const SESSION_SECRET = process.env.AUTH_SECRET || randomBytes(32).toString('hex');

export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(plain: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = scryptSync(plain, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return timingSafeEqual(derived, storedBuf);
}

interface TokenPayload {
  sub: string;
  roles: Role[];
  exp: number;
}

export function signSessionToken(userId: string, roles: Role[]): string {
  const payload: TokenPayload = {
    sub: userId,
    roles,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Sliding-window rate limiter: 10 failed logins per 5 minutes -> 429
const failedLoginBuckets = new Map<string, number[]>();
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_FAILS = 10;

export function checkLoginRateLimit(key: string): { allowed: boolean; retryAfterSec: number; count: number } {
  const now = Date.now();
  const list = (failedLoginBuckets.get(key) || []).filter((t) => now - t < LOGIN_WINDOW_MS);
  failedLoginBuckets.set(key, list);
  if (list.length >= LOGIN_MAX_FAILS) {
    const oldest = list[0];
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((LOGIN_WINDOW_MS - (now - oldest)) / 1000)),
      count: list.length,
    };
  }
  return { allowed: true, retryAfterSec: 0, count: list.length };
}

export function recordFailedLogin(key: string): number {
  const now = Date.now();
  const list = (failedLoginBuckets.get(key) || []).filter((t) => now - t < LOGIN_WINDOW_MS);
  list.push(now);
  failedLoginBuckets.set(key, list);
  return list.length;
}

export function clearFailedLogins(key: string): void {
  failedLoginBuckets.delete(key);
}

// General sliding-window API limiter
const apiBuckets = new Map<string, number[]>();
export function checkApiRateLimit(key: string, maxRequests = 120, windowMs = 60_000): boolean {
  const now = Date.now();
  const list = (apiBuckets.get(key) || []).filter((t) => now - t < windowMs);
  list.push(now);
  apiBuckets.set(key, list);
  return list.length <= maxRequests;
}

// Chat anti-leak regex filter (blocks off-platform links, phone numbers, emails, payment handles)
const EXTERNAL_PATTERNS = [
  /https?:\/\/\S+/i,
  /\bwww\.\S+/i,
  /\bwa\.me\/\S+/i,
  /\bt\.me\/\S+/i,
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/,
  /(?:\+?\d[\d\s\-()]{6,}\d)/,
  /\b(zelle|paypal|bizum|transfermovil|enzona|cashapp|venmo|telegram|whatsapp)\b/i,
];

export function filterChatMessage(raw: string): { cleanBody: string; flagged: boolean; warning?: string } {
  let flagged = false;
  let cleanBody = raw.trim();
  for (const re of EXTERNAL_PATTERNS) {
    if (re.test(cleanBody)) {
      flagged = true;
      cleanBody = cleanBody.replace(new RegExp(re.source, 'gi'), '[contenido protegido]');
    }
  }
  return {
    cleanBody,
    flagged,
    warning: flagged
      ? 'Por tu seguridad y la protección en custodia, se ocultaron enlaces externos o datos de pago/contacto.'
      : undefined,
  };
}

export function sanitizeText(value: string): string {
  return value.replace(/[<>]/g, '').trim();
}
