import { LogIn } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Shell';
import { Btn, Field, SampleChip, Select } from '../components/ui';
import { BRANCHES, branchById } from '../data/branches';
import { ROLES, roleById } from '../lib/modules';
import { NAV_DELAY_MS } from '../lib/config';
import { useStore } from '../store';
import type { BranchId, RoleId } from '../types';

/** Static sample of the readiness ruler, so the sign-in page previews what the product shows. */
function SampleRuler({ name, marks, gates }: { name: string; marks: number; gates: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm text-white">
        <span className="text-base">{name}</span>
        <span className="tnum font-semibold">{marks}<span className="text-sky-200"> / 1000</span></span>
      </div>
      <div className="relative mt-1.5 h-2.5 rounded-sm bg-white/15">
        <div className="absolute inset-y-0 left-0 rounded-sm bg-sky" style={{ width: `${marks / 10}%` }} />
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-sky-100">
        <span className="flex gap-1" aria-hidden>{Array.from({ length: 6 }, (_, i) => <span key={i} className={`h-2.5 w-2.5 rounded-sm ${i < gates ? 'bg-white' : 'border border-sky-200'}`} />)}</span>
        {gates} of 6 gates
      </p>
    </div>
  );
}

/** Dummy sign-in: pick who you are. No password, nothing is checked or stored. */
export default function SignIn() {
  const signIn = useStore((s) => s.signIn);
  const nav = useNavigate();
  const [role, setRole] = useState<RoleId>('director');
  const [branch, setBranch] = useState<BranchId>('CSE');
  const [person, setPerson] = useState<string>('F-014');
  const r = roleById(role);
  const tied = role === 'hod' || role === 'faculty';
  const showBranch = r.switchBranch || tied;
  const profs = branchById(branch).professors;

  const [busy, setBusy] = useState(false);
  const go = () => {
    if (busy) return;
    setBusy(true);
    // Same delay as page navigation, so signing in feels like a real request.
    setTimeout(() => {
      signIn({ role, branch, person: role === 'faculty' ? (profs.includes(person) ? person : profs[0]) : undefined });
      nav(r.landing, { replace: true });
    }, NAV_DELAY_MS);
  };

  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="flex flex-col justify-between gap-10 bg-navy px-8 py-10 text-white sm:px-12">
        <Logo dark />
        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight sm:text-4xl">Know where each department stands on NBA before the visit.</h2>
          <p className="mt-4 text-sm leading-relaxed text-sky-100">One place for the score, what blocks the award, and who each pending item is waiting on.</p>
          <div className="mt-8 space-y-5 border-t border-white/20 pt-6" aria-label="Sample view">
            <SampleRuler name="Computer Science" marks={698} gates={3} />
            <SampleRuler name="Electronics" marks={686} gates={3} />
          </div>
        </div>
        <p className="text-xs text-sky-200">Demo College of Engineering, Lucknow. Fictional sample data.</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-sm">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h1 className="text-2xl font-semibold text-navy">Sign in</h1>
            <SampleChip />
          </div>
          <p className="text-sm text-slate-600">Choose who you are. The workspace changes to match.</p>

          <div className="mt-6 space-y-4">
            <Field label="Sign in as">
              <Select ariaLabel="Role" value={role} onChange={(v) => setRole(v)} options={ROLES.map((x) => ({ value: x.id, label: x.label }))} className="w-full" />
            </Field>
            <p className="-mt-2 border-l-2 border-sky pl-3 text-xs leading-relaxed text-slate-700"><strong>{r.persona}.</strong> {r.scope}</p>

            {showBranch && (
              <Field label={tied ? 'Department' : 'Open first in branch'} hint={tied ? undefined : 'You can switch branch at any time from the top bar.'}>
                <Select ariaLabel="Branch" value={branch} onChange={(v) => { setBranch(v); setPerson(branchById(v).professors[0]); }} options={BRANCHES.map((b) => ({ value: b.id, label: `${b.id} · ${b.name}` }))} className="w-full" />
              </Field>
            )}
            {role === 'faculty' && (
              <Field label="Professor" hint="Names are hidden; professors appear as IDs. Each teaches more than one course.">
                <Select ariaLabel="Professor" value={profs.includes(person) ? person : profs[0]} onChange={setPerson} options={profs.map((p) => ({ value: p, label: `Professor ${p}` }))} className="w-full" />
              </Field>
            )}

            <Btn onClick={go} loading={busy} className="w-full justify-center">{busy ? 'Signing in…' : <><LogIn size={15} aria-hidden /> Sign in</>}</Btn>
          </div>

          <p className="mt-5 text-xs leading-relaxed text-slate-600">No password is needed. This is a prototype, so the role you pick only changes what the workspace shows.</p>
        </div>
      </main>
    </div>
  );
}
