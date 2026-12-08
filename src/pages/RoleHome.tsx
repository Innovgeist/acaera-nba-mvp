import { ArrowRight, CheckCircle2, ClipboardList, Target } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ScoreRing } from '../components/blocks';
import { STATUS_LABEL, STATUS_TONE } from '../components/Drawer';
import { Btn, Card, Chip, EmptyState, GradeChip, PageHeader, ProgressBar, RealityTag, SampleChip, Tabs, fmt1 } from '../components/ui';
import { BRANCHES } from '../data/branches';
import { fileLink } from '../lib/activity';
import { STATE_WORD, courseChecklist, type ItemState } from '../lib/checklist';
import { courseResults, deriveModel } from '../lib/model';
import { roleById } from '../lib/modules';
import { isOffice, ownsFile } from '../lib/offices';
import { countBy, useTasks } from '../lib/tasks';
import { useAllBranches, useModel, useStore } from '../store';
import { DueChip, useNotify, useOpenTask } from './Pending';


function Go({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 rounded-md bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
      {children} <ArrowRight size={13} aria-hidden />
    </Link>
  );
}

/** Director and Dean: every branch at a glance, then drill into one. */
function CollegeHome() {
  const branches = useAllBranches();
  const tier = useStore((s) => s.tier);
  const current = useStore((s) => s.branch);
  const setBranch = useStore((s) => s.setBranch);
  const nav = useNavigate();
  const { all } = useTasks();
  const notify = useNotify();
  const open = useOpenTask();
  const rows = useMemo(
    () => branches.map((b) => {
      const m = deriveModel(b.data, tier);
      const tasks = all.filter((t) => t.branch === b.id);
      return { id: b.id, m, c: countBy(tasks), blockers: m.award.six.filter((g) => !g.pass).length, worst: tasks[0] };
    }),
    [branches, tier, all],
  );
  const lowest = rows.reduce((a, b) => (b.m.total < a.m.total ? b : a), rows[0]).id;
  const top = all.filter((t) => t.status === 'overdue').slice(0, 8);
  const college = countBy(all);

  const attention = rows.find((r) => r.id === lowest)!;

  return (
    <>
      <p className="max-w-3xl text-lg leading-relaxed text-navy">
        {college.overdue} of {college.total} pending items across {BRANCHES.length} branches are overdue.
        {' '}{attention.id} has the most to catch up on: {attention.blockers} award {attention.blockers === 1 ? 'gate is' : 'gates are'} blocking and {attention.c.overdue} items are late.
      </p>

      <section aria-label="Branches at a glance" className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="text-lg font-semibold text-navy">Readiness by branch</h2>
          <p className="text-xs text-slate-600">Tier {tier}, self-assessed marks out of 1,000. Each square is one gate for the 6-year award.</p>
        </div>
        <ul className="divide-y divide-slate-200">
          {rows.map((r) => {
            const b = BRANCHES.find((x) => x.id === r.id)!;
            const gates = r.m.award.six;
            return (
              <li key={r.id} className="grid gap-x-6 gap-y-3 px-4 py-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto] lg:items-center">
                <div>
                  <h3 className="text-xl font-semibold leading-tight text-navy">{b.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{r.id} · {r.m.criteria.filter((c) => c.grade === 'Y').length} of 9 criteria at grade Y{r.id === lowest ? ' · needs most attention' : ''}</p>
                </div>

                <div>
                  <div className="flex items-baseline justify-between">
                    <p className="tnum text-2xl font-bold text-navy">{fmt1(r.m.total)}<span className="ml-1 text-sm font-medium text-slate-500">/ 1000</span></p>
                    <p className="flex items-center gap-1.5 text-xs text-slate-700" title="Award gates passed">
                      <span className="flex gap-1" role="img" aria-label={`${gates.length - r.blockers} of ${gates.length} gates passed`}>
                        {gates.map((g, i) => <span key={i} className={`h-3 w-3 rounded-sm ${g.pass ? 'bg-navy' : 'border-2 border-brick bg-white'}`} />)}
                      </span>
                      {gates.length - r.blockers} of {gates.length} gates
                    </p>
                  </div>
                  <div className="relative mt-1.5 h-3 rounded-sm bg-chalk" role="img" aria-label={`${r.id} score ${fmt1(r.m.total)} out of 1000`}>
                    <div className="ruler-fill absolute inset-y-0 left-0 rounded-sm bg-sky" style={{ width: `${r.m.total / 10}%` }} />
                    {[25, 50, 75].map((p) => <span key={p} className="absolute inset-y-0 w-px bg-white/80" style={{ left: `${p}%` }} />)}
                  </div>
                  <div className="tnum mt-0.5 flex justify-between text-[10px] text-slate-500"><span>0</span><span>250</span><span>500</span><span>750</span><span>1000</span></div>
                  {r.worst && <p className="mt-1.5 text-xs text-slate-700">Longest wait: {r.worst.title}, with {r.worst.holder} ({r.worst.days < 0 ? `${-r.worst.days} days late` : 'on time'})</p>}
                </div>

                <div className="flex flex-col gap-2 lg:items-end">
                  <p className="flex gap-1.5"><Chip tone={r.c.overdue > 0 ? 'red' : 'green'}>{r.c.overdue} overdue</Chip><Chip tone={r.c.dueSoon > 0 ? 'amber' : 'slate'}>{r.c.dueSoon} due soon</Chip></p>
                  <div className="flex flex-wrap gap-2">
                    <Btn size="sm" onClick={() => { setBranch(r.id); nav('/'); }}>Open {r.id} dashboard</Btn>
                    <Btn size="sm" variant="outline" onClick={() => { setBranch(r.id); nav('/pending'); }}>Pending</Btn>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-600">Viewing branch: {current}. Change it any time from the top bar.</p>
      </section>

      <Card title={`Most overdue across the college (${top.length} shown)`} right={<Go to="/pending">All pending actions</Go>}>
        <ul className="divide-y divide-slate-100 text-sm">
          {top.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0"><span className="font-medium text-slate-900">{t.title}</span><span className="ml-2 text-xs text-slate-600">{t.branch} · waiting on {t.holder}</span></span>
              <span className="flex items-center gap-2"><DueChip t={t} /><Btn size="sm" variant="ghost" onClick={() => notify(t)}>Notify</Btn><Btn size="sm" variant="outline" onClick={() => open(t)}>Open</Btn></span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

/** HoD: their department only. */
function Hod() {
  const m = useModel();
  const { mine } = useTasks();
  const cs = m.criteria.filter((c) => [4, 5, 6].includes(c.id));
  const byHolder = new Map<string, typeof mine>();
  mine.forEach((t) => byHolder.set(t.holder, [...(byHolder.get(t.holder) ?? []), t]));
  const holders = Array.from(byHolder.entries()).sort((a, b) => b[1].filter((t) => t.status === 'overdue').length - a[1].filter((t) => t.status === 'overdue').length);
  const c = countBy(mine);
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {cs.map((x) => (
          <Card key={x.id} title={`C${x.id} ${x.name}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-2xl font-bold text-navy">{fmt1(x.marks)} <span className="text-sm font-medium text-slate-500">/ {x.max}</span></p>
              <GradeChip grade={x.grade} />
            </div>
            <div className="mt-2"><ProgressBar pct={x.pct} /></div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="My department, key numbers">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-slate-500">Student-faculty ratio (3-yr avg)</dt><dd className="text-xl font-bold text-navy">{m.core.sfrAvg.average.toFixed(2)}</dd></div>
            <div><dt className="text-xs text-slate-500">Faculty with PhD</dt><dd className="text-xl font-bold text-navy">{m.core.phd.share.toFixed(2)}%</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2"><Go to="/">Department dashboard</Go><Go to="/faculty">Faculty data</Go></div>
        </Card>
        <Card className="lg:col-span-2" title={`Pending in my department (${c.total})`} right={<span className="flex gap-1.5"><Chip tone={c.overdue ? 'red' : 'green'}>{c.overdue} overdue</Chip><Chip tone={c.dueSoon ? 'amber' : 'slate'}>{c.dueSoon} due soon</Chip></span>}>
          <ul className="divide-y divide-slate-100 text-sm">
            {holders.slice(0, 6).map(([who, items]) => {
              const od = items.filter((t) => t.status === 'overdue').length;
              return (
                <li key={who} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{who}</span>
                    <span className="flex gap-1.5"><Chip>{items.length} pending</Chip>{od > 0 && <Chip tone="red">{od} overdue</Chip>}</span>
                  </div>
                  <p className="text-xs text-slate-600">Oldest: {items[0].title} ({items[0].days < 0 ? `${-items[0].days} days late` : 'on time'})</p>
                </li>
              );
            })}
          </ul>
          <div className="mt-3"><Go to="/pending">See all, with who it is waiting on</Go></div>
        </Card>
      </div>
    </>
  );
}

const CHECK_TONE: Record<ItemState, 'amber' | 'sky' | 'red' | 'green'> = { todo: 'amber', review: 'sky', changes: 'red', done: 'green' };

/** Professor: pick a course, see what is pending in it. */
function FacultyHome() {
  const data = useStore((s) => s.data);
  const person = useStore((s) => s.session?.person);
  const userId = useStore((s) => s.session?.userId);
  const branch = useStore((s) => s.session?.branch ?? s.branch);
  const documents = useStore((s) => s.documents);
  const { mine } = useTasks();
  const mineCourses = data.courses.filter((c) => c.faculty === `Faculty ${person}`);
  const res = courseResults(data);
  const [sel, setSel] = useState<string>('all');
  const shown = sel === 'all' ? mineCourses : mineCourses.filter((c) => c.code === sel);
  return (
    <>
      <Tabs label="My courses" tabs={[{ key: 'all', label: `All my courses (${mineCourses.length})` }, ...mineCourses.map((c) => ({ key: c.code, label: c.code, sub: c.title }))]} active={sel} onChange={setSel} />
      {mineCourses.length === 0 && (
        <Card><EmptyState title="No courses are assigned to you yet" hint="Courses come from the department's course list. Ask the IQAC Coordinator to assign your courses (Administration, Users, Courses). You can still open the Inbox and the Evidence Vault." /></Card>
      )}
      {shown.map((c) => {
        const r = res[data.courses.indexOf(c)];
        const items = mine.filter((t) => t.courseCode === c.code);
        const below = r.cos.filter((x) => x.status !== 'met').length;
        return (
          <Card key={c.code} title={`${c.code} · ${c.title}`} right={<Go to="/attainment">Open course sheet</Go>}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-600">Sem {c.sem} · {c.assessed} of {c.roll} students assessed</span>
              <Chip tone={r.completeness.complete ? 'green' : 'amber'}>{r.completeness.complete ? 'Ready for attainment' : 'Sheet incomplete (draft)'}</Chip>
              {r.completeness.complete && <Chip tone={below === 0 ? 'green' : 'amber'}>{below === 0 ? 'All COs met' : `${below} CO below target`}</Chip>}
            </div>
            <p className="mb-1 text-xs font-semibold text-slate-600">Course file checklist</p>
            <ul className="mb-4 divide-y divide-slate-100 rounded-md border border-slate-200 text-sm" aria-label={`Course file checklist for ${c.code}`}>
              {courseChecklist(documents, userId, branch, r.completeness.complete).map((i) => (
                <li key={i.fileId} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <span className="min-w-0"><span className="font-medium text-slate-900"><span className="text-sky-700">{i.fileId}</span> {i.label}</span><span className="block text-xs text-slate-600">{i.why}{i.sheetOk !== undefined && <> Course sheet: {i.sheetOk ? 'complete' : 'incomplete'}.</>}</span></span>
                  <span className="flex items-center gap-2">
                    <Chip tone={CHECK_TONE[i.state]}>{STATE_WORD[i.state]}{i.mine > 0 ? ` (${i.mine})` : ''}</Chip>
                    <Link to={fileLink(i.fileId)} className="text-xs font-semibold text-sky-700 underline focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">{i.state === 'todo' ? 'Upload' : 'Open'}</Link>
                  </span>
                </li>
              ))}
            </ul>
            <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">Pending in this course ({items.length})</p>
            {items.length === 0 ? <EmptyState title="Nothing pending" hint="This course is up to date." /> : (
              <ul className="divide-y divide-slate-100 text-sm">
                {items.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span className="min-w-0"><span className="font-medium text-slate-900">{t.title}</span><span className="block text-xs text-slate-600">{t.detail}</span></span>
                    <DueChip t={t} />
                  </li>
                ))}
              </ul>
            )}
          </Card>
        );
      })}
      <p className="flex items-center gap-1.5 text-xs text-slate-600"><Target size={13} aria-hidden /> You only see your own courses. Your HoD sees the department roll-up of what is pending.</p>
    </>
  );
}

function Office() {
  const files = useStore((s) => s.data.files);
  const role = useStore((s) => s.role);
  const mine = files.filter((f) => ownsFile(role, f.owner));
  const done = mine.filter((f) => f.status === 'uploaded' || f.status === 'reviewed').length;
  return (
    <>
      <Card title="My progress">
        <p className="text-sm text-slate-800"><strong>{done}</strong> of <strong>{mine.length}</strong> files provided</p>
        <div className="mt-2"><ProgressBar pct={mine.length ? (done / mine.length) * 100 : 0} /></div>
      </Card>
      <Card title="Files I need to provide">
        <ul className="divide-y divide-slate-100 text-sm">
          {mine.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="min-w-0"><span className="font-medium text-slate-900">{f.title}</span><span className="ml-2 text-xs text-slate-500">{f.owner}</span></span>
              <span className="flex items-center gap-2">
                <span className="text-xs text-slate-600" title="Years covered: CAYm1, CAYm2, CAYm3">{f.coverage.filter(Boolean).length} of 3 years</span>
                <Chip tone={STATUS_TONE[f.status]}>{STATUS_LABEL[f.status]}</Chip>
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-2"><Go to="/evidence">Open evidence vault</Go><Go to="/pending">What is pending</Go></div>
      </Card>
    </>
  );
}

export default function RoleHome() {
  const role = useStore((s) => s.role);
  const branch = useStore((s) => s.branch);
  const person = useStore((s) => s.session?.person);
  const r = roleById(role);
  const body = role === 'director' || role === 'dean' ? <CollegeHome /> : role === 'hod' ? <Hod /> : role === 'faculty' ? <FacultyHome /> : isOffice(role) ? <Office /> : null;
  const title = role === 'faculty' ? `Welcome, Professor ${person}` : role === 'hod' ? `Welcome, Head of Department, ${branch}` : `Welcome, ${r.label.split(' (')[0]}`;
  return (
    <div className="mx-auto max-w-[1100px] space-y-4">
      <PageHeader
        icon={<ClipboardList size={18} className="text-sky-700" aria-hidden />}
        title={title}
        description={<>What matters to you: {r.cares}. <span className="inline-flex items-center gap-1 text-xs text-slate-500"><CheckCircle2 size={12} aria-hidden /> {r.scope}</span></>}
        tags={<><RealityTag tag="CONCEPT" /><SampleChip /></>}
      />
      {body}
    </div>
  );
}
