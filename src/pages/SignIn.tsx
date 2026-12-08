import { Eye, EyeOff, KeyRound, LogIn } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Logo } from '../components/Shell';
import { Btn, Callout, Chip, Field, SampleChip, Tabs, TextInput } from '../components/ui';
import { DEMO_PASSWORD } from '../data/users';
import { NAV_DELAY_MS } from '../lib/config';
import { passwordProblem } from '../lib/crypto';
import { roleById } from '../lib/modules';
import { storageMode } from '../lib/persist';
import { useStore } from '../store';
import type { RoleId, User } from '../types';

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

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Order and headings for the demo-accounts list. */
const GROUPS: { title: string; roles: RoleId[] }[] = [
  { title: 'College level', roles: ['director', 'dean', 'iqac', 'consultant'] },
  { title: 'Offices', roles: ['registrar', 'tnp', 'library', 'accounts'] },
  { title: 'Departments', roles: ['hod', 'faculty'] },
];

function DemoAccounts({ users, onPick }: { users: User[]; onPick: (u: User) => void }) {
  return (
    <details className="mt-5 rounded-md border border-slate-200 bg-white">
      <summary className="cursor-pointer select-none px-3 py-2 text-sm font-semibold text-navy">Demo accounts</summary>
      <div className="space-y-3 border-t border-slate-100 px-3 py-3">
        <p className="text-xs leading-relaxed text-slate-600">
          Click an account to fill the form. Every demo account uses the password <code className="rounded bg-slate-100 px-1 font-mono text-[11px] text-navy">{DEMO_PASSWORD}</code>.
        </p>
        {GROUPS.map((g) => {
          const list = users.filter((u) => g.roles.includes(u.role) && u.status === 'active');
          if (list.length === 0) return null;
          return (
            <div key={g.title}>
              <p className="mb-1 text-xs font-semibold text-slate-500">{g.title}</p>
              <div className="flex flex-wrap gap-1.5">
                {list.map((u) => (
                  <button key={u.id} type="button" onClick={() => onPick(u)} title={u.email}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 hover:border-sky hover:bg-sky-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
                    {u.displayName}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

function PasswordField({ label, value, onChange, autoComplete }: { label: string; value: string; onChange: (v: string) => void; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label}>
      <div className="relative">
        <TextInput ariaLabel={label} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} className="!py-2 pr-9" />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}
          className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-slate-500 hover:text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
          {show ? <EyeOff size={15} aria-hidden /> : <Eye size={15} aria-hidden />}
        </button>
      </div>
    </Field>
  );
}

/** Email and password sign-in, plus first-time activation with the one-time code from an invitation. */
export default function SignIn() {
  const users = useStore((s) => s.users);
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const login = useStore((s) => s.login);
  const activate = useStore((s) => s.activate);
  const nav = useNavigate();

  const [tab, setTab] = useState<'in' | 'activate'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [pw1, setPw1] = useState('');
  const [pw2, setPw2] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const problem = useMemo(() => (pw1 ? passwordProblem(pw1) : null), [pw1]);

  // Already signed in (for example after a reload): go straight to the workspace.
  if (ready && session && !busy) return <Navigate to={roleById(session.role).landing} replace />;

  const submitSignIn = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    setInfo('');
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    setBusy(true);
    const t0 = Date.now();
    const r = await login(email, password);
    if (!r.ok) { setBusy(false); setError(r.message); return; }
    // Same delay as page navigation, so signing in feels like a real request.
    await wait(Math.max(0, NAV_DELAY_MS - (Date.now() - t0)));
    nav(roleById(r.user.role).landing, { replace: true });
  };

  const submitActivate = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    if (pw1 !== pw2) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    const r = await activate(email, code, pw1);
    setBusy(false);
    if (!r.ok) { setError(r.message); return; }
    setTab('in');
    setPassword('');
    setCode(''); setPw1(''); setPw2('');
    setInfo('Account activated. Sign in with your new password.');
  };

  const pick = (u: User) => { setTab('in'); setEmail(u.email); setPassword(DEMO_PASSWORD); setError(''); setInfo(''); };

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
            <h1 className="text-2xl font-semibold text-navy">{tab === 'in' ? 'Sign in' : 'Activate your account'}</h1>
            <SampleChip />
          </div>
          <p className="mb-4 text-sm text-slate-600">{tab === 'in' ? 'Use your workspace email and password.' : 'Enter the email and one-time code from your invitation, then choose a password.'}</p>

          <Tabs<'in' | 'activate'> label="Account" active={tab} onChange={(k) => { setTab(k); setError(''); setInfo(''); }} tabs={[{ key: 'in', label: 'Sign in' }, { key: 'activate', label: 'Activate' }]} />

          {!ready ? (
            <p className="mt-6 text-sm text-slate-600">Opening your workspace…</p>
          ) : tab === 'in' ? (
            <form onSubmit={submitSignIn} className="mt-5 space-y-4" noValidate>
              <Field label="Email">
                <TextInput ariaLabel="Email" type="email" autoComplete="username" value={email} onChange={setEmail} placeholder="name@demo-college.example" className="!py-2" />
              </Field>
              <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
              {error && <Callout tone="bad">{error}</Callout>}
              {info && <Callout tone="ok">{info}</Callout>}
              <Btn type="submit" loading={busy} className="w-full justify-center">{busy ? 'Signing in…' : <><LogIn size={15} aria-hidden /> Sign in</>}</Btn>
            </form>
          ) : (
            <form onSubmit={submitActivate} className="mt-5 space-y-4" noValidate>
              <Field label="Email">
                <TextInput ariaLabel="Email" type="email" autoComplete="username" value={email} onChange={setEmail} className="!py-2" />
              </Field>
              <Field label="One-time code" hint="Looks like ABCD-2345. Your IQAC Coordinator can see it in Users.">
                <TextInput ariaLabel="One-time code" value={code} onChange={setCode} placeholder="ABCD-2345" className="!py-2 font-mono uppercase" />
              </Field>
              <PasswordField label="New password" value={pw1} onChange={setPw1} autoComplete="new-password" />
              {problem && <p className="-mt-2 text-xs text-amber-800">{problem}</p>}
              <PasswordField label="Repeat new password" value={pw2} onChange={setPw2} autoComplete="new-password" />
              {error && <Callout tone="bad">{error}</Callout>}
              <Btn type="submit" loading={busy} disabled={!email || !code || !pw1 || !!problem} className="w-full justify-center">{busy ? 'Activating…' : <><KeyRound size={15} aria-hidden /> Activate account</>}</Btn>
            </form>
          )}

          {ready && tab === 'in' && <DemoAccounts users={users} onPick={pick} />}

          <p className="mt-5 text-xs leading-relaxed text-slate-600">
            This is a prototype. Accounts and passwords live only in this browser, so it shows how sign-in works but is not secure.
          </p>
          {ready && storageMode() === 'memory' && (
            <div className="mt-3"><Chip tone="amber">Browser storage is blocked: accounts and uploads will be lost when you reload.</Chip></div>
          )}
        </div>
      </main>
    </div>
  );
}
