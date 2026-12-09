import { useNavigate } from 'react-router-dom';
import { ModulePage, Note, ScreenIntro } from '../components/Shell';
import { Btn, Callout, Card, Chip, Field, Select, TextInput, cn, td, th, ScrollTable } from '../components/ui';
import { yearHeader, yearLabel, offsetName, batchNames } from '../lib/model';
import { ROLES, MODULES } from '../lib/modules';
import { CRITERIA } from '../lib/register';
import { cayLabel, useStore } from '../store';
import type { RoleId, Tier } from '../types';

const TYPES = ['Institute of National Importance', 'Deemed University', 'University', 'Autonomous', 'Non-Autonomous (Affiliated)', 'Other'];
const OWNERS = ['Central Government', 'State Government', 'Government Aided', 'Self-financing', 'Other'];
const suggestTier = (t: string): Tier | null => (['Institute of National Importance', 'Deemed University', 'University', 'Autonomous'].includes(t) ? 'I' : t === 'Non-Autonomous (Affiliated)' ? 'II' : null);

function RoleChooser() {
  const { role, branch, users, switchUser } = useStore();
  const nav = useNavigate();
  // The account to switch to for a role: the one in the current department for HoD and Professor, otherwise the only one.
  const accountFor = (r: RoleId) => users.find((u) => u.status === 'active' && u.role === r && (!u.branch || u.branch === branch));
  return (
    <>
      <ScreenIntro id="S0.1" goal="Let the presenter switch persona without typing a password." />
      <Callout tone="info">Demo shortcut. Switching signs you in as that role's demo account without a password and is recorded in the audit trail. To test the real sign-in, sign out and use the sign-in page.</Callout>
      <Card pad={false}>
        <ScrollTable className="w-full">
          <thead><tr><th className={th}>Role</th><th className={th}>Cares about</th><th className={th}>Lands on</th><th className={th}>Can edit</th><th className={th} /></tr></thead>
          <tbody>
            {ROLES.map((r) => (
              <tr key={r.id} className={cn(role === r.id && 'bg-sky-50')}>
                <td className={cn(td, 'font-semibold text-navy')}>{r.label}</td>
                <td className={td}>{r.cares}</td>
                <td className={td}>{MODULES.find((m) => m.path === r.landing)?.nav ?? 'Dashboard'}</td>
                <td className={td}>{r.editable.length ? r.editable.join(', ') : 'none (read-only)'}</td>
                <td className={td}>{(() => {
                  const acct = accountFor(r.id);
                  return <Btn size="sm" variant={role === r.id ? 'ghost' : 'outline'} disabled={role === r.id || !acct} title={acct ? acct.email : 'No active account for this role'}
                    onClick={() => { if (acct) { switchUser(acct.id); nav(r.landing); } }}>{role === r.id ? 'Current' : 'Use this role'}</Btn>;
                })()}</td>
              </tr>
            ))}
          </tbody>
        </ScrollTable>
      </Card>
    </>
  );
}

function InstituteProfile() {
  const { data, mutate } = useStore();
  const i = data.institute;
  const set = <K extends keyof typeof i>(k: K, v: (typeof i)[K]) => mutate((d) => { d.institute[k] = v; });
  const applying = data.programs.filter((p) => !data.allied.includes(p.name));
  const alliedCandidates = data.programs.filter((p) => p.name !== data.programs[0].name);

  return (
    <>
      <ScreenIntro id="S0.2" goal="Capture institute facts once; reuse them in the SAR and DCS." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Institute (SAR Part A)">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name"><TextInput ariaLabel="Institute name" value={i.name} onChange={(v) => set('name', v)} /></Field>
            <Field label="Year of establishment"><TextInput ariaLabel="Year of establishment" value={String(i.established)} onChange={(v) => set('established', Number(v) || 0)} /></Field>
            <Field label="Location"><TextInput ariaLabel="Location" value={i.location} onChange={(v) => set('location', v)} /></Field>
            <Field label="Address"><TextInput ariaLabel="Address" value={i.address} onChange={(v) => set('address', v)} /></Field>
            <Field label="Website"><TextInput ariaLabel="Website" value={i.website} onChange={(v) => set('website', v)} /></Field>
            <Field label="Email"><TextInput ariaLabel="Email" value={i.email} onChange={(v) => set('email', v)} /></Field>
            <Field label="Phone"><TextInput ariaLabel="Phone" value={i.phone} onChange={(v) => set('phone', v)} /></Field>
            <Field label="Affiliating university (if any)"><TextInput ariaLabel="Affiliating university" value={i.university} onChange={(v) => set('university', v)} /></Field>
            <Field label="Institution type" hint={suggestTier(i.type) ? `Suggests Tier ${suggestTier(i.type)}` : 'Tier depends on the case'}>
              <Select ariaLabel="Institution type" value={i.type} onChange={(v) => set('type', v)} options={TYPES.map((t) => ({ value: t, label: t }))} className="w-full" />
            </Field>
            <Field label="Ownership"><Select ariaLabel="Ownership" value={i.ownership} onChange={(v) => set('ownership', v)} options={OWNERS.map((t) => ({ value: t, label: t }))} className="w-full" /></Field>
          </div>
        </Card>

        <div className="space-y-4">
          <Card title="Head of institution and contacts">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Head of institution"><TextInput ariaLabel="Head of institution" value={i.head} onChange={(v) => set('head', v)} /></Field>
              <Field label="Designation"><TextInput ariaLabel="Designation" value={i.headDesignation} onChange={(v) => set('headDesignation', v)} /></Field>
              <Field label="Appointment status"><TextInput ariaLabel="Appointment status" value={i.headAppointment} onChange={(v) => set('headAppointment', v)} /></Field>
              <Field label="NBA coordinator contact"><TextInput ariaLabel="NBA coordinator" value={i.coordinator} onChange={(v) => set('coordinator', v)} /></Field>
            </div>
          </Card>
          <Card title="Head of Department (feeds pre-qualifier PQ6)">
            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={data.hod.regular} onChange={(e) => mutate((d) => { d.hod.regular = e.target.checked; })} className="h-4 w-4 accent-[#2b5280]" /> Regular appointment</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={data.hod.phd} onChange={(e) => mutate((d) => { d.hod.phd = e.target.checked; })} className="h-4 w-4 accent-[#2b5280]" /> Holds a PhD in CAY</label>
            </div>
            <Note>Name withheld: the prototype holds no personal names.</Note>
          </Card>
        </div>
      </div>

      <Card title="Programs offered (Table A7)" pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px]">
            <thead><tr>{['Level', 'Program (must match approval letters)', 'Start', 'Closure', 'Department', 'Sanctioned intake, last 5 years', 'AICTE approval'].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody>
              {data.programs.map((p) => (
                <tr key={p.name}>
                  <td className={td}>{p.level}</td><td className={td}>{p.name}</td><td className={td}>{p.start}</td><td className={td}>{p.closure}</td>
                  <td className={td}>{p.dept}</td><td className={td}>{p.intake.join(' · ')}</td><td className={td}>{p.approval}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Programs applying (Table A8.1, up to 5)">
          <ul className="space-y-1 text-sm">
            {applying.slice(0, 5).map((p) => <li key={p.name} className="flex items-center gap-2"><Chip tone="sky">Applying</Chip>{p.name}</li>)}
          </ul>
          <Note>Management and MCA can be clubbed with others. Lateral entry: 6 per year (CSE).</Note>
        </Card>
        <Card title="Allied departments / clusters (Tables A8.2 / A9.2)">
          <ul className="space-y-2 text-sm">
            {alliedCandidates.map((p) => (
              <li key={p.name}>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={data.allied.includes(p.name)}
                    onChange={(e) => mutate((d) => { d.allied = e.target.checked ? [...d.allied, p.name] : d.allied.filter((x) => x !== p.name); })} />
                  {p.name} <span className="text-xs text-slate-500">(intake {p.intake[0]})</span>
                </label>
              </li>
            ))}
          </ul>
          <Note>SFR and faculty tables depend on this list; it also sets N in the Professor/Associate rule (PQ3).</Note>
        </Card>
      </div>
    </>
  );
}

function TierProgram() {
  const { tier, setTier, data, mutate, resetData, notify } = useStore();
  const program = data.programs[0].name;
  const sug = suggestTier(data.institute.type);
  return (
    <>
      <ScreenIntro id="S0.3" goal="One global switch that re-skins the whole prototype." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Tier toggle">
          <div role="radiogroup" aria-label="Tier" className="mb-3 flex w-fit overflow-hidden rounded-md border border-navy text-sm font-semibold">
            {(['I', 'II'] as Tier[]).map((t) => (
              <button key={t} role="radio" aria-checked={tier === t} type="button" onClick={() => setTier(t)} className={cn('px-5 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', tier === t ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-navy-50')}>Tier {t}</button>
            ))}
          </div>
          <p className="text-sm text-slate-700">Suggested from institution type <strong>{data.institute.type}</strong>: {sug ? <strong>Tier {sug}</strong> : 'either tier, depending on the case'}.</p>
          <p className="mt-2 text-xs text-slate-600">A newly autonomous institute may use Tier II until 1 July of its fourth academic year, then must apply under Tier I. Tier is a property of the application, not the institution.</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>Sub-criterion marks and clause numbers (1.2, 6.1, 6.2, 7.1, 7.5, 8.3, 8.4, 9.3, 9.6)</li>
            <li>Rubric parts and the decision-rule panel</li>
            <li>Evaluation-form wording and the DCS "Tier" field</li>
          </ul>
          <p className="mt-3 text-xs text-slate-600">Tier I and Tier II marks are never mixed: switching recomputes the scorecard from the same underlying data.</p>
        </Card>

        <div className="space-y-4">
          <Card title="Program selector">
            <Select ariaLabel="Program" value={program} onChange={() => undefined} options={[{ value: program, label: program }]} className="w-full" />
            <p className="mt-2 text-xs text-slate-600">Each program keeps its own criteria 1 to 8 data. Criterion 9 is institute-level except 9.8 (program budget). Each branch has its own sample data; switch branch from the top bar.</p>
          </Card>
          <Card title="Eligibility strip inputs">
            <div className="space-y-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={data.institute.programFullTime} onChange={(e) => mutate((d) => { d.institute.programFullTime = e.target.checked; })} /> Full-time program (part-time is not considered)</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#2b5280]" checked={data.institute.programTitleMatches} onChange={(e) => mutate((d) => { d.institute.programTitleMatches = e.target.checked; })} /> Program title matches the approval letters</label>
            </div>
          </Card>
          <Card title="Sample data">
            <Btn variant="outline" onClick={() => { resetData(); notify('Sample data restored.'); }}>Restore sample data</Btn>
            <Note>Edits live in memory only; a page reload also restores the sample. Nothing is sent to a server.</Note>
          </Card>
        </div>
      </div>
    </>
  );
}

function AcademicYear() {
  const { cayStart, setCay } = useStore();
  const rows = [0, 1, 2, 3, 4, 5, 6];
  const opts = [2024, 2025, 2026, 2027].map((y) => ({ value: y, label: cayLabel(y) }));
  return (
    <>
      <ScreenIntro id="S0.4" goal="Make CAY / CAYm1 / … labels unambiguous." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Current Academic Year (CAY)">
          <Field label="CAY"><Select ariaLabel="Current Academic Year" value={cayStart} onChange={setCay} options={opts} /></Field>
          <p className="mt-3 text-sm text-slate-700">Every table shows both label and calendar year, for example <strong>{yearHeader(cayStart, 1)}</strong>.</p>
          <ScrollTable className="mt-3 w-full">
            <thead><tr><th className={th}>Label</th><th className={th}>Academic year</th></tr></thead>
            <tbody>
              {rows.map((k) => <tr key={k}><td className={td}>{offsetName(k)}</td><td className={td}>{yearLabel(cayStart, k)}</td></tr>)}
              {batchNames.map((b, i) => <tr key={b}><td className={td}>{b} <span className="text-xs text-slate-500">(graduating batch)</span></td><td className={td}>{yearLabel(cayStart, i + 1)}</td></tr>)}
            </tbody>
          </ScrollTable>
        </Card>
        <Card title="Assessment windows">
          <ul className="space-y-2 text-sm text-slate-700">
            <li><Chip tone="sky">CAYm1 to CAYm3</Chip> Most criteria: curriculum records, attainment files, students' performance details, contributions, improvement.</li>
            <li><Chip tone="sky">CAY, CAYm1, CAYm2</Chip> SFR, enrolment ratio and faculty gates.</li>
            <li><Chip tone="sky">CAY, CAYm1</Chip> PhD share and Professor/Associate rule.</li>
            <li><Chip tone="sky">LYG, LYGm1, LYGm2</Chip> Success rate and placement (last three graduating batches).</li>
          </ul>
          <p className="mt-3 text-xs text-slate-600">If accreditation is granted it starts 1 January {cayStart + 2} and runs 3 or 6 calendar years. The criteria register has {CRITERIA.length} criteria in both tiers.</p>
        </Card>
      </div>
    </>
  );
}

export default function Setup() {
  return (
    <ModulePage
      id="M0"
      screens={[
        { id: 'S0.1', label: 'Role chooser', render: () => <RoleChooser /> },
        { id: 'S0.2', label: 'Institute profile', render: () => <InstituteProfile /> },
        { id: 'S0.3', label: 'Tier and program', render: () => <TierProgram /> },
        { id: 'S0.4', label: 'Academic-year context', render: () => <AcademicYear /> },
      ]}
    />
  );
}
