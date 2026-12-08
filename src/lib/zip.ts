/** A tiny ZIP writer (stored, no compression) so the visit pack needs no dependency. Names are UTF-8. */

export interface ZipEntry { name: string; data: Uint8Array; date?: Date }

let table: Uint32Array | null = null;
export function crc32(b: Uint8Array): number {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < b.length; i++) crc = table[(crc ^ b[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const dosTime = (d: Date): number => ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff;
const dosDate = (d: Date): number => ((Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;

export function buildZip(entries: ZipEntry[], now: Date = new Date()): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const put = (len: number, fill: (v: DataView) => void): Uint8Array => { const a = new Uint8Array(len); fill(new DataView(a.buffer)); return a; };
  for (const e of entries) {
    const name = enc.encode(e.name);
    const d = e.date ?? now;
    const crc = crc32(e.data);
    const local = put(30, (v) => {
      v.setUint32(0, 0x04034b50, true); v.setUint16(4, 20, true); v.setUint16(6, 0x0800, true); v.setUint16(8, 0, true);
      v.setUint16(10, dosTime(d), true); v.setUint16(12, dosDate(d), true); v.setUint32(14, crc, true);
      v.setUint32(18, e.data.length, true); v.setUint32(22, e.data.length, true); v.setUint16(26, name.length, true); v.setUint16(28, 0, true);
    });
    central.push(put(46, (v) => {
      v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 0x0800, true); v.setUint16(10, 0, true);
      v.setUint16(12, dosTime(d), true); v.setUint16(14, dosDate(d), true); v.setUint32(16, crc, true);
      v.setUint32(20, e.data.length, true); v.setUint32(24, e.data.length, true); v.setUint16(28, name.length, true);
      v.setUint32(42, offset, true);
    }), name);
    parts.push(local, name, e.data);
    offset += 30 + name.length + e.data.length;
  }
  const cdSize = central.reduce((n, a) => n + a.length, 0);
  const end = put(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, entries.length, true); v.setUint16(10, entries.length, true); v.setUint32(12, cdSize, true); v.setUint32(16, offset, true); });
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0));
  let p = 0;
  for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

/** Read back a stored ZIP (used by tests and to verify a pack). */
export function readZip(zip: Uint8Array): { name: string; data: Uint8Array; crcOk: boolean }[] {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const total = v.getUint16(zip.length - 22 + 10, true);
  let p = v.getUint32(zip.length - 22 + 16, true);
  const dec = new TextDecoder();
  const out: { name: string; data: Uint8Array; crcOk: boolean }[] = [];
  for (let i = 0; i < total; i++) {
    const crc = v.getUint32(p + 16, true), size = v.getUint32(p + 24, true), nlen = v.getUint16(p + 28, true), off = v.getUint32(p + 42, true);
    const name = dec.decode(zip.subarray(p + 46, p + 46 + nlen));
    const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true);
    const data = zip.subarray(start, start + size);
    out.push({ name, data, crcOk: crc32(data) === crc });
    p += 46 + nlen;
  }
  return out;
}
