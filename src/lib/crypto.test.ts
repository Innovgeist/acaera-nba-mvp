import { afterEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, inviteCode, passwordProblem, sha256Bytes, sha256Hex, verifyPassword } from './crypto';

const enc = (s: string) => new TextEncoder().encode(s);
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

describe('sha256', () => {
  it('matches the FIPS test vectors', () => {
    expect(hex(sha256Bytes(enc('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hex(sha256Bytes(enc('')))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(hex(sha256Bytes(enc('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')))).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });
  it('agrees with WebCrypto', async () => {
    const data = enc('Acaera readiness workspace');
    expect(await sha256Hex(data)).toBe(hex(sha256Bytes(data)));
  });
});

describe('passwords', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('verifies the right password and rejects a wrong one', async () => {
    const pw = await hashPassword('Acaera@2026');
    expect(pw.alg).toBe('pbkdf2');
    expect(await verifyPassword('Acaera@2026', pw)).toBe(true);
    expect(await verifyPassword('acaera@2026', pw)).toBe(false);
    expect(pw.hash).not.toContain('Acaera');
  });
  it('salts every hash', async () => {
    const a = await hashPassword('same-password-1');
    const b = await hashPassword('same-password-1');
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });
  it('still works without WebCrypto (plain http demo)', async () => {
    vi.stubGlobal('crypto', undefined);
    const pw = await hashPassword('Fallback#2026');
    expect(pw.alg).toBe('sha256x');
    expect(await verifyPassword('Fallback#2026', pw)).toBe(true);
    expect(await verifyPassword('Fallback#2027', pw)).toBe(false);
  });
  it('checks password rules', () => {
    expect(passwordProblem('short1')).toMatch(/8 characters/);
    expect(passwordProblem('onlyletters')).toMatch(/number/);
    expect(passwordProblem('12345678')).toMatch(/number|letters/);
    expect(passwordProblem('Acaera2026')).toBeNull();
  });
  it('makes readable invite codes', () => {
    for (let i = 0; i < 20; i++) expect(inviteCode()).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
  });
});
