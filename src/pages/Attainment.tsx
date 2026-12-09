import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts';
import { ActionQueue } from '../components/blocks';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Callout, Card, Chip, NumInput, cn, fmt, td, tdNum, th, ScrollTable } from '../components/ui';
import { courseResults, fullOutcomeTable, outcomeTable, yearHeader } from '../lib/model';
import { round } from '../lib/nba';
import { POS, PSOS } from '../data/sample';
import { useStore } from '../store';

const STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'slate' }> = {
  met: { label: 'Met', tone: 'green' }, below: { label: 'Below target', tone: 'amber' }, critical: { label: 'Gap', tone: 'red' },
};
const OUT_COLS = [...POS, ...PSOS];

function CourseSheet() {
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const notify = useStore((s) => s.notify);
  const cayStart = useStore((s) => s.cayStart);
  const [ci, setCi] = useState(0);
  const course = data.courses[ci];
  const res = courseResults(data)[ci];
  const a = data.att;
  const draft = !res.completeness.complete;
  const usedCols = OUT_COLS.filter((k) => course.cos.some((co) => co.map[k]));

  return (
    <>
      <ScreenIntro id="S4.1" goal="CO attainment per course (3.7.2)." />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose course">
        {data.courses.map((c, i) => (
          <button key={c.code} type="button" aria-pressed={i === ci} onClick={() => setCi(i)}
            className={cn('rounded-md border px-3 py-1.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', i === ci ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white hover:border-sky')}>
            {c.code} {c.title} {!courseResults(data)[i].completeness.complete && <span className="ml-1 text-[10px] font-bold text-amber-300">DRAFT</span>}
          </button>
        ))}
      </div>

      <Card title={<span>{course.code} {course.title}</span>} right={<span className="flex items-center gap-2">{draft ? <Chip tone="amber">DRAFT</Chip> : course.locked ? <Chip tone="navy">LOCKED</Chip> : <Chip tone="green">Complete</Chip>}</span>}>
        <div className="grid gap-4 md:grid-cols-4 text-sm">
          <div><p className="text-xs text-slate-600">Semester / study year</p><p className="font-semibold">Sem {course.sem} · year {course.studyYear}</p></div>
          <div><p className="text-xs text-slate-600">Faculty (pseudonym)</p><p className="font-semibold">{course.faculty}</p></div>
          <label><span className="block text-xs text-slate-600">Students on roll</span><NumInput ariaLabel="Students on roll" value={course.roll} min={1} onChange={(n) => mutate((d) => { d.courses[ci].roll = n; })} /></label>
          <label><span className="block text-xs text-slate-600">Students assessed</span><NumInput ariaLabel="Students assessed" value={course.assessed} min={0} max={course.roll} onChange={(n) => mutate((d) => { d.courses[ci].assessed = n; })} /></label>
        </div>
        <p className="mt-3 text-xs text-slate-600">Instruments: {course.instruments.map((i) => `${i.name} ${i.weight}%`).join(' · ')}</p>
      </Card>

      <Callout tone={draft ? 'warn' : 'ok'} title={`${course.assessed} of ${course.roll} students assessed (${fmt(res.completeness.pct, 0)}%)`}>
        {draft
          ? `Below the ${a.completenessPct}% completeness threshold: the sheet is DRAFT, cannot be locked, and is left out of the PO/PSO roll-up. Attainment must not be read as final.`
          : `At or above the ${a.completenessPct}% threshold: the sheet counts in the roll-up and can be locked.`}
        <span className="ml-3 inline-flex gap-2">
          <Btn size="sm" disabled={draft || course.locked} onClick={() => { mutate((d) => { d.courses[ci].locked = true; }); notify('Sheet locked as a CAY snapshot.'); }}>Lock sheet</Btn>
          {course.locked && <Btn size="sm" variant="outline" onClick={() => mutate((d) => { d.courses[ci].locked = false; })}>Unlock</Btn>}
        </span>
      </Callout>

      <Card title="CO table" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead><tr>{['CO', 'Statement', 'Mapped questions', '% students at target', 'Level (0-3)', 'Target', 'Met?', 'Status'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {course.cos.map((co, i) => {
                const r = res.cos[i];
                const s = draft ? { label: 'Draft', tone: 'slate' as const } : STATUS[r.status];
                return (
                  <tr key={co.id}>
                    <td className={cn(td, 'font-semibold text-sky-700')}>{co.id}</td>
                    <td className={cn(td, 'max-w-[320px]')}>{co.statement}</td>
                    <td className={cn(td, 'text-xs text-slate-600')}>{co.questions}</td>
                    <td className={tdNum}><NumInput ariaLabel={`% at target ${co.id}`} value={co.pct} min={0} max={100} onChange={(n) => mutate((d) => { d.courses[ci].cos[i].pct = n; })} className="!w-16" /></td>
                    <td className={cn(tdNum, 'font-bold')}>{r.level}</td>
                    <td className={tdNum}>{fmt(a.target, 1)}</td>
                    <td className={td}>{r.level >= a.target ? 'Met' : 'Not met'}</td>
                    <td className={td}><Chip tone={s.tone}>{s.label}</Chip></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Direct vs indirect: formula steps">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
            <li>CO levels: {res.cos.map((c) => c.level).join(', ')}</li>
            <li>Direct course attainment = average level = <strong>{fmt(res.directCourse)}</strong></li>
            <li>Indirect (course-end survey) = <strong>{fmt(course.indirect, 1)}</strong></li>
            <li>Blend {a.wDirect} / {100 - a.wDirect}: {fmt(a.wDirect / 100, 2)} × {fmt(res.directCourse)} + {fmt(1 - a.wDirect / 100, 2)} × {fmt(course.indirect, 1)} = <strong>{fmt(res.blended)}</strong></li>
          </ol>
        </Card>
        <Card title="CAM for this course (from M3, read-only here)" pad={false}>
          <ScrollTable className="w-full">
            <thead><tr><th className={th}>CO</th>{usedCols.map((k) => <th key={k} className={cn(th, 'text-center')}>{k}</th>)}</tr></thead>
            <tbody>{course.cos.map((co) => (
              <tr key={co.id}><td className={cn(td, 'font-semibold')}>{co.id}</td>{usedCols.map((k) => (
                <td key={k} className={cn(td, 'text-center font-semibold')} style={{ background: co.map[k] ? `rgba(66,156,205,${0.15 + co.map[k] * 0.25})` : undefined }}>{co.map[k] ?? ''}</td>
              ))}</tr>
            ))}</tbody>
          </ScrollTable>
        </Card>
      </div>
      <Note>{yearHeader(cayStart, 0)} sheet. NBA evaluators scrutinise core course files for CAYm1 to CAYm3; locked snapshots for the earlier years are kept in the evidence vault. The engine is descriptive and retrospective: it does not predict or flag at-risk students.</Note>
    </>
  );
}

function Config() {
  const a = useStore((s) => s.data.att);
  const mutate = useStore((s) => s.mutate);
  const set = (fn: (x: typeof a) => void) => mutate((d) => { fn(d.att); });
  return (
    <>
      <ScreenIntro id="S4.2" goal="Method for set levels (evaluators check this under 3.7.2)." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Program controls">
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            {([
              ['Mark threshold per assessment (%)', 'assessmentThreshold', 0, 100],
              ['% of students for level 1', 'l1', 0, 100], ['% of students for level 2', 'l2', 0, 100], ['% of students for level 3', 'l3', 0, 100],
              ['Direct weight (%)', 'wDirect', 0, 100], ['Target level (0-3)', 'target', 0, 3], ['Completeness threshold (% assessed)', 'completenessPct', 0, 100],
            ] as const).map(([label, key, min, max]) => (
              <label key={key} className="flex items-center justify-between gap-2">{label}
                <NumInput ariaLabel={label} value={a[key]} min={min} max={max} step={key === 'target' ? 0.1 : 1} onChange={(n) => set((x) => { x[key] = n; })} /></label>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-600">Indirect weight = {100 - a.wDirect}%. Changing any control recomputes every CO level, PO value and the gap list.</p>
        </Card>
        <Card title="Rationale and approval (part of 3.7.2)">
          <label className="block text-xs font-semibold text-slate-600">Rationale
            <textarea aria-label="Rationale" value={a.rationale} onChange={(e) => set((x) => { x.rationale = e.target.value; })} rows={6} className="mt-1 w-full rounded border border-slate-300 p-2 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
          </label>
          <p className="mt-2 text-sm text-slate-700">Approved: <strong>{a.approved}</strong></p>
        </Card>
      </div>
    </>
  );
}

function PoTables() {
  const data = useStore((s) => s.data);
  const a = data.att;
  const results = courseResults(data);
  const table = fullOutcomeTable(data);
  const used = results.filter((r) => r.completeness.complete);
  const chart = table.map((t) => ({ name: t.code, overall: t.overall !== undefined ? round(t.overall, 2) : 0, met: t.met }));
  // Only outcomes that some complete course maps to have attainment data.
  const pos = table.filter((t) => t.code.startsWith('PO') && t.courses.length > 0);
  const psos = table.filter((t) => t.code.startsWith('PSO') && t.courses.length > 0);
  const unmapped = table.filter((t) => t.courses.length === 0).map((t) => t.code);
  const unmappedPos = unmapped.filter((c) => !c.startsWith('PSO'));
  const years = new Set(used.map((r) => data.courses.find((c) => c.code === r.code)!.studyYear));

  return (
    <>
      <ScreenIntro id="S4.3" goal="Program-level roll-up: Tables 3.8.1, 3.8.2 and 3.8.3." />
      {unmapped.length > 0 && (
        <Callout tone="warn" title={`${unmapped.length} of ${table.length} outcomes have no attainment yet`}>
          {unmapped.join(', ')} {unmapped.length === 1 ? 'is' : 'are'} not mapped to any course with a complete sheet in this sample. NBA expects attainment for every PO and PSO, so map each one to at least one course before the visit.
        </Callout>
      )}
      <Card title="Table 3.8.1 · Direct attainment (course × PO/PSO)" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px]">
            <thead><tr><th className={th}>Course</th>{table.map((t) => <th key={t.code} className={cn(th, 'text-right')}>{t.code}</th>)}</tr></thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.code} className={cn(!r.completeness.complete && 'text-slate-400')}>
                  <td className={td}>{r.code} {!r.completeness.complete && <Chip tone="amber">DRAFT, excluded</Chip>}</td>
                  {table.map((t) => <td key={t.code} className={tdNum}>{r.outcomes[t.code] !== undefined && r.completeness.complete ? fmt(r.outcomes[t.code]!) : '—'}</td>)}
                </tr>
              ))}
              <tr className="bg-navy-50 font-semibold"><td className={td}>Direct (average across courses)</td>{table.map((t) => <td key={t.code} className={tdNum}>{t.direct !== undefined ? fmt(t.direct) : '—'}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Table 3.8.2 · Indirect attainment (surveys)" pad={false}>
          <ScrollTable className="w-full"><thead><tr><th className={th}>Outcome</th><th className={cn(th, 'text-right')}>Indirect</th><th className={th}>Survey type and source</th></tr></thead>
            <tbody>{table.map((t) => <tr key={t.code}><td className={td}>{t.code}</td><td className={tdNum}>{t.indirect !== undefined ? fmt(t.indirect, 1) : '—'}</td><td className={cn(td, 'text-xs text-slate-600')}>{a.indirect[t.code]?.source ?? ''}</td></tr>)}</tbody></ScrollTable>
        </Card>
        <Card title={`Table 3.8.3 · Overall (${a.wDirect} / ${100 - a.wDirect}) against target ${fmt(a.target, 1)}`} pad={false}>
          <ScrollTable className="w-full"><thead><tr><th className={th}>Outcome</th><th className={cn(th, 'text-right')}>Direct</th><th className={cn(th, 'text-right')}>Indirect</th><th className={cn(th, 'text-right')}>Overall</th><th className={th}>Target</th></tr></thead>
            <tbody>{table.map((t) => (
              <tr key={t.code}><td className={td}>{t.code}</td><td className={tdNum}>{t.direct !== undefined ? fmt(t.direct) : '—'}</td><td className={tdNum}>{t.indirect !== undefined ? fmt(t.indirect, 1) : '—'}</td>
                <td className={cn(tdNum, 'font-bold')}>{t.overall !== undefined ? fmt(t.overall) : '—'}</td>
                <td className={td}>{t.met === null ? '—' : <Chip tone={t.met ? 'green' : 'red'}>{t.met ? 'Met' : 'Gap'}</Chip>}</td></tr>
            ))}</tbody></ScrollTable>
        </Card>
      </div>

      <Card title="Overall attainment vs target">
        <div className="h-60" role="img" aria-label={`Overall attainment by outcome: ${table.map((t) => `${t.code} ${t.overall !== undefined ? fmt(t.overall) : 'no data'}`).join(', ')}. Target ${a.target}.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chart} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
              <YAxis domain={[0, 3]} tick={{ fontSize: 12 }} />
              <RTooltip />
              <ReferenceLine y={a.target} stroke="#2b5280" strokeDasharray="5 4" label={{ value: `Target ${a.target}`, fontSize: 11, fill: '#2b5280', position: 'insideTopRight' }} />
              <Bar dataKey="overall" isAnimationActive={false}>
                {chart.map((c) => <Cell key={c.name} fill={c.met === null ? '#cbd5e1' : c.met ? '#2b5280' : '#f59e0b'} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="text-xs text-slate-600">Navy = target met; amber = below target; grey = not mapped to any course yet. Values are in the table above.</p>
      </Card>

      <Card title="Evaluator view (3.7.2 and 3.8 checklist)">
        <ul className="space-y-1.5 text-sm">
          {[
            [pos.length >= 2, `At least two POs verified: ${pos.length} POs with attainment data (${pos.map((p) => p.code).join(', ')})`],
            [unmappedPos.length === 0, unmappedPos.length === 0 ? 'Every PO is mapped to a course' : `${pos.length} of ${POS.length} POs have attainment data. Not mapped: ${unmappedPos.join(', ')}`],
            [psos.length >= 2, `At least two PSOs verified: ${psos.length} (${psos.map((p) => p.code).join(', ')})`],
            ...[1, 2, 3, 4].map((y): [boolean, string] => [years.has(y), `One course with a complete sheet for year ${y}: ${years.has(y) ? 'yes' : 'none in this sample'}`]),
          ].map(([ok, text], i) => (
            <li key={i} className="flex items-center gap-2"><Chip tone={ok ? 'green' : 'amber'}>{ok ? '✓' : '!'}</Chip>{text as string}</li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function Gaps() {
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const notify = useStore((s) => s.notify);
  const cayStart = useStore((s) => s.cayStart);
  const a = data.att;
  const results = courseResults(data);
  const table = outcomeTable(data);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [approved, setApproved] = useState<Record<string, boolean>>({});

  type Gap = { key: string; kind: 'CO' | 'PO/PSO'; title: string; course?: string; measured: number; shortfall: number; critical: boolean };
  const gaps: Gap[] = [];
  results.filter((r) => r.completeness.complete).forEach((r) => r.cos.filter((c) => c.status !== 'met').forEach((c) => {
    gaps.push({ key: `${r.code}-${c.id}`, kind: 'CO', title: `${c.id} of ${r.code}`, course: r.code, measured: c.level, shortfall: a.target - c.level, critical: c.status === 'critical' });
  }));
  table.filter((t) => t.met === false).forEach((t) => {
    gaps.push({ key: t.code, kind: 'PO/PSO', title: t.code, course: t.courses.join(', '), measured: t.overall!, shortfall: a.target - t.overall!, critical: t.overall! < 1 });
  });
  gaps.sort((x, y) => y.shortfall - x.shortfall);

  const suggest = (g: Gap) => setDrafts((d) => ({
    ...d,
    [g.key]: g.kind === 'CO'
      ? `Run two remedial sessions on the topic behind ${g.title}, add a re-test with questions mapped to this CO, and review the question paper for CO coverage.`
      : `Strengthen the courses mapped to ${g.title}: add an assignment or lab task assessing it directly, and re-check the CO-PO strengths that feed it.`,
  }));

  const create = (g: Gap) => {
    mutate((d) => {
      d.actions.push({
        id: `A-${Date.now()}-${g.key}`, source: g.kind, from: 'M4', title: `Close gap: ${g.title}`, detail: `${g.kind} ${g.title} is below the target level.`,
        measured: fmt(g.measured), target: fmt(a.target, 1), course: g.course, draft: drafts[g.key], approved: !!approved[g.key],
      });
    });
    notify('Improvement action created; it arrives in M9 "Detected" with its measured value for re-measurement next cycle.');
  };

  return (
    <>
      <ScreenIntro id="S4.4" goal="Detect, then act." />
      <Card title={`Gap list · ${yearHeader(cayStart, 0)}`}>
        {gaps.length === 0 ? <Callout tone="ok">No CO or PO is below target.</Callout> : (
          <ul className="space-y-3">
            {gaps.map((g) => {
              const made = data.actions.some((x) => x.title === `Close gap: ${g.title}` && x.from === 'M4');
              return (
                <li key={g.key} className="rounded border border-slate-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip tone={g.critical ? 'red' : 'amber'}>{g.critical ? 'Critical' : 'Below target'}</Chip>
                      <span className="font-semibold text-navy">{g.title}</span>
                      <span className="text-sm text-slate-700">measured {fmt(g.measured)} vs target {fmt(a.target, 1)} · shortfall {fmt(g.shortfall)}</span>
                      {g.course && <span className="text-xs text-slate-500">courses: {g.course}</span>}
                    </div>
                    <div className="flex gap-2">
                      <Btn size="sm" variant="outline" onClick={() => suggest(g)}>Suggest actions</Btn>
                      <Btn size="sm" disabled={made} onClick={() => create(g)}>{made ? 'Action created' : 'Create improvement action'}</Btn>
                    </div>
                  </div>
                  {drafts[g.key] !== undefined && (
                    <div className="mt-2 space-y-1.5">
                      <Chip tone="sky">AI-suggested · faculty-approved</Chip>
                      <textarea aria-label={`Draft action for ${g.title}`} rows={2} value={drafts[g.key]} onChange={(e) => setDrafts((d) => ({ ...d, [g.key]: e.target.value }))} className="w-full rounded border border-slate-300 p-2 text-sm focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
                      <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={!!approved[g.key]} onChange={(e) => setApproved((d) => ({ ...d, [g.key]: e.target.checked }))} /> Faculty member has edited and approved this text. Prototype wording is a template, not a live AI call.</label>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <ActionQueue />
    </>
  );
}

export default function Attainment() {
  return (
    <ModulePage
      id="M4"
      screens={[
        { id: 'S4.1', label: 'Course attainment sheet', render: () => <CourseSheet /> },
        { id: 'S4.2', label: 'Targets and levels', render: () => <Config /> },
        { id: 'S4.3', label: 'PO / PSO attainment', render: () => <PoTables /> },
        { id: 'S4.4', label: 'Gap list and hand-off', render: () => <Gaps /> },
      ]}
    />
  );
}
