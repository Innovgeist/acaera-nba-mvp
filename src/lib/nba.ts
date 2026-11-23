/**
 * lib/nba.ts — every NBA formula and band used by the Acaera prototype.
 *
 * Rules for this file:
 *  - pure functions only (no React, no store, no I/O);
 *  - screens and the scoring model call these functions and never re-implement a formula;
 *  - clause references are Tier II numbering unless a comment says otherwise.
 *
 * Source: Tier-II SAR / Evaluation Guidelines (24-12-2025) and Tier-I manual 2026, as
 * summarised in the Acaera wireframe spec, Section 2.4.
 */

export type Tier = 'I' | 'II';
export type Grade = 'Y' | 'C' | 'W' | 'D';

/* ------------------------------------------------------------------ helpers */

export const sum = (a: number[]): number => a.reduce((x, y) => x + y, 0);
export const avg = (a: number[]): number => (a.length ? sum(a) / a.length : 0);
export const round = (n: number, d = 2): number => {
  const f = 10 ** d;
  return Math.round((n + Number.EPSILON) * f) / f;
};
const cap = (n: number, max: number): number => Math.min(max, n);

/* ------------------------------------------------------------------- grades */

/** Criterion grade on its percentage: Y >= 75, C 60..<75, W 40..<60, D < 40 (Tier I manual 4.2). */
export function gradeOf(marks: number, max: number): Grade {
  const pct = max > 0 ? (marks / max) * 100 : 0;
  if (pct >= 75) return 'Y';
  if (pct >= 60) return 'C';
  if (pct >= 40) return 'W';
  return 'D';
}

/** Marks a criterion needs to reach a given grade floor (Y = 75%, C = 60%). */
export const marksForGrade = (max: number, grade: 'Y' | 'C'): number => max * (grade === 'Y' ? 0.75 : 0.6);

/* --------------------------------------------------------- Criterion 4 (M6) */

/** 4.1 Enrolment ratio for one year: N1 / N x 100. */
export const enrolmentRatio = (n1: number, n: number): number => (n > 0 ? (n1 / n) * 100 : 0);

/** 4.1 marks from the 3-year average enrolment ratio. */
export function enrolmentMarks(avgRatio: number): number {
  if (avgRatio >= 90) return 20;
  if (avgRatio >= 80) return 17;
  if (avgRatio >= 70) return 14;
  if (avgRatio >= 60) return 11;
  if (avgRatio >= 50) return 8;
  if (avgRatio >= 40) return 5;
  return 0;
}

export function enrolment(years: { n1: number; n: number }[]) {
  const ratios = years.map((y) => enrolmentRatio(y.n1, y.n));
  const average = avg(ratios);
  return { ratios, average, marks: enrolmentMarks(average) };
}

/**
 * 4.2 Batch base A = admitted + lateral entry + multiple entry - multiple exit,
 * floored at N + N2. `floorApplied` drives the visible floor note.
 */
export function batchBase(p: { n1: number; n2: number; n5: number; n6: number; n: number }) {
  const raw = p.n1 + p.n2 + p.n5 - p.n6;
  const floor = p.n + p.n2;
  return { raw, floor, base: Math.max(raw, floor), floorApplied: raw < floor };
}

/** 4.2 Success rate of one batch: B / A x 100. */
export const successRate = (b: number, a: number): number => (a > 0 ? (b / a) * 100 : 0);

/** 4.2 points = 1.5 x average SR / 10 (max 15). */
export function success(batches: { b: number; base: number }[]) {
  const rates = batches.map((x) => successRate(x.b, x.base));
  const average = avg(rates);
  return { rates, average, marks: cap((1.5 * average) / 10, 15) };
}

/**
 * 4.3 to 4.5 API = (mean GPA, or mean % / 10, of successful students) x (successful / appeared).
 * Marks are assumed equal to the average API on a 10-point scale (spec 2.4 note; verify before formal use).
 */
export function apiOne(mean: number, successful: number, appeared: number, scale: 'gpa' | 'percent' = 'gpa'): number {
  const m = scale === 'percent' ? mean / 10 : mean;
  return appeared > 0 ? m * (successful / appeared) : 0;
}

export function api(inputs: { gpa: number; successful: number; appeared: number }[]) {
  const values = inputs.map((i) => apiOne(i.gpa, i.successful, i.appeared));
  const average = avg(values);
  return { values, average, marks: cap(average, 10) };
}

/** 4.6 Placement index of one batch: P = (X + Y + Z) / FS x 100. */
export const placementIndex = (x: number, y: number, z: number, fs: number): number => (fs > 0 ? ((x + y + z) / fs) * 100 : 0);

/** 4.6 points = 0.3 x average P (max 30). FS is floored at N + N2. */
export function placement(batches: { x: number; y: number; z: number; fsRaw: number; floor: number }[]) {
  const fs = batches.map((b) => Math.max(b.fsRaw, b.floor));
  const floorApplied = batches.map((b) => b.fsRaw < b.floor);
  const index = batches.map((b, i) => placementIndex(b.x, b.y, b.z, fs[i]));
  const average = avg(index);
  return { fs, floorApplied, index, average, marks: cap(0.3 * average, 30) };
}

/* --------------------------------------------------------- Criterion 5 (M7) */

/** Required faculty RF = S / 20. */
export const requiredFaculty = (s: number): number => s / 20;

/** 5.1 SFR = S / TF, TF = F + PoP - FF. */
export function sfr(s: number, f: number, pop = 0, ff = 0): number {
  const tf = f + pop - ff;
  return tf > 0 ? s / tf : Number.POSITIVE_INFINITY;
}

/** 5.1 marks from the 3-year average SFR. Exactly 25 is treated as "not above 25" (15 marks). */
export function sfrMarks(avgSfr: number): number {
  if (avgSfr < 15) return 30;
  if (avgSfr < 17) return 27;
  if (avgSfr < 19) return 24;
  if (avgSfr < 21) return 21;
  if (avgSfr < 23) return 18;
  if (avgSfr <= 25) return 15;
  return 0;
}

export function sfrAverage(years: { s: number; f: number; pop?: number; ff?: number }[]) {
  const values = years.map((y) => sfr(y.s, y.f, y.pop ?? 0, y.ff ?? 0));
  const average = avg(values);
  return { values, average, marks: sfrMarks(average) };
}

/** 5.2 FQI = 2.5 x (10X + 4Y) / RF; X = PhD, Y = M.Tech/ME. */
export const fqi = (x: number, y: number, rf: number): number => (rf > 0 ? (2.5 * (10 * x + 4 * y)) / rf : 0);

/** 5.2 marks: 3-year average FQI, capped at 25. */
export function fqiAverage(years: { x: number; y: number; rf: number }[]) {
  const values = years.map((y) => fqi(y.x, y.y, y.rf));
  const average = avg(values);
  return { values, average, marks: cap(average, 25) };
}

/** 5.3 Required cadre split RF1:RF2:RF3 = 1:2:6 of RF. */
export function cadreRequired(rf: number) {
  return { rf1: rf / 9, rf2: (rf * 2) / 9, rf3: (rf * 6) / 9 };
}

/** 5.3 Marks = (AF1/RF1 + 0.6 x AF2/RF2 + 0.4 x AF3/RF3) x 12.5, capped at 25. */
export function cadreMarks(af: { af1: number; af2: number; af3: number }, rf: number): number {
  const r = cadreRequired(rf);
  if (r.rf1 <= 0) return 0;
  return cap((af.af1 / r.rf1 + (0.6 * af.af2) / r.rf2 + (0.4 * af.af3) / r.rf3) * 12.5, 25);
}

export type TenureBucket = 'A' | 'B' | 'C' | 'D' | 'E';
/** 5.5 Tenure bucket from completed years at the institute: <1, 1-2, 2-3, 3-4, >4. */
export function tenureBucket(years: number): TenureBucket {
  if (years < 1) return 'A';
  if (years < 2) return 'B';
  if (years < 3) return 'C';
  if (years < 4) return 'D';
  return 'E';
}

/** 5.5 FR = ((0A + 1B + 2C + 3D + 4E) / RF) x 2.5, capped at 10. RF = department students / 20. */
export function retention(b: Record<TenureBucket, number>, rf: number): number {
  if (rf <= 0) return 0;
  return cap(((b.B * 1 + b.C * 2 + b.D * 3 + b.E * 4) / rf) * 2.5, 10);
}

/** 5.4 Visiting faculty: 1 mark for provision + 3 per year with at least 50 hours (max 9). */
export function visitingMarks(provision: boolean, hoursByYear: number[]) {
  const qualifying = hoursByYear.filter((h) => h >= 50).length;
  const marks = (provision ? 1 : 0) + cap(qualifying * 3, 9);
  return { qualifying, provisionMarks: provision ? 1 : 0, yearMarks: cap(qualifying * 3, 9), marks: cap(marks, 10) };
}

/** 5.4 Professor of Practice cap: 20% of required faculty, 5% reserved for women. */
export const popCap = (rf: number) => ({ max: 0.2 * rf, womenReserved: 0.05 * rf });

/* --------------------------------------------------------- Criterion 6 (M7) */

/** 6.1.2.1 Resource-person average: >3 = 5; >2 = 2; else 0. */
export function resourcePersonMarks(countsByYear: number[]) {
  const average = avg(countsByYear);
  return { average, marks: average > 3 ? 5 : average > 2 ? 2 : 0 };
}

/** 6.1.2.2 Participation score of one faculty in one programme: 2 to 5 days = 3; over 5 days = 5. */
export const fdpScore = (days: number): number => (days > 5 ? 5 : days >= 2 ? 3 : 0);

/** 6.1.2.2 AP = 2 x (sum of scores) / (0.5 x RF); 3-year average, cap 10. */
export function fdpParticipation(years: { sumScores: number; rf: number }[]) {
  const ap = years.map((y) => (y.rf > 0 ? (2 * y.sumScores) / (0.5 * y.rf) : 0));
  const average = avg(ap);
  return { ap, average, marks: cap(average, 10) };
}

/**
 * Percentage-of-faculty bands (6.1.3, 6.1.5, 6.1.6): >30% = 7-10; 20-30% = 4-6; <20% = 0-3.
 * Within a band the guideline leaves the mark to the evaluator; the prototype interpolates linearly
 * (assumption, shown to the user) so that more faculty always gives more marks.
 */
export function percentBandMarks(pct: number): number {
  if (pct >= 30) return round(7 + 3 * Math.min(1, (pct - 30) / 40));
  if (pct >= 20) return round(4 + 2 * ((pct - 20) / 10));
  return round(3 * Math.max(0, pct) / 20);
}

export function percentFaculty(counts: number[], headcounts: number[]) {
  const pcts = counts.map((c, i) => (headcounts[i] > 0 ? (c / headcounts[i]) * 100 : 0));
  const average = avg(pcts);
  return { pcts, average, marks: percentBandMarks(average) };
}

/** 6.1.4 FDP/STTP organised (min 5 days): 2 points per programme, max 4 per year, total capped at 10. */
export function fdpOrganised(programmesByYear: number[]) {
  const perYear = programmesByYear.map((n) => cap(2 * n, 4));
  return { perYear, marks: cap(sum(perYear), 10) };
}

/** 6.2.3 / 6.2.4 Cumulative CAYm1..CAYm3 amount in lakh: >15 = 15; >12 = 12; >9 = 9; >6 = 6; >3 = 3; >1 = 1; else 0. */
export function amountBandMarks(lakh: number): number {
  if (lakh > 15) return 15;
  if (lakh > 12) return 12;
  if (lakh > 9) return 9;
  if (lakh > 6) return 6;
  if (lakh > 3) return 3;
  if (lakh > 1) return 1;
  return 0;
}

/** 6.2.5 (Tier II) A amount: >6L = 6; >4L = 4; >2L = 2; <1L = 0 (1-2L assumed 1); B utilisation up to 4. */
export function seedMoneyMarks(lakh: number, utilisationMarks: number) {
  const a = lakh > 6 ? 6 : lakh > 4 ? 4 : lakh > 2 ? 2 : lakh >= 1 ? 1 : 0;
  const b = Math.min(4, Math.max(0, utilisationMarks));
  return { a, b, marks: a + b };
}

/* -------------------------------------------------------- 9.1 First-year SFR */

/** 9.1 % = ((NS1 x 0.8) + (NS2 x 0.2)) / RF4; bands >80 = 5; >70 = 4; >60 = 3; >50 = 2; >40 = 1. */
export function firstYearSfr(ns1: number, ns2: number, sanctionedIntakeAllUg: number) {
  const rf4 = sanctionedIntakeAllUg / 20;
  const pct = rf4 > 0 ? ((ns1 * 0.8 + ns2 * 0.2) / rf4) * 100 : 0;
  const marks = pct > 80 ? 5 : pct > 70 ? 4 : pct > 60 ? 3 : pct > 50 ? 2 : pct > 40 ? 1 : 0;
  return { rf4, pct, marks };
}

/* ------------------------------------------------- Outcomes and attainment */

export interface CoBands {
  l3: number;
  l2: number;
  l1: number;
}
export const DEFAULT_CO_BANDS: CoBands = { l3: 70, l2: 60, l1: 50 };

/** 3.7.2 CO level from the % of students at or above target (sample bands 70 / 60 / 50). */
export function coLevel(pct: number, bands: CoBands = DEFAULT_CO_BANDS): 0 | 1 | 2 | 3 {
  if (pct >= bands.l3) return 3;
  if (pct >= bands.l2) return 2;
  if (pct >= bands.l1) return 1;
  return 0;
}

/** CO met / below / critical against the target level. */
export function coStatus(level: number, target: number): 'met' | 'below' | 'critical' {
  if (level >= target) return 'met';
  if (level >= target - 1 && level > 0) return 'below';
  return 'critical';
}

/** 3.8.1 PO/PSO direct attainment inside one course = sum(strength x CO level) / sum(strength). */
export function poAttainment(entries: { strength: number; level: number }[]): number | undefined {
  const w = sum(entries.map((e) => e.strength));
  if (w <= 0) return undefined;
  return sum(entries.map((e) => e.strength * e.level)) / w;
}

/** 3.8.1 Across courses: plain average of the per-course values that exist. */
export function rollupCourses(values: (number | undefined)[]): number | undefined {
  const v = values.filter((x): x is number => x !== undefined);
  return v.length ? avg(v) : undefined;
}

/** 3.8.3 Overall = wDirect x direct + (1 - wDirect) x indirect (program-defined; sample 80 / 20). */
export function overallAttainment(direct: number | undefined, indirect: number | undefined, wDirect = 0.8): number | undefined {
  if (direct === undefined) return undefined;
  if (indirect === undefined) return direct;
  return wDirect * direct + (1 - wDirect) * indirect;
}

/** Completeness gate: a sheet is DRAFT (cannot be locked) below the configured % of students assessed. */
export function sheetCompleteness(assessed: number, roll: number, thresholdPct: number) {
  const pct = roll > 0 ? (assessed / roll) * 100 : 0;
  return { pct, complete: pct >= thresholdPct };
}

/* -------------------------------------------------------- Award and gates */

export interface Gate {
  id: string;
  label: string;
  required: string;
  actual: string;
  pass: boolean;
  /** formula inputs shown on hover (spec: every gate shows its inputs) */
  detail: string;
}

/** PhD share = average of PhD in CAY and CAYm1 / RF. */
export function phdShare(phdCay: number, phdCaym1: number, rf: number) {
  const average = (phdCay + phdCaym1) / 2;
  return { average, share: rf > 0 ? (average / rf) * 100 : 0, required30: 0.3 * rf, required20: 0.2 * rf };
}

/**
 * Professor / Associate Professor with PhD (regular). Base rule: 2 Professors, or 1 Professor + 1 Associate.
 * With N other UG programs (>= 3 years old) N further Professors or Associates with PhD are needed.
 */
export function profAssocRule(p: { prof: number; assoc: number; otherUgPrograms: number }) {
  const base = p.prof >= 2 || (p.prof >= 1 && p.assoc >= 1);
  const needed = 2 + Math.max(0, p.otherUgPrograms);
  const have = p.prof + p.assoc;
  return { base, needed, have, ok: base && have >= needed };
}

export interface PreQualInput {
  approvalLetters: number;
  avgSfr: number;
  yearsOk: { cay: ReturnType<typeof profAssocRule>; caym1: ReturnType<typeof profAssocRule> };
  phdSharePct: number;
  batchesGraduated: number;
  hodRegular: boolean;
  hodPhd: boolean;
}

/** Pre-qualifiers (Tier I manual Annexure I; Tier II spec S2.1). */
export function preQualifiers(i: PreQualInput): Gate[] {
  return [
    {
      id: 'PQ1', label: 'AICTE / competent authority approval, previous five years including CAY',
      required: '5 of 5 letters', actual: `${i.approvalLetters} of 5`, pass: i.approvalLetters >= 5,
      detail: `Approval letters held: ${i.approvalLetters}. Required: 5 (CAY and the four years before).`,
    },
    {
      id: 'PQ2', label: 'Average SFR over CAY, CAYm1, CAYm2 (department + allied)',
      required: '<= 25 : 1', actual: `${round(i.avgSfr)} : 1`, pass: i.avgSfr <= 25,
      detail: `Average of S / TF over three years = ${round(i.avgSfr)}.`,
    },
    {
      id: 'PQ3', label: 'Professor / Associate Professor with PhD (regular) in CAY and CAYm1',
      required: `${i.yearsOk.cay.needed} (CAY and CAYm1)`, actual: `CAY ${i.yearsOk.cay.have}, CAYm1 ${i.yearsOk.caym1.have}`,
      pass: i.yearsOk.cay.ok && i.yearsOk.caym1.ok,
      detail: `Base rule (2 Professors, or 1 Professor + 1 Associate) met: CAY ${i.yearsOk.cay.base ? 'yes' : 'no'}, CAYm1 ${i.yearsOk.caym1.base ? 'yes' : 'no'}. Total needed incl. allied UG programs: ${i.yearsOk.cay.needed}.`,
    },
    {
      id: 'PQ4', label: 'PhD faculty (department + allied) as % of required faculty, average of CAY and CAYm1',
      required: '>= 20%', actual: `${round(i.phdSharePct)}%`, pass: i.phdSharePct >= 20,
      detail: `PhD share = average(PhD CAY, PhD CAYm1) / RF = ${round(i.phdSharePct)}%.`,
    },
    {
      id: 'PQ5', label: 'Two batches have passed out',
      required: '>= 2 batches', actual: `${i.batchesGraduated}`, pass: i.batchesGraduated >= 2,
      detail: `Graduated batches recorded: ${i.batchesGraduated}.`,
    },
    {
      id: 'PQ6', label: 'HoD is regular and holds a PhD in CAY',
      required: 'Regular + PhD', actual: `${i.hodRegular ? 'Regular' : 'Not regular'}, ${i.hodPhd ? 'PhD' : 'no PhD'}`,
      pass: i.hodRegular && i.hodPhd,
      detail: 'Head of Department record from the institute profile (S0.2).',
    },
  ];
}

export interface AwardInput {
  criteria: { id: number; marks: number; max: number }[];
  phdSharePct: number;
  avgSfr: number;
  profAssocOk: boolean;
  hodOk: boolean;
}

export type AwardResult = 'six' | 'three' | 'none';

/**
 * Award path (Tier I manual 4.2). The wireframe reuses it for Tier II behind a visible
 * "Tier II rule pending verification" banner.
 */
export function awardPath(i: AwardInput) {
  const grades = i.criteria.map((c) => ({ id: c.id, grade: gradeOf(c.marks, c.max) }));
  const nY = grades.filter((g) => g.grade === 'Y').length;
  const anyWD = grades.filter((g) => g.grade === 'W' || g.grade === 'D');
  const anyD = grades.filter((g) => g.grade === 'D');

  const gate = (p: {
    id: string; label: string; required: string; actual: string; pass: boolean; detail: string;
  }): Gate => p;

  const six: Gate[] = [
    gate({ id: '6-grades', label: 'No W or D in any criterion', required: 'none', actual: anyWD.length ? `${anyWD.map((g) => `C${g.id} ${g.grade}`).join(', ')}` : 'none', pass: anyWD.length === 0, detail: 'Grades from criterion percentages (Y >= 75, C >= 60, W >= 40).' }),
    gate({ id: '6-y', label: 'Criteria graded Y', required: '>= 6 of 9', actual: `${nY} of 9`, pass: nY >= 6, detail: `Criteria at Y: ${grades.filter((g) => g.grade === 'Y').map((g) => `C${g.id}`).join(', ') || 'none'}.` }),
    gate({ id: '6-phd', label: 'PhD share of required faculty (avg CAY, CAYm1)', required: '>= 30%', actual: `${round(i.phdSharePct)}%`, pass: i.phdSharePct >= 30, detail: 'average(PhD CAY, PhD CAYm1) / RF.' }),
    gate({ id: '6-sfr', label: 'Average SFR (3 years)', required: '<= 20 : 1', actual: `${round(i.avgSfr)} : 1`, pass: i.avgSfr <= 20, detail: 'Average of S / TF over CAY, CAYm1, CAYm2.' }),
    gate({ id: '6-pa', label: 'Professor / Associate Professor with PhD rule', required: 'as S2.1 PQ3', actual: i.profAssocOk ? 'met' : 'not met', pass: i.profAssocOk, detail: 'Same rule as pre-qualifier PQ3.' }),
    gate({ id: '6-hod', label: 'Regular HoD with PhD', required: 'required', actual: i.hodOk ? 'yes' : 'no', pass: i.hodOk, detail: 'Institute profile.' }),
  ];
  const three: Gate[] = [
    gate({ id: '3-grades', label: 'No D in any criterion', required: 'none', actual: anyD.length ? anyD.map((g) => `C${g.id}`).join(', ') : 'none', pass: anyD.length === 0, detail: 'A W is tolerated for 3 years.' }),
    gate({ id: '3-y', label: 'Criteria graded Y', required: '>= 3 of 9', actual: `${nY} of 9`, pass: nY >= 3, detail: `Criteria at Y: ${grades.filter((g) => g.grade === 'Y').map((g) => `C${g.id}`).join(', ') || 'none'}.` }),
    gate({ id: '3-phd', label: 'PhD share of required faculty (avg CAY, CAYm1)', required: '>= 20%', actual: `${round(i.phdSharePct)}%`, pass: i.phdSharePct >= 20, detail: 'average(PhD CAY, PhD CAYm1) / RF.' }),
    gate({ id: '3-sfr', label: 'Average SFR (3 years)', required: '<= 25 : 1', actual: `${round(i.avgSfr)} : 1`, pass: i.avgSfr <= 25, detail: 'Average of S / TF over CAY, CAYm1, CAYm2.' }),
    gate({ id: '3-pa', label: 'Professor / Associate Professor with PhD rule', required: 'as S2.1 PQ3', actual: i.profAssocOk ? 'met' : 'not met', pass: i.profAssocOk, detail: 'Same rule as pre-qualifier PQ3.' }),
    gate({ id: '3-hod', label: 'Regular HoD with PhD', required: 'required', actual: i.hodOk ? 'yes' : 'no', pass: i.hodOk, detail: 'Institute profile.' }),
  ];
  const sixOk = six.every((g) => g.pass);
  const threeOk = three.every((g) => g.pass);
  const result: AwardResult = sixOk ? 'six' : threeOk ? 'three' : 'none';
  return {
    grades, nY, six, three, sixOk, threeOk, result,
    blockers: (result === 'six' ? [] : result === 'three' ? six : three).filter((g) => !g.pass),
  };
}

/* ------------------------------------------------------------ Gap closer */

export interface GapInput {
  criteria: { id: number; name: string; marks: number; max: number }[];
  phd: { cay: number; caym1: number; rf: number };
  sfr: { s: number[]; f: number[] }; // index 0 = CAY
  targetPath: 'six' | 'three';
  hodOk: boolean;
}

export interface GapSuggestion {
  gateId: string;
  text: string;
  /** short title used when the suggestion becomes an improvement action */
  title: string;
}

/** Smallest additional PhD hires in CAY that lift the 2-year average to a share target. */
export function phdHiresNeeded(phdCay: number, phdCaym1: number, rf: number, targetPct: number): number {
  const needed = (targetPct / 100) * rf * 2 - phdCay - phdCaym1;
  return Math.max(0, Math.ceil(needed - 1e-9));
}

/** Smallest additional faculty in CAY that bring the 3-year average SFR to the threshold (undefined = cannot be cleared by CAY hires alone). */
export function facultyNeededForSfr(s: number[], f: number[], threshold: number): number | undefined {
  const others = sum(s.slice(1).map((v, i) => v / f[i + 1]));
  const room = 3 * threshold - others;
  if (room <= 0) return undefined;
  return Math.max(0, Math.ceil(s[0] / room - f[0] - 1e-9));
}

/** For each failed gate, the smallest change that clears it (spec S2.3). */
export function gapCloser(i: GapInput): GapSuggestion[] {
  const out: GapSuggestion[] = [];
  const six = i.targetPath === 'six';
  const prefix = six ? '6' : '3';

  // PhD share
  const targetPct = six ? 30 : 20;
  const cur = phdShare(i.phd.cay, i.phd.caym1, i.phd.rf);
  if (cur.share < targetPct) {
    const k = phdHiresNeeded(i.phd.cay, i.phd.caym1, i.phd.rf, targetPct);
    const after = phdShare(i.phd.cay + k, i.phd.caym1, i.phd.rf);
    out.push({
      gateId: `${prefix}-phd`,
      title: `Add ${k} PhD faculty in CAY`,
      text: `+${k} PhD faculty in CAY lifts the average to ${round(after.average, 1)} and the share to ${round(after.share)}%, clearing the ${targetPct}% gate.`,
    });
  }

  // SFR
  const sfrThreshold = six ? 20 : 25;
  const sfrAvg = avg(i.sfr.s.map((s, k) => sfr(s, i.sfr.f[k])));
  if (sfrAvg > sfrThreshold) {
    const k = facultyNeededForSfr(i.sfr.s, i.sfr.f, sfrThreshold);
    out.push({
      gateId: `${prefix}-sfr`,
      title: k === undefined ? 'Reduce SFR' : `Add ${k} faculty in CAY`,
      text: k === undefined
        ? `Average SFR ${round(sfrAvg)} cannot reach ${sfrThreshold} by CAY hires alone; earlier years must improve.`
        : `+${k} faculty in CAY brings the 3-year average SFR from ${round(sfrAvg)} to at most ${sfrThreshold}.`,
    });
  }

  // grades
  const withGrade = i.criteria.map((c) => ({ ...c, grade: gradeOf(c.marks, c.max) }));
  if (six) {
    const wd = withGrade.filter((c) => c.grade === 'W' || c.grade === 'D');
    wd.forEach((c) => {
      const need = Math.max(0, marksForGrade(c.max, 'C') - c.marks);
      out.push({
        gateId: '6-grades',
        title: `Lift Criterion ${c.id} to grade C`,
        text: `Criterion ${c.id} (${c.name}) is ${c.grade}: +${round(need, 1)} marks reach 60% (grade C).`,
      });
    });
    const nY = withGrade.filter((c) => c.grade === 'Y').length;
    if (nY < 6) {
      const cheapest = withGrade
        .filter((c) => c.grade !== 'Y')
        .map((c) => ({ c, need: marksForGrade(c.max, 'Y') - c.marks }))
        .sort((a, b) => a.need - b.need)
        .slice(0, 6 - nY);
      out.push({
        gateId: '6-y',
        title: `Lift ${6 - nY} more criteria to grade Y`,
        text: `Cheapest route to ${6 - nY} more Y grades: ${cheapest.map((x) => `C${x.c.id} +${round(x.need, 1)}`).join(', ')} marks (total +${round(sum(cheapest.map((x) => x.need)), 1)}).`,
      });
    }
  } else {
    withGrade.filter((c) => c.grade === 'D').forEach((c) => {
      const need = Math.max(0, marksForGrade(c.max, 'C') - c.marks);
      out.push({ gateId: '3-grades', title: `Lift Criterion ${c.id} out of D`, text: `Criterion ${c.id} is D: +${round(Math.max(0, 0.4 * c.max - c.marks), 1)} marks reach W; +${round(need, 1)} reach C.` });
    });
    const nY = withGrade.filter((c) => c.grade === 'Y').length;
    if (nY < 3) {
      const cheapest = withGrade.filter((c) => c.grade !== 'Y').map((c) => ({ c, need: marksForGrade(c.max, 'Y') - c.marks })).sort((a, b) => a.need - b.need).slice(0, 3 - nY);
      out.push({ gateId: '3-y', title: `Lift ${3 - nY} more criteria to grade Y`, text: `Cheapest route: ${cheapest.map((x) => `C${x.c.id} +${round(x.need, 1)}`).join(', ')} marks.` });
    }
  }

  if (!i.hodOk) {
    out.push({ gateId: `${prefix}-hod`, title: 'Appoint a regular PhD HoD', text: 'Head of Department must be a regular appointment holding a PhD in CAY.' });
  }
  return out;
}
