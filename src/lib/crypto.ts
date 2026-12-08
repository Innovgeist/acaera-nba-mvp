import type { PasswordHash } from '../types';

/**
 * Password hashing for the demo directory. This makes the sign-in behave like a real one (nothing is stored in clear),
 * but it runs in the browser, so it is NOT security: anyone with devtools can read or replace the data.
 * PBKDF2-SHA256 through WebCrypto where available. Browsers only expose WebCrypto on https or localhost, so a demo opened
 * over plain http on a LAN falls back to an iterated pure-JS SHA-256 so sign-in still works.
 */

const enc = new TextEncoder();
const toHex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const fromHex = (h: string): Uint8Array => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));

const subtle = (): SubtleCrypto | undefined => (typeof globalThis.crypto !== 'undefined' ? globalThis.crypto.subtle : undefined);

export function randomHex(bytes: number): string {
  const b = new Uint8Array(bytes);
  if (typeof globalThis.crypto?.getRandomValues === 'function') globalThis.crypto.getRandomValues(b);
  else for (let i = 0; i < bytes; i++) b[i] = Math.floor(Math.random() * 256);
  return toHex(b);
}

/** Short one-time code for invitations, from an alphabet without look-alike characters. */
export function inviteCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const b = fromHex(randomHex(8));
  return Array.from(b, (x) => alphabet[x % alphabet.length]).join('').replace(/(.{4})(.{4})/, '$1-$2');
}

/* Compact SHA-256 (FIPS 180-4) used only when WebCrypto is unavailable. */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const len = data.length;
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(data);
  padded[len] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor((len * 8) / 0x100000000));
  dv.setUint32(padded.length - 4, (len * 8) >>> 0);
  const w = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  h.forEach((v, i) => odv.setUint32(i * 4, v >>> 0));
  return out;
}

/** SHA-256 of any bytes, as hex. Uses WebCrypto when present (also used for document integrity hashes). */
export async function sha256Hex(data: Uint8Array): Promise<string> {
  const s = subtle();
  if (s) return toHex(new Uint8Array(await s.digest('SHA-256', data as BufferSource)));
  return toHex(sha256Bytes(data));
}

const PBKDF2_ITER = 60_000;
const FALLBACK_ITER = 3_000;

async function derive(alg: PasswordHash['alg'], password: string, salt: string, iter: number): Promise<string> {
  if (alg === 'pbkdf2') {
    const s = subtle();
    if (!s) throw new Error('WebCrypto is not available to verify this password hash.');
    const key = await s.importKey('raw', enc.encode(password) as BufferSource, 'PBKDF2', false, ['deriveBits']);
    const bits = await s.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(salt) as BufferSource, iterations: iter }, key, 256);
    return toHex(new Uint8Array(bits));
  }
  let cur = sha256Bytes(enc.encode(salt + ':' + password));
  for (let i = 0; i < iter; i++) cur = sha256Bytes(cur);
  return toHex(cur);
}

export async function hashPassword(password: string): Promise<PasswordHash> {
  const salt = randomHex(16);
  const alg: PasswordHash['alg'] = subtle() ? 'pbkdf2' : 'sha256x';
  const iter = alg === 'pbkdf2' ? PBKDF2_ITER : FALLBACK_ITER;
  return { alg, iter, salt, hash: await derive(alg, password, salt, iter) };
}

export async function verifyPassword(password: string, pw: PasswordHash): Promise<boolean> {
  try {
    const got = await derive(pw.alg, password, pw.salt, pw.iter);
    // constant-time style comparison
    let diff = got.length ^ pw.hash.length;
    for (let i = 0; i < got.length && i < pw.hash.length; i++) diff |= got.charCodeAt(i) ^ pw.hash.charCodeAt(i);
    return diff === 0;
  } catch {
    return false;
  }
}

/** Minimum rules for a new password, with a message for the person choosing it. */
export function passwordProblem(p: string): string | null {
  if (p.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Use letters and at least one number.';
  return null;
}
