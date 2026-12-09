import { Check, Copy, Download, KeyRound, Lock, ShieldCheck, Upload, UserPlus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Btn, Callout, Card, Chip, EmptyState, Field, PageHeader, RealityTag, SampleChip, Select, Tabs, TextInput, cn, td, th } from '../components/ui';
import { BRANCHES, branchData } from '../data/branches';
import { ACTIONS, PERMISSIONS, scopeOf, type Scope } from '../lib/access';
import { ROLES, roleById } from '../lib/modules';
import { OFFICE_ROLES, isOffice } from '../lib/offices';
import { storageMode, storageUsage } from '../lib/persist';
import { AUDIT_GROUPS, NO_AUDIT_FILTER, auditCsv, auditVisibleTo, auditWords, filterAudit, localDay, parseSnapshot, snapshotName, type AuditFilter, type Snapshot } from '../lib/snapshot';
import { formatBytes, fmtDate } from '../lib/docs';
import { saveToDisk } from '../lib/docblobs';
import { useActor, useCan, useCurrentUser, useStore } from '../store';
import type { BranchId, RoleId, User, UserStatus } from '../types';

type Tab = 'users' | 'roles' | 'audit' | 'data';
/** all: the IQAC Coordinator. dept: a Head of Department, for the professors of their own department. none: read only. */
type Mode = 'all' | 'dept' | 'none';

const STATUS_TONE: Record<UserStatus, 'green' | 'amber' | 'slate'> = { active: 'green', invited: 'amber', suspended: 'slate' };
const STATUS_WORD: Record<UserStatus, string> = { active: 'Active', invited: 'Invited, not activated', suspended: 'Suspended' };
const when = (iso?: string): string => (iso ? fmtDate(iso) : 'Never');
const roleLabel = (id: RoleId): string => roleById(id).label;

/** Administration: users, the permission grid, the audit trail and the demo data controls. Demo access control in the browser, not security. */
export default function Admin() {
  const actor = useActor();
  const canUsers = useCan('user.view');
  const canAudit = useCan('audit.view');
  const canManage = useCan('user.manage');
  const canDept = useCan('dept.manage');
  const mode: Mode = canManage ? 'all' : canDept ? 'dept' : 'none';
  const [sp, setSp] = useSearchParams();
  const tabs = ([
    canUsers && { key: 'users', label: 'Users' },
    { key: 'roles', label: 'What each role can do' },
    canAudit && { key: 'audit', label: 'Audit trail' },
    { key: 'data', label: 'Demo data' },
  ].filter(Boolean)) as { key: Tab; label: string }[];
  const wanted = sp.get('s') as Tab | null;
  const tab: Tab = tabs.some((t) => t.key === wanted) ? (wanted as Tab) : tabs[0].key;

  return (
    <div className="mx-auto max-w-[1240px] space-y-4">
      <PageHeader
        icon={<ShieldCheck size={18} className="text-sky-700" aria-hidden />}
        title="Administration"
        description="Who can sign in, what each role may do, a record of every action, and the controls for the demo data."
        tags={<><RealityTag tag="CONCEPT" /><SampleChip /></>}
      >
        <div className="mt-2"><Tabs<Tab> label="Administration" active={tab} onChange={(k) => setSp({ s: k }, { replace: true })} tabs={tabs} /></div>
      </PageHeader>
      <Callout tone="info"><span className="flex items-center gap-2"><Lock size={14} aria-hidden /> Access rules here run in the browser for the demo. They show how the product behaves; a real deployment would enforce them on a server.</span></Callout>
      {tab === 'users' && <UsersTab mode={mode} branch={actor.branch} />}
      {tab === 'roles' && <RolesTab />}
      {tab === 'audit' && <AuditTab scope={actor.role ? scopeOf(actor.role, 'audit.view') : undefined} branch={actor.branch} />}
      {tab === 'data' && <DataTab canManage={canManage} />}
    </div>
  );
}

// ---------------------------------------------------------------- Users

function UsersTab({ mode, branch }: { mode: Mode; branch?: BranchId }) {
  const allUsers = useStore((s) => s.users);
  // A Head of Department sees the people of their own department; the IQAC Coordinator and read-only roles see everyone.
  const users = useMemo(() => (mode === 'dept' ? allUsers.filter((u) => u.branch === branch) : allUsers), [allUsers, mode, branch]);
  const canManage = mode !== 'none';
  const me = useCurrentUser();
  const { setUserStatus, reissueInvite, notify } = useStore.getState();
  const [edit, setEdit] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | UserStatus>('all');
  const counts = useMemo(() => ({ active: users.filter((u) => u.status === 'active').length, invited: users.filter((u) => u.status === 'invited').length, suspended: users.filter((u) => u.status === 'suspended').length }), [users]);
  const list = users.filter((u) => filter === 'all' || u.status === filter);

  const act = (r: { ok: boolean; message?: string }, ok: string) => notify(r.ok ? ok : r.message ?? 'That did not work.');
  return (
    <div className="space-y-4">
      {canManage && <InviteForm dept={mode === 'dept' ? branch : undefined} />}
      <Card
        title="People with an account"
        right={
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <Chip tone="green">{counts.active} active</Chip><Chip tone="amber">{counts.invited} invited</Chip><Chip tone="slate">{counts.suspended} suspended</Chip>
            <Select<'all' | UserStatus> ariaLabel="Show users" value={filter} onChange={setFilter} options={[{ value: 'all', label: 'Everyone' }, { value: 'active', label: 'Active' }, { value: 'invited', label: 'Invited' }, { value: 'suspended', label: 'Suspended' }]} />
          </div>
        }
        pad={false}
      >
        {mode === 'none' && <p className="border-b border-slate-100 px-3 py-2 text-xs text-slate-600">You can see who has an account. Only the IQAC Coordinator can invite, suspend or change people.</p>}
        {mode === 'dept' && <p className="border-b border-slate-100 px-3 py-2 text-xs text-slate-600">You manage the professors and course allocation of {branch}. Roles, Heads of Department and other departments are managed by the IQAC Coordinator.</p>}
        {list.length === 0 ? <EmptyState title="No users in this view" hint="Choose Everyone to see all accounts." /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr><th className={th}>Person</th><th className={th}>Role</th><th className={th}>Status</th><th className={th}>Last sign-in</th>{canManage && <th className={th}>Actions</th>}</tr></thead>
              <tbody>
                {list.map((u) => (
                  <UserRows key={u.id} u={u} isMe={u.id === me?.id} canManage={mode === 'all' || (mode === 'dept' && u.role === 'faculty' && u.branch === branch)} canRole={mode === 'all'} editing={edit === u.id} onEdit={(on) => setEdit(on ? u.id : null)}
                    onStatus={(st) => act(setUserStatus(u.id, st), st === 'suspended' ? `${u.displayName} is suspended.` : `${u.displayName} can sign in again.`)}
                    onReissue={() => act(reissueInvite(u.id), 'New code issued.')} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

/** Which of the department's courses belong to this professor. Ticking a course moves it here; unticking hands it back to its sample owner. */
function CourseEditor({ u }: { u: User }) {
  const branch = u.branch as BranchId;
  const courses = useStore((s) => (branch === s.branch ? s.data : s.stash[branch]).courses);
  const owners = useStore((s) => s.courseOwners);
  const [err, setErr] = useState('');
  const sample = useMemo(() => branchData(branch).courses, [branch]);
  const sampleOwner = (code: string) => sample.find((c) => c.code === code)?.faculty.replace('Faculty ', '');
  const mine = courses.filter((c) => c.faculty === `Faculty ${u.person}`).length;
  const toggle = (code: string, on: boolean) => {
    const r = useStore.getState().assignCourse(branch, code, on ? (u.person ?? null) : null);
    setErr(r.ok ? '' : r.message ?? 'That did not work.');
  };
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-700"><strong>{u.person}</strong> in {branch} has {mine} course{mine === 1 ? '' : 's'}. Tick a course to give it to this professor.</p>
      <ul className="grid gap-1 sm:grid-cols-2">
        {courses.map((c) => {
          const owner = c.faculty.replace('Faculty ', '');
          const own = owner === u.person;
          const canUntick = own && owners[`${branch}|${c.code}`] === u.person;
          return (
            <li key={c.code}>
              <label className={cn('flex items-center gap-2 rounded px-2 py-1 text-xs', own ? 'bg-emerald-50' : 'hover:bg-slate-100')}>
                <input type="checkbox" checked={own} disabled={own && !canUntick} onChange={(e) => toggle(c.code, e.target.checked)} aria-label={`${c.code} ${c.title}`} />
                <span className="font-semibold text-navy">{c.code}</span> <span className="text-slate-700">{c.title}</span>
                <span className="ml-auto text-slate-500">{own ? (canUntick ? `was ${sampleOwner(c.code)}` : 'sample owner') : `with ${owner}`}</span>
              </label>
            </li>
          );
        })}
      </ul>
      {err && <p role="alert" className="text-xs font-semibold text-red-700">{err}</p>}
    </div>
  );
}

function UserRows({ u, isMe, canManage, canRole, editing, onEdit, onStatus, onReissue }: { u: User; isMe: boolean; canManage: boolean; canRole: boolean; editing: boolean; onEdit: (on: boolean) => void; onStatus: (s: UserStatus) => void; onReissue: () => void }) {
  const [courses, setCourses] = useState(false);
  const hasCourses = u.role === 'faculty' && !!u.branch && !!u.person && u.status !== 'suspended';
  return (
    <>
      <tr>
        <td className={td}><p className="font-semibold text-navy">{u.displayName}{isMe && <span className="ml-1.5 text-[10px] font-normal text-slate-500">you</span>}</p><p className="text-xs text-slate-500">{u.email}</p></td>
        <td className={td}>{roleLabel(u.role)}{u.branch && (u.role === 'hod' || u.role === 'faculty') && <span className="text-slate-500"> · {u.branch}</span>}{u.person && <span className="text-slate-500"> · {u.person}</span>}</td>
        <td className={td}>
          <Chip tone={STATUS_TONE[u.status]}>{STATUS_WORD[u.status]}</Chip>
          {u.status === 'invited' && u.inviteCode && canManage && <CodeChip code={u.inviteCode} />}
        </td>
        <td className={cn(td, 'whitespace-nowrap text-xs')}>{when(u.lastSignIn)}</td>
        {canManage && (
          <td className={td}>
            <span className="flex flex-wrap gap-1">
              {u.status === 'active' && <Btn size="sm" variant="outline" disabled={isMe} title={isMe ? 'You cannot suspend your own account' : undefined} onClick={() => onStatus('suspended')}>Suspend</Btn>}
              {u.status === 'suspended' && <Btn size="sm" variant="outline" onClick={() => onStatus('active')}>Reactivate</Btn>}
              {u.status === 'invited' && <Btn size="sm" variant="outline" onClick={onReissue}><KeyRound size={12} aria-hidden /> New code</Btn>}
              {hasCourses && <Btn size="sm" variant="ghost" onClick={() => setCourses(!courses)} aria-expanded={courses}>{courses ? 'Hide courses' : 'Courses'}</Btn>}
              {canRole && <Btn size="sm" variant="ghost" onClick={() => onEdit(!editing)}>{editing ? 'Close' : 'Change role'}</Btn>}
            </span>
          </td>
        )}
      </tr>
      {courses && hasCourses && canManage && <tr><td colSpan={5} className="border-t border-slate-100 bg-slate-50 px-3 py-3"><CourseEditor u={u} /></td></tr>}
      {editing && canRole && <tr><td colSpan={5} className="border-t border-slate-100 bg-slate-50 px-3 py-3"><RoleEditor u={u} onDone={() => onEdit(false)} /></td></tr>}
    </>
  );
}

function CodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <span className="ml-2 inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-800" title="One-time activation code. No email is sent in the demo, so share it yourself.">
      {code}
      <button type="button" aria-label={`Copy code ${code}`} className="text-sky-700 hover:text-sky-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"
        onClick={() => { void navigator.clipboard?.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); }}>
        {copied ? <Check size={12} aria-hidden /> : <Copy size={12} aria-hidden />}
      </button>
    </span>
  );
}

const ROLE_OPTIONS = ROLES.map((r) => ({ value: r.id, label: r.label }));
const needsBranch = (r: RoleId) => r === 'hod' || r === 'faculty';

/** Role, department and professor ID pickers shared by the invite form and the role editor. */
function RoleFields({ role, branch, person, setRole, setBranch, setPerson }: { role: RoleId; branch: BranchId; person: string; setRole: (r: RoleId) => void; setBranch: (b: BranchId) => void; setPerson: (p: string) => void }) {
  return (
    <>
      <Field label="Role"><Select<RoleId> ariaLabel="Role" value={role} onChange={setRole} options={ROLE_OPTIONS} /></Field>
      {needsBranch(role) && <Field label="Department"><Select<BranchId> ariaLabel="Department" value={branch} onChange={setBranch} options={BRANCHES.map((b) => ({ value: b.id, label: b.id }))} /></Field>}
      {role === 'faculty' && <Field label="Professor ID" hint="A pseudonym such as F-014, never a name."><TextInput ariaLabel="Professor ID" value={person} onChange={setPerson} placeholder="F-014" className="w-28" /></Field>}
    </>
  );
}

function RoleEditor({ u, onDone }: { u: User; onDone: () => void }) {
  const [role, setRole] = useState<RoleId>(u.role);
  const [branch, setBranch] = useState<BranchId>(u.branch ?? 'CSE');
  const [person, setPerson] = useState(u.person ?? '');
  const [err, setErr] = useState('');
  const save = () => {
    const r = useStore.getState().changeUserRole(u.id, { role, branch: needsBranch(role) ? branch : undefined, person: role === 'faculty' ? person.trim() : undefined });
    if (r.ok) { useStore.getState().notify(`${u.displayName} is now ${roleLabel(role)}.`); onDone(); } else setErr(r.message ?? 'That did not work.');
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-3"><RoleFields {...{ role, branch, person, setRole, setBranch, setPerson }} /><Btn size="sm" onClick={save}>Save role</Btn></div>
      <p className="text-xs text-slate-600">A role change applies the next time {u.displayName} opens a page after signing in again.</p>
      {err && <p role="alert" className="text-xs font-semibold text-red-700">{err}</p>}
    </div>
  );
}

function InviteForm({ dept }: { dept?: BranchId }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<RoleId>('faculty');
  const [branch, setBranch] = useState<BranchId>(dept ?? 'CSE');
  const [person, setPerson] = useState('');
  const [err, setErr] = useState('');
  const [made, setMade] = useState<User | null>(null);
  const submit = () => {
    setErr('');
    const r = useStore.getState().inviteUser({ email, displayName: name, role: dept ? 'faculty' : role, branch: dept ?? (needsBranch(role) ? branch : undefined), person: (dept || role === 'faculty') ? person.trim() : undefined });
    if (!r.ok) { setErr(r.message); return; }
    setMade(r.user); setEmail(''); setName(''); setPerson('');
  };
  return (
    <Card title={dept ? `Invite a professor to ${dept}` : 'Invite someone'} right={<span className="text-xs text-slate-500">No email is sent in the demo. You get a one-time code to hand over.</span>}>
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Email"><TextInput type="email" ariaLabel="Email" value={email} onChange={setEmail} placeholder="name@demo.acaera.in" className="w-56" autoComplete="off" /></Field>
        <Field label="Display name" hint="A role title or a pseudonym ID."><TextInput ariaLabel="Display name" value={name} onChange={setName} placeholder="Professor F-031" className="w-48" /></Field>
        {dept
          ? <Field label="Professor ID" hint="A pseudonym such as F-014, never a name."><TextInput ariaLabel="Professor ID" value={person} onChange={setPerson} placeholder="F-031" className="w-28" /></Field>
          : <RoleFields {...{ role, branch, person, setRole, setBranch, setPerson }} />}
        <Btn onClick={submit}><UserPlus size={14} aria-hidden /> Send invitation</Btn>
      </div>
      {err && <p role="alert" className="mt-2 text-xs font-semibold text-red-700">{err}</p>}
      {made && (
        <Callout tone="ok" className="mt-3">
          <p><strong>{made.email}</strong> is invited as {roleLabel(made.role)}. Give them this code; they open Sign in, then the Activate tab, and choose a password:</p>
          <p className="mt-1"><CodeChip code={made.inviteCode ?? ''} /></p>
        </Callout>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- Roles

const SCOPE_WORD: Record<Scope, string> = { college: 'Whole college', branch: 'Own department', office: 'Own office files', own: 'Own courses', visit: 'Visit pack only' };
const SCOPE_TONE: Record<Scope, 'navy' | 'sky' | 'green' | 'amber' | 'slate'> = { college: 'navy', branch: 'sky', office: 'green', own: 'amber', visit: 'slate' };

function RolesTab() {
  const cols: { id: RoleId; label: string; note?: string }[] = [
    { id: 'director', label: 'Director' }, { id: 'dean', label: 'Dean' }, { id: 'iqac', label: 'IQAC Coordinator' }, { id: 'hod', label: 'Head of Department' },
    { id: 'faculty', label: 'Professor' }, { id: 'registrar', label: 'Office roles', note: OFFICE_ROLES.map((r) => roleLabel(r)).join(', ') }, { id: 'consultant', label: 'External consultant' },
  ];
  const me = useActor();
  return (
    <div className="space-y-4">
      <Card title="What each role can do" right={<span className="text-xs text-slate-500">Read straight from the rules the app enforces</span>} pad={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr>
                <th className={th}>Action</th>
                {cols.map((c) => <th key={c.id} className={cn(th, (c.id === me.role || (c.id === 'registrar' && isOffice(me.role))) && '!bg-sky-100')} title={c.note}>{c.label}{(c.id === me.role || (c.id === 'registrar' && isOffice(me.role))) && <span className="ml-1 text-[10px] font-normal text-sky-800">you</span>}</th>)}
              </tr>
            </thead>
            <tbody>
              {ACTIONS.map((a) => (
                <tr key={a.id}>
                  <td className={cn(td, 'font-medium')}>{a.label}</td>
                  {cols.map((c) => {
                    const sc = PERMISSIONS[c.id][a.id];
                    return <td key={c.id} className={td}>{sc ? <Chip tone={SCOPE_TONE[sc]}>{SCOPE_WORD[sc]}</Chip> : <span className="text-slate-400" aria-label="Not allowed">—</span>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card title="What the scopes mean">
          <ul className="space-y-1.5 text-sm text-slate-700">
            <li><Chip tone="navy">Whole college</Chip> every department and every institute file.</li>
            <li><Chip tone="sky">Own department</Chip> only the department the person belongs to.</li>
            <li><Chip tone="green">Own office files</Chip> only the institute files that office owns (Library: library files, and so on).</li>
            <li><Chip tone="amber">Own courses</Chip> a professor's own courses and own uploads, in their own department.</li>
            <li><Chip tone="slate">Visit pack only</Chip> documents marked visible to the visiting team.</li>
          </ul>
        </Card>
        <Card title="How a document is reviewed">
          <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
            <li>An owner uploads and submits a document.</li>
            <li>For a department file, the Head of Department starts review and approves or asks for changes (a reason is required).</li>
            <li>The IQAC Coordinator verifies. Verified is final; a new version sends it back to review.</li>
            <li>Institute files go straight to the IQAC Coordinator.</li>
          </ol>
          <p className="mt-2 text-xs text-slate-500">Director, Dean and External consultant never upload or review. The Director and Dean give the sign-off.</p>
        </Card>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Audit

const PAGE = 60;

function AuditTab({ scope, branch }: { scope: 'college' | 'branch' | 'own' | 'office' | 'visit' | 'own' | undefined; branch?: BranchId }) {
  const audit = useStore((s) => s.audit);
  const users = useStore((s) => s.users);
  const [f, setF] = useState<AuditFilter>(NO_AUDIT_FILTER);
  const [shown, setShown] = useState(PAGE);
  const visible = useMemo(() => auditVisibleTo(audit, users, scope === 'college' || scope === 'branch' ? scope : undefined, branch), [audit, users, scope, branch]);
  const rows = useMemo(() => filterAudit(visible, f), [visible, f]);
  const actors = useMemo(() => {
    const ids = new Set(visible.map((e) => e.actorId));
    return [{ value: 'all', label: 'Everyone' }, ...[...ids].map((id) => ({ value: id, label: id === 'system' ? 'System' : users.find((u) => u.id === id)?.displayName ?? id })).sort((a, b) => a.label.localeCompare(b.label))];
  }, [visible, users]);
  useEffect(() => setShown(PAGE), [f]);
  const set = (p: Partial<AuditFilter>) => setF((x) => ({ ...x, ...p }));
  const download = () => saveToDisk(new Blob([auditCsv(rows)], { type: 'text/csv' }), `acaera-audit-${localDay()}.csv`);
  const filtered = JSON.stringify(f) !== JSON.stringify(NO_AUDIT_FILTER);

  return (
    <Card
      title={`Audit trail (${rows.length}${filtered ? ` of ${visible.length}` : ''})`}
      right={<Btn size="sm" variant="outline" onClick={download} disabled={rows.length === 0}><Download size={13} aria-hidden /> Download CSV</Btn>}
      pad={false}
    >
      <div className="flex flex-wrap items-end gap-3 border-b border-slate-100 px-3 py-3">
        <Field label="Kind"><Select ariaLabel="Kind of action" value={f.group} onChange={(v) => set({ group: v })} options={[{ value: 'all', label: 'All actions' }, ...AUDIT_GROUPS.map((g) => ({ value: g.id, label: g.label }))]} /></Field>
        <Field label="Person"><Select ariaLabel="Person" value={f.actorId} onChange={(v) => set({ actorId: v })} options={actors} /></Field>
        <Field label="From"><input aria-label="From date" type="date" value={f.from} onChange={(e) => set({ from: e.target.value })} className="rounded border border-slate-300 px-2 py-1 text-sm" /></Field>
        <Field label="To"><input aria-label="To date" type="date" value={f.to} onChange={(e) => set({ to: e.target.value })} className="rounded border border-slate-300 px-2 py-1 text-sm" /></Field>
        <Field label="Search"><TextInput ariaLabel="Search the audit trail" value={f.text} onChange={(v) => set({ text: v })} placeholder="file, email, word" className="w-44" /></Field>
        {filtered && <Btn size="sm" variant="ghost" onClick={() => setF(NO_AUDIT_FILTER)}>Clear filters</Btn>}
      </div>
      {scope === 'branch' && <p className="border-b border-slate-100 px-3 py-2 text-xs text-slate-600">You see actions by people in {branch} and actions on {branch} files.</p>}
      {rows.length === 0 ? <EmptyState title="No events match" hint="Clear the filters to see the whole trail." /> : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead><tr><th className={th}>When</th><th className={th}>Who</th><th className={th}>What</th><th className={th}>On</th><th className={th}>Detail</th></tr></thead>
            <tbody>
              {rows.slice(0, shown).map((e) => (
                <tr key={e.id}>
                  <td className={cn(td, 'whitespace-nowrap text-xs')}>{new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                  <td className={cn(td, 'text-xs')}>{e.actorLabel}</td>
                  <td className={td} title={e.action}>{auditWords(e.action)}</td>
                  <td className={cn(td, 'text-xs')}>{e.target}</td>
                  <td className={cn(td, 'max-w-[320px] truncate text-xs text-slate-600')} title={e.detail}>{e.detail ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > shown && <div className="border-t border-slate-100 p-3"><Btn size="sm" variant="outline" onClick={() => setShown((n) => n + PAGE)}>Show {Math.min(PAGE, rows.length - shown)} more</Btn></div>}
        </div>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- Demo data

function DataTab({ canManage }: { canManage: boolean }) {
  const s = useStore();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const [confirm, setConfirm] = useState<'reset' | 'import' | null>(null);
  const [staged, setStaged] = useState<{ snap: Snapshot; name: string } | null>(null);
  const [err, setErr] = useState('');
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  useEffect(() => { void storageUsage().then(setUsage).catch(() => undefined); }, [s.documents.length]);

  const stats: [string, number][] = [['Users', s.users.length], ['Documents', s.documents.filter((d) => !d.deleted).length], ['Discussion messages', s.comments.length], ['Requests', s.requests.length], ['Notifications', s.notifications.length], ['Audit events', s.audit.length]];

  const exportNow = async () => {
    setBusy('export'); setErr('');
    const r = await s.exportDemo();
    setBusy('');
    if (!r.ok) { setErr(r.message); return; }
    saveToDisk(new Blob([r.text], { type: 'application/json' }), snapshotName());
    s.notify(`Exported ${r.documents} documents (${r.files} stored files).`);
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setErr(''); setStaged(null);
    const parsed = parseSnapshot(await file.text());
    if (!parsed.ok) { setErr(parsed.message); return; }
    setStaged({ snap: parsed.snap, name: file.name }); setConfirm('import');
  };
  const doImport = async () => {
    if (!staged) return;
    setBusy('import');
    const r = await s.importDemo(JSON.stringify(staged.snap));
    setBusy(''); setConfirm(null);
    if (!r.ok) { setErr(r.message); return; }
    nav('/signin');
  };
  const doReset = async () => { setBusy('reset'); await s.resetDemo(); setBusy(''); setConfirm(null); nav('/signin'); };

  return (
    <div className="space-y-4">
      <Card title="What is stored in this browser">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {stats.map(([k, n]) => <div key={k} className="rounded-md bg-navy-50 px-3 py-2"><dt className="text-xs text-slate-600">{k}</dt><dd className="text-lg font-semibold text-navy">{n}</dd></div>)}
        </dl>
        <p className="mt-3 text-xs text-slate-600">
          Storage: {storageMode() === 'indexeddb' ? 'saved in this browser (IndexedDB)' : 'memory only, lost on reload'}{usage && ` · ${formatBytes(usage.used)} used of about ${formatBytes(usage.quota)} available`}. Nothing leaves this computer.
        </p>
      </Card>
      {!canManage ? (
        <Callout tone="info">Only the IQAC Coordinator can export, import or reset the demo data.</Callout>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          <Card title="Export the workspace">
            <p className="text-sm text-slate-700">Download everything as one file: accounts, documents with their files, discussions, requests and the audit trail. Use it to carry a prepared demo to another laptop.</p>
            <p className="mt-1 text-xs text-slate-500">The file contains hashed passwords. Keep it private.</p>
            <Btn className="mt-3" onClick={() => void exportNow()} loading={busy === 'export'}><Download size={14} aria-hidden /> Download export</Btn>
          </Card>
          <Card title="Import an export">
            <p className="text-sm text-slate-700">Replace everything here with a file you exported earlier. Everyone is signed out afterwards.</p>
            <input ref={fileRef} type="file" accept="application/json,.json" aria-label="Choose an export file" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
            <Btn className="mt-3" variant="outline" onClick={() => fileRef.current?.click()}><Upload size={14} aria-hidden /> Choose a file</Btn>
          </Card>
          <Card title="Reset the demo">
            <p className="text-sm text-slate-700">Delete everything in this browser and start again from the prepared demo: sample accounts, documents, reviews, requests and history.</p>
            <Btn className="mt-3" variant="danger" onClick={() => setConfirm('reset')}>Reset to the starting demo</Btn>
          </Card>
        </div>
      )}
      {err && <Callout tone="bad"><span role="alert">{err}</span></Callout>}
      {confirm === 'reset' && (
        <Callout tone="warn" title="Reset the demo?">
          <p>This deletes every upload, comment, request and account change made in this browser, then signs everyone out. It cannot be undone. Export first if you want to keep it.</p>
          <span className="mt-2 flex gap-2"><Btn variant="danger" size="sm" loading={busy === 'reset'} onClick={() => void doReset()}>Yes, reset everything</Btn><Btn size="sm" variant="outline" onClick={() => setConfirm(null)}>Keep my data</Btn></span>
        </Callout>
      )}
      {confirm === 'import' && staged && (
        <Callout tone="warn" title={`Replace everything with ${staged.name}?`}>
          <p>Exported {fmtDate(staged.snap.exportedAt)}: {staged.snap.state.users.length} users, {staged.snap.state.documents.length} documents, {staged.snap.state.audit.length} audit events. The current data here is deleted and everyone is signed out.</p>
          <span className="mt-2 flex gap-2"><Btn variant="danger" size="sm" loading={busy === 'import'} onClick={() => void doImport()}>Yes, replace</Btn><Btn size="sm" variant="outline" onClick={() => { setConfirm(null); setStaged(null); }}>Cancel</Btn></span>
        </Callout>
      )}
    </div>
  );
}
