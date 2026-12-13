const DEFAULT_SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 gün
const DEFAULT_OAUTH_STATE_TTL_MS = 1000 * 60 * 10; // 10 dakika
const ALLOWED_REDIRECT_REGEX =
  /^\/($|dashboard(\/.*)?$|login$|player$|verify(\/.*)?$|leaderboard(\/.*)?$|leadboard(\/.*)?$)/;

const revokedJtiCache =
  globalThis.__midnight_revoked_jtis || (globalThis.__midnight_revoked_jtis = new Map());

function pruneLocalRevokedJtis() {
  const now = Date.now();
  for (const [jti, exp] of revokedJtiCache.entries()) {
    if (!exp || exp <= now) {
      revokedJtiCache.delete(jti);
    }
  }
}

export function markSessionRevokedLocally(jti, exp = Date.now() + DEFAULT_SESSION_TTL_MS) {
  if (!jti || typeof jti !== 'string') return;
  pruneLocalRevokedJtis();
  revokedJtiCache.set(jti, typeof exp === 'number' && exp > Date.now() ? exp : Date.now() + DEFAULT_SESSION_TTL_MS);
}

async function checkRemoteRevoked(jti) {
  const secret = process.env.BOT_API_SECRET;
  const botApiUrl = process.env.BOT_API_URL;
  if (!jti || !secret || !botApiUrl) return false;
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 1500) : null;
    const res = await fetch(
      `${botApiUrl}/api/auth/check-revoked?jti=${encodeURIComponent(jti)}`,
      {
        headers: { 'x-api-key': secret },
        cache: 'no-store',
        signal: controller?.signal,
      }
    );
    if (timer) clearTimeout(timer);
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({}));
    return Boolean(data.revoked);
  } catch {
    return false;
  }
}

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || typeof secret !== 'string' || secret.length < 32 || /^change_me/i.test(secret)) {
    throw new Error('SESSION_SECRET eksik veya güvensiz (en az 32 karakter rastgele değer gerekli).');
  }
  return secret;
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64url) {
  const padded =
    b64url.replace(/-/g, '+').replace(/_/g, '/') +
    '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array)) return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function getHmacKey(usage) {
  const secretBytes = new TextEncoder().encode(getSessionSecret());
  return globalThis.crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    usage
  );
}

async function signPayload(payloadObj) {
  const payloadBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const payloadB64 = bytesToBase64Url(payloadBytes);
  const key = await getHmacKey(['sign']);
  const sigBuffer = await globalThis.crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(payloadB64)
  );
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuffer));
  return `${payloadB64}.${sigB64}`;
}

async function verifySignedPayload(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payloadB64, sigB64] = parts;
  try {
    const key = await getHmacKey(['verify']);
    const sigBytes = base64UrlToBytes(sigB64);
    const valid = await globalThis.crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      new TextEncoder().encode(payloadB64)
    );
    if (!valid) return null;

    const jsonStr = new TextDecoder().decode(base64UrlToBytes(payloadB64));
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

function generateJti() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function signSession(userObj, ttlMs = DEFAULT_SESSION_TTL_MS) {
  const now = Date.now();
  const payload = {
    ...userObj,
    jti: userObj?.jti || generateJti(),
    iat: now,
    exp: now + ttlMs,
  };
  return signPayload(payload);
}

export async function verifySession(cookieValue, { skipRemoteRevocationCheck = false } = {}) {
  const parsed = await verifySignedPayload(cookieValue);
  if (!parsed || !parsed.id) return null;

  const now = Date.now();
  if (typeof parsed.exp !== 'number' || parsed.exp <= now) return null;
  if (typeof parsed.iat !== 'number' || parsed.iat > now + 60_000) return null;

  if (parsed.jti) {
    pruneLocalRevokedJtis();
    if (revokedJtiCache.has(parsed.jti)) return null;
    if (!skipRemoteRevocationCheck && (await checkRemoteRevoked(parsed.jti))) {
      markSessionRevokedLocally(parsed.jti, parsed.exp);
      return null;
    }
  }

  return parsed;
}

export function generateRandomState() {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function signOAuthState({ nonce, redirect }, ttlMs = DEFAULT_OAUTH_STATE_TTL_MS) {
  if (!nonce || typeof nonce !== 'string') {
    throw new Error('OAuth state nonce gerekli.');
  }
  const now = Date.now();
  return signPayload({
    nonce,
    redirect: sanitizeRedirectPath(redirect, '/dashboard'),
    iat: now,
    exp: now + ttlMs,
  });
}

export async function verifyOAuthState(cookieValue, expectedNonce) {
  if (!expectedNonce || typeof expectedNonce !== 'string') return null;
  const parsed = await verifySignedPayload(cookieValue);
  if (!parsed || typeof parsed.nonce !== 'string') return null;

  const now = Date.now();
  if (typeof parsed.exp !== 'number' || parsed.exp <= now) return null;
  if (typeof parsed.iat !== 'number' || parsed.iat > now + 60_000) return null;

  const enc = new TextEncoder();
  const actualBytes = enc.encode(parsed.nonce);
  const expectedBytes = enc.encode(expectedNonce);
  if (!timingSafeEqualBytes(actualBytes, expectedBytes)) return null;

  return {
    nonce: parsed.nonce,
    redirect: sanitizeRedirectPath(parsed.redirect, '/dashboard'),
  };
}

export function sanitizeRedirectPath(rawTarget, fallback = '/dashboard') {
  if (!rawTarget || typeof rawTarget !== 'string') return fallback;
  if (!rawTarget.startsWith('/') || rawTarget.startsWith('//') || rawTarget.startsWith('/\\')) {
    return fallback;
  }
  if (rawTarget.includes('\\') || /[\x00-\x1f\x7f]/.test(rawTarget)) {
    return fallback;
  }
  try {
    const parsed = new URL(rawTarget, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return fallback;
    if (!ALLOWED_REDIRECT_REGEX.test(parsed.pathname)) return fallback;
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallback;
  }
}
