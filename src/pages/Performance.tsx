import { CalculatorCard } from '../components/blocks';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Callout, Card, Chip, NumInput, SourceBadge, cn, fmt, td, tdNum, th, ScrollTable } from '../components/ui';
import { batchNames, yearHeader } from '../lib/model';
import { round } from '../lib/nba';
import { useBaseline, useModel, useStore } from '../store';
import type { AdmissionYear } from '../types';

const ADM_FIELDS: { key: keyof AdmissionYear; label: string; help: string }[] = [
  { key: 'n', label: 'N', help: 'Sanctioned intake' },
  { key: 'n1', label: 'N1', help: 'Admitted in first year (net of migration)' },
  { key: 'n2', label: 'N2', help: 'Lateral entry' },
  { key: 'n3', label: 'N3', help: 'Separate division' },
  { key: 'n4', label: 'N4', help: 'Supernumerary' },
  { key: 'n5', label: 'N5', help: 'Multiple entry' },
  { key: 'n6', label: 'N6', help: 'Multiple exit' },
];

function Admissions() {
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  return (
    <>
      <ScreenIntro id="S6.1" goal="N and N1 to N6 for CAY to CAYm6 (Tables 4A, 4B)." />
      <Card title="Table 4A / 4B: admissions" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr>
                <th className={th}>Academic year</th>
                {ADM_FIELDS.map((f) => <th key={f.key} className={cn(th, 'text-right')} title={f.help}>{f.label}</th>)}
                <th className={cn(th, 'text-right')} title="N1 + N2 + N3 + N4">Total admitted</th>
              </tr>
            </thead>
            <tbody>
              {data.admissions.map((a, k) => (
                <tr key={k}>
                  <td className={cn(td, 'whitespace-nowrap')}>{yearHeader(cayStart, k)}</td>
                  {ADM_FIELDS.map((f) => (
                    <td key={f.key} className={tdNum}>
                      <NumInput ariaLabel={`${f.help}, ${yearHeader(cayStart, k)}`} value={a[f.key]} min={0} onChange={(n) => mutate((d) => { d.admissions[k][f.key] = n; })} className="!w-16" />
                    </td>
                  ))}
                  <td className={cn(tdNum, 'font-semibold')}>{a.n1 + a.n2 + a.n3 + a.n4}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card title="Column guide">
        <dl className="grid gap-x-6 gap-y-1 text-xs text-slate-700 sm:grid-cols-2 lg:grid-cols-4">
          {ADM_FIELDS.map((f) => <div key={f.key}><dt className="inline font-bold text-navy">{f.label}: </dt><dd className="inline">{f.help}</dd></div>)}
        </dl>
        <Note>Aggregate counts only. The sanctioned intake of the two oldest batches is recorded lower (118, 116) so the batch bases in 4.2 reproduce the sample pack; edit freely.</Note>
      </Card>
    </>
  );
}

function Enrolment() {
  const m = useModel();
  const base = useBaseline().core;
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const c = m.core;
  return (
    <>
      <ScreenIntro id="S6.2" goal="Enrolment ratio, 20 marks." />
      <CalculatorCard
        clause="4.1" title="Enrolment ratio" max={20} marks={c.er.marks} baseline={base.er.marks}
        result={<>average ER = <strong>{fmt(c.er.average)}%</strong> → <strong>{c.er.marks}</strong> of 20 marks</>}
        formula="ER = N1 / N × 100 for CAY, CAYm1, CAYm2; average; bands ≥90 = 20, ≥80 = 17, ≥70 = 14, ≥60 = 11, ≥50 = 8, ≥40 = 5, else 0."
        steps={[0, 1, 2].map((k) => `${yearHeader(cayStart, k)}: ${data.admissions[k].n1} / ${data.admissions[k].n} × 100 = ${fmt(c.er.ratios[k])}`).concat([`Average = ${fmt(c.er.average)}%`, `Band lookup → ${c.er.marks} marks`])}
      >
        <ScrollTable className="w-full min-w-[520px]">
          <thead><tr><th className={th}>Academic year</th><th className={cn(th, 'text-right')}>N1 admitted</th><th className={cn(th, 'text-right')}>N sanctioned</th><th className={cn(th, 'text-right')}>ER %</th></tr></thead>
          <tbody>
            {[0, 1, 2].map((k) => (
              <tr key={k}>
                <td className={td}>{yearHeader(cayStart, k)}</td>
                <td className={tdNum}><NumInput ariaLabel={`N1 ${yearHeader(cayStart, k)}`} value={data.admissions[k].n1} min={0} onChange={(n) => mutate((d) => { d.admissions[k].n1 = n; })} /></td>
                <td className={tdNum}><NumInput ariaLabel={`N ${yearHeader(cayStart, k)}`} value={data.admissions[k].n} min={1} onChange={(n) => mutate((d) => { d.admissions[k].n = n; })} /></td>
                <td className={cn(tdNum, 'font-semibold')}>{fmt(c.er.ratios[k])}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      </CalculatorCard>
    </>
  );
}

function Success() {
  const m = useModel();
  const base = useBaseline().core;
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const c = m.core;
  const anyFloor = c.sr.batches.some((b) => b.floorApplied);
  return (
    <>
      <ScreenIntro id="S6.3" goal="Success rate within the stipulated period, 15 marks (Table 4C)." />
      <CalculatorCard
        clause="4.2" title="Success rate" max={15} marks={c.sr.marks} baseline={base.sr.marks}
        result={<>average SR = <strong>{fmt(c.sr.average)}%</strong> → points = 1.5 × {fmt(c.sr.average)} / 10 = <strong>{fmt(c.sr.marks)}</strong> of 15</>}
        formula="SR = B / A × 100 per batch (LYG, LYGm1, LYGm2); points = 1.5 × average SR / 10. A = admitted + lateral entry + multiple entry − multiple exit, floored at N + N2."
        steps={c.sr.batches.map((b, i) => `${batchNames[i]}: A = max(${b.raw}, ${b.floor}) = ${b.base}; SR = ${b.b} / ${b.base} × 100 = ${fmt(c.sr.rates[i])}`)}
        note={anyFloor && <span>The floor rule is applied wherever raw A is below N + N2.</span>}
      >
        <ScrollTable className="w-full min-w-[820px]">
          <thead>
            <tr>
              <th className={th}>Batch</th><th className={th}>Admitted in</th>
              {['N1', 'N2', 'N5', 'N6', 'Raw A', 'N + N2', 'A used', 'B graduated in time', 'SR %'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {c.sr.batches.map((b, i) => {
              const a = data.admissions[4 + i];
              return (
                <tr key={i}>
                  <td className={cn(td, 'font-semibold')}>{batchNames[i]}</td>
                  <td className={cn(td, 'whitespace-nowrap')}>{yearHeader(cayStart, 4 + i)}</td>
                  <td className={tdNum}>{a.n1}</td><td className={tdNum}>{a.n2}</td><td className={tdNum}>{a.n5}</td><td className={tdNum}>{a.n6}</td>
                  <td className={tdNum}>{b.raw}</td><td className={tdNum}>{b.floor}</td>
                  <td className={cn(tdNum, 'font-semibold')}>{b.base} {b.floorApplied && <Chip tone="amber" className="ml-1" title="Raw A is below N + N2, so N + N2 is used">floor</Chip>}</td>
                  <td className={tdNum}><NumInput ariaLabel={`B graduated ${batchNames[i]}`} value={data.batchB[i]} min={0} onChange={(n) => mutate((d) => { d.batchB[i] = n; })} /></td>
                  <td className={cn(tdNum, 'font-semibold')}>{fmt(c.sr.rates[i])}</td>
                </tr>
              );
            })}
          </tbody>
        </ScrollTable>
      </CalculatorCard>
      {anyFloor && (
        <Callout tone="warn" title="Floor rule applied">
          Where a batch's raw base is below N + N2 the larger value is used, so under-filled batches are not rewarded. Admissions inputs are in S6.1 (batches admitted in {yearHeader(cayStart, 4)}, {yearHeader(cayStart, 5)}, {yearHeader(cayStart, 6)}).
        </Callout>
      )}
    </>
  );
}

function Api() {
  const m = useModel();
  const base = useBaseline().core;
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const c = m.core;
  const clauses = ['4.3', '4.4', '4.5'];
  const names = ['first year', 'second year', 'third year'];
  return (
    <>
      <ScreenIntro id="S6.4" goal="Academic performance index for years 1, 2 and 3: 3 × 10 marks." />
      {[0, 1, 2].map((sy) => (
        <CalculatorCard
          key={sy}
          clause={clauses[sy]} title={`Academic performance, ${names[sy]} (API)`} max={10} marks={c.apiYears[sy].marks} baseline={base.apiYears[sy].marks}
          result={<>average API = <strong>{fmt(c.apiYears[sy].average)}</strong> → <strong>{fmt(c.apiYears[sy].marks)}</strong> of 10 marks</>}
          formula="API = (mean GPA, or mean % / 10, of successful students) × (successful / appeared); average of CAYm1 to CAYm3."
          steps={[1, 2, 3].map((k) => { const i = data.api[sy][k - 1]; return `${yearHeader(cayStart, k)}: ${i.gpa} × (${i.successful} / ${i.appeared}) = ${fmt(c.apiYears[sy].values[k - 1])}`; })}
          note={sy === 0 && <span><strong>Note:</strong> marks are assumed equal to the average API on a 10-point scale; the guidelines do not print a separate marks formula. Verify against the SAR before formal use.</span>}
        >
          <ScrollTable className="w-full min-w-[560px]">
            <thead><tr><th className={th}>Academic year</th><th className={cn(th, 'text-right')}>Mean GPA (X)</th><th className={cn(th, 'text-right')}>Successful (Y)</th><th className={cn(th, 'text-right')}>Appeared (Z)</th><th className={cn(th, 'text-right')}>API</th></tr></thead>
            <tbody>
              {[1, 2, 3].map((k) => {
                const i = data.api[sy][k - 1];
                return (
                  <tr key={k}>
                    <td className={td}>{yearHeader(cayStart, k)}</td>
                    <td className={tdNum}><NumInput ariaLabel={`Mean GPA ${names[sy]} ${yearHeader(cayStart, k)}`} value={i.gpa} min={0} max={10} step={0.1} onChange={(n) => mutate((d) => { d.api[sy][k - 1].gpa = n; })} /></td>
                    <td className={tdNum}><NumInput ariaLabel={`Successful ${names[sy]} ${yearHeader(cayStart, k)}`} value={i.successful} min={0} onChange={(n) => mutate((d) => { d.api[sy][k - 1].successful = n; })} /></td>
                    <td className={tdNum}><NumInput ariaLabel={`Appeared ${names[sy]} ${yearHeader(cayStart, k)}`} value={i.appeared} min={1} onChange={(n) => mutate((d) => { d.api[sy][k - 1].appeared = n; })} /></td>
                    <td className={cn(tdNum, 'font-semibold')}>{fmt(c.apiYears[sy].values[k - 1])}</td>
                  </tr>
                );
              })}
            </tbody>
          </ScrollTable>
        </CalculatorCard>
      ))}
    </>
  );
}

function Placement() {
  const m = useModel();
  const base = useBaseline().core;
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const c = m.core;
  const anyFloor = c.pl.floorApplied.some(Boolean);
  return (
    <>
      <ScreenIntro id="S6.5" goal="Placement, higher studies and entrepreneurship: 30 marks." />
      <CalculatorCard
        clause="4.6" title="Placement, higher studies, entrepreneurship" max={30} marks={c.pl.marks} baseline={base.pl.marks}
        result={<>average P = <strong>{fmt(c.pl.average)}</strong> → points = 0.3 × {fmt(c.pl.average)} = <strong>{fmt(c.pl.marks)}</strong> of 30</>}
        formula="P = (X + Y + Z) / FS × 100 per graduating batch; points = 0.3 × average P. FS (final-year students) is floored at N + N2."
        steps={c.pl.batches.map((b, i) => `${batchNames[i]}: (${b.x} + ${b.y} + ${b.z}) / ${c.pl.fs[i]} × 100 = ${fmt(c.pl.index[i])}${c.pl.floorApplied[i] ? ` (FS floored from ${b.fsRaw} to ${b.floor})` : ''}`)}
      >
        <ScrollTable className="w-full min-w-[820px]">
          <thead>
            <tr>
              <th className={th}>Batch</th>
              {['Final-year students (raw)', 'N + N2', 'FS used', 'X placed', 'Y higher studies', 'Z entrepreneurs', 'P %'].map((h) => <th key={h} className={cn(th, 'text-right')}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {c.pl.batches.map((b, i) => (
              <tr key={i}>
                <td className={cn(td, 'font-semibold')}>{batchNames[i]}</td>
                <td className={tdNum}><NumInput ariaLabel={`Final-year students ${batchNames[i]}`} value={data.placement[i].fsRaw} min={0} onChange={(n) => mutate((d) => { d.placement[i].fsRaw = n; })} /></td>
                <td className={tdNum}>{b.floor}</td>
                <td className={cn(tdNum, 'font-semibold')}>{c.pl.fs[i]} {c.pl.floorApplied[i] && <Chip tone="amber" className="ml-1">floor</Chip>}</td>
                <td className={tdNum}><NumInput ariaLabel={`Placed ${batchNames[i]}`} value={data.placement[i].x} min={0} onChange={(n) => mutate((d) => { d.placement[i].x = n; })} /></td>
                <td className={tdNum}><NumInput ariaLabel={`Higher studies ${batchNames[i]}`} value={data.placement[i].y} min={0} onChange={(n) => mutate((d) => { d.placement[i].y = n; })} /></td>
                <td className={tdNum}><NumInput ariaLabel={`Entrepreneurs ${batchNames[i]}`} value={data.placement[i].z} min={0} onChange={(n) => mutate((d) => { d.placement[i].z = n; })} /></td>
                <td className={cn(tdNum, 'font-semibold')}>{fmt(c.pl.index[i])}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      </CalculatorCard>
      {anyFloor && <Callout tone="warn">Floor rule applied: where the final-year count is below N + N2, N + N2 is used as FS.</Callout>}
      <Card title="Evidence slot: placed list">
        <p className="text-sm text-slate-700">Placed list with company and package — <Chip tone="slate">kept private</Chip> Only the counts above go to the DCS. The prototype stores no student-level data.</p>
      </Card>
    </>
  );
}

function Professional() {
  const m = useModel();
  const rows = m.rows.filter((r) => r.clause.startsWith('4.7'));
  const total = rows.reduce((a, r) => a + r.marks, 0);
  const max = rows.reduce((a, r) => a + r.max, 0);
  const registers = [
    { id: '4.7.1', title: 'Professional societies, chapters, clubs, events organised', items: ['Student chapters: 3', 'Events organised: national 2, international 1'] },
    { id: '4.7.2', title: 'Student participation in professional events elsewhere', items: ['State level: 6 participations', 'National / international: 4', 'Prizes: 3'] },
    { id: '4.7.3', title: 'Department journals, magazines, newsletters', items: ['Annual magazine and 2 newsletters', 'Student editorial team: 8'] },
    { id: '4.7.4', title: 'Student publications', items: ['Journal papers: 4', 'Conference papers: 9', 'Awarded publications: 1'] },
  ];
  return (
    <>
      <ScreenIntro id="S6.6" goal="Professional activities, 25 marks (self-scored against the rubric)." />
      <Card title="4.7 scoring" right={<span className="text-lg font-bold text-navy">{fmt(total, 1)} <span className="text-sm font-medium text-slate-500">/ {max}</span></span>} pad={false}>
        <ScrollTable className="w-full">
          <thead><tr><th className={th}>Clause</th><th className={th}>Sub-criterion</th><th className={cn(th, 'text-right')}>Max</th><th className={cn(th, 'text-right')}>Marks</th><th className={th}>Source</th></tr></thead>
          <tbody>
            {rows.map((r) => <tr key={r.id}><td className={cn(td, 'font-semibold text-sky-700')}>{r.clause}</td><td className={td}>{r.title}</td><td className={tdNum}>{r.max}</td><td className={cn(tdNum, 'font-semibold')}>{fmt(r.marks, 1)}</td><td className={td}><SourceBadge kind={r.source} /></td></tr>)}
          </tbody>
        </ScrollTable>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {registers.map((r) => (
          <Card key={r.id} title={<span className="flex items-center gap-2"><Chip tone="sky">{r.id}</Chip>{r.title}</span>}>
            <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-700">{r.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </Card>
        ))}
      </div>
      <Note>Registers are summarised counts in this prototype (events by level, participation, publications). Marks stay at the sample baseline ({round(total, 0)} of {max}) because there is no calculator for this rubric.</Note>
    </>
  );
}

export default function Performance() {
  return (
    <ModulePage
      id="M6"
      screens={[
        { id: 'S6.1', label: 'Admissions', render: () => <Admissions /> },
        { id: 'S6.2', label: 'Enrolment ratio', render: () => <Enrolment /> },
        { id: 'S6.3', label: 'Success rate', render: () => <Success /> },
        { id: 'S6.4', label: 'Academic performance', render: () => <Api /> },
        { id: 'S6.5', label: 'Placement', render: () => <Placement /> },
        { id: 'S6.6', label: 'Professional activities', render: () => <Professional /> },
      ]}
    />
  );
}
