import { useState } from 'react';
import { CalculatorCard } from '../components/blocks';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Callout, Card, Chip, NumInput, Select, TextInput, cn, fmt, td, tdNum, th, ScrollTable } from '../components/ui';
import { attrAt, isActive, rosterCounts, yearHeader, yearLabel } from '../lib/model';
import { fdpScore, popCap, round } from '../lib/nba';
import { REGISTER_BY_ID, clauseOf } from '../lib/register';
import { useBaseline, useModel, useStore } from '../store';
import type { Degree, Dept, Desig, Faculty as Fac } from '../types';

const PAN_MASK = '●●●●●●●●●●';
const DEGREES: Degree[] = ['PhD', 'M.Tech'];
const DESIGS: Desig[] = ['Professor', 'Associate Professor', 'Assistant Professor'];

function useRows() {
  const m = useModel();
  const base = useBaseline();
  const tier = useStore((s) => s.tier);
  const R = (id: string) => m.rows.find((r) => r.id === id)!;
  const B = (id: string) => base.rows.find((r) => r.id === id)!.marks;
  const clause = (id: string) => clauseOf(REGISTER_BY_ID[id], tier);
  return { m, base, R, B, clause, tier, c: m.core };
}

function Roster() {
  const { m, c } = useRows();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const [dept, setDept] = useState<'All' | Dept>('All');
  const [k, setK] = useState(0);
  const [nd, setNd] = useState<{ deg: Degree; desig: Desig; dept: Dept; nature: 'Regular' | 'Contract' }>({ deg: 'PhD', desig: 'Assistant Professor', dept: 'CSE', nature: 'Regular' });
  const canEditRow = k === 0;
  const list = data.roster.filter((f) => isActive(f, k) && (dept === 'All' || f.dept === dept));

  const patch = (id: string, fn: (f: Fac) => void) => mutate((d) => { const f = d.roster.find((x) => x.id === id); if (f) fn(f); });
  const add = () => mutate((d) => {
    const n = d.roster.length + 1;
    const a = { deg: nd.deg, desig: nd.desig };
    d.roster.push({ id: `F-${String(n).padStart(3, '0')}`, dept: nd.dept, nature: nd.nature, fullTime: true, joinK: 0, attrs: [a, a, a], counts: nd.nature === 'Regular', countReason: nd.nature === 'Regular' ? 'Teaching load, full-time' : 'Contract: needs two consecutive semesters', firstYearOnly: false });
  });

  return (
    <>
      <ScreenIntro id="S7.1" goal="The single source of faculty truth (Table 5A). One roster feeds SFR, FQI, cadre, the PhD gate and the DCS." />
      <Card title="What this roster currently produces">
        <ScrollTable className="w-full">
          <thead><tr><th className={th}>Academic year</th>{['Faculty F', 'PhD (X)', 'M.Tech (Y)', 'Prof', 'Assoc', 'Asst', 'SFR'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}</tr></thead>
          <tbody>
            {c.years.map((y) => (
              <tr key={y.k}><td className={td}>{yearHeader(cayStart, y.k)}</td><td className={tdNum}>{y.F}</td><td className={tdNum}>{y.phd}</td><td className={tdNum}>{y.mtech}</td><td className={tdNum}>{y.prof}</td><td className={tdNum}>{y.assoc}</td><td className={tdNum}>{y.asst}</td><td className={cn(tdNum, 'font-semibold')}>{fmt(y.sfr)}</td></tr>
            ))}
          </tbody>
        </ScrollTable>
        <Note>PhD share for the gate (M2): {fmt(m.core.phd.share)}%. Editing any row below changes these numbers, the dashboard and the DCS preview in the same render.</Note>
      </Card>

      <Card title="Add faculty (joins in CAY)">
        <div className="flex flex-wrap items-end gap-3 text-sm">
          <label className="text-xs font-semibold text-slate-600">Degree<br /><Select ariaLabel="New faculty degree" value={nd.deg} onChange={(v) => setNd({ ...nd, deg: v })} options={DEGREES.map((v) => ({ value: v, label: v }))} /></label>
          <label className="text-xs font-semibold text-slate-600">Designation<br /><Select ariaLabel="New faculty designation" value={nd.desig} onChange={(v) => setNd({ ...nd, desig: v })} options={DESIGS.map((v) => ({ value: v, label: v }))} /></label>
          <label className="text-xs font-semibold text-slate-600">Department<br /><Select ariaLabel="New faculty department" value={nd.dept} onChange={(v) => setNd({ ...nd, dept: v })} options={[{ value: 'CSE' as Dept, label: 'CSE' }, { value: 'IT' as Dept, label: 'IT (allied)' }]} /></label>
          <label className="text-xs font-semibold text-slate-600">Nature<br /><Select ariaLabel="New faculty nature" value={nd.nature} onChange={(v) => setNd({ ...nd, nature: v })} options={[{ value: 'Regular' as const, label: 'Regular' }, { value: 'Contract' as const, label: 'Contract' }]} /></label>
          <Btn onClick={add}>Add to roster</Btn>
        </div>
      </Card>

      <Card
        title={`Roster, ${yearHeader(cayStart, k)}: ${list.length} faculty`}
        right={
          <div className="flex items-center gap-2 text-xs">
            <Select ariaLabel="Roster year" value={k} onChange={setK} options={[0, 1, 2].map((i) => ({ value: i, label: yearHeader(cayStart, i) }))} />
            <Select ariaLabel="Department filter" value={dept} onChange={setDept} options={[{ value: 'All' as const, label: 'Department + allied' }, { value: 'CSE' as const, label: 'CSE' }, { value: 'IT' as const, label: 'IT (allied)' }]} />
          </div>
        }
        pad={false}
      >
        {!canEditRow && <p className="border-b border-slate-100 bg-amber-50 px-4 py-1.5 text-xs text-amber-900">Earlier years are read-only; switch to CAY to edit.</p>}
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full min-w-[1100px]">
            <thead className="sticky top-0"><tr>{['ID (pseudonym)', 'Dept', 'Degree', 'Designation', 'Nature', 'Full-time', 'Joined', 'Tenure (yrs)', 'Counts for SFR', 'Reason', 'First-year only', 'PAN', ''].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {list.map((f) => {
                const a = attrAt(f, k);
                return (
                  <tr key={f.id}>
                    <td className={cn(td, 'font-semibold')}>{f.id}</td>
                    <td className={td}>{f.dept}</td>
                    <td className={td}>{canEditRow ? <Select ariaLabel={`Degree ${f.id}`} value={a.deg} onChange={(v) => patch(f.id, (x) => { x.attrs[0] = { ...x.attrs[0], deg: v }; })} options={DEGREES.map((v) => ({ value: v, label: v }))} /> : a.deg}</td>
                    <td className={td}>{canEditRow ? <Select ariaLabel={`Designation ${f.id}`} value={a.desig} onChange={(v) => patch(f.id, (x) => { x.attrs[0] = { ...x.attrs[0], desig: v }; })} options={DESIGS.map((v) => ({ value: v, label: v }))} /> : a.desig}</td>
                    <td className={td}>{canEditRow ? <Select ariaLabel={`Nature ${f.id}`} value={f.nature} onChange={(v) => patch(f.id, (x) => { x.nature = v; })} options={[{ value: 'Regular' as const, label: 'Regular' }, { value: 'Contract' as const, label: 'Contract' }]} /> : f.nature}</td>
                    <td className={td}><input type="checkbox" aria-label={`Full-time ${f.id}`} disabled={!canEditRow} checked={f.fullTime} onChange={(e) => patch(f.id, (x) => { x.fullTime = e.target.checked; })} className="h-4 w-4 accent-[#2b5280]" /></td>
                    <td className={cn(td, 'whitespace-nowrap')}>{yearLabel(cayStart, f.joinK)}</td>
                    <td className={tdNum}>{f.joinK}</td>
                    <td className={td}><input type="checkbox" aria-label={`Counts for SFR ${f.id}`} disabled={!canEditRow} checked={f.counts} onChange={(e) => patch(f.id, (x) => { x.counts = e.target.checked; })} className="h-4 w-4 accent-[#2b5280]" /></td>
                    <td className={cn(td, 'max-w-[170px] text-xs text-slate-600')}>{f.countReason}</td>
                    <td className={td}><input type="checkbox" aria-label={`First-year only ${f.id}`} disabled={!canEditRow} checked={f.firstYearOnly} onChange={(e) => patch(f.id, (x) => { x.firstYearOnly = e.target.checked; })} className="h-4 w-4 accent-[#2b5280]" /></td>
                    <td className={cn(td, 'font-mono text-xs text-slate-500')} title="PAN is never displayed">{PAN_MASK}</td>
                    <td className={td}>{canEditRow && <Btn size="sm" variant="danger" onClick={() => mutate((d) => { d.roster = d.roster.filter((x) => x.id !== f.id); })}>Remove</Btn>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Note>Counting rules: contract faculty count only if they taught two consecutive semesters full-time with AICTE-prescribed qualifications; visiting/hourly faculty are excluded; the Director, Principal or Dean with teaching load counts. Names are pseudonyms and PAN is fully masked.</Note>
    </>
  );
}

function Sfr() {
  const { c, R, B, clause } = useRows();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const r = R('5.1/5.1');
  const cap = popCap(c.years[0].rf);
  return (
    <>
      <ScreenIntro id="S7.2" goal="Student-faculty ratio, 30 marks." />
      <CalculatorCard
        clause={clause('5.1/5.1')} title="Student-Faculty Ratio (SFR)" max={r.max} marks={r.marks} baseline={B('5.1/5.1')}
        result={<>average SFR = <strong>{fmt(c.sfrAvg.average)}</strong> : 1 → <strong>{fmt(r.marks, 0)}</strong> of {r.max} marks</>}
        formula="SFR = S / TF, TF = F + PoP − FF. S = students of years 2 to 4 (lateral entry capped at 10% of intake; supernumerary excluded). <15 = 30; <17 = 27; <19 = 24; <21 = 21; <23 = 18; <25 = 15; above 25 = 0."
        steps={c.years.map((y) => `${yearHeader(cayStart, y.k)}: S ${y.s} / (F ${y.F} + PoP ${y.pop} − FF ${y.FF}) = ${fmt(y.sfr)}`).concat([`Average = ${fmt(c.sfrAvg.average)}`])}
      >
        <ScrollTable className="w-full min-w-[900px]">
          <thead><tr><th className={th}>Academic year</th>{['CSE yr 2', 'CSE yr 3', 'CSE yr 4', 'IT yr 2', 'IT yr 3', 'IT yr 4'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}{['S', 'F', 'PoP', 'FF', 'TF', 'SFR'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}</tr></thead>
          <tbody>
            {c.years.map((y) => (
              <tr key={y.k}>
                <td className={cn(td, 'whitespace-nowrap')}>{yearHeader(cayStart, y.k)}</td>
                {(['cse', 'it'] as const).flatMap((p) => [0, 1, 2].map((i) => (
                  <td key={p + i} className={tdNum}><NumInput ariaLabel={`${p.toUpperCase()} year ${i + 2} ${yearHeader(cayStart, y.k)}`} value={data.students[y.k][p][i]} min={0} onChange={(n) => mutate((d) => { d.students[y.k][p][i] = n; })} className="!w-14" /></td>
                )))}
                <td className={cn(tdNum, 'font-semibold')}>{y.s}</td><td className={tdNum}>{y.F}</td><td className={tdNum}>{y.pop}</td><td className={tdNum}>{y.FF}</td>
                <td className={tdNum}>{y.F + y.pop - y.FF}</td><td className={cn(tdNum, 'font-semibold')}>{fmt(y.sfr)}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      </CalculatorCard>
      <Note>F, PoP and FF are derived from the roster (S7.1) and the visiting register (S7.4). Exclusions: MCA, BCA, diploma and non-engineering programs are left out of both students and faculty. PoP cap at CAY: {fmt(cap.max, 1)} (20% of RF).</Note>
    </>
  );
}

function Quality() {
  const { c, R, B, clause } = useRows();
  const cayStart = useStore((s) => s.cayStart);
  const q = R('5.2/5.2'); const cd = R('5.3/5.3'); const rt = R('5.5/5.5');
  return (
    <>
      <ScreenIntro id="S7.3" goal="Faculty qualification, cadre and retention: 60 marks." />
      <CalculatorCard
        clause={clause('5.2/5.2')} title="Faculty qualification (FQI)" max={q.max} marks={q.marks} baseline={B('5.2/5.2')}
        result={<>average FQI = <strong>{fmt(c.fqiAvg.average)}</strong> (cap 25)</>}
        formula="FQI = 2.5 × (10X + 4Y) / RF; X = PhD, Y = M.Tech/ME, RF = S / 20; 3-year average, capped at 25."
        steps={c.years.map((y) => `${yearHeader(cayStart, y.k)}: 2.5 × (10×${y.phd} + 4×${y.mtech}) / ${fmt(y.rf)} = ${fmt(y.fqi)}`)}
      >
        <ScrollTable className="w-full min-w-[480px]"><thead><tr><th className={th}>Academic year</th>{['X PhD', 'Y M.Tech', 'RF', 'FQI'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}</tr></thead>
          <tbody>{c.years.map((y) => <tr key={y.k}><td className={td}>{yearHeader(cayStart, y.k)}</td><td className={tdNum}>{y.phd}</td><td className={tdNum}>{y.mtech}</td><td className={tdNum}>{fmt(y.rf)}</td><td className={cn(tdNum, 'font-semibold')}>{fmt(y.fqi)}</td></tr>)}</tbody></ScrollTable>
      </CalculatorCard>

      <CalculatorCard
        clause={clause('5.3/5.3')} title="Faculty cadre proportion" max={cd.max} marks={cd.marks} baseline={B('5.3/5.3')}
        formula="RF1:RF2:RF3 = 1:2:6 of RF. Marks = (AF1/RF1 + 0.6 × AF2/RF2 + 0.4 × AF3/RF3) × 12.5, capped at 25 (AF = 3-year average)."
        steps={[`RF = ${fmt(c.rfAvg)} → RF1 ${fmt(c.cadre.req.rf1)}, RF2 ${fmt(c.cadre.req.rf2)}, RF3 ${fmt(c.cadre.req.rf3)}`, `AF1 ${fmt(c.cadre.af.af1)}, AF2 ${fmt(c.cadre.af.af2)}, AF3 ${fmt(c.cadre.af.af3)}`, `Marks = ${fmt(cd.marks)}`]}
      >
        <ScrollTable className="w-full min-w-[480px]"><thead><tr><th className={th}>Cadre</th><th className={cn(th, 'text-right')}>Required</th><th className={cn(th, 'text-right')}>Available (avg)</th></tr></thead>
          <tbody>
            {[['Professors', c.cadre.req.rf1, c.cadre.af.af1], ['Associate Professors', c.cadre.req.rf2, c.cadre.af.af2], ['Assistant Professors', c.cadre.req.rf3, c.cadre.af.af3]].map(([n, a, b]) => (
              <tr key={n as string}><td className={td}>{n}</td><td className={tdNum}>{fmt(a as number)}</td><td className={tdNum}>{fmt(b as number)}</td></tr>
            ))}
          </tbody></ScrollTable>
      </CalculatorCard>

      <CalculatorCard
        clause={clause('5.5/5.5')} title="Faculty retention (department)" max={rt.max} marks={rt.marks} baseline={B('5.5/5.5')}
        result={<>{c.ret.deptFaculty} department faculty, RF = {c.ret.deptStudents} / 20 = {fmt(c.ret.rf)}</>}
        formula="FR = ((0A + 1B + 2C + 3D + 4E) / RF) × 2.5, capped at 10. A to E = years at the institute: <1, 1-2, 2-3, 3-4, >4."
        steps={[`Σ = 1×${c.ret.buckets.B} + 2×${c.ret.buckets.C} + 3×${c.ret.buckets.D} + 4×${c.ret.buckets.E}`, `FR = Σ / ${fmt(c.ret.rf)} × 2.5 = ${fmt(rt.marks)}`]}
      >
        <ScrollTable className="w-full min-w-[420px]"><thead><tr>{['A <1', 'B 1-2', 'C 2-3', 'D 3-4', 'E >4'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}</tr></thead>
          <tbody><tr>{(['A', 'B', 'C', 'D', 'E'] as const).map((b) => <td key={b} className={cn(tdNum, 'font-semibold')}>{c.ret.buckets[b]}</td>)}</tr></tbody></ScrollTable>
      </CalculatorCard>
    </>
  );
}

function Visiting() {
  const { c, R, B, clause } = useRows();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const r = R('5.4/5.4');
  return (
    <>
      <ScreenIntro id="S7.4" goal="Visiting, adjunct and Professor of Practice: 10 marks." />
      <CalculatorCard
        clause={clause('5.4/5.4')} title="Visiting / adjunct faculty / Professor of Practice" max={r.max} marks={r.marks} baseline={B('5.4/5.4')}
        result={<>{c.vis.qualifying} qualifying year(s) × 3 + provision {c.vis.provisionMarks} = <strong>{fmt(r.marks, 0)}</strong></>}
        formula="1 mark for provision + 3 marks for each year with at least 50 cumulative hours (maximum 9). Professor of Practice cap: 20% of required faculty, 5% reserved for women."
        note={<label className="flex items-center gap-2 text-sm text-slate-800"><input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={data.visitingProvision} onChange={(e) => mutate((d) => { d.visitingProvision = e.target.checked; })} /> Provision for visiting / adjunct faculty exists in institute policy (1 mark). Sample: policy document pending, so not claimed.</label>}
      >
        <ScrollTable className="w-full min-w-[760px]">
          <thead><tr><th className={th}>ID</th><th className={th}>Type</th><th className={th}>Designation</th><th className={th}>Organisation</th><th className={th}>Courses</th>{[0, 1, 2].map((k) => <th key={k} className={cn(th, 'text-right')}>Hours {yearHeader(cayStart, k)}</th>)}<th className={th} /></tr></thead>
          <tbody>
            {data.visiting.map((v, i) => (
              <tr key={v.id}>
                <td className={td}>{v.id}</td>
                <td className={td}><Select ariaLabel={`Type ${v.id}`} value={v.type} onChange={(t) => mutate((d) => { d.visiting[i].type = t; })} options={[{ value: 'Adjunct' as const, label: 'Adjunct' }, { value: 'Visiting' as const, label: 'Visiting' }, { value: 'PoP' as const, label: 'Prof. of Practice' }]} /></td>
                <td className={td}>{v.designation}</td><td className={td}>{v.org}</td><td className={td}>{v.courses}</td>
                {[0, 1, 2].map((k) => <td key={k} className={tdNum}><NumInput ariaLabel={`Hours ${v.id} ${yearHeader(cayStart, k)}`} value={v.hours[k]} min={0} onChange={(n) => mutate((d) => { d.visiting[i].hours[k] = n; })} className="!w-16" /></td>)}
                <td className={td}><Btn size="sm" variant="danger" onClick={() => mutate((d) => { d.visiting.splice(i, 1); })}>Remove</Btn></td>
              </tr>
            ))}
            <tr className="bg-navy-50 font-semibold"><td className={td} colSpan={5}>Cumulative hours per year</td>{c.vis.hours.map((h, k) => <td key={k} className={cn(tdNum, h >= 50 ? 'text-emerald-800' : 'text-red-800')}>{h} {h >= 50 ? '✓' : '(<50)'}</td>)}<td className={td} /></tr>
          </tbody>
        </ScrollTable>
        <div className="mt-2"><Btn size="sm" variant="outline" onClick={() => mutate((d) => { d.visiting.push({ id: `V-${String(d.visiting.length + 1).padStart(2, '0')}`, designation: 'Visiting Faculty', org: 'Organisation (fictional)', courses: 'Course', type: 'Visiting', hours: [10, 10, 10] }); })}>Add row</Btn></div>
      </CalculatorCard>
    </>
  );
}

function PercentCard({ id, title, field, formulaNote }: { id: string; title: string; field: 'moocCertified' | 'innovationMentors' | 'industryExposure'; formulaNote: string }) {
  const { c, R, B, clause } = useRows();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const r = R(id);
  const res = field === 'moocCertified' ? c.mooc : field === 'innovationMentors' ? c.innov : c.industry;
  return (
    <CalculatorCard
      clause={clause(id)} title={title} max={r.max} marks={r.marks} baseline={B(id)}
      result={<>average {fmt(res.average, 1)}% of faculty → <strong>{fmt(r.marks)}</strong> of {r.max}</>}
      formula={`${formulaNote} Bands: >30% = 7 to 10; 20-30% = 4 to 6; <20% = 0 to 3. The prototype interpolates inside a band (evaluator discretion in the real guideline).`}
    >
      <ScrollTable className="w-full min-w-[460px]"><thead><tr><th className={th}>Academic year</th><th className={cn(th, 'text-right')}>Faculty (count)</th><th className={cn(th, 'text-right')}>Headcount</th><th className={cn(th, 'text-right')}>%</th></tr></thead>
        <tbody>{[1, 2, 3].map((k) => (
          <tr key={k}><td className={td}>{yearHeader(cayStart, k)}</td>
            <td className={tdNum}><NumInput ariaLabel={`${title} ${yearHeader(cayStart, k)}`} value={data.contrib[field][k - 1]} min={0} onChange={(n) => mutate((d) => { d.contrib[field][k - 1] = n; })} /></td>
            <td className={tdNum}>{c.headcounts[k - 1]}</td><td className={cn(tdNum, 'font-semibold')}>{fmt(res.pcts[k - 1], 1)}</td></tr>
        ))}</tbody></ScrollTable>
    </CalculatorCard>
  );
}

function Development() {
  const { c, R, B, clause, tier } = useRows();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const roster = data.roster.filter((f) => isActive(f, 0));
  const rp = R('6.1.2.1/6.1.2.1'); const pa = R('6.1.2.2/6.1.2.2'); const og = R('6.1.4/6.1.5');
  return (
    <>
      <ScreenIntro id="S7.5" goal={`Professional development registers (6.1), ${tier === 'II' ? '60 marks in Tier II' : 'Tier I weights'}.`} />
      {tier === 'I' && <Callout tone="info">Tier I adds 6.1.3 development of SWAYAM MOOCs (7 marks, self-scored) and uses different weights; calculator marks are scaled from the Tier II basis (assumption).</Callout>}

      <CalculatorCard
        clause={clause('6.1.2.1/6.1.2.1')} title="Faculty as resource persons (STTP/FDP)" max={rp.max} marks={rp.marks} baseline={B('6.1.2.1/6.1.2.1')}
        result={<>average {fmt(c.res.average)} faculty per year → <strong>{fmt(rp.marks, 0)}</strong></>}
        formula="Average faculty acting as resource persons: >3 = 5; >2 and <3 = 2."
      >
        <ScrollTable className="w-full min-w-[420px]"><thead><tr><th className={th}>Academic year</th><th className={cn(th, 'text-right')}>Faculty as resource persons</th></tr></thead>
          <tbody>{[1, 2, 3].map((k) => <tr key={k}><td className={td}>{yearHeader(cayStart, k)}</td><td className={tdNum}><NumInput ariaLabel={`Resource persons ${yearHeader(cayStart, k)}`} value={data.contrib.resourcePersons[k - 1]} min={0} onChange={(n) => mutate((d) => { d.contrib.resourcePersons[k - 1] = n; })} /></td></tr>)}</tbody></ScrollTable>
      </CalculatorCard>

      <CalculatorCard
        clause={clause('6.1.2.2/6.1.2.2')} title="Faculty participation in STTP/FDP" max={pa.max} marks={pa.marks} baseline={B('6.1.2.2/6.1.2.2')}
        result={<>average AP = <strong>{fmt(c.fdpPart.average)}</strong> (cap 10)</>}
        formula="AP = 2 × (sum of participation scores) / (0.5 × RF); 2 to 5 days = 3, over 5 days = 5, max 5 per faculty per year; 3-year average from CAYm1, cap 10."
        steps={c.fdpYears.map((y, i) => `${yearHeader(cayStart, i + 1)}: 2 × ${y.sumScores} / (0.5 × ${fmt(y.rf)}) = ${fmt(c.fdpPart.ap[i])}`)}
        note="CAYm3 uses the CAYm2 student base for RF (no CAYm3 student table in this sample)."
      >
        <div className="max-h-64 overflow-auto">
          <table className="w-full min-w-[640px]">
            <thead className="sticky top-0"><tr><th className={th}>Faculty</th><th className={th}>Programme</th><th className={cn(th, 'text-right')}>Days</th><th className={cn(th, 'text-right')}>Score</th><th className={th}>Year</th><th className={th} /></tr></thead>
            <tbody>
              {data.fdp.map((e, i) => (
                <tr key={e.id}>
                  <td className={td}><Select ariaLabel={`Faculty ${e.id}`} value={e.facultyId} onChange={(v) => mutate((d) => { d.fdp[i].facultyId = v; })} options={roster.map((f) => ({ value: f.id, label: f.id }))} /></td>
                  <td className={td}><TextInput ariaLabel={`Programme ${e.id}`} value={e.programme} onChange={(v) => mutate((d) => { d.fdp[i].programme = v; })} /></td>
                  <td className={tdNum}><NumInput ariaLabel={`Days ${e.id}`} value={e.days} min={0} onChange={(n) => mutate((d) => { d.fdp[i].days = n; })} className="!w-14" /></td>
                  <td className={tdNum}>{fdpScore(e.days)}</td>
                  <td className={td}><Select ariaLabel={`Year ${e.id}`} value={e.yearK} onChange={(v) => mutate((d) => { d.fdp[i].yearK = v; })} options={([1, 2, 3] as const).map((k) => ({ value: k, label: yearHeader(cayStart, k) }))} /></td>
                  <td className={td}><Btn size="sm" variant="danger" onClick={() => mutate((d) => { d.fdp.splice(i, 1); })}>Remove</Btn></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2"><Btn size="sm" variant="outline" onClick={() => mutate((d) => { d.fdp.push({ id: `FDP-new-${d.fdp.length + 1}`, facultyId: roster[0].id, programme: 'New programme (sample)', days: 5, yearK: 1 }); })}>Add row</Btn></div>
        <ScrollTable className="mt-3 w-full min-w-[420px]"><thead><tr><th className={th}>Academic year</th><th className={cn(th, 'text-right')}>Sum of scores</th><th className={cn(th, 'text-right')}>RF</th><th className={cn(th, 'text-right')}>AP</th></tr></thead>
          <tbody>{c.fdpYears.map((y, i) => <tr key={i}><td className={td}>{yearHeader(cayStart, i + 1)}</td><td className={tdNum}>{y.sumScores}</td><td className={tdNum}>{fmt(y.rf)}</td><td className={cn(tdNum, 'font-semibold')}>{fmt(c.fdpPart.ap[i])}</td></tr>)}</tbody></ScrollTable>
      </CalculatorCard>

      <PercentCard id="6.1.3/6.1.4" title="Faculty MOOC certification (SWAYAM / NPTEL)" field="moocCertified" formulaNote="% of faculty certified, 3-year average." />

      <CalculatorCard
        clause={clause('6.1.4/6.1.5')} title="FDP / STTP organised by the department" max={og.max} marks={og.marks} baseline={B('6.1.4/6.1.5')}
        formula="Minimum 5 days; 2 points per programme, maximum 4 per year, total 10."
        result={<>per-year points {c.org.perYear.join(' + ')} = <strong>{fmt(og.marks, 0)}</strong></>}
      >
        <ScrollTable className="w-full min-w-[420px]"><thead><tr><th className={th}>Academic year</th><th className={cn(th, 'text-right')}>Programmes of 5+ days</th></tr></thead>
          <tbody>{[1, 2, 3].map((k) => <tr key={k}><td className={td}>{yearHeader(cayStart, k)}</td><td className={tdNum}><NumInput ariaLabel={`FDP organised ${yearHeader(cayStart, k)}`} value={data.contrib.fdpOrganised[k - 1]} min={0} onChange={(n) => mutate((d) => { d.contrib.fdpOrganised[k - 1] = n; })} /></td></tr>)}</tbody></ScrollTable>
      </CalculatorCard>

      <PercentCard id="6.1.5/6.1.6" title="Faculty support in student innovation projects" field="innovationMentors" formulaNote="% of faculty mentoring hackathons, codeathons and similar." />
      <PercentCard id="6.1.6/6.1.7" title="Faculty internship / training / industry collaboration" field="industryExposure" formulaNote="% of faculty with industry exposure." />
      <Note>Memberships (6.1.1, 5 marks) are self-scored from membership proofs; see the drill-down on the dashboard.</Note>
    </>
  );
}

function Research() {
  const { c, R, B, clause, tier } = useRows();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const sp = R('6.2.3/6.2.4'); const cs = R('6.2.4/6.2.5'); const sd = R('6.2.5/6.2.6');
  const pub = R('6.2.1/6.2.1');
  const amount = (label: string, key: 'sponsoredLakh' | 'consultancyLakh') => (
    <ScrollTable className="w-full min-w-[420px]"><thead><tr><th className={th}>Cumulative {yearLabel(cayStart, 1)} to {yearLabel(cayStart, 3)}</th><th className={cn(th, 'text-right')}>Amount (lakh)</th></tr></thead>
      <tbody><tr><td className={td}>{label}</td><td className={tdNum}><NumInput ariaLabel={label} value={data.contrib[key]} min={0} step={0.1} onChange={(n) => mutate((d) => { d.contrib[key] = n; })} /></td></tr></tbody></ScrollTable>
  );
  return (
    <>
      <ScreenIntro id="S7.6" goal="Research and development registers (6.2), 60 marks." />
      <Card title={<span className="flex items-center gap-2"><Chip tone="sky">{clause('6.2.1/6.2.1')}</Chip>Academic research (publications)</span>} right={<span className="font-bold text-navy">{fmt(pub.marks, 1)} / {pub.max}</span>}>
        <ScrollTable className="w-full min-w-[520px]"><thead><tr><th className={th}>Academic year</th>{['Journal', 'Conference', 'Books / chapters'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}</tr></thead>
          <tbody>{[1, 2, 3].map((k) => (
            <tr key={k}><td className={td}>{yearHeader(cayStart, k)}</td>
              {(['j', 'c', 'b'] as const).map((f) => <td key={f} className={tdNum}><NumInput ariaLabel={`Publications ${f} ${yearHeader(cayStart, k)}`} value={data.contrib.publications[k - 1][f]} min={0} onChange={(n) => mutate((d) => { d.contrib.publications[k - 1][f] = n; })} /></td>)}</tr>
          ))}</tbody></ScrollTable>
        <Note>Marks are self-scored against the number and quality rubric ({pub.row.basis.replace('T-II: ', '')}); counts are recorded here and go to the DCS.</Note>
      </Card>

      <Card title="Development activities and, in Tier I, PhD students">
        <div className="grid gap-3 text-sm sm:grid-cols-3">
          <label>Patents granted <NumInput ariaLabel="Patents granted" value={data.contrib.patents.granted} min={0} onChange={(n) => mutate((d) => { d.contrib.patents.granted = n; })} /></label>
          <label>Patents published <NumInput ariaLabel="Patents published" value={data.contrib.patents.published} min={0} onChange={(n) => mutate((d) => { d.contrib.patents.published = n; })} /></label>
          <label>Working models / prototypes <NumInput ariaLabel="Working models" value={data.contrib.patents.models} min={0} onChange={(n) => mutate((d) => { d.contrib.patents.models = n; })} /></label>
        </div>
        {tier === 'I' && <p className="mt-2 text-xs text-slate-600">Tier I also scores 6.2.2 Ph.D. student details (5 marks, self-scored).</p>}
      </Card>

      <CalculatorCard clause={clause('6.2.3/6.2.4')} title="Sponsored research projects" max={sp.max} marks={sp.marks} baseline={B('6.2.3/6.2.4')}
        formula="Cumulative CAYm1 to CAYm3 (lakh): >15 = 15; >12 = 12; >9 = 9; >6 = 6; >3 = 3; >1 = 1; <1 = 0." result={<>{fmt(c.sponsored.lakh, 1)} lakh → <strong>{fmt(sp.marks)}</strong> marks</>}>
        {amount('Sponsored research (lakh)', 'sponsoredLakh')}
      </CalculatorCard>
      <CalculatorCard clause={clause('6.2.4/6.2.5')} title="Consultancy work" max={cs.max} marks={cs.marks} baseline={B('6.2.4/6.2.5')}
        formula="Same amount bands as sponsored research." result={<>{fmt(c.consult.lakh, 1)} lakh → <strong>{fmt(cs.marks)}</strong> marks</>}>
        {amount('Consultancy (lakh)', 'consultancyLakh')}
      </CalculatorCard>
      <CalculatorCard clause={clause('6.2.5/6.2.6')} title="Institution seed money / internal research grants" max={sd.max} marks={sd.marks} baseline={B('6.2.5/6.2.6')}
        formula="Tier II: A amount 6 (>6L = 6; >4L = 4; >2L = 2; <1L = 0; 1-2L assumed 1) + B utilisation up to 4. Tier I weight is half (scaled)."
        result={<>A = {c.seed.a}, B = {c.seed.b} → Tier II basis {c.seed.marks}</>}>
        <ScrollTable className="w-full min-w-[420px]"><thead><tr><th className={th}>Item</th><th className={cn(th, 'text-right')}>Value</th></tr></thead>
          <tbody>
            <tr><td className={td}>Seed money amount (lakh)</td><td className={tdNum}><NumInput ariaLabel="Seed money lakh" value={data.contrib.seedLakh} min={0} step={0.1} onChange={(n) => mutate((d) => { d.contrib.seedLakh = n; })} /></td></tr>
            <tr><td className={td}>Utilisation marks (0 to 4)</td><td className={tdNum}><NumInput ariaLabel="Seed utilisation marks" value={data.contrib.seedUtilisation} min={0} max={4} onChange={(n) => mutate((d) => { d.contrib.seedUtilisation = n; })} /></td></tr>
          </tbody></ScrollTable>
      </CalculatorCard>
      <p className="text-xs text-slate-500">Rounded sample total for this screen: {round(sp.marks + cs.marks + sd.marks, 2)} marks from calculators.</p>
    </>
  );
}

export default function FacultyPage() {
  return (
    <ModulePage
      id="M7"
      screens={[
        { id: 'S7.1', label: 'Faculty roster', render: () => <Roster /> },
        { id: 'S7.2', label: 'SFR calculator', render: () => <Sfr /> },
        { id: 'S7.3', label: 'Qualification, cadre, retention', render: () => <Quality /> },
        { id: 'S7.4', label: 'Visiting faculty', render: () => <Visiting /> },
        { id: 'S7.5', label: 'Development (6.1)', render: () => <Development /> },
        { id: 'S7.6', label: 'Research (6.2)', render: () => <Research /> },
      ]}
    />
  );
}
void rosterCounts;
