import { ArrowRight, CheckCircle2, CircleDashed, Lightbulb, MousePointerClick, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Callout, Card, Chip, RealityTag, SampleChip } from '../components/ui';
import { MODULES, MODULE_HELP, ROLES } from '../lib/modules';
import { useModel } from '../store';
import { moduleWeight } from './Planned';

const STEPS: { title: string; path: string; action: string; why: string }[] = [
  { title: '1. Sign in as Director', path: '/signin', action: 'Sign out, then sign in as Director. Show the four branches at a glance and the most overdue items.', why: 'Where the college stands today, in one glance.' },
  { title: '2. Show what blocks the award', path: '/eligibility', action: 'Open Eligibility. Show the failing PhD gate (under 30%).', why: 'Clear, rule-based reasons, not opinions.' },
  { title: '3. Fix it live', path: '/?s=S1.3', action: 'Open What-if simulator. Add one PhD faculty member.', why: 'The gate turns green and the score changes. This is the "wow" moment.' },
  { title: '4. Show real calculation', path: '/attainment', action: 'Open Attainment. Edit a CS301 value and watch PO attainment change.', why: 'Formulas from the NBA manual are built in.' },
  { title: '5. Show the evidence side', path: '/evidence', action: 'Open Evidence Vault. Show 38 files, statuses and the stale/missing alerts.', why: 'Visit readiness becomes a checklist with owners.' },
  { title: '6. Close with the output', path: '/export', action: 'Open Export. Show the consistency checker and Print / Save as PDF.', why: 'Data entered once flows into the submission tables.' },
];

const GLOSSARY: [string, string][] = [
  ['NBA', 'National Board of Accreditation: the body that accredits engineering programs in India.'],
  ['SAR', 'Self-Assessment Report: the document a college submits to NBA.'],
  ['DCS', 'Data Capturing Sheet: the numbers part of the SAR.'],
  ['Tier I / Tier II', 'Two NBA evaluation formats. The college chooses one; marks and clause numbers differ.'],
  ['CAY', 'Current Academic Year. CAY-1 and CAY-2 are the two years before it.'],
  ['CO / PO / PSO', 'Course Outcome / Programme Outcome / Programme Specific Outcome: what students should be able to do.'],
  ['Attainment', 'How well students actually reached an outcome, from assessment marks.'],
  ['SFR', 'Student-Faculty Ratio.'],
  ['PhD gate', 'NBA expects at least 30% of faculty to hold a PhD for the top award path.'],
  ['Grade Y / W / C', 'Criterion result bands shown as letters, never colour alone.'],
];

export default function Guide() {
  const model = useModel();
  const planned = MODULES.filter((m) => !m.built);
  const built = MODULES.filter((m) => m.built);
  return (
    <div className="mx-auto max-w-[1000px] space-y-5">
      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <p className="flex items-center gap-1.5 text-xs font-bold text-sky-700"><PlayCircle size={14} aria-hidden /> DEMO GUIDE</p>
        <h1 className="mt-1 text-2xl font-bold text-navy">What this prototype shows</h1>
        <p className="mt-2 text-sm text-slate-700">
          Acaera helps a college prepare for NBA accreditation: see the likely score, find what blocks the award, calculate marks with the official formulas,
          track the evidence files, and prepare the submission. This is a clickable wireframe with <strong>fictional sample data</strong> (Demo College of Engineering, Lucknow).
          Nothing is saved to a server; edits reset when the page reloads.
        </p>
        <div className="mt-3 flex flex-wrap gap-2"><SampleChip /><Chip tone="sky">8 of 16 modules built (P0)</Chip></div>
      </div>

      <Card title="A 10-minute demo path">
        <ol className="space-y-3">
          {STEPS.map((s) => (
            <li key={s.title} className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-slate-200 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-navy">{s.title}</p>
                <p className="mt-0.5 flex items-start gap-1.5 text-sm text-slate-700"><MousePointerClick size={14} className="mt-0.5 shrink-0 text-sky-700" aria-hidden />{s.action}</p>
                <p className="mt-0.5 flex items-start gap-1.5 text-xs text-slate-600"><Lightbulb size={13} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />{s.why}</p>
              </div>
              <Link to={s.path} className="inline-flex items-center gap-1 rounded-md bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">Go <ArrowRight size={13} aria-hidden /></Link>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="Show it role by role">
        <p className="mb-2 text-sm text-slate-700">Use <strong>View as</strong> in the top bar. The menu, the home page and what can be edited all change with the role, as in a live product.</p>
        <ul className="space-y-2 text-sm">
          {ROLES.map((r) => (
            <li key={r.id} className="rounded-md border border-slate-200 p-2.5">
              <p className="font-semibold text-navy">{r.persona}</p>
              <p className="text-xs text-slate-600">Cares about: {r.cares}</p>
              <p className="mt-0.5 text-xs text-slate-700">
                Sees: {r.home ? 'My workspace, ' : ''}{r.nav.map((id) => MODULES.find((m) => m.id === id)!.nav).join(', ')}
                {r.seesPlanned ? ' and the planned modules' : ''}. {r.editable.length === 0 ? 'Read-only.' : `Can edit: ${r.editable.join(', ')}.`}
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <section aria-label="Built modules" className="space-y-3">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy"><CheckCircle2 size={15} className="text-emerald-700" aria-hidden /> Built in this version</h2>
        {built.map((m) => {
          const h = MODULE_HELP[m.id];
          return (
            <Card key={m.id} title={`${m.id} · ${m.name}`}>
              <div className="mb-2 flex flex-wrap items-center gap-2"><RealityTag tag={m.reality} /><Link to={m.path} className="text-xs font-semibold text-sky-700 underline">Open module</Link></div>
              {h && (
                <div className="space-y-2 text-sm text-slate-800">
                  <p>{h.plain}</p>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Try this</p>
                    <ul className="list-disc space-y-0.5 pl-5">{h.tryIt.map((t) => <li key={t}>{t}</li>)}</ul>
                  </div>
                  <p className="rounded bg-sky-50 px-3 py-2 text-sm italic text-navy"><strong className="not-italic">Say: </strong>{h.say}</p>
                </div>
              )}
            </Card>
          );
        })}
      </section>

      <Card title="Coming next (not in this build)">
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {planned.map((m) => (
            <li key={m.id} className="flex items-start gap-2 text-sm text-slate-700">
              <CircleDashed size={14} className="mt-0.5 shrink-0 text-slate-400" aria-hidden />
              <span><strong>{m.id}</strong> {m.name} <span className="text-xs text-slate-500">({m.priority}{(() => { const w = moduleWeight(model, m); return w ? ', ' + w.marks + ' marks, ' + w.pct.toFixed(0) + '%' : ', no marks of its own'; })()})</span></span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-600">Their marks still appear on the dashboard so the 1,000-mark picture is complete.</p>
      </Card>

      <Callout tone="info" title="Be upfront with the client">
        Tags on each module say how real it is. PARTLY LIVE means the calculation logic is genuinely working; CONCEPT means it is shown to explain the idea.
        All people and numbers are made up. No student names or PAN numbers appear anywhere.
      </Callout>

      <Card title="Plain-English glossary">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {GLOSSARY.map(([k, v]) => (
            <div key={k}><dt className="text-sm font-semibold text-navy">{k}</dt><dd className="text-xs text-slate-700">{v}</dd></div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
