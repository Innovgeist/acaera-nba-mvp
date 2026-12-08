import { ArrowRight, CheckCircle2, CircleDashed, Lightbulb, MousePointerClick, PlayCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Callout, Card, Chip, PageHeader, RealityTag, SampleChip } from '../components/ui';
import { DEMO_PASSWORD, EMAIL_DOMAIN } from '../data/users';
import { JOURNEYS } from '../lib/journeys';
import { MODULES, MODULE_HELP, ROLES } from '../lib/modules';
import { useModel } from '../store';
import { moduleWeight } from './Planned';

const GLOSSARY: [string, string][] = [
  ['NBA', 'National Board of Accreditation. The body that accredits engineering programmes.'],
  ['SAR', 'Self-Assessment Report: the document a college submits to NBA.'],
  ['DCS', 'Data Capturing Sheet: the numbers part of the SAR.'],
  ['IQAC', 'Internal Quality Assurance Cell. Its Coordinator verifies evidence and runs the college side of accreditation.'],
  ['CAY', 'Current Assessment Year. CAYm1 is the year before it, CAYm2 two years before, CAYm3 three years before. NBA file names use these codes.'],
  ['Tier I / Tier II', 'The two NBA accreditation tiers. The scoring rules and fees differ between them.'],
  ['Criterion', 'One of the nine areas NBA scores out of 1,000 marks in total.'],
  ['Grade Y, C, W, D', 'Yes (75% or above), Conditional (60 to 75%), Weak (40 to 60%), Deficient (below 40%).'],
  ['Gate', 'A rule that must be met for the 6-year or 3-year award, whatever the marks.'],
  ['SFR', 'Student-faculty ratio. Lower is better.'],
  ['CO, PO, PSO', 'Course outcome, programme outcome and programme-specific outcome. Attainment shows how well students met them.'],
  ['Verified', 'The IQAC Coordinator has checked the document. A file is Verified when all its documents are.'],
  ['Pending actions / Inbox', 'Pending actions lists every open item in the college and who it waits on. The Inbox lists only what waits on you.'],
  ['Visit pack', 'A ZIP of approved and verified documents for the visiting team. Personal data is never included.'],
];

export default function Guide() {
  const model = useModel();
  const planned = MODULES.filter((m) => !m.built);
  const built = MODULES.filter((m) => m.built);
  return (
    <div className="mx-auto max-w-[1000px] space-y-5">
      <PageHeader
        icon={<PlayCircle size={18} className="text-sky-700" aria-hidden />}
        title="Demo guide: what this prototype shows"
        description={<>Acaera helps a college prepare for NBA accreditation: see the likely score, find what blocks the award, calculate marks with the official formulas, track the evidence files, and prepare the submission. This is a clickable wireframe with <strong>fictional sample data</strong> (Demo College of Engineering, Lucknow). Everything runs in this browser: accounts, uploads and history are saved here, and nothing is sent to a server.</>}
        tags={<><SampleChip /><Chip tone="sky">{built.length} of {MODULES.length} modules built</Chip></>}
      />

      <Card title="Before you start">
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-800">
          <li>Every demo account uses the password <code className="rounded bg-slate-100 px-1 font-mono text-xs">{DEMO_PASSWORD}</code>, with an email like <code className="rounded bg-slate-100 px-1 font-mono text-xs">iqac@{EMAIL_DOMAIN}</code>. The Sign in page lists them.</li>
          <li>The demo already has history: documents in review, requests with due dates, messages and an audit trail. You can start anywhere.</li>
          <li>Use <strong>Switch user</strong> in the top-right menu to change person quickly, or Sign out for the real sign-in.</li>
          <li>To start over, an IQAC Coordinator opens Admin, Demo data, and chooses Reset. Rehearse on the machine you will present from.</li>
          <li>Say it plainly: access rules here run in the browser for the demo. A real deployment would enforce them on a server.</li>
        </ul>
      </Card>

      <section aria-label="Demo journeys" className="space-y-3">
        <h2 className="text-sm font-bold text-navy">Demo journeys</h2>
        {JOURNEYS.map((j) => (
          <Card key={j.id} title={`${j.id}. ${j.title}`} right={<span className="text-xs text-slate-600">Sign in as {j.who.map((w) => w.replace('.', ' ')).join(' → ')}</span>}>
            <p className="mb-2 text-sm text-slate-700">{j.goal}</p>
            <ol className="space-y-2">
              {j.steps.map((st, i) => (
                <li key={i} className="flex flex-wrap items-start justify-between gap-3 rounded-md border border-slate-200 p-2.5">
                  <p className="min-w-0 flex-1 text-sm text-slate-800"><MousePointerClick size={14} className="mr-1.5 inline text-sky-700" aria-hidden />{st.text}</p>
                  {st.path && <Link to={st.path} className="inline-flex items-center gap-1 rounded-md bg-navy px-2.5 py-1 text-xs font-semibold text-white hover:bg-navy-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">Go <ArrowRight size={13} aria-hidden /></Link>}
                </li>
              ))}
            </ol>
            <p className="mt-2 flex items-start gap-1.5 rounded bg-sky-50 px-3 py-2 text-sm italic text-navy"><Lightbulb size={14} className="mt-0.5 shrink-0 text-amber-600" aria-hidden /><span><strong className="not-italic">Say: </strong>{j.say}</span></p>
          </Card>
        ))}
      </section>

      <Card title="Show it role by role">
        <p className="mb-2 text-sm text-slate-700">Sign in or switch to each person. The menu, the home page and what can be edited all change with the role, as in a live product.</p>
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
                    <p className="text-xs font-semibold text-slate-600">Try this</p>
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

      <Card title="Plain-English glossary: words you will see">
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {GLOSSARY.map(([k, v]) => (
            <div key={k}><dt className="text-sm font-semibold text-navy">{k}</dt><dd className="text-xs text-slate-700">{v}</dd></div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
