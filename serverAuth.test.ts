import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPasswordHash,
  verifySecretConstantTime,
  extractBearerToken,
  createAdminAuthService
} from './serverAuth.ts';

test('hashPassword and verifyPasswordHash use salted scrypt and verify accurately', async () => {
  const hash1 = await hashPassword('StrongPass!123');
  const hash2 = await hashPassword('StrongPass!123');
  assert.notEqual(hash1, hash2); // unique random salt per hash
  assert.equal(await verifyPasswordHash('StrongPass!123', hash1), true);
  assert.equal(await verifyPasswordHash('WrongPass!123', hash1), false);
  assert.equal(await verifyPasswordHash('StrongPass!123', 'corrupt'), false);
});

test('verifySecretConstantTime compares strings accurately', () => {
  assert.equal(verifySecretConstantTime('alpha-secret', 'alpha-secret'), true);
  assert.equal(verifySecretConstantTime('alpha-secret', 'alpha-secreT'), false);
  assert.equal(verifySecretConstantTime('short', 'much-longer-secret'), false);
});

test('extractBearerToken validates strict Bearer token format', () => {
  assert.equal(extractBearerToken('Bearer abc_123.def-456'), 'abc_123.def-456');
  assert.equal(extractBearerToken('Basic abc.def'), null);
  assert.equal(extractBearerToken('Bearer invalid'), null);
  assert.equal(extractBearerToken(undefined), null);
});

test('first-run setup locks once claimed, issues verifiable token, and supports logout revocation', async () => {
  let currentTime = 1_000_000;
  const auth = createAdminAuthService({
    envPassword: '',
    sessionSecret: 'test-signing-secret',
    tokenTtlMs: 60_000,
    now: () => currentTime
  });

  assert.deepEqual(auth.getStatus(), { configured: false, source: 'none', minPasswordLength: 8 });

  const loginBeforeSetup = await auth.login('anything', '1.2.3.4');
  assert.equal(loginBeforeSetup.ok, false);
  assert.equal(loginBeforeSetup.status, 409);

  const tooShort = await auth.setup('short', '1.2.3.4');
  assert.equal(tooShort.ok, false);
  assert.equal(tooShort.status, 400);

  const setupOk = await auth.setup('MySecureAdmin#2026', '1.2.3.4');
  assert.equal(setupOk.ok, true);
  assert.equal(setupOk.status, 201);
  assert.ok(setupOk.token);

  assert.deepEqual(auth.getStatus(), { configured: true, source: 'setup', minPasswordLength: 8 });

  // Second setup attempt must be locked
  const secondSetup = await auth.setup('AnotherPassword#99', '5.6.7.8');
  assert.equal(secondSetup.ok, false);
  assert.equal(secondSetup.status, 403);

  // Verify issued token
  assert.equal(auth.verifyToken(`Bearer ${setupOk.token}`).ok, true);
  // Tampered token fails
  assert.equal(auth.verifyToken(`Bearer ${setupOk.token}tampered`).ok, false);

  // Revoke token on logout
  assert.equal(auth.revokeToken(`Bearer ${setupOk.token}`), true);
  assert.equal(auth.verifyToken(`Bearer ${setupOk.token}`).ok, false);

  // Login works with claimed password and expires after TTL
  const loginOk = await auth.login('MySecureAdmin#2026', '1.2.3.4');
  assert.equal(loginOk.ok, true);
  currentTime += 61_000;
  assert.equal(auth.verifyToken(`Bearer ${loginOk.token}`).ok, false);
});

test('configured envPassword overrides setup and enforces per-IP brute-force lockout', async () => {
  let currentTime = 2_000_000;
  const auth = createAdminAuthService({
    envPassword: 'EnvOverridePassword!',
    sessionSecret: 'test-signing-secret',
    maxAttempts: 3,
    lockoutMs: 120_000,
    windowMs: 120_000,
    now: () => currentTime
  });

  assert.deepEqual(auth.getStatus(), { configured: true, source: 'env', minPasswordLength: 8 });

  const blockedSetup = await auth.setup('BypassAttempt#123', '10.0.0.1');
  assert.equal(blockedSetup.ok, false);
  assert.equal(blockedSetup.status, 403);

  assert.equal((await auth.login('wrong1', '10.0.0.1')).status, 401);
  assert.equal((await auth.login('wrong2', '10.0.0.1')).status, 401);
  const locked = await auth.login('wrong3', '10.0.0.1');
  assert.equal(locked.status, 429);
  assert.equal(locked.retryAfterSec, 120);

  // Even the right password is blocked during lockout for the same IP
  assert.equal((await auth.login('EnvOverridePassword!', '10.0.0.1')).status, 429);

  // Different IP is unaffected
  const otherIp = await auth.login('EnvOverridePassword!', '10.0.0.2');
  assert.equal(otherIp.ok, true);

  // After lockout expires, right password works again
  currentTime += 121_000;
  assert.equal((await auth.login('EnvOverridePassword!', '10.0.0.1')).ok, true);
});
