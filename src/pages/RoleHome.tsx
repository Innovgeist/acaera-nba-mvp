import { ArrowRight, CheckCircle2, ClipboardList, Target } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { GateList, ScoreRing } from '../components/blocks';
import { STATUS_LABEL, STATUS_TONE } from '../components/Drawer';
import { Card, Chip, GradeChip, ProgressBar, RealityTag, SampleChip, fmt1 } from '../components/ui';
import { courseResults, topRisks } from '../lib/model';
import { roleById } from '../lib/modules';
import { useModel, useStore } from '../store';

const OFFICE = /Registrar|T&P|Librarian|Accounts|Admissions|Exam cell|HR|Research cell/;
const FACULTY_ME = 'Faculty F-014';

function Go({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 rounded-md bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
      {children} <ArrowRight size={13} aria-hidden />
    </Link>
  );
}

function Principal() {
  const m = useModel();
  const blockers = m.award.six.filter((g) => !g.pass).length;
  const risks = topRisks(m, 3);
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Where we stand">
          <div className="flex flex-col items-center gap-2">
            <ScoreRing value={m.total} />
            <p className="text-xs text-slate-600">Self-assessed, out of 1,000</p>
          </div>
        </Card>
        <Card title="Can we get 6 years?">
          <p className="text-2xl font-bold text-navy">{blockers === 0 ? 'Yes, on track' : `Not yet: ${blockers} blocker${blockers > 1 ? 's' : ''}`}</p>
          <p className="mt-1 text-sm text-slate-700">3-year award: <strong>{m.award.threeOk ? 'open' : 'blocked'}</strong></p>
          <div className="mt-3 flex flex-wrap gap-2"><Go to="/eligibility">See the gates</Go><Go to="/?s=S1.3">Try a what-if</Go></div>
        </Card>
        <Card title="Top 3 risks">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-800">{risks.map((r, i) => <li key={i}>{r.text}</li>)}</ol>
        </Card>
      </div>
      <Card title="What is blocking a 6-year award"><GateList gates={m.award.six} title="Conditions for a 6-year award" /></Card>
    </>
  );
}

function Hod() {
  const m = useModel();
  const files = useStore((s) => s.data.files);
  const pending = files.filter((f) => /HoD/.test(f.owner) && f.status !== 'reviewed' && f.status !== 'uploaded');
  const cs = m.criteria.filter((c) => [4, 5, 6].includes(c.id));
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        {cs.map((c) => (
          <Card key={c.id} title={`C${c.id} ${c.name}`}>
            <div className="flex items-start justify-between gap-2">
              <p className="text-2xl font-bold text-navy">{fmt1(c.marks)} <span className="text-sm font-medium text-slate-500">/ {c.max}</span></p>
              <GradeChip grade={c.grade} />
            </div>
            <div className="mt-2"><ProgressBar pct={c.pct} /></div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="My program, key numbers">
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-xs text-slate-500">Student-faculty ratio (3-yr avg)</dt><dd className="text-xl font-bold text-navy">{m.core.sfrAvg.average.toFixed(2)}</dd></div>
            <div><dt className="text-xs text-slate-500">Faculty with PhD</dt><dd className="text-xl font-bold text-navy">{m.core.phd.share.toFixed(2)}%</dd></div>
          </dl>
          <div className="mt-3 flex flex-wrap gap-2"><Go to="/faculty">Open faculty data</Go><Go to="/performance">Student performance</Go></div>
        </Card>
        <Card title={`Documents waiting on my department (${pending.length})`}>
          {pending.length === 0 ? <p className="text-sm text-slate-600">Nothing pending.</p> : (
            <ul className="space-y-1.5 text-sm">
              {pending.slice(0, 6).map((f) => (
                <li key={f.id} className="flex items-start justify-between gap-2"><span>{f.title}</span><Chip tone={STATUS_TONE[f.status]}>{STATUS_LABEL[f.status]}</Chip></li>
              ))}
            </ul>
          )}
          <div className="mt-3"><Go to="/evidence">Open evidence vault</Go></div>
        </Card>
      </div>
    </>
  );
}

function FacultyHome() {
  const data = useStore((s) => s.data);
  const mine = data.courses.filter((c) => c.faculty === FACULTY_ME);
  const res = courseResults(data);
  return (
    <>
      <Card title="My courses this semester">
        {mine.map((c) => {
          const r = res.find((x) => x.code === c.code)!;
          const below = r.cos.filter((x) => x.status !== 'met').length;
          return (
            <div key={c.code} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-navy">{c.code} · {c.title}</p>
                <p className="text-xs text-slate-600">Sem {c.sem} · {c.assessed} of {c.roll} students assessed</p>
              </div>
              <div className="flex items-center gap-2">
                <Chip tone={r.completeness.complete ? 'green' : 'amber'}>{r.completeness.complete ? 'Ready for attainment' : 'Sheet incomplete'}</Chip>
                <Chip tone={below === 0 ? 'green' : 'amber'}>{below === 0 ? 'All COs met' : `${below} CO below target`}</Chip>
              </div>
              <Go to="/attainment">Open my course sheet</Go>
            </div>
          );
        })}
      </Card>
      <Card title="How this works for you">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-800">
          <li>Enter your course marks once on the course sheet.</li>
          <li>Course Outcome and Programme Outcome attainment are calculated for you.</li>
          <li>Anything below target shows up as an improvement action for your HoD.</li>
        </ol>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600"><Target size={13} aria-hidden /> You only see your own tools; the college-wide score is not part of this role.</p>
      </Card>
    </>
  );
}

function Office() {
  const files = useStore((s) => s.data.files);
  const mine = files.filter((f) => OFFICE.test(f.owner));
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
        <div className="mt-3"><Go to="/evidence">Open evidence vault</Go></div>
      </Card>
    </>
  );
}

export default function RoleHome() {
  const role = useStore((s) => s.role);
  const r = roleById(role);
  const body = role === 'principal' ? <Principal /> : role === 'hod' ? <Hod /> : role === 'faculty' ? <FacultyHome /> : role === 'office' ? <Office /> : null;
  return (
    <div className="mx-auto max-w-[1100px] space-y-4">
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <p className="flex items-center gap-1.5 text-xs font-bold text-sky-700"><ClipboardList size={13} aria-hidden /> MY WORKSPACE</p>
        <h1 className="text-xl font-bold text-navy">Welcome, {r.persona}</h1>
        <p className="mt-0.5 text-sm text-slate-700">What matters to you: {r.cares}.</p>
        <div className="mt-2 flex flex-wrap items-center gap-2"><RealityTag tag="CONCEPT" /><SampleChip /><span className="flex items-center gap-1 text-xs text-slate-600"><CheckCircle2 size={12} aria-hidden /> Role view: menu and pages adapt to this role</span></div>
      </div>
      {body}
    </div>
  );
}
