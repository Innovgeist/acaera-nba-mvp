import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { STATUS_LABEL, STATUS_TONE } from '../components/Drawer';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Card, Chip, ProgressBar, Select, cn, td, th, ScrollTable } from '../components/ui';
import { branchOfFile, liveDocs, yearState, type YearState } from '../lib/docs';
import FileDetail from './EvidenceDetail';
import { evidenceFor, fileScore, offsetName, yearLabel } from '../lib/model';
import { CRITERIA, REGISTER, linkMatches, rowId, rowsFor, rubricParts } from '../lib/register';
import { useModel, useStore } from '../store';
import type { EvidenceFile, FileStatus } from '../types';

const cov = (f: EvidenceFile) => f.coverage.filter(Boolean).length;

/** Year column header: the NBA code (used in file names) with the real academic year under it. */
function YearHead({ k }: { k: number }) {
  const cayStart = useStore((x) => x.cayStart);
  return <th className={th} title={`${offsetName(k)}: the assessment year ${k} before the current one`}>{offsetName(k)}<span className="block text-[10px] font-normal text-slate-600">{yearLabel(cayStart, k)}</span></th>;
}

function useFileRows() {
  const tier = useStore((s) => s.tier);
  return (f: EvidenceFile) => rowsFor(tier).filter((r) => f.links.some((l) => linkMatches(l, r)));
}

function Tracker() {
  const m = useModel();
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const [, setSp] = useSearchParams();
  const rowsOf = useFileRows();
  const [scope, setScope] = useState<'All' | 'Institute' | 'Program'>('All');
  const [status, setStatus] = useState<'All' | FileStatus>('All');
  const [owner, setOwner] = useState('All');
  const [crit, setCrit] = useState(0);

  const files = data.files.filter((f) =>
    (scope === 'All' || f.scope === scope) && (status === 'All' || f.status === status) &&
    (owner === 'All' || (owner === 'Unassigned' ? !f.owner : f.owner === owner)) &&
    (crit === 0 || rowsOf(f).some((r) => r.c === crit)));
  const overall = data.files.reduce((a, f) => a + fileScore(f), 0) / data.files.length;
  const perCrit = CRITERIA.map((c) => {
    const rs = m.criteria.find((x) => x.id === c.id)!.rows.filter((r) => r.completeness !== null);
    return { id: c.id, pct: rs.length ? (rs.reduce((a, r) => a + (r.completeness ?? 0), 0) / rs.length) * 100 : 0 };
  });
  const owners = ['All', 'Unassigned', ...Array.from(new Set(data.files.map((f) => f.owner).filter(Boolean)))];

  return (
    <>
      <ScreenIntro id="S11.1" goal="38 files, one table: 10 institute files (I.1 to I.10) and 28 program files (P.1 to P.28)." />
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card title="Completeness">
          <p className="text-3xl font-bold text-navy">{Math.round(overall * 100)}%</p>
          <p className="mb-3 text-xs text-slate-600">overall, three-year coverage weighted</p>
          <ul className="space-y-1.5">
            {perCrit.map((p) => (
              <li key={p.id} className="text-xs">
                <div className="flex justify-between"><span>Criterion {p.id}</span><span>{Math.round(p.pct)}%</span></div>
                <ProgressBar pct={p.pct} tone={p.pct >= 90 ? 'green' : p.pct >= 60 ? 'amber' : 'red'} label={`Criterion ${p.id} evidence`} />
              </li>
            ))}
          </ul>
        </Card>
        <Card
          title={`Files (${files.length})`}
          right={
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Select ariaLabel="Scope filter" value={scope} onChange={setScope} options={[{ value: 'All' as const, label: 'All files' }, { value: 'Institute' as const, label: 'Institute' }, { value: 'Program' as const, label: 'Program' }]} />
              <Select ariaLabel="Owner filter" value={owner} onChange={setOwner} options={owners.map((o) => ({ value: o, label: o === 'All' ? 'Any owner' : o }))} />
              <Select ariaLabel="Status filter" value={status} onChange={setStatus} options={[{ value: 'All' as const, label: 'Any status' }, ...(Object.keys(STATUS_LABEL) as FileStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))]} />
              <Select ariaLabel="Criterion filter" value={crit} onChange={setCrit} options={[{ value: 0, label: 'Any criterion' }, ...CRITERIA.map((c) => ({ value: c.id, label: `Criterion ${c.id}` }))]} />
            </div>
          }
          pad={false}
        >
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full min-w-[980px]">
              <thead className="sticky top-0"><tr>{['File', 'Title', 'Sub-criteria', 'Owner', 'Status', 'CAYm1', 'CAYm2', 'CAYm3', 'Updated', 'Evidence'].map((h) => (h.startsWith('CAYm') ? <YearHead key={h} k={Number(h.slice(4))} /> : <th key={h} className={th}>{h}</th>))}</tr></thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id} className="cursor-pointer hover:bg-sky-50" onClick={() => setSp({ s: 'S11.2', f: f.id })}>
                    <td className={cn(td, 'font-bold text-sky-700')}>{f.id}</td>
                    <td className={cn(td, 'max-w-[280px]')}>{f.title}</td>
                    <td className={cn(td, 'text-xs text-slate-600')}>{rowsOf(f).map((r) => (tier === 'II' ? r.ref2 : r.ref1)).slice(0, 8).join(', ')}{rowsOf(f).length > 8 ? '…' : ''}</td>
                    <td className={td}>{f.owner || <Chip tone="red">Unassigned</Chip>}</td>
                    <td className={td}><Chip tone={STATUS_TONE[f.status]}>{STATUS_LABEL[f.status]}</Chip></td>
                    {f.coverage.map((c, i) => <td key={i} className={cn(td, 'text-center')}>{c ? <Check size={15} className="inline text-emerald-700" aria-label="covered" /> : <Minus size={15} className="inline text-red-600" aria-label="missing" />}</td>)}
                    <td className={cn(td, 'whitespace-nowrap')}>{f.updated}</td>
                    <td className={cn(td, 'text-right')}>{f.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <Note>Annexure VI is printed in the Tier I manual; the same list is assumed for Tier II until the Tier II manual is checked. Owners are suggestions, not an NBA requirement. Click a row for the file detail.</Note>
    </>
  );
}

function Slots() {
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const openDrawer = useStore((s) => s.openDrawer);
  const rows = rowsFor(tier);
  const [rid, setRid] = useState(rowId(rows.find((r) => r.ref2 === '5.1' || r.ref1 === '5.1')!));
  const row = REGISTER.find((r) => rowId(r) === rid) ?? rows[0];
  const ev = evidenceFor(data, row);
  const slots = row.evidence.split(',').map((s) => s.trim()).filter(Boolean);
  const reuse = data.files.filter((f) => rows.filter((r) => f.links.some((l) => linkMatches(l, r))).length > 1).slice(0, 6);
  return (
    <>
      <ScreenIntro id="S11.3" goal="Reusable evidence slots on every sub-criterion." />
      <Card title="Slots for one sub-criterion">
        <Select ariaLabel="Sub-criterion" value={rid} onChange={setRid} options={rows.map((r) => ({ value: rowId(r), label: `${tier === 'II' ? r.ref2 : r.ref1} ${r.title}`.slice(0, 90) }))} className="mb-3 max-w-full" />
        <ScrollTable className="w-full"><thead><tr><th className={th}>Slot (exhibit to be observed)</th><th className={th}>Status</th><th className={th}>Files</th></tr></thead>
          <tbody>{slots.map((s) => {
            const st: FileStatus = ev.completeness === null ? 'not_started' : ev.completeness >= 0.999 ? 'reviewed' : ev.completeness > 0 ? 'in_progress' : 'not_started';
            return <tr key={s}><td className={td}>{s}</td><td className={td}><Chip tone={STATUS_TONE[st]}>{STATUS_LABEL[st]}</Chip></td><td className={cn(td, 'text-xs')}>{ev.files.map((f) => f.id).join(', ') || '—'}</td></tr>;
          })}</tbody></ScrollTable>
        <div className="mt-3"><Btn size="sm" variant="outline" onClick={() => openDrawer(rid)}>Open in drawer</Btn></div>
      </Card>
      <Card title="One file, many sub-criteria">
        <ul className="space-y-1 text-sm">
          {reuse.map((f) => <li key={f.id}><strong>{f.id}</strong> {f.title} <span className="text-xs text-slate-500">serves {rows.filter((r) => f.links.some((l) => linkMatches(l, r))).map((r) => (tier === 'II' ? r.ref2 : r.ref1)).join(', ')}</span></li>)}
        </ul>
        <Note>For example the faculty appointment letters (P.21) serve 5.1 to 5.5 and 8.3.</Note>
      </Card>
    </>
  );
}

function Alerts() {
  const data = useStore((s) => s.data);
  const [, setSp] = useSearchParams();
  type A = { f: EvidenceFile; rule: string; tone: 'red' | 'amber' };
  const alerts: A[] = [];
  data.files.forEach((f) => {
    if (f.status === 'stale') alerts.push({ f, rule: 'Older than the assessment window', tone: 'red' });
    if (f.status !== 'not_started' && cov(f) < 3 && f.status !== 'stale') alerts.push({ f, rule: `Missing for ${3 - cov(f)} of the last 3 years (${f.coverage.map((c, i) => (c ? '' : offsetName(i + 1))).filter(Boolean).join(', ')})`, tone: 'amber' });
    if (f.status === 'not_started') alerts.push({ f, rule: 'Not started: missing for all 3 years', tone: 'red' });
    if (!f.owner) alerts.push({ f, rule: 'Owner not assigned', tone: 'red' });
  });
  return (
    <>
      <ScreenIntro id="S11.4" goal="Nudges: missing, stale, unowned." />
      <Card title={`${alerts.length} alerts`} pad={false}>
        <ScrollTable className="w-full"><thead><tr><th className={th}>File</th><th className={th}>Title</th><th className={th}>Rule triggered</th><th className={th}>Owner</th></tr></thead>
          <tbody>{alerts.map((a, i) => (
            <tr key={i} className="cursor-pointer hover:bg-sky-50" onClick={() => setSp({ s: 'S11.2', f: a.f.id })}>
              <td className={cn(td, 'font-bold text-sky-700')}>{a.f.id}</td><td className={cn(td, 'max-w-[320px]')}>{a.f.title}</td>
              <td className={td}><Chip tone={a.tone}>{a.rule}</Chip></td><td className={td}>{a.f.owner || '—'}</td></tr>
          ))}</tbody></ScrollTable>
      </Card>
    </>
  );
}

const YEAR_CELL: Record<YearState, { label: string; tone: 'green' | 'sky' | 'slate' | 'amber' | 'red' }> = {
  verified: { label: 'Verified', tone: 'green' },
  submitted: { label: 'Submitted', tone: 'sky' },
  draft: { label: 'Draft', tone: 'slate' },
  outdated: { label: 'Outdated', tone: 'amber' },
  missing: { label: 'Missing', tone: 'red' },
};

/** S11.5: every file against the three years NBA looks at. Click a cell to open that file. */
function YearGrid() {
  const data = useStore((s) => s.data);
  const branch = useStore((s) => s.branch);
  const documents = useStore((s) => s.documents);
  const [, setSp] = useSearchParams();
  const [scope, setScope] = useState<'All' | 'Institute' | 'Program'>('All');
  const [gapsOnly, setGapsOnly] = useState(false);

  const rows = data.files
    .filter((f) => scope === 'All' || f.scope === scope)
    .map((f) => {
      const live = liveDocs(documents, f.id, branchOfFile(f, branch));
      return { f, cells: [1, 2, 3].map((y) => yearState(live, y)) };
    })
    .filter((r) => !gapsOnly || r.cells.some((c) => c !== 'verified'));
  const all = data.files.length * 3;
  const done = data.files.flatMap((f) => { const live = liveDocs(documents, f.id, branchOfFile(f, branch)); return [1, 2, 3].map((y) => yearState(live, y)); });
  const count = (s: YearState) => done.filter((c) => c === s).length;

  return (
    <>
      <ScreenIntro id="S11.5" goal="Each file against CAYm1, CAYm2 and CAYm3: what is verified, submitted or missing." />
      <Card title={`${all} cells`}>
        <ul className="flex flex-wrap gap-3 text-sm">
          {(Object.keys(YEAR_CELL) as YearState[]).map((s) => (
            <li key={s} className="flex items-center gap-1.5"><Chip tone={YEAR_CELL[s].tone}>{YEAR_CELL[s].label}</Chip><strong>{count(s)}</strong></li>
          ))}
        </ul>
      </Card>
      <Card
        title={`Files (${rows.length})`}
        right={
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <Select ariaLabel="Scope filter" value={scope} onChange={setScope} options={[{ value: 'All' as const, label: 'All files' }, { value: 'Institute' as const, label: 'Institute' }, { value: 'Program' as const, label: 'Program' }]} />
            <label className="flex items-center gap-1.5"><input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={gapsOnly} onChange={(e) => setGapsOnly(e.target.checked)} /> Only files with something missing or unverified</label>
          </div>
        }
        pad={false}
      >
        <div className="max-h-[600px] overflow-auto">
          <table className="w-full min-w-[760px]">
            <thead className="sticky top-0"><tr>{['File', 'Title', 'Owner', 'CAYm1', 'CAYm2', 'CAYm3'].map((h) => (h.startsWith('CAYm') ? <YearHead key={h} k={Number(h.slice(4))} /> : <th key={h} className={th}>{h}</th>))}</tr></thead>
            <tbody>
              {rows.map(({ f, cells }) => (
                <tr key={f.id} className="cursor-pointer hover:bg-sky-50" onClick={() => setSp({ s: 'S11.2', f: f.id })}>
                  <td className={cn(td, 'font-bold text-sky-700')}>{f.id}</td>
                  <td className={cn(td, 'max-w-[300px]')}>{f.title}</td>
                  <td className={td}>{f.owner || <Chip tone="red">Unassigned</Chip>}</td>
                  {cells.map((c, i) => <td key={i} className={td}><Chip tone={YEAR_CELL[c].tone}>{YEAR_CELL[c].label}</Chip></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

export default function Evidence() {
  return (
    <ModulePage
      id="M11"
      screens={[
        { id: 'S11.1', label: 'File tracker', render: () => <Tracker /> },
        { id: 'S11.2', label: 'File detail', render: () => <FileDetail /> },
        { id: 'S11.5', label: 'Year grid', render: () => <YearGrid /> },
        { id: 'S11.3', label: 'Evidence slots', render: () => <Slots /> },
        { id: 'S11.4', label: 'Stale and missing alerts', render: () => <Alerts /> },
      ]}
    />
  );
}
