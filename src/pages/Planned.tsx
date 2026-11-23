import { useParams } from 'react-router-dom';
import { Callout, Card, Chip, RealityTag, SampleChip, cn, fmt1, td, tdNum, th } from '../components/ui';
import { MODULES, type ModuleId } from '../lib/modules';
import { useModel } from '../store';

/** Placeholder for modules outside this build (P1 / P2). Shows scope and the register rows only. */
export default function Planned() {
  const { id } = useParams();
  const m = useModel();
  const meta = MODULES.find((x) => x.id === (id as ModuleId));
  if (!meta) return <p>Unknown module.</p>;
  const rows = m.rows.filter((r) => meta.criteria?.includes(r.row.c));
  const shown = meta.id === 'M5' ? rows.filter((r) => r.row.c === 2 || /^3\.[1-6]$/.test(r.clause)) : rows;
  return (
    <div className="mx-auto max-w-[1000px] space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-bold text-sky-700">{meta.id} · Priority {meta.priority}</p>
        <h1 className="text-xl font-bold text-navy">{meta.name}</h1>
        <p className="mt-1 text-xs text-slate-600">NBA scope: {meta.scope}</p>
        <div className="mt-2 flex gap-2"><RealityTag tag={meta.reality} /><SampleChip /></div>
      </div>
      <Callout tone="info" title="Not part of this build">This module is in the {meta.priority === 'P1' ? 'second' : 'later'} build wave. This review covers the P0 modules only (M0, M1, M2, M4, M6, M7, M11, M13); its marks still appear on the dashboard.</Callout>
      {shown.length > 0 && (
        <Card title="Sub-criteria it will cover" pad={false}>
          <table className="w-full"><thead><tr><th className={th}>Clause</th><th className={th}>Sub-criterion</th><th className={cn(th, 'text-right')}>Max</th><th className={cn(th, 'text-right')}>Sample marks</th></tr></thead>
            <tbody>{shown.map((r) => <tr key={r.id}><td className={cn(td, 'font-semibold text-sky-700')}>{r.clause}</td><td className={td}>{r.title}</td><td className={tdNum}>{r.max}</td><td className={tdNum}>{fmt1(r.marks)}</td></tr>)}</tbody></table>
        </Card>
      )}
      {meta.criteria === undefined && <Chip>Cross-cutting module</Chip>}
    </div>
  );
}
