import { Download, Package, Printer } from 'lucide-react';
import { useState } from 'react';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Callout, Card, Chip, cn, fmt, td, tdNum, th, ScrollTable } from '../components/ui';
import { batchNames, yearHeader } from '../lib/model';
import { useActor, useCan, useModel, useStore } from '../store';
import { loadBlob, saveToDisk } from '../lib/docblobs';
import { buildPack, planPack, type PackResult } from '../lib/pack';

const PAN = '●●●●●●●●●●';

function Dcs() {
  const m = useModel();
  const data = useStore((s) => s.data);
  const cayStart = useStore((s) => s.cayStart);
  const tier = useStore((s) => s.tier);
  const c = m.core;
  const i = data.institute;
  const Sec = ({ id, title, children }: { id: string; title: string; children: React.ReactNode }) => (
    <Card title={<span><Chip tone="navy" className="mr-2">{id}</Chip>{title}</span>}>{children}</Card>
  );
  const T = ({ head, rows }: { head: string[]; rows: (string | number)[][] }) => (
    <div className="overflow-x-auto"><table className="w-full min-w-[480px]"><thead><tr>{head.map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((v, ci) => <td key={ci} className={ci === 0 ? td : tdNum}>{v}</td>)}</tr>)}</tbody></table></div>
  );
  const labs = [['IT Lab 1', 21, 1], ['IT Lab 2', 21, 1], ['Project Lab', 21, 1]];
  return (
    <>
      <ScreenIntro id="S13.1" goal="Mirror the e-NBA DCS layout so numbers can be fixed before they become public."><Chip tone="amber">Tier {tier}</Chip></ScreenIntro>
      <Callout tone="info">Privacy: PAN is masked and no student-level data appears, as in the real DCS. Every value below is read from the live calculators.</Callout>

      <Sec id="Part A" title="Institute profile and programs">
        <T head={['Item', 'Value']} rows={[['Institute', i.name], ['Established', i.established], ['Type / ownership', `${i.type} / ${i.ownership}`], ['Affiliating university', i.university], ['Tier (application)', tier], ['Programs applied', data.programs[0].name], ['Allied (A8.2)', data.allied.join(', ') || '—']]} />
      </Sec>

      <Sec id="Part B" title="Program details">
        <p className="mb-2 text-xs text-slate-600">B1 intake (5 years): {data.programs[0].intake.join(', ')} · B2 HoD: regular {data.hod.regular ? 'yes' : 'no'}, PhD {data.hod.phd ? 'yes' : 'no'} · B3 admissions and B4 to B9 below.</p>
        <T head={['B3 Year', 'N', 'N1', 'N2']} rows={[0, 1, 2].map((k) => [yearHeader(cayStart, k), data.admissions[k].n, data.admissions[k].n1, data.admissions[k].n2])} />
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          {[['B4 Enrolment ratio', `${fmt(c.er.average)}%`], ['B5 Success rate', `${fmt(c.sr.average)}%`], ['B6 API year 1', fmt(c.apiYears[0].average)], ['B7 API year 2', fmt(c.apiYears[1].average)], ['B8 API year 3', fmt(c.apiYears[2].average)], ['B9 Placement index', fmt(c.pl.average)]].map(([a, b]) => (
            <div key={a} className="rounded border border-slate-200 p-2"><p className="text-xs text-slate-600">{a}</p><p className="text-lg font-bold text-navy">{b}</p></div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-600">Batches: {batchNames.join(', ')}.</p>
      </Sec>

      <Sec id="Part C" title="Faculty (department + allied)">
        <T head={['Year', 'F', 'SFR (C2)', 'PhD', 'M.Tech', 'FQI (C3)', 'Prof', 'Assoc', 'Asst']} rows={c.years.map((y) => [yearHeader(cayStart, y.k), y.F, fmt(y.sfr), y.phd, y.mtech, fmt(y.fqi), y.prof, y.assoc, y.asst])} />
        <p className="mt-2 text-sm text-slate-700">Average SFR {fmt(c.sfrAvg.average)} · average FQI {fmt(c.fqiAvg.average)} · cadre marks (C4) {fmt(c.cadre.marks)} · visiting faculty (C5) hours {c.vis.hours.join(' / ')} · publications (C6) {data.contrib.publications.map((p) => `${p.j}J/${p.c}C/${p.b}B`).join(', ')} · sponsored (C7) {fmt(data.contrib.sponsoredLakh, 1)} lakh · consultancy (C8) {fmt(data.contrib.consultancyLakh, 1)} lakh · seed money (C9) {fmt(data.contrib.seedLakh, 1)} lakh</p>
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-semibold text-sky-700">C1 faculty details ({data.roster.filter((f) => f.joinK >= 0 && f.leaveK === undefined).length} current faculty)</summary>
          <div className="mt-2 max-h-72 overflow-auto"><table className="w-full min-w-[560px]"><thead><tr>{['ID', 'Dept', 'Degree', 'Designation', 'Nature', 'PAN'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>{data.roster.filter((f) => f.leaveK === undefined).map((f) => <tr key={f.id}><td className={td}>{f.id}</td><td className={td}>{f.dept}</td><td className={td}>{f.attrs[0].deg}</td><td className={td}>{f.attrs[0].desig}</td><td className={td}>{f.nature}</td><td className={cn(td, 'font-mono text-xs text-slate-500')}>{PAN}</td></tr>)}</tbody></table></div>
        </details>
      </Sec>

      <Sec id="Part D" title="Laboratories (static sample, module M8 is a later wave)">
        <T head={['Laboratory', 'Weekly utilisation (h)', 'Technical staff']} rows={labs as (string | number)[][]} />
      </Sec>
      <Sec id="Part E" title="First-year SFR, institute and program budget">
        <p className="text-sm text-slate-700">Not in this build: criterion 9 data belongs to module M10 (next wave).</p>
      </Sec>
    </>
  );
}

type Check = { name: string; status: 'ok' | 'warn' | 'fail'; detail: string };

function Consistency() {
  const m = useModel();
  const data = useStore((s) => s.data);
  const c = m.core;
  const y0 = c.years[0];
  const checks: Check[] = [];
  checks.push({
    name: 'Faculty counts: SFR table (F) vs cadre table (Prof + Assoc + Asst), CAY',
    status: y0.F === y0.prof + y0.assoc + y0.asst ? 'ok' : 'fail', detail: `F = ${y0.F}; cadre total = ${y0.prof + y0.assoc + y0.asst}`,
  });
  checks.push({
    name: 'Qualification table: PhD + M.Tech vs F, CAY',
    status: y0.phd + y0.mtech === y0.F ? 'ok' : 'warn', detail: `PhD ${y0.phd} + M.Tech ${y0.mtech} = ${y0.phd + y0.mtech}; F = ${y0.F}. Faculty with other degrees are not scored in 5.2.`,
  });
  checks.push({
    name: 'Retention: department faculty is part of the total faculty',
    status: c.ret.deptFaculty <= y0.F ? 'ok' : 'fail', detail: `${c.ret.deptFaculty} department faculty of ${y0.F}`,
  });
  checks.push({
    name: 'Part A sanctioned intake vs admissions table N (CAY)',
    status: data.programs[0].intake[0] === data.admissions[0].n ? 'ok' : 'fail', detail: `Part A ${data.programs[0].intake[0]} vs Table 4A ${data.admissions[0].n}`,
  });
  c.sr.batches.forEach((b, i) => {
    checks.push({
      name: `Batch base A (4.2) vs final-year students FS (4.6), ${batchNames[i]}`,
      status: b.base === c.pl.fs[i] ? 'ok' : 'warn', detail: `A = ${b.base}; FS = ${c.pl.fs[i]}. They describe the same batch and should normally agree.`,
    });
  });
  checks.push({
    name: 'Evidence behind success-rate and API (P.17)',
    status: data.files.find((f) => f.id === 'P.17')?.status === 'stale' ? 'warn' : 'ok', detail: 'File P.17 is older than the assessment window.',
  });
  checks.push({ name: 'Professional activities 4.7 are self-scored', status: 'warn', detail: 'No register-backed calculator; marks sit at the sample baseline.' });
  const bad = checks.filter((x) => x.status === 'fail').length;
  const warn = checks.filter((x) => x.status === 'warn').length;
  const tone = { ok: 'green', warn: 'amber', fail: 'red' } as const;
  return (
    <>
      <ScreenIntro id="S13.2" goal="Catch contradictions between DCS, SAR tables and module calculators." />
      <Callout tone={bad ? 'bad' : warn ? 'warn' : 'ok'}>{checks.length} checks: {checks.length - bad - warn} pass, {warn} warning, {bad} mismatch.</Callout>
      <Card pad={false}>
        <ScrollTable className="w-full"><thead><tr><th className={th}>Check</th><th className={th}>Result</th><th className={th}>Detail</th></tr></thead>
          <tbody>{checks.map((k) => <tr key={k.name}><td className={td}>{k.name}</td><td className={td}><Chip tone={tone[k.status]}>{k.status === 'ok' ? 'Pass' : k.status === 'warn' ? 'Warning' : 'Mismatch'}</Chip></td><td className={cn(td, 'text-xs text-slate-600')}>{k.detail}</td></tr>)}</tbody></ScrollTable>
      </Card>
      <Note>Edit a roster entry in M7 or an intake figure in M6 and re-open this screen to see a check change.</Note>
    </>
  );
}

function SarMap() {
  const data = useStore((s) => s.data);
  const done = data.courses.filter((c) => (c.assessed / c.roll) * 100 >= data.att.completenessPct).length / data.courses.length;
  const rows: [string, string, string, number | null][] = [
    ['A6 to A10, Annexure III', 'Institute profile, programs, allied departments, faculty and student counts', 'M0', 100],
    ['1.1.5.1', 'PEO x Mission matrix', 'M3', null],
    ['1.2.1.1, 1.2.2.1, 1.2.4.1', 'Course scheme, curriculum components, beyond-syllabus events', 'M3', null],
    ['1.3.2, 1.4.1.1, 1.4.2.1, 1.5.1', 'Course-PO/PSO mapping, course outcomes, CAM, PAM', 'M3', null],
    ['3.8.1, 3.8.2, 3.8.3', 'PO/PSO attainment: direct, indirect, overall', 'M4', Math.round(done * 100)],
    ['4A, 4B, 4C, 4.1.1, 4.2.1, 4.3.1 to 4.6.1', 'Admissions, graduation, enrolment, success rate, API, placement', 'M6', 100],
    ['5.1.1, 5.1.2, 5.2.1, 5.3.1, 5.5.1, Table 5A', 'SFR, qualification, cadre, retention, faculty details', 'M7', 100],
    ['6.x tables', 'Professional development, publications, patents, sponsored research, consultancy, seed money', 'M7', 100],
    ['7.1.1', 'Laboratories and technical manpower', 'M8', null],
    ['9.1.1, 9.7.x, 9.8.x', 'First-year SFR, institute budget, program budget', 'M10', null],
  ];
  return (
    <>
      <ScreenIntro id="S13.3" goal="Know what goes where." />
      <Card pad={false}>
        <ScrollTable className="w-full"><thead><tr><th className={th}>SAR table</th><th className={th}>Content</th><th className={th}>Owning module</th><th className={th}>Completeness</th><th className={th}>Last updated</th></tr></thead>
          <tbody>{rows.map(([t, d, mod, p]) => (
            <tr key={t}><td className={cn(td, 'font-semibold')}>{t}</td><td className={td}>{d}</td><td className={td}>{mod}</td>
              <td className={td}>{p === null ? <Chip>Not in this build</Chip> : <Chip tone={p >= 100 ? 'green' : 'amber'}>{p}%</Chip>}</td>
              <td className={td}>{p === null ? '—' : '20 Nov 2026 (sample)'}</td></tr>
          ))}</tbody></ScrollTable>
      </Card>
    </>
  );
}

function download(name: string, text: string, type: string) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    URL.revokeObjectURL(url);
  } catch { /* ignore */ }
}

function ExportPublish() {
  const m = useModel();
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const cayStart = useStore((s) => s.cayStart);
  const notify = useStore((s) => s.notify);
  const c = m.core;
  const [checked, setChecked] = useState<boolean[]>([false, false, false, false]);
  const steps = ['Download the DCS report from e-NBA after final e-SAR submission', 'Upload it on the college website', 'Add the link in the e-NBA profile', 'Confirm the link works'];

  const csv = () => {
    const rows: (string | number)[][] = [
      ['SAMPLE DATA - fictional college - not for submission'], ['Section', 'Item', 'Value'],
      ['A', 'Institute', data.institute.name], ['A', 'Tier', tier], ['A', 'CAY', `${cayStart}-${String((cayStart + 1) % 100).padStart(2, '0')}`],
      ['B4', 'Enrolment ratio (avg %)', fmt(c.er.average)], ['B5', 'Success rate (avg %)', fmt(c.sr.average)],
      ['B6', 'API year 1', fmt(c.apiYears[0].average)], ['B7', 'API year 2', fmt(c.apiYears[1].average)], ['B8', 'API year 3', fmt(c.apiYears[2].average)],
      ['B9', 'Placement index (avg)', fmt(c.pl.average)],
      ...c.years.map((y) => ['C2', `SFR ${yearHeader(cayStart, y.k)}`, fmt(y.sfr)] as (string | number)[]),
      ['C3', 'FQI (avg)', fmt(c.fqiAvg.average)], ['C4', 'Cadre marks', fmt(c.cadre.marks)],
      ['Total', 'Self-assessed marks (of 1000)', fmt(m.total)],
    ];
    download('acaera-dcs-sample.csv', rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
    notify('Sample DCS summary downloaded (CSV, opens in Excel).');
  };

  return (
    <>
      <ScreenIntro id="S13.4" goal="Practical hand-off." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Exports (static in this demo)">
          <div className="flex flex-wrap gap-2">
            <Btn onClick={csv}><Download size={14} aria-hidden /> Excel (CSV) summary</Btn>
            <Btn variant="outline" onClick={() => window.print()}><Printer size={14} aria-hidden /> Print / Save as PDF</Btn>
          </div>
          <Note>Both carry a SAMPLE DATA watermark or header. A real export would follow the order of the e-NBA data entry pages.</Note>
        </Card>
        <Card title="Publish checklist">
          <ul className="space-y-2 text-sm">
            {steps.map((s, i) => (
              <li key={s}><label className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#2b5280]" checked={checked[i]} onChange={(e) => setChecked((p) => p.map((v, j) => (j === i ? e.target.checked : v)))} />{s}</label></li>
            ))}
          </ul>
          <Callout tone="warn" className="mt-3">Acaera does not submit to e-NBA; the college keys or uploads data in the portal. No import interface is assumed.</Callout>
        </Card>
      </div>
    </>
  );
}

function VisitPack() {
  const actor = useActor();
  const allowed = useCan('pack.export');
  const documents = useStore((s) => s.documents);
  const users = useStore((s) => s.users);
  const files = useStore((s) => s.data.files);
  const branch = useStore((s) => s.branch);
  const log = useStore((s) => s.log);
  const notify = useStore((s) => s.notify);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [last, setLast] = useState<PackResult | null>(null);
  const plan = planPack(documents, actor, branch);
  const inst = plan.include.filter((d) => d.branch === 'College').length;
  const titleOf = (id: string) => files.find((f) => f.id === id)?.title ?? id;

  const make = async () => {
    setBusy(true); setErr('');
    try {
      const res = await buildPack(plan, {
        branch, titleOf, nameOf: (id) => (id === 'system' ? 'Sample data' : users.find((u) => u.id === id)?.displayName ?? 'Unknown'),
        load: (d, v) => loadBlob(d, v, titleOf(d.fileId)), generatedBy: users.find((u) => u.id === actor.userId)?.displayName ?? actor.role,
      });
      saveToDisk(new Blob([res.zip as BlobPart], { type: 'application/zip' }), res.name);
      log('pack.export', branch, `${res.count} documents`);
      setLast(res);
      notify(`Visit pack ready: ${res.count} documents.`);
    } catch { setErr('The pack could not be built. Try again.'); }
    setBusy(false);
  };

  if (!allowed) return <Callout tone="info">Your role cannot export the visit pack.</Callout>;
  return (
    <div className="space-y-3">
      <Card title={`Visit pack for ${branch}`} right={<Chip tone="sky">{plan.include.length} documents</Chip>}>
        <p className="text-sm text-slate-700">One ZIP for the visiting team: the approved and verified documents of {branch} and the institute files, with an index of what each one is, who uploaded it and its SHA-256 fingerprint.</p>
        <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
          <li className="rounded-md bg-navy-50 px-3 py-2"><span className="block text-xs text-slate-600">In the pack</span><strong className="text-lg text-navy">{plan.include.length}</strong><span className="block text-xs text-slate-600">{inst} institute, {plan.include.length - inst} {branch}</span></li>
          <li className="rounded-md bg-slate-50 px-3 py-2"><span className="block text-xs text-slate-600">Still in review</span><strong className="text-lg text-slate-800">{plan.left.notApproved}</strong><span className="block text-xs text-slate-600">left out until approved</span></li>
          <li className="rounded-md bg-slate-50 px-3 py-2"><span className="block text-xs text-slate-600">Marked personal data</span><strong className="text-lg text-slate-800">{plan.left.personalData}</strong><span className="block text-xs text-slate-600">never included</span></li>
          <li className="rounded-md bg-slate-50 px-3 py-2"><span className="block text-xs text-slate-600">Hidden from visitors</span><strong className="text-lg text-slate-800">{plan.left.notVisible}</strong><span className="block text-xs text-slate-600">not for the pack</span></li>
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Btn onClick={() => void make()} loading={busy} disabled={plan.include.length === 0}><Package size={14} aria-hidden /> Download visit pack (ZIP)</Btn>
          {plan.include.length === 0 && <span className="text-xs text-slate-600">Nothing is approved yet for this department.</span>}
          <span className="text-xs text-slate-500">Switch the branch in the top bar to build another department's pack.</span>
        </div>
        {err && <p role="alert" className="mt-2 text-xs font-semibold text-red-700">{err}</p>}
        {last && <Callout tone="ok" className="mt-3">Saved {last.name} with {last.count} documents, index.csv and README.txt.{last.missing.length > 0 && ` Left out because the stored file was missing: ${last.missing.join(', ')}.`}</Callout>}
      </Card>
    </div>
  );
}

export default function Export() {
  return (
    <ModulePage
      id="M13"
      screens={[
        { id: 'S13.1', label: 'DCS preview', render: () => <Dcs /> },
        { id: 'S13.2', label: 'Consistency checker', render: () => <Consistency /> },
        { id: 'S13.3', label: 'SAR table map', render: () => <SarMap /> },
        { id: 'S13.4', label: 'Export and publish', render: () => <ExportPublish /> },
        { id: 'S13.5', label: 'Visit pack', render: () => <VisitPack />, readOnlyOk: true },
      ]}
    />
  );
}
