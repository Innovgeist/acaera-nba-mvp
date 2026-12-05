import { describe, expect, it } from 'vitest';
import * as nba from './nba';
import { NO_WHAT_IF, courseResults, deriveModel, fullOutcomeTable, outcomeTable } from './model';
import { CRITERIA, REGISTER, inTier, marksOf, rowId, rubricParts } from './register';
import { initialData } from '../data/sample';

const near = (a: number, b: number, d = 2) => expect(nba.round(a, d)).toBeCloseTo(b, d);

describe('sample pack reproduces the spec (Section 6)', () => {
  const m = deriveModel(initialData(), 'II', NO_WHAT_IF);
  const c = m.core;

  it('roster headcounts, PhD and cadre by year', () => {
    expect(c.years.map((y) => y.F)).toEqual([33, 31, 29]);
    expect(c.years.map((y) => y.phd)).toEqual([9, 8, 7]);
    expect(c.years.map((y) => y.mtech)).toEqual([24, 23, 22]);
    expect(c.years.map((y) => y.prof)).toEqual([3, 3, 2]);
    expect(c.years.map((y) => y.assoc)).toEqual([6, 5, 5]);
    expect(c.years.map((y) => y.asst)).toEqual([24, 23, 22]);
    expect(c.years[0].s).toBe(567);
    near(c.years[0].rf, 28.35);
  });

  it('5.x faculty marks', () => {
    near(c.years[0].sfr, 17.18); near(c.years[1].sfr, 18.29); near(c.years[2].sfr, 19.55);
    near(c.sfrAvg.average, 18.34); expect(c.sfrAvg.marks).toBe(24);
    near(c.years[0].fqi, 16.4); near(c.years[1].fqi, 15.17); near(c.years[2].fqi, 13.93); near(c.fqiAvg.average, 15.17);
    near(c.cadre.marks, 23.02);
    expect(c.ret.buckets).toEqual({ A: 3, B: 4, C: 4, D: 3, E: 8 });
    expect(c.ret.deptFaculty).toBe(22);
    near(c.ret.fr, 7.01);
    expect(c.vis.marks).toBe(6);
  });

  it('PhD gate: 8.5 of 28.35 = 29.98%, fails 30%, passes 20%', () => {
    near(c.phd.average, 8.5); near(c.phd.share, 29.98); near(c.phd.required30, 8.505, 3);
    expect(c.phd.share >= 30).toBe(false); expect(c.phd.share >= 20).toBe(true);
    expect(nba.phdHiresNeeded(9, 8, 28.35, 30)).toBe(1);
  });

  it('4.x student performance', () => {
    near(c.er.ratios[0], 86.67); near(c.er.ratios[1], 82.5); near(c.er.ratios[2], 80); near(c.er.average, 83.06); expect(c.er.marks).toBe(17);
    expect(c.sr.batches.map((b) => b.base)).toEqual([126, 124, 122]);
    expect(c.sr.batches.every((b) => b.floorApplied)).toBe(true);
    near(c.sr.rates[0], 77.78); near(c.sr.rates[1], 75.81); near(c.sr.rates[2], 71.31); near(c.sr.average, 74.97); near(c.sr.marks, 11.24);
    near(c.apiYears[0].values[0], 6.16); near(c.apiYears[0].values[1], 6.0); near(c.apiYears[0].values[2], 5.71);
    near(c.apiYears[0].average, 5.95); near(c.apiYears[1].average, 6.62); near(c.apiYears[2].average, 7.0);
    near(c.pl.index[0], 69.84); near(c.pl.index[1], 64.52); near(c.pl.index[2], 59.02); near(c.pl.average, 64.46); near(c.pl.marks, 19.34);
  });

  it('scorecard, grades and total match spec 6.4', () => {
    const expected = [98, 84, 79, 82.16, 75.19, 66, 78, 52, 84];
    m.criteria.forEach((cr, i) => near(cr.marks, expected[i]));
    expect(m.criteria.map((x) => x.grade).join('')).toBe('YCCCYWYCC');
    near(m.total, 698.35);
  });

  it('award path: 3-year open, 6-year blocked', () => {
    expect(m.award.result).toBe('three');
    expect(m.award.sixOk).toBe(false);
    expect(m.award.six.filter((g) => !g.pass).map((g) => g.id).sort()).toEqual(['6-grades', '6-phd', '6-y']);
    expect(m.pq.every((g) => g.pass)).toBe(true);
  });

  it('what-if: one more PhD clears the 30% gate and the sum still matches', () => {
    const m2 = deriveModel(initialData(), 'II', { ...NO_WHAT_IF, extraPhd: 1 });
    near(m2.core.phd.average, 9.0); near(m2.core.phd.share, 31.75);
    expect(m2.award.six.find((g) => g.id === '6-phd')?.pass).toBe(true);
    expect(m2.total).not.toBeCloseTo(m.total, 2);
    near(m2.criteria.reduce((a, x) => a + x.marks, 0), m2.total);
  });

  it('gap closer says +1 PhD', () => {
    expect(m.gaps.some((g) => g.gateId === '6-phd' && g.text.includes('+1 PhD'))).toBe(true);
  });
});

describe('register', () => {
  it('each criterion sums to its total in both tiers', () => {
    (['I', 'II'] as const).forEach((tier) => {
      CRITERIA.forEach((c) => {
        const s = REGISTER.filter((r) => r.c === c.id && inTier(r, tier)).reduce((a, r) => a + marksOf(r, tier), 0);
        expect(s).toBe(c.total);
      });
    });
  });
  it('Tier I scorecard keeps criterion totals for self-assessed criteria', () => {
    const m1 = deriveModel(initialData(), 'I', NO_WHAT_IF);
    [98, 84, 79, 66, 78, 52, 84].forEach((v, i) => {
      const id = [1, 2, 3, 6, 7, 8, 9][i];
      near(m1.criteria.find((x) => x.id === id)!.marks, v);
    });
  });
});

describe('M4 attainment (spec 6.5)', () => {
  const data = initialData();
  const r = courseResults(data)[0];
  it('CO levels', () => expect(r.cos.map((x) => x.level)).toEqual([3, 2, 1, 3, 0]));
  it('direct PO values', () => {
    near(r.outcomes.PO1!, 2.71); near(r.outcomes.PO2!, 1.8); near(r.outcomes.PO3!, 1.14); near(r.outcomes.PO4!, 0.25);
    near(r.outcomes.PO5!, 2.75); near(r.outcomes.PSO1!, 2.6); near(r.outcomes.PSO2!, 3.0);
  });
  it('overall values and gaps', () => {
    const t = outcomeTable(data);
    const get = (c: string) => t.find((x) => x.code === c)!;
    near(get('PO1').overall!, 2.65); near(get('PO2').overall!, 1.88); near(get('PO3').overall!, 1.41);
    near(get('PO4').overall!, 0.6); near(get('PO5').overall!, 2.72); near(get('PSO1').overall!, 2.62); near(get('PSO2').overall!, 2.9);
    expect(t.filter((x) => x.met === false).map((x) => x.code)).toEqual(['PO2', 'PO3', 'PO4']);
  });
  it('draft sheet is excluded from the roll-up', () => {
    expect(courseResults(data)[1].completeness.complete).toBe(false);
  });
});

describe('full PO / PSO table', () => {
  const t = fullOutcomeTable(initialData());
  it('lists PO1-PO11 and PSO1-PSO3 in order', () => {
    expect(t.map((x) => x.code)).toEqual([...Array.from({ length: 11 }, (_, i) => `PO${i + 1}`), 'PSO1', 'PSO2', 'PSO3']);
  });
  it('keeps mapped values and marks the rest as unmapped', () => {
    near(t.find((x) => x.code === 'PO4')!.overall!, 0.6);
    const unmapped = t.filter((x) => x.courses.length === 0).map((x) => x.code);
    expect(unmapped).toEqual(['PO6', 'PO7', 'PO8', 'PO9', 'PO10', 'PO11', 'PSO3']);
    expect(t.find((x) => x.code === 'PO6')!.met).toBeNull();
  });
});

describe('rubric part chips', () => {
  it('add up to the row marks in both tiers', () => {
    for (const tier of ['I', 'II'] as const) {
      for (const r of REGISTER.filter((x) => inTier(x, tier))) {
        const parts = rubricParts(r, tier);
        if (parts.length) expect(parts.reduce((a, b) => a + b.marks, 0), `${tier} ${rowId(r)}`).toBeCloseTo(marksOf(r, tier), 3);
      }
    }
  });
  it('1.2.3 is A 7 and B 3, not B 20', () => {
    const r = REGISTER.find((x) => x.ref2 === '1.2.3')!;
    expect(rubricParts(r, 'II').map((p) => `${p.key}${p.marks}`)).toEqual(['A7', 'B3']);
  });
  it('8.4 reads the bracketed marks and 6.2.5 keeps its amount band', () => {
    expect(rubricParts(REGISTER.find((x) => x.ref2 === '8.4')!, 'II').map((p) => `${p.key}${p.marks}`)).toEqual(['A5', 'B5', 'C5']);
    expect(rubricParts(REGISTER.find((x) => x.ref2 === '6.2.5')!, 'II').map((p) => `${p.key}${p.marks}`)).toEqual(['A6', 'B4']);
  });
});
