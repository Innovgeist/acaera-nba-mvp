import { FileText, History, ListChecks, Sigma, X } from 'lucide-react';
import { useEffect } from 'react';
import { FORMULA_TEXT } from '../lib/formulas';
import { evidenceFor } from '../lib/model';
import { round } from '../lib/nba';
import { REGISTER_BY_ID, clauseOf, marksOf, rubricParts } from '../lib/register';
import { useModel, useStore } from '../store';
import { Chip, ProgressBar, SourceBadge, cn, fmt1 } from './ui';

const STATUS_LABEL: Record<string, string> = {
  not_started: 'Not started', in_progress: 'In progress', uploaded: 'Uploaded', reviewed: 'Verified', stale: 'Stale',
};
const STATUS_TONE: Record<string, 'slate' | 'amber' | 'sky' | 'green' | 'red'> = {
  not_started: 'slate', in_progress: 'amber', uploaded: 'sky', reviewed: 'green', stale: 'red',
};
export { STATUS_LABEL, STATUS_TONE };

/** Right drawer on any sub-criterion (spec 3.3): rubric, formula, evidence slots, history. */
export function SubCriterionDrawer() {
  const id = useStore((s) => s.drawerRow);
  const close = useStore((s) => s.closeDrawer);
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const m = useModel();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close]);

  if (!id) return null;
  const row = m.rows.find((r) => r.id === id);
  const reg = REGISTER_BY_ID[id];
  if (!row || !reg) return null;

  const parts = rubricParts(reg, tier);
  const ev = evidenceFor(data, reg);
  const other = tier === 'II' ? 'I' : 'II';
  const otherClause = clauseOf(reg, other);
  const otherMarks = marksOf(reg, other);
  const slots = reg.evidence.split(',').map((s) => s.trim()).filter(Boolean);
  const completeness = ev.completeness;

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Sub-criterion ${row.clause}`}>
      <button className="absolute inset-0 bg-navy-900/40" aria-label="Close drawer" onClick={close} />
      <aside className="relative flex h-full w-full max-w-md animate-slideIn flex-col overflow-y-auto bg-white shadow-2xl">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-slate-200 bg-navy px-4 py-3 text-white">
          <div>
            <p className="text-xs font-semibold text-sky-200">Tier {tier} · Criterion {reg.c} · clause {row.clause}</p>
            <h2 className="text-base font-bold leading-snug">{row.title}</h2>
          </div>
          <button onClick={close} aria-label="Close" className="rounded p-1 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"><X size={18} /></button>
        </header>

        <div className="space-y-5 p-4 text-sm">
          <div className="flex items-end justify-between rounded-md bg-navy-50 p-3">
            <div>
              <p className="text-xs text-slate-600">Current marks</p>
              <p className="text-2xl font-bold text-navy">{fmt1(row.marks)} <span className="text-base font-medium text-slate-500">/ {row.max}</span></p>
            </div>
            <div className="text-right">
              <SourceBadge kind={row.source} />
              <p className="mt-1 text-xs text-slate-600">Source: {reg.src}</p>
            </div>
          </div>

          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 font-semibold text-navy"><ListChecks size={15} aria-hidden /> Rubric</h3>
            {parts.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {parts.map((p) => <Chip key={p.key} tone="sky" title={p.label}>{p.key} {p.marks}</Chip>)}
              </div>
            )}
            <p className="text-slate-700">{reg.basis}</p>
          </section>

          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 font-semibold text-navy"><Sigma size={15} aria-hidden /> Formula</h3>
            <p className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-700">
              {FORMULA_TEXT[id] ?? 'Judged by the evaluator against the rubric parts above; no formula applies.'}
            </p>
          </section>

          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 font-semibold text-navy"><FileText size={15} aria-hidden /> Evidence slots</h3>
            <p className="mb-2 text-xs text-slate-600">Exhibits the evaluator will want to see (from the guidelines).</p>
            <ul className="space-y-1.5">
              {slots.map((s) => {
                const state = completeness === null ? 'not_started' : completeness >= 0.999 ? 'reviewed' : completeness > 0 ? 'in_progress' : 'not_started';
                return (
                  <li key={s} className="flex items-center justify-between gap-2 rounded border border-slate-200 px-2 py-1.5">
                    <span>{s}</span>
                    <Chip tone={STATUS_TONE[state]}>{STATUS_LABEL[state]}</Chip>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs text-slate-600">
                <span>Evidence completeness</span>
                <span>{completeness === null ? 'no file mapped' : `${Math.round(completeness * 100)}%`}</span>
              </div>
              <ProgressBar pct={(completeness ?? 0) * 100} tone={completeness !== null && completeness >= 0.999 ? 'green' : 'amber'} label="Evidence completeness" />
            </div>
            {ev.files.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs">
                {ev.files.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2">
                    <span><strong>{f.id}</strong> {f.title}</span>
                    <Chip tone={STATUS_TONE[f.status]}>{STATUS_LABEL[f.status]}</Chip>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 font-semibold text-navy"><History size={15} aria-hidden /> History (sample)</h3>
            <ul className="space-y-1 text-xs text-slate-700">
              <li>20 Nov 2026 · Marks {row.computed ? 'recomputed from calculator inputs' : 'carried from sample baseline'}: {fmt1(row.marks)}</li>
              {ev.files.slice(0, 2).map((f) => <li key={f.id}>{f.updated} · Evidence file {f.id} {STATUS_LABEL[f.status].toLowerCase()}</li>)}
              <li>18 Nov 2026 · Sample data imported</li>
            </ul>
          </section>

          <p className={cn('rounded border border-dashed border-slate-300 p-2 text-xs text-slate-600')}>
            Tier {other}: {otherClause === '—' || otherMarks === 0 ? 'this sub-criterion does not exist' : `clause ${otherClause}, ${round(otherMarks, 0)} marks`}.
          </p>
        </div>
      </aside>
    </div>
  );
}
