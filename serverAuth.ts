import crypto from 'node:crypto';

export type AuthSource = 'env' | 'setup' | 'none';

export interface AdminAuthStatus {
  configured: boolean;
  source: AuthSource;
  minPasswordLength: number;
}

export interface TokenIssueResult {
  token: string;
  expiresAt: number;
}

export interface AuthActionResult {
  ok: boolean;
  status: number;
  error?: string;
  retryAfterSec?: number;
  token?: string;
  expiresAt?: number;
}

export interface TokenVerifyResult {
  ok: boolean;
  expiresAt?: number;
  jti?: string;
}

interface RateLimitEntry {
  failures: number[];
  lockedUntil: number;
}

const DEFAULT_MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 200;
const DEFAULT_TOKEN_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const SCRYPT_KEYLEN = 64;

function toBase64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function fromBase64Url(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

function deriveSigningKey(rawSecret?: string): Buffer {
  const trimmed = String(rawSecret || '').trim();
  if (trimmed.length > 0) {
    return crypto.createHash('sha256').update(trimmed, 'utf8').digest();
  }
  return crypto.randomBytes(32);
}

export function hashPassword(password: string, saltHex?: string): Promise<string> {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  return new Promise((resolve, reject) => {
    crypto.scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: 16384, r: 8, p: 1 },
      (err, derivedKey) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(`${salt.toString('hex')}:${derivedKey.toString('hex')}`);
      }
    );
  });
}

export async function verifyPasswordHash(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [saltHex, keyHex] = parts;
  if (!saltHex || !keyHex || keyHex.length !== SCRYPT_KEYLEN * 2) return false;
  try {
    const candidateHash = await hashPassword(password, saltHex);
    const candidateKeyHex = candidateHash.split(':')[1];
    const a = Buffer.from(candidateKeyHex, 'hex');
    const b = Buffer.from(keyHex, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifySecretConstantTime(input: string, expected: string): boolean {
  const hashA = crypto.createHash('sha256').update(input, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function extractBearerToken(authHeader?: string | null): string | null {
  if (typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/);
  return match ? match[1] : null;
}

export interface AdminAuthServiceOptions {
  envPassword?: string;
  sessionSecret?: string;
  tokenTtlMs?: number;
  maxAttempts?: number;
  windowMs?: number;
  lockoutMs?: number;
  minPasswordLength?: number;
  now?: () => number;
}

export function createAdminAuthService(options: AdminAuthServiceOptions = {}) {
  const signingKey = deriveSigningKey(options.sessionSecret);
  const tokenTtlMs = options.tokenTtlMs ?? DEFAULT_TOKEN_TTL_MS;
  const maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const lockoutMs = options.lockoutMs ?? DEFAULT_LOCKOUT_MS;
  const minPasswordLength = options.minPasswordLength ?? DEFAULT_MIN_PASSWORD_LENGTH;
  const now = options.now ?? (() => Date.now());

  const readEnvPassword = (): string => {
    const raw = options.envPassword !== undefined ? options.envPassword : process.env.ADMIN_PASSWORD;
    return String(raw || '').trim();
  };

  let claimedPasswordHash: string | null = null;
  let setupLockedInFlight = false;
  const rateLimits = new Map<string, RateLimitEntry>();
  const revokedTokens = new Map<string, number>(); // jti -> expiresAt

  const pruneExpired = (timestamp: number) => {
    for (const [jti, exp] of revokedTokens.entries()) {
      if (exp <= timestamp) {
        revokedTokens.delete(jti);
      }
    }
    for (const [key, entry] of rateLimits.entries()) {
      entry.failures = entry.failures.filter((t) => timestamp - t < windowMs);
      if (entry.failures.length === 0 && entry.lockedUntil <= timestamp) {
        rateLimits.delete(key);
      }
    }
  };

  const getStatus = (): AdminAuthStatus => {
    if (readEnvPassword().length > 0) {
      return { configured: true, source: 'env', minPasswordLength };
    }
    if (claimedPasswordHash) {
      return { configured: true, source: 'setup', minPasswordLength };
    }
    return { configured: false, source: 'none', minPasswordLength };
  };

  const issueToken = (): TokenIssueResult => {
    const issuedAt = now();
    const expiresAt = issuedAt + tokenTtlMs;
    const payload = JSON.stringify({
      role: 'admin',
      jti: crypto.randomBytes(16).toString('hex'),
      iat: issuedAt,
      exp: expiresAt
    });
    const payloadB64 = toBase64Url(payload);
    const sigB64 = toBase64Url(
      crypto.createHmac('sha256', signingKey).update(payloadB64, 'utf8').digest()
    );
    return {
      token: `${payloadB64}.${sigB64}`,
      expiresAt
    };
  };

  const checkRateLimit = (clientKey: string): { blocked: boolean; retryAfterSec: number } => {
    const timestamp = now();
    pruneExpired(timestamp);
    const entry = rateLimits.get(clientKey);
    if (!entry) return { blocked: false, retryAfterSec: 0 };
    if (entry.lockedUntil > timestamp) {
      return {
        blocked: true,
        retryAfterSec: Math.max(1, Math.ceil((entry.lockedUntil - timestamp) / 1000))
      };
    }
    return { blocked: false, retryAfterSec: 0 };
  };

  const recordFailure = (clientKey: string): { locked: boolean; retryAfterSec: number } => {
    const timestamp = now();
    let entry = rateLimits.get(clientKey);
    if (!entry) {
      entry = { failures: [], lockedUntil: 0 };
      rateLimits.set(clientKey, entry);
    }
    entry.failures = entry.failures.filter((t) => timestamp - t < windowMs);
    entry.failures.push(timestamp);
    if (entry.failures.length >= maxAttempts) {
      entry.lockedUntil = timestamp + lockoutMs;
      entry.failures = [];
      return {
        locked: true,
        retryAfterSec: Math.max(1, Math.ceil(lockoutMs / 1000))
      };
    }
    return { locked: false, retryAfterSec: 0 };
  };

  const clearFailures = (clientKey: string) => {
    rateLimits.delete(clientKey);
  };

  const setup = async (password: unknown, clientKey: string): Promise<AuthActionResult> => {
    const status = getStatus();
    if (status.configured || setupLockedInFlight) {
      return {
        ok: false,
        status: 403,
        error: 'Admin password is already configured.'
      };
    }

    if (typeof password !== 'string') {
      return {
        ok: false,
        status: 400,
        error: 'Please enter a valid password.'
      };
    }

    const trimmed = password.trim();
    if (trimmed.length < minPasswordLength) {
      return {
        ok: false,
        status: 400,
        error: `Password must be at least ${minPasswordLength} characters long.`
      };
    }
    if (trimmed.length > MAX_PASSWORD_LENGTH) {
      return {
        ok: false,
        status: 400,
        error: `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`
      };
    }

    setupLockedInFlight = true;
    try {
      // Re-check after acquiring lock to ensure single atomic setup
      if (getStatus().configured) {
        return {
          ok: false,
          status: 403,
          error: 'Admin password is already configured.'
        };
      }
      claimedPasswordHash = await hashPassword(password);
      clearFailures(clientKey);
      const issued = issueToken();
      return {
        ok: true,
        status: 201,
        token: issued.token,
        expiresAt: issued.expiresAt
      };
    } finally {
      setupLockedInFlight = false;
    }
  };

  const login = async (password: unknown, clientKey: string): Promise<AuthActionResult> => {
    const limit = checkRateLimit(clientKey);
    if (limit.blocked) {
      return {
        ok: false,
        status: 429,
        error: `Too many failed attempts. Try again in ${limit.retryAfterSec}s.`,
        retryAfterSec: limit.retryAfterSec
      };
    }

    const status = getStatus();
    if (!status.configured) {
      return {
        ok: false,
        status: 409,
        error: 'Admin password has not been set up yet.'
      };
    }

    if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
      const fail = recordFailure(clientKey);
      if (fail.locked) {
        return {
          ok: false,
          status: 429,
          error: `Too many failed attempts. Try again in ${fail.retryAfterSec}s.`,
          retryAfterSec: fail.retryAfterSec
        };
      }
      return {
        ok: false,
        status: 401,
        error: 'Incorrect password. Please try again.'
      };
    }

    const envPw = readEnvPassword();
    let isValid = false;
    if (envPw.length > 0) {
      isValid = verifySecretConstantTime(password, envPw);
    } else if (claimedPasswordHash) {
      isValid = await verifyPasswordHash(password, claimedPasswordHash);
    }

    if (!isValid) {
      const fail = recordFailure(clientKey);
      if (fail.locked) {
        return {
          ok: false,
          status: 429,
          error: `Too many failed attempts. Try again in ${fail.retryAfterSec}s.`,
          retryAfterSec: fail.retryAfterSec
        };
      }
      return {
        ok: false,
        status: 401,
        error: 'Incorrect password. Please try again.'
      };
    }

    clearFailures(clientKey);
    const issued = issueToken();
    return {
      ok: true,
      status: 200,
      token: issued.token,
      expiresAt: issued.expiresAt
    };
  };

  const verifyToken = (authHeader?: string | null): TokenVerifyResult => {
    const timestamp = now();
    pruneExpired(timestamp);

    const token = extractBearerToken(authHeader);
    if (!token) return { ok: false };

    const [payloadB64, sigB64] = token.split('.');
    if (!payloadB64 || !sigB64) return { ok: false };

    try {
      const expectedSig = crypto
        .createHmac('sha256', signingKey)
        .update(payloadB64, 'utf8')
        .digest();
      const receivedSig = fromBase64Url(sigB64);
      if (expectedSig.length !== receivedSig.length) return { ok: false };
      if (!crypto.timingSafeEqual(expectedSig, receivedSig)) return { ok: false };

      const payload = JSON.parse(fromBase64Url(payloadB64).toString('utf8'));
      if (
        !payload ||
        payload.role !== 'admin' ||
        typeof payload.jti !== 'string' ||
        typeof payload.exp !== 'number'
      ) {
        return { ok: false };
      }

      if (payload.exp <= timestamp) return { ok: false };
      if (revokedTokens.has(payload.jti)) return { ok: false };

      return { ok: true, expiresAt: payload.exp, jti: payload.jti };
    } catch {
      return { ok: false };
    }
  };

  const revokeToken = (authHeader?: string | null): boolean => {
    const verified = verifyToken(authHeader);
    if (!verified.ok || !verified.jti || !verified.expiresAt) {
      return false;
    }
    revokedTokens.set(verified.jti, verified.expiresAt);
    return true;
  };

  return {
    getStatus,
    setup,
    login,
    verifyToken,
    revokeToken
  };
}
