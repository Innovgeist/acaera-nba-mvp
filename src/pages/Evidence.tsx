import { Check, Minus, Upload } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { STATUS_LABEL, STATUS_TONE } from '../components/Drawer';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Card, Chip, ProgressBar, Select, TextInput, cn, td, th } from '../components/ui';
import { evidenceFor, fileScore, offsetName } from '../lib/model';
import { CRITERIA, REGISTER, linkMatches, rowId, rowsFor, rubricParts } from '../lib/register';
import { useModel, useStore } from '../store';
import type { EvidenceFile, FileStatus } from '../types';

const cov = (f: EvidenceFile) => f.coverage.filter(Boolean).length;
const OWNERS = ['Registrar / HR', 'Registrar', 'HR', 'IQAC', 'T&P', 'Accounts', 'Librarian', 'HoD', 'HoD / Faculty', 'Faculty', 'Faculty / HoD', 'HoD / IQAC', 'Project coordinator', 'Admissions', 'Exam cell', 'Research cell', 'Lab in-charges'];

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
              <thead className="sticky top-0"><tr>{['File', 'Title', 'Sub-criteria', 'Owner', 'Status', 'CAYm1', 'CAYm2', 'CAYm3', 'Updated', 'Evidence'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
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

function Detail() {
  const data = useStore((s) => s.data);
  const mutate = useStore((s) => s.mutate);
  const notify = useStore((s) => s.notify);
  const tier = useStore((s) => s.tier);
  const [sp, setSp] = useSearchParams();
  const rowsOf = useFileRows();
  const id = sp.get('f') ?? data.files[0].id;
  const idx = data.files.findIndex((f) => f.id === id);
  const f = data.files[idx];
  const [url, setUrl] = useState('');
  const [years, setYears] = useState<[boolean, boolean, boolean]>([true, true, true]);
  const [linkRow, setLinkRow] = useState('');
  const linked = rowsOf(f);
  const candidates = rowsFor(tier).filter((r) => !linked.includes(r));
  const patch = (fn: (x: EvidenceFile) => void) => mutate((d) => { fn(d.files[idx]); });

  const addEvidence = (name: string) => patch((x) => {
    x.uploads.push(name);
    x.evidence += 1;
    x.coverage = x.coverage.map((c, i) => c || years[i]) as [boolean, boolean, boolean];
    if (x.status === 'not_started' || x.status === 'stale') x.status = x.coverage.every(Boolean) ? 'uploaded' : 'in_progress';
    else if (x.coverage.every(Boolean) && x.status === 'in_progress') x.status = 'uploaded';
    x.updated = '20 Nov 2026';
  });

  return (
    <>
      <ScreenIntro id="S11.2" goal="Upload and review." />
      <Select ariaLabel="Choose file" value={id} onChange={(v) => setSp({ s: 'S11.2', f: v })} options={data.files.map((x) => ({ value: x.id, label: `${x.id} · ${x.title.slice(0, 70)}` }))} className="max-w-full" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={<span>{f.id} · {f.scope} file</span>} right={<Chip tone={STATUS_TONE[f.status]}>{STATUS_LABEL[f.status]}</Chip>}>
          <p className="mb-3 text-sm text-slate-800">{f.title}</p>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div><dt className="text-xs text-slate-600">Last updated</dt><dd>{f.updated}</dd></div>
            <div><dt className="text-xs text-slate-600">Evidence items</dt><dd>{f.evidence}</dd></div>
            <div><dt className="text-xs text-slate-600">Three-year coverage</dt><dd>{f.coverage.map((c, i) => `${offsetName(i + 1)} ${c ? '✓' : '✗'}`).join(' · ')}</dd></div>
            <div>
              <dt className="text-xs text-slate-600">Owner</dt>
              <dd><Select ariaLabel="Assign owner" value={f.owner} onChange={(v) => patch((x) => { x.owner = v; })} options={[{ value: '', label: 'Unassigned' }, ...Array.from(new Set([...OWNERS, f.owner].filter(Boolean))).map((o) => ({ value: o, label: o }))]} /></dd>
            </div>
          </dl>
          {f.note && <p className="mt-2 text-xs text-red-800">{f.note}</p>}
          {f.uploads.length > 0 && <ul className="mt-3 list-disc pl-5 text-xs text-slate-700">{f.uploads.map((u, i) => <li key={i}>{u}</li>)}</ul>}
        </Card>

        <Card title="Actions">
          <div className="space-y-3 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-slate-600">Years covered by this item:</span>
              {[1, 2, 3].map((k) => (
                <label key={k} className="flex items-center gap-1"><input type="checkbox" className="h-4 w-4 accent-[#1a425f]" checked={years[k - 1]} onChange={(e) => setYears((y) => y.map((v, i) => (i === k - 1 ? e.target.checked : v)) as [boolean, boolean, boolean])} />{offsetName(k)}</label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => { addEvidence(`sample_document_${f.uploads.length + 1}.pdf (simulated upload)`); notify('Upload simulated; no file leaves your browser.'); }}><Upload size={14} aria-hidden /> Upload file</Btn>
              <Btn variant="outline" disabled={f.status === 'not_started'} onClick={() => { patch((x) => { x.status = 'reviewed'; x.updated = '20 Nov 2026'; }); notify(`${f.id} marked reviewed.`); }}>Mark reviewed</Btn>
            </div>
            <div className="flex gap-2"><TextInput ariaLabel="Link URL" value={url} onChange={setUrl} placeholder="https://… (link URL)" /><Btn variant="outline" disabled={!url} onClick={() => { addEvidence(`Link: ${url}`); setUrl(''); }}>Link URL</Btn></div>
            <label className="block text-xs font-semibold text-slate-600">Note
              <textarea aria-label="Note" rows={2} value={f.note} onChange={(e) => patch((x) => { x.note = e.target.value; })} className="mt-1 w-full rounded border border-slate-300 p-2 text-sm font-normal focus:border-sky focus:outline-none focus:ring-1 focus:ring-sky" />
            </label>
          </div>
        </Card>
      </div>

      <Card title={`Sub-criteria this file supports (Tier ${tier})`} pad={false}>
        <table className="w-full"><thead><tr><th className={th}>Clause</th><th className={th}>Sub-criterion</th><th className={th}>Rubric parts supported</th></tr></thead>
          <tbody>
            {linked.map((r) => (
              <tr key={rowId(r)}><td className={cn(td, 'font-semibold text-sky-700')}>{tier === 'II' ? r.ref2 : r.ref1}</td><td className={td}>{r.title}</td>
                <td className={td}>{rubricParts(r, tier).map((p) => <Chip key={p.key} tone="sky" className="mr-1">{p.key} {p.marks}</Chip>)}</td></tr>
            ))}
          </tbody></table>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-3 text-sm">
          <Select ariaLabel="Link to sub-criterion" value={linkRow} onChange={setLinkRow} options={[{ value: '', label: 'Link to another sub-criterion…' }, ...candidates.map((r) => ({ value: rowId(r), label: `${tier === 'II' ? r.ref2 : r.ref1} ${r.title}`.slice(0, 80) }))]} className="max-w-md" />
          <Btn size="sm" disabled={!linkRow} onClick={() => { patch((x) => { x.links.push(`id:${linkRow}`); }); setLinkRow(''); notify('Linked: sub-criterion evidence completeness and the dashboard have updated.'); }}>Link</Btn>
        </div>
      </Card>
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
        <table className="w-full"><thead><tr><th className={th}>Slot (exhibit to be observed)</th><th className={th}>Status</th><th className={th}>Files</th></tr></thead>
          <tbody>{slots.map((s) => {
            const st: FileStatus = ev.completeness === null ? 'not_started' : ev.completeness >= 0.999 ? 'reviewed' : ev.completeness > 0 ? 'in_progress' : 'not_started';
            return <tr key={s}><td className={td}>{s}</td><td className={td}><Chip tone={STATUS_TONE[st]}>{STATUS_LABEL[st]}</Chip></td><td className={cn(td, 'text-xs')}>{ev.files.map((f) => f.id).join(', ') || '—'}</td></tr>;
          })}</tbody></table>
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
        <table className="w-full"><thead><tr><th className={th}>File</th><th className={th}>Title</th><th className={th}>Rule triggered</th><th className={th}>Owner</th></tr></thead>
          <tbody>{alerts.map((a, i) => (
            <tr key={i} className="cursor-pointer hover:bg-sky-50" onClick={() => setSp({ s: 'S11.2', f: a.f.id })}>
              <td className={cn(td, 'font-bold text-sky-700')}>{a.f.id}</td><td className={cn(td, 'max-w-[320px]')}>{a.f.title}</td>
              <td className={td}><Chip tone={a.tone}>{a.rule}</Chip></td><td className={td}>{a.f.owner || '—'}</td></tr>
          ))}</tbody></table>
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
        { id: 'S11.2', label: 'File detail', render: () => <Detail /> },
        { id: 'S11.3', label: 'Evidence slots', render: () => <Slots /> },
        { id: 'S11.4', label: 'Stale and missing alerts', render: () => <Alerts /> },
      ]}
    />
  );
}
