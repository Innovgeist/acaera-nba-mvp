import { ChevronDown, ListPlus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AwardResult, Gate } from '../lib/nba';
import { round } from '../lib/nba';
import { useStore } from '../store';
import { Callout, Card, Chip, Delta, GateChip, Btn, SourceBadge, cn, fmt } from './ui';
import type { SourceKind } from '../lib/model';

/** P3 Calculator card: inputs, formula, result, marks and "what changed". */
export function CalculatorCard({ clause, title, max, marks, baseline, result, formula, steps, children, note, source = 'CALC', tier }: {
  clause: string; title: string; max: number; marks: number; baseline?: number; result?: ReactNode; formula: string;
  steps?: string[]; children: ReactNode; note?: ReactNode; source?: SourceKind; tier?: string;
}) {
  return (
    <Card
      title={<span className="flex flex-wrap items-center gap-2"><Chip tone="sky">{clause}</Chip>{title}<SourceBadge kind={source} />{tier && <Chip>{tier}</Chip>}</span>}
      right={
        <div className="text-right">
          <p className="text-lg font-bold leading-none text-navy">{fmt(marks)}<span className="text-sm font-medium text-slate-500"> / {max}</span></p>
          {baseline !== undefined && <Delta now={marks} base={baseline} />}
        </div>
      }
    >
      <div className="space-y-3">
        <div className="overflow-x-auto">{children}</div>
        {result && <p className="text-sm text-slate-700"><span className="font-semibold text-navy">Result: </span>{result}</p>}
        <p className="rounded border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-700"><span className="font-semibold">Formula: </span>{formula}</p>
        {steps && steps.length > 0 && (
          <details className="group text-xs text-slate-700">
            <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-sky-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
              <ChevronDown size={14} className="transition group-open:rotate-180" aria-hidden /> View formula steps
            </summary>
            <ol className="mt-1.5 list-decimal space-y-0.5 pl-5">
              {steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
          </details>
        )}
        {note && <div className="text-xs text-slate-600">{note}</div>}
      </div>
    </Card>
  );
}

export function GateList({ gates, title }: { gates: Gate[]; title: string }) {
  return (
    <div>
      <h4 className="mb-2 text-sm font-semibold text-navy">{title}</h4>
      <ul className="space-y-2">
        {gates.map((g) => (
          <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-sm">
            <span className="min-w-0 flex-1 text-slate-800">{g.label}<span className="block text-xs text-slate-500">Required {g.required}</span></span>
            <GateChip gate={g} />
          </li>
        ))}
      </ul>
    </div>
  );
}

const RESULT_TEXT: Record<AwardResult, string> = {
  six: 'Eligible for: 6 years',
  three: 'Eligible for: 3 years',
  none: 'Not accredited at current numbers',
};

/** Award-path panel: 6-year and 3-year columns plus result banner. */
export function AwardPanel({ award, tier }: { award: { six: Gate[]; three: Gate[]; result: AwardResult; blockers: Gate[] }; tier: 'I' | 'II' }) {
  return (
    <div className="space-y-3">
      {tier === 'II' && (
        <Callout tone="warn" title="Tier II rule pending verification">
          The Tier II award rule is not in the documents provided. The wireframe reuses the Tier I rule (2026 manual 4.2) for both tiers.
        </Callout>
      )}
      <div className={cn('rounded-md border px-4 py-3', award.result === 'six' ? 'border-emerald-300 bg-emerald-50' : award.result === 'three' ? 'border-sky-300 bg-sky-50' : 'border-red-300 bg-red-50')}>
        <p className="text-lg font-bold text-navy">{RESULT_TEXT[award.result]}</p>
        {award.blockers.length > 0 && (
          <p className="mt-1 text-sm text-slate-700">
            {award.result === 'six' ? '' : `Blocking ${award.result === 'three' ? 'the 6-year award' : 'the 3-year award'}: `}
            {award.blockers.map((b) => b.label).join('; ')}.
          </p>
        )}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <GateList gates={award.six} title="6 years" />
        <GateList gates={award.three} title="3 years" />
      </div>
    </div>
  );
}

/** Queue of improvement actions created from M2 / M4 (they land in M9 "Detected" in the next build wave). */
export function ActionQueue() {
  const actions = useStore((s) => s.data.actions);
  const mutate = useStore((s) => s.mutate);
  return (
    <Card title={<span className="flex items-center gap-2"><ListPlus size={15} aria-hidden /> Continuous Improvement queue <Chip>{actions.length}</Chip></span>}>
      {actions.length === 0 ? (
        <p className="text-sm text-slate-600">No actions yet. Actions created here arrive in the <strong>Detected</strong> column of the M9 Continuous Improvement board (next build wave, criteria 8.1.1 / 8.1.2).</p>
      ) : (
        <ul className="space-y-2">
          {actions.map((a) => (
            <li key={a.id} className="rounded border border-slate-200 p-2 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-navy">{a.title}</span>
                <span className="flex items-center gap-1.5"><Chip tone="amber">Detected</Chip><Chip>{a.from}</Chip>
                  <Btn size="sm" variant="ghost" onClick={() => mutate((d) => { d.actions = d.actions.filter((x) => x.id !== a.id); })}>Remove</Btn></span>
              </div>
              <p className="text-xs text-slate-700">{a.detail}</p>
              {(a.measured || a.target) && <p className="text-xs text-slate-500">Measured {a.measured ?? '—'} · target {a.target ?? '—'}{a.course ? ` · ${a.course}` : ''}</p>}
              {a.draft && <p className="mt-1 rounded bg-slate-50 p-1.5 text-xs text-slate-700"><Chip tone="sky" className="mr-1">AI-suggested · faculty-approved</Chip>{a.draft}{a.approved ? ' (approved)' : ' (awaiting faculty approval)'}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** P1 stacked bar: computed / self-assessed / missing. */
export function StackBar({ computed, self, missing, max }: { computed: number; self: number; missing: number; max: number }) {
  const w = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200" role="img" aria-label={`Computed ${fmt(computed, 1)}, self-assessed ${fmt(self, 1)}, missing ${fmt(missing, 1)} of ${max}`}>
      <div className="bg-navy" style={{ width: w(computed) }} title={`Computed ${fmt(computed, 1)}`} />
      <div className="bg-sky" style={{ width: w(self) }} title={`Self-assessed ${fmt(self, 1)}`} />
      <div className="bg-slate-200" style={{ width: w(missing) }} title={`Missing ${fmt(missing, 1)}`} />
    </div>
  );
}

export function ScoreRing({ value, max = 1000 }: { value: number; max?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const pct = value / max;
  return (
    <svg viewBox="0 0 140 140" width="150" height="150" role="img" aria-label={`Self-assessed total ${round(value, 1)} of ${max}`}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="#d8e3ec" strokeWidth="14" />
      <circle cx="70" cy="70" r={r} fill="none" stroke="#5186c6" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 70 70)" />
      <text x="70" y="68" textAnchor="middle" className="fill-navy" fontSize="26" fontWeight="700">{round(value, 1)}</text>
      <text x="70" y="86" textAnchor="middle" className="fill-slate-600" fontSize="11">of {max.toLocaleString('en-IN')}</text>
    </svg>
  );
}
