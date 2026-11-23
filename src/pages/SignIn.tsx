import { LogIn } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Logo } from '../components/Shell';
import { Btn, Callout, Chip, Field, SampleChip, Select } from '../components/ui';
import { BRANCHES, branchById } from '../data/branches';
import { ROLES, roleById } from '../lib/modules';
import { useStore } from '../store';
import type { BranchId, RoleId } from '../types';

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

  const go = () => {
    signIn({ role, branch, person: role === 'faculty' ? (profs.includes(person) ? person : profs[0]) : undefined });
    nav(r.landing, { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-navy to-navy-800 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
        <div className="mb-1 flex items-center justify-between">
          <Logo dark={false} />
          <SampleChip />
        </div>
        <h1 className="mt-4 text-xl font-bold text-navy">Sign in to your NBA workspace</h1>
        <p className="mt-0.5 text-sm text-slate-600">Demo College of Engineering, Lucknow (fictional)</p>

        <div className="mt-5 space-y-4">
          <Field label="Sign in as">
            <Select
              ariaLabel="Role"
              value={role}
              onChange={(v) => setRole(v)}
              options={ROLES.map((x) => ({ value: x.id, label: x.label }))}
              className="w-full"
            />
          </Field>
          <p className="-mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700"><strong>{r.persona}.</strong> {r.scope}</p>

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

          <Btn onClick={go} className="w-full justify-center"><LogIn size={15} aria-hidden /> Sign in (demo)</Btn>
        </div>

        <Callout tone="info" className="mt-4">No password is needed. This is a prototype: choosing a role only changes what the workspace shows you.</Callout>
        <p className="mt-3 flex flex-wrap gap-1.5 text-[11px] text-slate-500"><Chip>Director and Dean: all branches</Chip><Chip>HoD: one department</Chip><Chip>Professor: own courses</Chip></p>
      </div>
    </div>
  );
}
