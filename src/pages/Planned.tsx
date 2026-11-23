import { CalendarClock, ListChecks, Scale } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { Callout, Card, Chip, ProgressBar, RealityTag, SampleChip, cn, fmt1, td, tdNum, th } from '../components/ui';
import type { Model } from '../lib/model';
import { MODULES, MODULE_SUMMARY, type ModuleId, type ModuleMeta } from '../lib/modules';
import { useModel } from '../store';

/** Marks this module is responsible for, as a share of all 1,000 marks. Read from the criteria register, never hard-coded. */
export function moduleWeight(m: Model, meta: ModuleMeta): { marks: number; total: number; pct: number } | null {
  if (!meta.criteria) return null;
  const total = m.criteria.reduce((a, c) => a + c.max, 0);
  const rows = m.rows.filter((r) => meta.criteria!.includes(r.row.c));
  const shown = meta.id === 'M5' ? rows.filter((r) => r.row.c === 2 || /^3\.[1-6]$/.test(r.clause)) : rows;
  const marks = shown.reduce((a, r) => a + r.max, 0);
  return { marks, total, pct: (marks / total) * 100 };
}

/** Placeholder for modules outside this build (P1 / P2): what it is, what it is worth, and when it comes. */
export default function Planned() {
  const { id } = useParams();
  const m = useModel();
  const meta = MODULES.find((x) => x.id === (id as ModuleId));
  if (!meta) return <p>Unknown module.</p>;
  const sum = MODULE_SUMMARY[meta.id];
  const w = moduleWeight(m, meta);
  const rows = m.rows.filter((r) => meta.criteria?.includes(r.row.c));
  const shown = meta.id === 'M5' ? rows.filter((r) => r.row.c === 2 || /^3\.[1-6]$/.test(r.clause)) : rows;
  return (
    <div className="mx-auto max-w-[1000px] space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-bold text-sky-700">{meta.id} · Priority {meta.priority}</p>
        <h1 className="text-xl font-bold text-navy">{meta.name}</h1>
        <p className="mt-1 text-xs text-slate-600">NBA scope: {meta.scope}</p>
        <div className="mt-2 flex flex-wrap gap-2"><RealityTag tag={meta.reality} /><SampleChip /><Chip tone="amber">Planned: {sum?.phase ?? meta.priority}</Chip></div>
      </div>

      <Callout tone="info" title="Not part of this build">This module is planned for a later phase. It is shown here so you can see where it fits and what it is worth. Its marks already count on the dashboard.</Callout>

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="What it is" className="md:col-span-2">
          <p className="text-sm text-slate-800">{sum?.summary ?? meta.scope}</p>
          {sum && (
            <>
              <p className="mb-1 mt-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500"><ListChecks size={13} aria-hidden /> What it will do</p>
              <ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-800">{sum.does.map((d) => <li key={d}>{d}</li>)}</ul>
            </>
          )}
        </Card>
        <Card title={<span className="flex items-center gap-1.5"><Scale size={14} aria-hidden /> Weightage</span>}>
          {w ? (
            <>
              <p className="text-3xl font-bold text-navy">{w.marks} <span className="text-sm font-medium text-slate-500">of {w.total} marks</span></p>
              <p className="text-sm font-semibold text-slate-700">{fmt1(w.pct)}% of the total score</p>
              <div className="mt-2"><ProgressBar pct={w.pct} label={`${meta.id} weightage`} /></div>
              <p className="mt-2 text-xs text-slate-600">Self-assessed today: {fmt1(shown.reduce((a, r) => a + r.marks, 0))} of {w.marks}.</p>
            </>
          ) : (
            <p className="text-sm text-slate-700">{sum?.noMarks ?? 'No marks of its own.'}</p>
          )}
          <p className="mt-3 flex items-start gap-1.5 text-xs text-slate-600"><CalendarClock size={13} className="mt-0.5 shrink-0" aria-hidden /> {sum?.phase ?? meta.priority}</p>
        </Card>
      </div>

      {shown.length > 0 && (
        <Card title="Sub-criteria it will cover" pad={false}>
          <table className="w-full"><thead><tr><th className={th}>Clause</th><th className={th}>Sub-criterion</th><th className={cn(th, 'text-right')}>Max</th><th className={cn(th, 'text-right')}>Sample marks</th></tr></thead>
            <tbody>{shown.map((r) => <tr key={r.id}><td className={cn(td, 'font-semibold text-sky-700')}>{r.clause}</td><td className={td}>{r.title}</td><td className={tdNum}>{r.max}</td><td className={tdNum}>{fmt1(r.marks)}</td></tr>)}</tbody></table>
        </Card>
      )}
    </div>
  );
}
