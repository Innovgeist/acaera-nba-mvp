import { AlertTriangle, Flag, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { Link, useSearchParams } from 'react-router-dom';
import { AwardPanel, GateList, ScoreRing, StackBar } from '../components/blocks';
import { STATUS_LABEL } from '../components/Drawer';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Card, Chip, GradeChip, GradeLegend, ProgressBar, SourceBadge, Tip, cn, fmt, fmt1 } from '../components/ui';
import { NumInput } from '../components/ui';
import { baselineModel, topRisks } from '../lib/model';
import { rubricParts } from '../lib/register';
import { cayLabel, useModel, useStore } from '../store';
import type { FileStatus } from '../types';

const STATUS_COLOR: Record<FileStatus, string> = {
  not_started: '#94a3b8', in_progress: '#f59e0b', uploaded: '#5186c6', reviewed: '#2b5280', stale: '#dc2626',
};

/** Dismissible first-look help: three plain-language things to try. */
function Welcome() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-sky/40 bg-sky-50 px-4 py-3 text-sm text-navy" role="note">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-semibold"><Sparkles size={15} aria-hidden /> New here? Three quick things to try</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-800">
          <li>Click any of the nine criterion tiles below to see its marks.</li>
          <li>Open <strong>What-if simulator</strong> (tab above) and add one PhD faculty member.</li>
          <li>Flip <strong>Tier I / Tier II</strong> in the top bar and watch the marks change.</li>
        </ul>
        <Link to="/guide" className="mt-1.5 inline-block text-xs font-semibold text-sky-700 underline">Open the full demo guide</Link>
      </div>
      <Btn size="sm" variant="outline" onClick={() => setOpen(false)}>Got it</Btn>
    </div>
  );
}

function Home() {
  const m = useModel();
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const cayStart = useStore((s) => s.cayStart);
  const openDrawer = useStore((s) => s.openDrawer);
  const [, setSp] = useSearchParams();

  const counts = (Object.keys(STATUS_COLOR) as FileStatus[]).map((k) => ({ key: k, name: STATUS_LABEL[k], value: data.files.filter((f) => f.status === k).length }));
  const risks = topRisks(m);
  const sixGatesFailed = m.award.six.filter((g) => !g.pass).length;
  const start = cayStart + 2;

  return (
    <>
      <ScreenIntro id="S1.1" goal="How many of the 1,000 marks are we on track for, which criteria are weakest, and what blocks a 6-year versus a 3-year award." />
      <Welcome />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Self-assessed score">
          <div className="flex flex-col items-center gap-2">
            <ScoreRing value={m.total} />
            <p className="text-center text-xs font-medium text-slate-600">Self-assessment, not an NBA score</p>
            <p className="text-center text-xs text-slate-500">Tier {tier} marks · {m.criteria.filter((c) => c.grade === 'Y').length} criteria at Y</p>
          </div>
        </Card>

        <Card title="Path to award" className="lg:col-span-1">
          <div className="grid gap-4">
            <GateList gates={m.award.six} title={`6 years · ${sixGatesFailed === 0 ? 'open' : `${sixGatesFailed} blocking`}`} />
          </div>
        </Card>

        <Card title="Path to award, 3 years">
          <GateList gates={m.award.three} title={`3 years · ${m.award.threeOk ? 'open' : 'blocked'}`} />
          {tier === 'II' && <p className="mt-2 text-xs text-amber-900">Tier II rule pending verification; Tier I rule shown.</p>}
        </Card>
      </div>

      <section aria-label="Criterion tiles">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-navy">Nine criteria <span className="font-normal text-slate-500">(click a tile for sub-criteria)</span></h2>
          <p className="flex flex-wrap gap-3 text-[11px] text-slate-600">
            <span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-navy" />Calculated from data</span>
            <span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-sky" />Self-assessed</span>
            <span><i className="mr-1 inline-block h-2 w-2 rounded-sm bg-slate-300" />Still missing</span>
          </p>
        </div>
        <GradeLegend className="mb-2" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {m.criteria.map((c) => {
            const prog = c.id === 9 ? c.rows.find((r) => r.row.ref2 === '9.8') : undefined;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSp({ s: 'S1.2', c: String(c.id) })}
                className="rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:border-sky hover:shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold leading-snug text-navy"><span className="text-sky-700">C{c.id}</span> {c.name}</p>
                  <GradeChip grade={c.grade} />
                </div>
                <p className="mt-2 text-2xl font-bold text-navy">{fmt1(c.marks)} <span className="text-sm font-medium text-slate-500">/ {c.max}</span>
                  <span className="ml-2 text-sm font-semibold text-slate-600">{fmt1(c.pct)}%</span></p>
                <div className="mt-2"><StackBar computed={c.computedMarks} self={c.selfMarks} missing={c.missing} max={c.max} /></div>
                <p className="mt-1.5 text-[11px] text-slate-600">
                  {c.missing > 0 ? `${fmt1(c.missing)} marks still missing` : 'No marks missing'}
                </p>
                {prog &&<p className="mt-1 text-[11px] text-slate-600">Institute part (Chairperson) {fmt1(c.marks - prog.marks)} / {c.max - prog.max} · program budget 9.8: {fmt1(prog.marks)} / {prog.max}</p>}
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Top risks" className="lg:col-span-2">
          <ol className="space-y-1.5">
            {risks.map((r, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="mt-0.5 w-5 shrink-0 text-right text-xs font-bold text-slate-500">{i + 1}.</span>
                <Chip tone={r.kind === 'grade' ? 'red' : r.kind === 'gate' ? 'amber' : 'slate'} className="mt-0.5 shrink-0">{r.kind === 'grade' ? 'Grade' : r.kind === 'gate' ? 'Gate' : 'Gap'}</Chip>
                <button
                  type="button"
                  className="text-left text-slate-800 underline decoration-slate-300 underline-offset-2 hover:text-sky-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"
                  onClick={() => (r.rowId ? openDrawer(r.rowId) : r.criterion ? setSp({ s: 'S1.2', c: String(r.criterion) }) : setSp({ s: 'S1.1' }))}
                >
                  {r.text}
                </button>
              </li>
            ))}
          </ol>
        </Card>

        <Card title="Evidence health">
          <div className="flex items-center gap-3">
            <div className="h-32 w-32 shrink-0" role="img" aria-label={`Evidence files by status: ${counts.map((c) => `${c.name} ${c.value}`).join(', ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={counts} dataKey="value" innerRadius={34} outerRadius={56} paddingAngle={2} isAnimationActive={false}>
                    {counts.map((c) => <Cell key={c.key} fill={STATUS_COLOR[c.key]} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-1 text-xs">
              {counts.map((c) => (
                <li key={c.key} className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_COLOR[c.key] }} />{c.name}: <strong>{c.value}</strong></li>
              ))}
            </ul>
          </div>
          <Note>{data.files.length} Annexure VI files. Stale = older than the assessment window.</Note>
        </Card>
      </div>

      <Card title={<span className="flex items-center gap-2"><Flag size={15} aria-hidden /> Clocks</span>}>
        <ol className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4" aria-label="Process clocks">
          {[
            ['Registration', '15 working days', 'Fee Rs 1,00,000 + tax'],
            ['Pre-qualifier window', '30 days from application', '10% of fee, non-refundable'],
            ['Visit date sets', '5 sets of dates', 'After e-SAR, 90% fee and DCS link'],
            ['Moderation reply', '10 days', 'Clarification to moderation'],
            ['Appeal', '30 days', 'Rs 1,50,000 per program'],
            ['6-year re-application', '5 months before expiry', ''],
            ['3-year compliance report', '6 months before expiry', 'Rs 2 to 4 lakh'],
            ['If granted', `Validity from 1 Jan ${start}`, `3 years to 31 Dec ${start + 2}; 6 years to 31 Dec ${start + 5}`],
          ].map(([a, b, c]) => (
            <li key={a} className="rounded border border-slate-200 bg-slate-50 p-2">
              <p className="font-semibold text-navy">{a}</p>
              <p className="text-slate-800">{b}</p>
              {c && <p className="text-slate-500">{c}</p>}
            </li>
          ))}
        </ol>
        <Note>Fees and clocks are from the Tier I manual 2026 and can change; verify before any contractual claim. CAY {cayLabel(cayStart)}.</Note>
      </Card>
    </>
  );
}

function DrillDown() {
  const m = useModel();
  const tier = useStore((s) => s.tier);
  const openDrawer = useStore((s) => s.openDrawer);
  const [sp, setSp] = useSearchParams();
  const c = Number(sp.get('c') ?? 1);
  const crit = m.criteria.find((x) => x.id === c)!;

  return (
    <>
      <ScreenIntro id="S1.2" goal="Move from a criterion tile to its sub-criteria." />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Choose criterion">
        {m.criteria.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={x.id === c}
            onClick={() => setSp({ s: 'S1.2', c: String(x.id) }, { replace: true })}
            className={cn('flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', x.id === c ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-sky')}
          >
            C{x.id} <GradeChip grade={x.grade} size="sm" />
          </button>
        ))}
      </div>

      <Card
        title={`Criterion ${crit.id}: ${crit.name}`}
        right={<span className="text-sm font-semibold text-navy">{fmt1(crit.marks)} / {crit.max} · {fmt1(crit.pct)}% <GradeChip grade={crit.grade} size="sm" /></span>}
        pad={false}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px]">
            <thead>
              <tr>
                {['Clause', 'Sub-criterion', 'Max', 'Marks', 'Rubric parts', 'Source', 'Evidence', 'Owner / source', 'Status'].map((h) => (
                  <th key={h} className="px-2 py-2 text-left text-xs font-semibold uppercase tracking-wide text-navy bg-navy-50">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {crit.rows.map((r) => {
                const parts = rubricParts(r.row, tier);
                const status = r.completeness === null ? 'No file mapped' : r.completeness >= 0.999 ? 'Evidence ready' : r.completeness >= 0.5 ? 'In progress' : 'Evidence missing';
                const tone = r.completeness === null ? 'slate' : r.completeness >= 0.999 ? 'green' : r.completeness >= 0.5 ? 'amber' : 'red';
                return (
                  <tr key={r.id} className="cursor-pointer align-top hover:bg-sky-50" onClick={() => openDrawer(r.id)}>
                    <td className="border-t border-slate-100 px-2 py-1.5 text-sm font-semibold text-sky-700">
                      <button type="button" onClick={(e) => { e.stopPropagation(); openDrawer(r.id); }} className="underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky" aria-label={`Open sub-criterion ${r.clause}`}>{r.clause}</button>
                    </td>
                    <td className="border-t border-slate-100 px-2 py-1.5 text-sm text-slate-800">{r.title}</td>
                    <td className="border-t border-slate-100 px-2 py-1.5 text-right text-sm tabular-nums">{r.max}</td>
                    <td className="border-t border-slate-100 px-2 py-1.5 text-right text-sm font-semibold tabular-nums text-navy">{fmt1(r.marks)}</td>
                    <td className="border-t border-slate-100 px-2 py-1.5">
                      <div className="flex flex-wrap gap-1">{parts.length ? parts.map((p) => <Chip key={p.key} tone="sky" title={p.label}>{p.key} {p.marks}</Chip>) : <span className="text-xs text-slate-400">—</span>}</div>
                    </td>
                    <td className="border-t border-slate-100 px-2 py-1.5"><SourceBadge kind={r.source} /></td>
                    <td className="border-t border-slate-100 px-2 py-1.5 text-sm">
                      <div className="w-20"><ProgressBar pct={(r.completeness ?? 0) * 100} tone={r.completeness !== null && r.completeness >= 0.999 ? 'green' : 'amber'} label={`Evidence ${r.clause}`} /></div>
                      <span className="text-[11px] text-slate-600">{r.completeness === null ? 'none' : `${Math.round(r.completeness * 100)}%`}</span>
                    </td>
                    <td className="border-t border-slate-100 px-2 py-1.5 text-xs text-slate-600">{r.owner}</td>
                    <td className="border-t border-slate-100 px-2 py-1.5"><Chip tone={tone}>{status}</Chip></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <Note>Dashboard totals always equal the sum of these rows; a criterion score is never stored separately. SELF marks sit at the sample baseline; CALC marks recompute from calculator inputs (M6, M7).</Note>
    </>
  );
}

function WhatIf() {
  const m = useModel();
  const tier = useStore((s) => s.tier);
  const base = baselineModel(tier);
  const w = useStore((s) => s.whatIf);
  const setWhatIf = useStore((s) => s.setWhatIf);
  const resetWhatIf = useStore((s) => s.resetWhatIf);

  const slider = (label: string, key: keyof typeof w, min: number, max: number, hint: string) => (
    <div>
      <label className="flex items-center justify-between text-sm font-medium text-slate-800">
        <span>{label}</span>
        <NumInput ariaLabel={label} value={w[key]} min={min} max={max} onChange={(n) => setWhatIf({ [key]: n })} className="!w-16" />
      </label>
      <input type="range" aria-label={`${label} slider`} min={min} max={max} value={w[key]} onChange={(e) => setWhatIf({ [key]: Number(e.target.value) })} className="mt-1 w-full accent-[#5186c6]" />
      <p className="text-xs text-slate-500">{hint}</p>
    </div>
  );

  return (
    <>
      <ScreenIntro id="S1.3" goal="Make the data feel alive: every control calls the same pure functions as the calculators." />
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Card title="Controls" right={<Btn size="sm" variant="outline" onClick={resetWhatIf}><RotateCcw size={13} aria-hidden /> Reset</Btn>}>
          <div className="space-y-4">
            {slider('Additional PhD faculty in CAY', 'extraPhd', 0, 6, 'Hires counted as Assistant Professors with a PhD.')}
            {slider('Additional other faculty in CAY (M.Tech)', 'extraOther', 0, 12, 'Raises headcount F, lowers SFR.')}
            {slider('Placed students, latest batch (X)', 'placementDelta', -40, 40, 'Change in X for the LYG batch (4.6).')}
            {slider('Sanctioned intake change (N)', 'intakeDelta', -40, 40, 'Affects the 4.1 enrolment ratio denominator for CAY, CAYm1, CAYm2.')}
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Live result">
            <div className="grid gap-3 sm:grid-cols-3">
              <div><p className="text-xs text-slate-600">Self-assessed total</p><p className="text-2xl font-bold text-navy">{fmt1(m.total)}</p>
                <p className={cn('text-xs font-semibold', m.total - base.total >= 0 ? 'text-emerald-800' : 'text-red-800')}>{m.total - base.total >= 0 ? '▲ +' : '▼ '}{fmt(m.total - base.total)} vs sample</p></div>
              <div><p className="text-xs text-slate-600">PhD share</p><p className="text-2xl font-bold text-navy">{fmt(m.core.phd.share)}%</p><p className="text-xs text-slate-500">gates at 20% and 30%</p></div>
              <div><p className="text-xs text-slate-600">Average SFR</p><p className="text-2xl font-bold text-navy">{fmt(m.core.sfrAvg.average)}</p><p className="text-xs text-slate-500">{fmt(m.core.sfrAvg.marks, 0)} / 30 marks</p></div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-9">
              {m.criteria.map((c, i) => {
                const b = base.criteria[i];
                return (
                  <Tip key={c.id} content={<>C{c.id} {c.name}: {fmt1(c.marks)} / {c.max} (sample {fmt1(b.marks)})</>}>
                    <div className="rounded border border-slate-200 p-1.5 text-center">
                      <p className="text-[11px] font-semibold text-slate-600">C{c.id}</p>
                      <GradeChip grade={c.grade} size="sm" />
                      <p className="text-xs tabular-nums text-slate-700">{fmt1(c.marks)}</p>
                      {c.grade !== b.grade && <p className="text-[10px] font-bold text-sky-700">{b.grade}→{c.grade}</p>}
                    </div>
                  </Tip>
                );
              })}
            </div>
          </Card>
          <Card title="Award path">
            <AwardPanel award={m.award} tier={tier} />
          </Card>
        </div>
      </div>
      <Note><AlertTriangle size={12} className="mr-1 inline" aria-hidden />What-if values stay active across modules until reset. They never alter the saved sample data.</Note>
    </>
  );
}

export default function Dashboard() {
  return (
    <ModulePage
      id="M1"
      screens={[
        { id: 'S1.1', label: 'Home dashboard', render: () => <Home /> },
        { id: 'S1.2', label: 'Criterion drill-down', render: () => <DrillDown /> },
        { id: 'S1.3', label: 'What-if simulator', render: () => <WhatIf /> },
      ]}
    />
  );
}
