import { useState } from 'react';
import { ActionQueue, AwardPanel } from '../components/blocks';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Callout, Card, Chip, Field, GateChip, NumInput, cn, fmt, td, th, ScrollTable } from '../components/ui';
import { yearHeader } from '../lib/model';
import { useModel, useStore } from '../store';

function Checklist() {
  const m = useModel();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const cayStart = useStore((s) => s.cayStart);
  const c = m.core;
  const allied = data.allied.length;

  return (
    <>
      <ScreenIntro id="S2.1" goal="Reproduce the e-NBA pre-qualifier page with live status." />
      <Card title="Pre-qualifiers (Annexure I)" pad={false}>
        <ScrollTable className="w-full">
          <thead><tr><th className={th}>#</th><th className={th}>Condition</th><th className={th}>Required</th><th className={th}>Status and computed value</th></tr></thead>
          <tbody>
            {m.pq.map((g) => (
              <tr key={g.id}>
                <td className={cn(td, 'font-bold text-sky-700')}>{g.id}</td>
                <td className={td}>{g.label}</td>
                <td className={cn(td, 'whitespace-nowrap')}>{g.required}</td>
                <td className={td}><GateChip gate={g} /></td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="PQ1 slot: AICTE approval letters (authenticated by Head of Institution)">
          <div className="flex items-center gap-3 text-sm">
            <Field label="Letters on file (of 5)"><NumInput ariaLabel="Approval letters on file" value={data.aicteLetters} min={0} max={5} onChange={(n) => mutate((d) => { d.aicteLetters = n; })} /></Field>
            <p className="text-xs text-slate-600">Upload is simulated in the prototype; only the count feeds the gate.</p>
          </div>
        </Card>

        <Card title="PQ3 inputs: regular Professors / Associates with PhD">
          <ScrollTable className="w-full">
            <thead><tr><th className={th}>Year</th><th className={th}>Professors</th><th className={th}>Associates</th><th className={th}>Total</th><th className={th}>Needed</th></tr></thead>
            <tbody>
              {[{ k: 0, r: c.paCay }, { k: 1, r: c.paCaym1 }].map(({ k, r }) => (
                <tr key={k}>
                  <td className={td}>{yearHeader(cayStart, k)}</td>
                  <td className={cn(td, 'text-right')}>{k === 0 ? c.years[0].profPhd : c.years[1].profPhd}</td>
                  <td className={cn(td, 'text-right')}>{k === 0 ? c.years[0].assocPhd : c.years[1].assocPhd}</td>
                  <td className={cn(td, 'text-right font-semibold')}>{r.have}</td>
                  <td className={cn(td, 'text-right')}>{r.needed}</td>
                </tr>
              ))}
            </tbody>
          </ScrollTable>
          <Note>Case 2 applies: {allied} allied UG program(s) share the department, so the base rule (2 Professors, or 1 Professor + 1 Associate) plus {allied} more Professor/Associate with PhD is needed in both years.</Note>
        </Card>
      </div>
    </>
  );
}

function AwardPath() {
  const m = useModel();
  const tier = useStore((s) => s.tier);
  return (
    <>
      <ScreenIntro id="S2.2" goal="Show what 6 years and 3 years require, and where you stand." />
      <Card title="Award-path panel"><AwardPanel award={m.award} tier={tier} /></Card>
      <Note>Grades come from the criterion percentages on the dashboard (Y &gt;= 75, C &gt;= 60, W &gt;= 40, D &lt; 40). Hover any chip for the formula inputs.</Note>
    </>
  );
}

function GapCloser() {
  const m = useModel();
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const notify = useStore((s) => s.notify);
  const [path, setPath] = useState<'six' | 'three'>('six');
  const list = path === 'six' ? m.gaps : m.gapsThree;

  const add = (i: number) => {
    const g = list[i];
    mutate((d) => {
      d.actions.push({ id: `A-${Date.now()}-${i}`, source: 'Gate', from: 'M2', title: g.title, detail: g.text });
    });
    notify('Added to the Continuous Improvement queue (arrives in M9 "Detected").');
  };

  return (
    <>
      <ScreenIntro id="S2.3" goal="Convert a failed gate into an action: the smallest change that clears it." />
      <div role="radiogroup" aria-label="Target award path" className="flex gap-2">
        {([['six', 'Target: 6 years'], ['three', 'Target: 3 years']] as const).map(([k, label]) => (
          <button key={k} role="radio" aria-checked={path === k} type="button" onClick={() => setPath(k)}
            className={cn('rounded-md border px-3 py-1.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', path === k ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-sky')}>
            {label}
          </button>
        ))}
      </div>

      <Card title="Suggested changes">
        {list.length === 0 ? (
          <Callout tone="ok">Every gate for the {path === 'six' ? '6-year' : '3-year'} path is cleared at the current numbers.</Callout>
        ) : (
          <ul className="space-y-3">
            {list.map((g, i) => {
              const added = data.actions.some((a) => a.title === g.title && a.from === 'M2');
              return (
                <li key={`${g.gateId}-${i}`} className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 p-3">
                  <div className="min-w-0 flex-1">
                    <Chip tone="amber" className="mb-1">{g.gateId}</Chip>
                    <p className="text-sm text-slate-800">{g.text}</p>
                  </div>
                  <Btn size="sm" onClick={() => add(i)} disabled={added}>{added ? 'Added' : 'Add to Continuous Improvement plan'}</Btn>
                </li>
              );
            })}
          </ul>
        )}
        <Note>Computed with the same functions as the gates: PhD hires counted in CAY against the CAY and CAYm1 average; SFR hires counted in CAY against the 3-year average; grade gaps from the 75% / 60% marks lines (current PhD average {fmt(m.core.phd.average, 1)} of {fmt(m.core.rfAvg)} required).</Note>
      </Card>
      <ActionQueue />
    </>
  );
}

export default function Eligibility() {
  return (
    <ModulePage
      id="M2"
      screens={[
        { id: 'S2.1', label: 'Pre-qualifier checklist', render: () => <Checklist /> },
        { id: 'S2.2', label: 'Award-path panel', render: () => <AwardPath /> },
        { id: 'S2.3', label: 'Gap-closer', render: () => <GapCloser /> },
      ]}
    />
  );
}
