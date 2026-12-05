/**
 * lib/model.ts — composes lib/nba.ts into the readiness model that every screen reads.
 * No NBA formula lives here: this file only gathers inputs, calls nba.ts and assembles results.
 */
import * as nba from './nba';
import type { Gate, Grade, TenureBucket } from './nba';
import {
  CRITERIA, REGISTER_BY_ID, clauseOf, criterionName, inTier, linkMatches, marksOf, rowId, rowsForCriterion, rowsFor, type RegisterRow,
} from './register';
import { POS, PSOS, initialData } from '../data/sample';
import type { DataState, Faculty, Tier, WhatIf } from '../types';

export const NO_WHAT_IF: WhatIf = { extraPhd: 0, extraOther: 0, placementDelta: 0, intakeDelta: 0 };

/* ----------------------------------------------------------- roster helpers */

export const isActive = (f: Faculty, k: number): boolean => k <= f.joinK && (f.leaveK === undefined || k >= f.leaveK);
export const attrAt = (f: Faculty, k: number) => f.attrs[Math.min(k, 2)];

export function rosterCounts(roster: Faculty[], k: number) {
  const act = roster.filter((f) => isActive(f, k) && f.counts);
  const at = act.map((f) => ({ f, a: attrAt(f, k) }));
  const c = (pred: (x: (typeof at)[number]) => boolean) => at.filter(pred).length;
  return {
    F: act.length,
    FF: act.filter((f) => f.firstYearOnly).length,
    phd: c((x) => x.a.deg === 'PhD'),
    mtech: c((x) => x.a.deg === 'M.Tech'),
    prof: c((x) => x.a.desig === 'Professor'),
    assoc: c((x) => x.a.desig === 'Associate Professor'),
    asst: c((x) => x.a.desig === 'Assistant Professor'),
    profPhd: c((x) => x.a.desig === 'Professor' && x.a.deg === 'PhD' && x.f.nature === 'Regular'),
    assocPhd: c((x) => x.a.desig === 'Associate Professor' && x.a.deg === 'PhD' && x.f.nature === 'Regular'),
  };
}

/* --------------------------------------------------------------------- core */

export function yearLabel(cayStart: number, k: number): string {
  const y = cayStart - k;
  return `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
}
export const offsetName = (k: number): string => (k === 0 ? 'CAY' : `CAYm${k}`);
export const yearHeader = (cayStart: number, k: number): string => `${yearLabel(cayStart, k)} (${offsetName(k)})`;
export const batchNames = ['LYG', 'LYGm1', 'LYGm2'];

export function computeCore(data: DataState, w: WhatIf) {
  const rc = [0, 1, 2, 3].map((k) => rosterCounts(data.roster, k));
  const popEntries = data.visiting.filter((v) => v.type === 'PoP').length;

  const years = [0, 1, 2].map((k) => {
    const s = sumStudents(data, k);
    const rf = nba.requiredFaculty(s);
    const c = { ...rc[k] };
    if (k === 0) {
      c.F += w.extraPhd + w.extraOther;
      c.phd += w.extraPhd;
      c.mtech += w.extraOther;
      c.asst += w.extraPhd + w.extraOther;
    }
    const pop = Math.min(popEntries, Math.floor(nba.popCap(rf).max));
    return { k, s, rf, ...c, pop, sfr: nba.sfr(s, c.F, pop, c.FF), fqi: nba.fqi(c.phd, c.mtech, rf) };
  });

  const sfrAvg = nba.sfrAverage(years.map((y) => ({ s: y.s, f: y.F, pop: y.pop, ff: y.FF })));
  const fqiAvg = nba.fqiAverage(years.map((y) => ({ x: y.phd, y: y.mtech, rf: y.rf })));
  const rfAvg = nba.avg(years.map((y) => y.rf));
  const af = { af1: nba.avg(years.map((y) => y.prof)), af2: nba.avg(years.map((y) => y.assoc)), af3: nba.avg(years.map((y) => y.asst)) };
  const cadre = { req: nba.cadreRequired(rfAvg), af, marks: nba.cadreMarks(af, rfAvg) };

  // retention: department (CSE) faculty active in CAY, by tenure
  const dept = data.roster.filter((f) => f.dept === 'CSE' && isActive(f, 0) && f.counts);
  const buckets: Record<TenureBucket, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  dept.forEach((f) => { buckets[nba.tenureBucket(f.joinK)] += 1; });
  const deptStudents = data.students[0].cse.reduce((a, b) => a + b, 0);
  const retRf = nba.requiredFaculty(deptStudents);
  const ret = { buckets, rf: retRf, deptFaculty: dept.length, fr: nba.retention(buckets, retRf), deptStudents };

  const hours = [0, 1, 2].map((i) => data.visiting.reduce((a, v) => a + v.hours[i], 0));
  const vis = { hours, ...nba.visitingMarks(data.visitingProvision, hours) };

  const phd = nba.phdShare(years[0].phd, years[1].phd, nba.avg([years[0].rf, years[1].rf]));
  const paCay = nba.profAssocRule({ prof: rc[0].profPhd, assoc: rc[0].assocPhd, otherUgPrograms: data.allied.length });
  const paCaym1 = nba.profAssocRule({ prof: rc[1].profPhd, assoc: rc[1].assocPhd, otherUgPrograms: data.allied.length });

  // Criterion 4
  const er = nba.enrolment([0, 1, 2].map((k) => ({
    n1: data.admissions[k].n1,
    n: data.admissions[k].n + w.intakeDelta,
  })));
  const batchDetail = [0, 1, 2].map((i) => {
    const a = data.admissions[4 + i];
    return { ...nba.batchBase({ n1: a.n1, n2: a.n2, n5: a.n5, n6: a.n6, n: a.n }), b: data.batchB[i], n: a.n, n2: a.n2 };
  });
  const sr = { batches: batchDetail, ...nba.success(batchDetail.map((b) => ({ b: b.b, base: b.base }))) };
  const apiYears = [0, 1, 2].map((sy) => nba.api(data.api[sy]));
  const plBatches = [0, 1, 2].map((i) => {
    const a = data.admissions[4 + i];
    const p = data.placement[i];
    return { x: p.x + (i === 0 ? w.placementDelta : 0), y: p.y, z: p.z, fsRaw: p.fsRaw, floor: a.n + a.n2 };
  });
  const pl = { batches: plBatches, ...nba.placement(plBatches) };

  // Criterion 6
  const headcounts = [1, 2, 3].map((k) => rc[k].F);
  const fdpYears = ([1, 2, 3] as const).map((yk) => {
    const perFaculty = new Map<string, number>();
    data.fdp.filter((e) => e.yearK === yk).forEach((e) => {
      perFaculty.set(e.facultyId, Math.min(5, (perFaculty.get(e.facultyId) ?? 0) + nba.fdpScore(e.days)));
    });
    const sumScores = Array.from(perFaculty.values()).reduce((a, b) => a + b, 0);
    const rf = years[Math.min(yk, 2)].rf;
    return { sumScores, rf };
  });
  const c = data.contrib;
  const res = nba.resourcePersonMarks(c.resourcePersons);
  const fdpPart = nba.fdpParticipation(fdpYears);
  const mooc = nba.percentFaculty(c.moocCertified, headcounts);
  const org = nba.fdpOrganised(c.fdpOrganised);
  const innov = nba.percentFaculty(c.innovationMentors, headcounts);
  const industry = nba.percentFaculty(c.industryExposure, headcounts);
  const sponsored = { lakh: c.sponsoredLakh, marks: nba.amountBandMarks(c.sponsoredLakh) };
  const consult = { lakh: c.consultancyLakh, marks: nba.amountBandMarks(c.consultancyLakh) };
  const seed = { lakh: c.seedLakh, ...nba.seedMoneyMarks(c.seedLakh, c.seedUtilisation) };

  return {
    years, sfrAvg, fqiAvg, rfAvg, cadre, ret, vis, phd, paCay, paCaym1, er, sr, apiYears, pl,
    headcounts, fdpYears, res, fdpPart, mooc, org, innov, industry, sponsored, consult, seed,
    batchesGraduated: data.batchB.filter((b) => b > 0).length,
  };
}
export type Core = ReturnType<typeof computeCore>;

function sumStudents(data: DataState, k: number): number {
  const s = data.students[Math.min(k, 2)];
  return s.cse.reduce((a, b) => a + b, 0) + s.it.reduce((a, b) => a + b, 0);
}

/** Marks produced by calculators, in Tier II units, keyed by register row id. */
function computedBase(core: Core): Record<string, number> {
  return {
    '4.1/4.1': core.er.marks, '4.2/4.2': core.sr.marks,
    '4.3/4.3': core.apiYears[0].marks, '4.4/4.4': core.apiYears[1].marks, '4.5/4.5': core.apiYears[2].marks,
    '4.6/4.6': core.pl.marks,
    '5.1/5.1': core.sfrAvg.marks, '5.2/5.2': core.fqiAvg.marks, '5.3/5.3': core.cadre.marks, '5.4/5.4': core.vis.marks, '5.5/5.5': core.ret.fr,
    '6.1.2.1/6.1.2.1': core.res.marks, '6.1.2.2/6.1.2.2': core.fdpPart.marks, '6.1.3/6.1.4': core.mooc.marks,
    '6.1.4/6.1.5': core.org.marks, '6.1.5/6.1.6': core.innov.marks, '6.1.6/6.1.7': core.industry.marks,
    '6.2.3/6.2.4': core.sponsored.marks, '6.2.4/6.2.5': core.consult.marks, '6.2.5/6.2.6': core.seed.marks,
  };
}

const tierScale = (r: RegisterRow, tier: Tier): number => (tier === 'I' && r.m2 > 0 ? r.m1 / r.m2 : 1);
const tierMarks = (base: Record<string, number>, r: RegisterRow, tier: Tier): number => base[rowId(r)] * tierScale(r, tier);

/* ------------------------------------------------------ self-assessed marks */

/** Illustrative criterion totals from the sample pack for criteria that are self-assessed (spec 6.4). */
const SELF_TARGET: Record<number, number> = { 1: 98, 2: 84, 3: 79, 6: 66, 7: 78, 8: 52, 9: 84 };
/** Criterion 4.7 is 15 of 25 in the sample pack. */
const SELF_RATIO_C4 = 0.6;

type SelfMap = Record<string, number>;
let SELF_CACHE: Record<Tier, SelfMap> | null = null;

/**
 * Self-assessed marks are fixed at the sample baseline: each criterion's illustrative total minus the
 * calculator-driven marks, spread over the self-assessed rows in proportion to their maximum.
 * After that they never move, so only calculator edits change the scorecard.
 */
function selfBaseline(): Record<Tier, SelfMap> {
  if (SELF_CACHE) return SELF_CACHE;
  const core = computeCore(initialData(), NO_WHAT_IF);
  const base = computedBase(core);
  const result: Record<Tier, SelfMap> = { I: {}, II: {} };
  (['I', 'II'] as Tier[]).forEach((tier) => {
    CRITERIA.forEach((crit) => {
      const rows = rowsForCriterion(tier, crit.id);
      const selfRows = rows.filter((r) => base[rowId(r)] === undefined);
      if (!selfRows.length) return;
      const selfMax = selfRows.reduce((a, r) => a + marksOf(r, tier), 0);
      let ratio: number;
      if (crit.id === 4) ratio = SELF_RATIO_C4;
      else {
        const computed = rows.filter((r) => base[rowId(r)] !== undefined).reduce((a, r) => a + tierMarks(base, r, tier), 0);
        ratio = (SELF_TARGET[crit.id] - computed) / selfMax;
      }
      let assigned = 0;
      selfRows.forEach((r) => {
        const v = nba.round(marksOf(r, tier) * ratio);
        result[tier][rowId(r)] = v;
        assigned += v;
      });
      if (crit.id !== 4) {
        const computed = rows.filter((r) => base[rowId(r)] !== undefined).reduce((a, r) => a + tierMarks(base, r, tier), 0);
        const residual = SELF_TARGET[crit.id] - computed - assigned;
        const biggest = [...selfRows].sort((a, b) => marksOf(b, tier) - marksOf(a, tier))[0];
        result[tier][rowId(biggest)] = nba.round(result[tier][rowId(biggest)] + residual);
      }
    });
  });
  SELF_CACHE = result;
  return result;
}

/* ------------------------------------------------------------------ scoring */

export type SourceKind = 'CALC' | 'MIXED' | 'SELF';

export interface ScoredRow {
  id: string;
  row: RegisterRow;
  clause: string;
  title: string;
  max: number;
  marks: number;
  source: SourceKind;
  computed: boolean;
  completeness: number | null;
  files: string[];
  owner: string;
}

export interface CriterionScore {
  id: number;
  name: string;
  max: number;
  marks: number;
  pct: number;
  grade: Grade;
  computedMarks: number;
  selfMarks: number;
  missing: number;
  rows: ScoredRow[];
}

export const fileScore = (f: DataState['files'][number]): number => {
  const cov = f.coverage.filter(Boolean).length / 3;
  if (f.status === 'not_started') return 0;
  if (f.status === 'stale') return cov * 0.5;
  return cov;
};

export function evidenceFor(data: DataState, r: RegisterRow) {
  const files = data.files.filter((f) => f.links.some((l) => linkMatches(l, r)));
  const completeness = files.length ? files.reduce((a, f) => a + fileScore(f), 0) / files.length : null;
  return { files, completeness };
}

export function deriveModel(data: DataState, tier: Tier, w: WhatIf = NO_WHAT_IF) {
  const core = computeCore(data, w);
  const base = computedBase(core);
  const self = selfBaseline()[tier];

  const rows: ScoredRow[] = rowsFor(tier).map((r) => {
    const id = rowId(r);
    const computed = base[id] !== undefined;
    const marks = computed ? tierMarks(base, r, tier) : self[id] ?? 0;
    const ev = evidenceFor(data, r);
    const source: SourceKind = computed ? 'CALC' : r.kind === 'mix' ? 'MIXED' : 'SELF';
    return {
      id, row: r, clause: clauseOf(r, tier), title: r.title, max: marksOf(r, tier), marks, source, computed,
      completeness: ev.completeness, files: ev.files.map((f) => f.id), owner: r.src,
    };
  });

  const criteria: CriterionScore[] = CRITERIA.map((c) => {
    const cr = rows.filter((x) => x.row.c === c.id);
    const marks = cr.reduce((a, x) => a + x.marks, 0);
    const computedMarks = cr.filter((x) => x.computed).reduce((a, x) => a + x.marks, 0);
    return {
      id: c.id, name: c.name, max: c.total, marks, pct: (marks / c.total) * 100, grade: nba.gradeOf(marks, c.total),
      computedMarks, selfMarks: marks - computedMarks, missing: Math.max(0, c.total - marks), rows: cr,
    };
  });
  const total = criteria.reduce((a, c) => a + c.marks, 0);

  const profAssocOk = core.paCay.ok && core.paCaym1.ok;
  const hodOk = data.hod.regular && data.hod.phd;
  const award = nba.awardPath({
    criteria: criteria.map((c) => ({ id: c.id, marks: c.marks, max: c.max })),
    phdSharePct: core.phd.share, avgSfr: core.sfrAvg.average, profAssocOk, hodOk,
  });
  const pq = nba.preQualifiers({
    approvalLetters: data.aicteLetters, avgSfr: core.sfrAvg.average,
    yearsOk: { cay: core.paCay, caym1: core.paCaym1 }, phdSharePct: core.phd.share,
    batchesGraduated: core.batchesGraduated, hodRegular: data.hod.regular, hodPhd: data.hod.phd,
  });
  const gaps = nba.gapCloser({
    criteria: criteria.map((c) => ({ id: c.id, name: c.name, marks: c.marks, max: c.max })),
    phd: { cay: core.years[0].phd, caym1: core.years[1].phd, rf: nba.avg([core.years[0].rf, core.years[1].rf]) },
    sfr: { s: core.years.map((y) => y.s), f: core.years.map((y) => y.F) },
    targetPath: 'six', hodOk,
  });
  const gapsThree = nba.gapCloser({
    criteria: criteria.map((c) => ({ id: c.id, name: c.name, marks: c.marks, max: c.max })),
    phd: { cay: core.years[0].phd, caym1: core.years[1].phd, rf: nba.avg([core.years[0].rf, core.years[1].rf]) },
    sfr: { s: core.years.map((y) => y.s), f: core.years.map((y) => y.F) },
    targetPath: 'three', hodOk,
  });

  return { tier, core, rows, criteria, total, award, pq, gaps, gapsThree, profAssocOk, hodOk };
}
export type Model = ReturnType<typeof deriveModel>;

/** Frozen baseline (sample data, both tiers) for "what changed" deltas. */
let BASE_CACHE: Record<Tier, Model> | null = null;
export function baselineModel(tier: Tier): Model {
  if (!BASE_CACHE) BASE_CACHE = { I: deriveModel(initialData(), 'I'), II: deriveModel(initialData(), 'II') };
  return BASE_CACHE[tier];
}

/* -------------------------------------------------------------------- risks */

export interface Risk {
  kind: 'grade' | 'gate' | 'gap';
  text: string;
  criterion?: number;
  rowId?: string;
}

/** Auto-ranked risks: W/D criteria, then gate failures, then largest marks gap with missing evidence. */
export function topRisks(m: Model, limit = 8): Risk[] {
  const out: Risk[] = [];
  m.criteria.filter((c) => c.grade === 'W' || c.grade === 'D')
    .sort((a, b) => a.pct - b.pct)
    .forEach((c) => out.push({ kind: 'grade', criterion: c.id, text: `Criterion ${c.id} ${c.name} is graded ${c.grade} (${nba.round(c.pct, 1)}%).` }));
  const next: Gate[] = m.award.result === 'six' ? [] : m.award.result === 'three' ? m.award.six : m.award.three;
  next.filter((g) => !g.pass).forEach((g) => out.push({ kind: 'gate', text: `${g.label}: ${g.actual} against ${g.required}.` }));
  [...m.rows]
    .map((r) => ({ r, score: (r.max - r.marks) * (1 + (1 - (r.completeness ?? 0))) }))
    .filter((x) => x.r.max - x.r.marks > 0 && (x.r.completeness ?? 0) < 1)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .forEach(({ r }) => out.push({
      kind: 'gap', rowId: r.id, criterion: r.row.c,
      text: `${r.clause} ${r.title}: ${nba.round(r.max - r.marks, 1)} marks open${r.completeness === null ? ', no evidence file mapped' : `, evidence ${Math.round(r.completeness * 100)}%`}.`,
    }));
  return out.slice(0, limit);
}

/* ------------------------------------------------------ attainment (M4) */

export interface CourseResult {
  code: string;
  completeness: { pct: number; complete: boolean };
  cos: { id: string; pct: number; level: number; status: 'met' | 'below' | 'critical' }[];
  directCourse: number;
  blended: number;
  outcomes: Record<string, number | undefined>;
}

export function courseResults(data: DataState): CourseResult[] {
  const a = data.att;
  const bands = { l3: a.l3, l2: a.l2, l1: a.l1 };
  return data.courses.map((c) => {
    const cos = c.cos.map((co) => {
      const level = nba.coLevel(co.pct, bands);
      return { id: co.id, pct: co.pct, level, status: nba.coStatus(level, a.target) };
    });
    const outcomes: Record<string, number | undefined> = {};
    const keys = new Set<string>();
    c.cos.forEach((co) => Object.keys(co.map).forEach((k) => keys.add(k)));
    keys.forEach((k) => {
      outcomes[k] = nba.poAttainment(c.cos.map((co, i) => ({ strength: co.map[k] ?? 0, level: cos[i].level })).filter((e) => e.strength > 0));
    });
    const directCourse = nba.avg(cos.map((x) => x.level));
    return {
      code: c.code,
      completeness: nba.sheetCompleteness(c.assessed, c.roll, a.completenessPct),
      cos, directCourse,
      blended: nba.overallAttainment(directCourse, c.indirect, a.wDirect / 100) ?? directCourse,
      outcomes,
    };
  });
}

export interface OutcomeRow {
  code: string;
  direct?: number;
  indirect?: number;
  overall?: number;
  met: boolean | null;
  courses: string[];
}

/** Every PO (1 to 11) and PSO (1 to 3), in order. An outcome no course maps to has no values and no courses. */
export function fullOutcomeTable(data: DataState): OutcomeRow[] {
  const have = new Map(outcomeTable(data).map((r) => [r.code, r]));
  return [...POS, ...PSOS].map((code) => have.get(code) ?? { code, met: null, courses: [], indirect: data.att.indirect[code]?.value });
}

/** 3.8.1 to 3.8.3 roll-up over every course whose sheet passes the completeness gate. */
export function outcomeTable(data: DataState): OutcomeRow[] {
  const res = courseResults(data).filter((r) => r.completeness.complete);
  const codes = new Set<string>();
  res.forEach((r) => Object.keys(r.outcomes).forEach((k) => codes.add(k)));
  const order = (k: string) => (k.startsWith('PSO') ? 100 : 0) + Number(k.replace(/\D/g, ''));
  return Array.from(codes).sort((a, b) => order(a) - order(b)).map((code) => {
    const using = res.filter((r) => r.outcomes[code] !== undefined);
    const direct = nba.rollupCourses(using.map((r) => r.outcomes[code]));
    const indirect = data.att.indirect[code]?.value;
    const overall = nba.overallAttainment(direct, indirect, data.att.wDirect / 100);
    return { code, direct, indirect, overall, met: overall === undefined ? null : overall >= data.att.target, courses: using.map((r) => r.code) };
  });
}
