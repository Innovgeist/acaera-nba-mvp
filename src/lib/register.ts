import raw from '../data/criteria_register.json';
import type { Tier } from '../types';

export interface Criterion { id: number; name: string; total: number }
export interface RegisterRow {
  c: number; ref2: string; ref1: string; title: string; m2: number; m1: number;
  basis: string; evidence: string; mod: string; kind: 'calc' | 'mix' | 'doc' | 'matrix'; src: string;
}

export const CRITERIA: Criterion[] = raw.criteria as Criterion[];
export const REGISTER: RegisterRow[] = raw.subCriteria as RegisterRow[];

export const DASH = '—';

/** Stable id of a register row, independent of tier. */
export const rowId = (r: RegisterRow): string => `${r.ref2}/${r.ref1}`;
export const REGISTER_BY_ID: Record<string, RegisterRow> = Object.fromEntries(REGISTER.map((r) => [rowId(r), r]));

export const clauseOf = (r: RegisterRow, tier: Tier): string => (tier === 'II' ? r.ref2 : r.ref1);
export const marksOf = (r: RegisterRow, tier: Tier): number => (tier === 'II' ? r.m2 : r.m1);
export const inTier = (r: RegisterRow, tier: Tier): boolean => clauseOf(r, tier) !== DASH && marksOf(r, tier) > 0;

/** Clause used to link evidence files: Tier II clause where it exists, else the Tier I clause. */
export const canonicalClause = (r: RegisterRow): string => (r.ref2 !== DASH ? r.ref2 : r.ref1);

export const rowsFor = (tier: Tier): RegisterRow[] => REGISTER.filter((r) => inTier(r, tier));
export const rowsForCriterion = (tier: Tier, c: number): RegisterRow[] => rowsFor(tier).filter((r) => r.c === c);

export const criterionName = (id: number): string => CRITERIA.find((c) => c.id === id)?.name ?? '';
export const criterionTotal = (id: number): number => CRITERIA.find((c) => c.id === id)?.total ?? 0;

/** Does an evidence-file link (clause prefix or "id:<rowId>") point at this row? */
export function linkMatches(link: string, r: RegisterRow): boolean {
  if (link.startsWith('id:')) return link.slice(3) === rowId(r);
  const c = canonicalClause(r);
  return c === link || c.startsWith(link + '.');
}

/** Split the "basis" text into rubric-part chips (A 5, B 3 ...) for the chosen tier. */
export function rubricParts(r: RegisterRow, tier: Tier): { key: string; label: string; marks: number }[] {
  let text = r.basis;
  if (text.includes('T-II:') && text.includes('T-I:')) {
    const [t2, t1] = text.split(/\.\s*T-I:/);
    text = tier === 'II' ? t2.replace('T-II:', '') : t1;
  } else if (text.includes('T-II:')) {
    if (tier === 'I') return [];
    text = text.replace('T-II:', '');
  }
  const out: { key: string; label: string; marks: number }[] = [];
  // Drop a leading note such as "base year CAYm3." so the text starts at part A.
  if (!/^[A-F]\s/.test(text.trim())) text = text.replace(/^[^;]*?\.\s+(?=[A-F]\s)/, '');
  // Split on ";" but not inside brackets, e.g. "A amount 6 (>6L =6; >4L =4)" is one part.
  text.split(/;(?![^(]*\))/).forEach((raw) => {
    // Keep only the first sentence of a part: a trailing note such as "If all POs are met ... this becomes 20"
    // must not be read as a rubric mark. A sentence ends at ". " followed by a capital ("e.g. letter" and "1.2.4" do not end one).
    const seg = raw.trim().split(/\.\s+(?=[A-Z])/)[0].trim();
    const paren = seg.match(/^([A-F])\s+(.*?)\s*\((\d+)\)(?:,.*)?$/); // "A API year 1 (5)": the marks are the bracketed number
    const std = seg.match(/^([A-F])\s+(.*?)\s+(\d+)(?:\s*\(.*\))?$/); // "A availability 4", "A amount 6 (>6L =6 ...)"
    const eq = seg.match(/^([A-F])\s+(.*?)\s*\(.*=\s*(\d+)\)$/); // "B minimum 50 hours (3 marks per year = 9)": the total after "="
    const m = paren ?? std ?? eq;
    if (m) out.push({ key: m[1], label: m[2], marks: Number(m[3]) });
    else {
      const bare = seg.match(/^([A-F])\s+(\d+)$/);
      if (bare) out.push({ key: bare[1], label: '', marks: Number(bare[2]) });
    }
  });
  // The chips must add up to the row's marks. If they do not (a tier whose rubric the register text does not describe),
  // show none rather than a wrong set.
  const sum = out.reduce((a, b) => a + b.marks, 0);
  return Math.abs(sum - marksOf(r, tier)) < 0.001 ? out : [];
}
