import { AlertTriangle, Home, HelpCircle, ListChecks, LogOut, UserCircle2, BookOpenCheck, CalendarClock, ClipboardCheck, Download, FolderOpen, Gauge, GraduationCap, LayoutDashboard, Lock, Plug, Settings, ShieldCheck, Target, Users, Wrench, Eye, FlaskConical, Building2, Layers, Info } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MODULES, MODULE_HELP, ROLES, canOpen, moduleById, roleById, type ModuleId, type ModuleMeta } from '../lib/modules';
import { cayLabel, useCanEdit, useModel, useStore } from '../store';
import { BRANCHES } from '../data/branches';
import { countBy, useTasks } from '../lib/tasks';
import { NO_WHAT_IF } from '../lib/model';
import { Btn, Callout, Chip, RealityTag, SampleChip, Select, Tabs, cn } from './ui';
import { SubCriterionDrawer } from './Drawer';
import type { Tier } from '../types';

export function Logo({ dark = true }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2" aria-label="Acaera">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="7" fill={dark ? '#429ccd' : '#1a425f'} />
        <path d="M8 24 L16 7 L24 24" fill="none" stroke={dark ? '#1a425f' : '#fff'} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11.5 18.5 H20.5" stroke={dark ? '#1a425f' : '#429ccd'} strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className={cn('text-lg font-bold tracking-tight', dark ? 'text-white' : 'text-navy')}>Acaera</span>
    </div>
  );
}

const ICONS: Record<ModuleId, ReactNode> = {
  M0: <Settings size={16} />, M1: <LayoutDashboard size={16} />, M2: <ShieldCheck size={16} />, M3: <BookOpenCheck size={16} />,
  M4: <Target size={16} />, M5: <GraduationCap size={16} />, M6: <Gauge size={16} />, M7: <Users size={16} />, M8: <FlaskConical size={16} />,
  M9: <Wrench size={16} />, M10: <Building2 size={16} />, M11: <FolderOpen size={16} />, M12: <Eye size={16} />, M13: <Download size={16} />,
  M14: <Plug size={16} />, M15: <Lock size={16} />,
};

function TopBar() {
  const { tier, setTier, cayStart, setCay, role, session, branch, setBranch, signOut, data } = useStore();
  const nav = useNavigate();
  const r = roleById(role);
  const cayOptions = Array.from(new Set([2024, 2025, 2026, 2027, cayStart])).sort().map((y) => ({ value: y, label: `CAY ${cayLabel(y)}` }));
  const who = role === 'faculty' && session?.person ? `Professor ${session.person}` : r.label.split(' (')[0];
  return (
    <header className="sticky top-0 z-40 bg-navy text-white shadow">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <Logo />
        <div className="hidden min-w-0 border-l border-white/25 pl-4 lg:block">
          <p className="truncate text-sm font-semibold">{data.institute.name}</p>
          <p className="text-[11px] text-sky-200">NBA Readiness Workspace</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
          {role !== 'office' && (
            r.switchBranch ? (
              <label className="flex items-center gap-1.5 text-xs text-sky-100">
                Branch
                <Select ariaLabel="Branch" value={branch} onChange={setBranch} options={BRANCHES.map((x) => ({ value: x.id, label: x.id }))} className="!border-white/30 !bg-navy-700 !text-white" />
              </label>
            ) : (
              <span className="rounded-md border border-white/30 bg-navy-700 px-2.5 py-1 text-xs font-semibold" title="Fixed for this role">Dept: {branch}</span>
            )
          )}

          <div role="radiogroup" aria-label="Accreditation tier" className="flex overflow-hidden rounded-md border border-white/30 text-xs font-semibold">
            {(['I', 'II'] as Tier[]).map((t) => (
              <button
                key={t}
                role="radio"
                aria-checked={tier === t}
                type="button"
                onClick={() => setTier(t)}
                className={cn('px-3 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', tier === t ? 'bg-sky text-navy-900' : 'bg-navy-700 text-white hover:bg-navy-800')}
              >
                Tier {t}
              </button>
            ))}
          </div>

          <Select ariaLabel="Current academic year" value={cayStart} onChange={setCay} options={cayOptions} className="!border-white/30 !bg-navy-700 !text-white" />

          <NavLink to="/guide" className="inline-flex items-center gap-1 rounded-md border border-white/30 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-navy-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
            <HelpCircle size={14} aria-hidden /> Demo guide
          </NavLink>

          <span className="rounded-full border border-amber-300 bg-amber-300 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-950">
            SAMPLE DATA · CONCEPT PROTOTYPE
          </span>

          <span className="flex items-center gap-2 border-l border-white/25 pl-3 text-xs">
            <span className="flex items-center gap-1 font-semibold"><UserCircle2 size={16} aria-hidden /> {who}</span>
            <button type="button" onClick={() => { signOut(); nav('/signin'); }} className="inline-flex items-center gap-1 rounded-md border border-white/30 px-2 py-1 font-semibold hover:bg-navy-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
              <LogOut size={13} aria-hidden /> Sign out
            </button>
          </span>
        </div>
      </div>
      {roleById(role).strip && <EligibilityStrip />}
    </header>
  );
}

/** S0.3 eligibility strip: always visible. */
function EligibilityStrip() {
  const { data } = useStore();
  const m = useModel();
  const part = !data.institute.programFullTime;
  const fewBatches = m.core.batchesGraduated < 2;
  const mismatch = !data.institute.programTitleMatches;
  const chip = (ok: boolean, text: string) => (
    <Chip tone={ok ? 'green' : 'amber'} className="!text-[11px]">{ok ? '✓' : '!'} {text}</Chip>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-white/15 bg-navy-800 px-4 py-1.5 text-xs text-sky-100" aria-label="Eligibility strip">
      <span className="font-semibold">Eligibility</span>
      {chip(!part, part ? 'Part-time program: not considered' : 'Full-time program (part-time not considered)')}
      {chip(!fewBatches, fewBatches ? 'Fewer than two batches graduated: not eligible' : `${m.core.batchesGraduated} batches graduated (two needed)`)}
      {chip(!mismatch, mismatch ? 'Program title does not match approval letter: warning' : 'Program title matches approval letters')}
    </div>
  );
}

function PendingLink() {
  const { mine } = useTasks();
  const c = countBy(mine);
  return (
    <NavLink to="/pending" className={({ isActive }) => cn('mb-1 flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive ? 'bg-navy text-white' : 'text-navy hover:bg-navy-50')}>
      <ListChecks size={16} aria-hidden /> Pending actions
      {c.overdue > 0 && <span className="ml-auto rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white" title={`${c.overdue} overdue`}>{c.overdue}</span>}
    </NavLink>
  );
}

function SideNav() {
  const role = useStore((st) => st.role);
  const r = roleById(role);
  const item = (m: ModuleMeta) => {
    const cls = ({ isActive }: { isActive: boolean }) =>
      cn('flex items-center gap-2 rounded-md px-3 py-1.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-sky',
        isActive ? 'bg-navy text-white' : m.built ? 'text-slate-700 hover:bg-navy-50' : 'text-slate-500 hover:bg-slate-100');
    return (
      <NavLink key={m.id} to={m.path} end={m.path === '/'} className={cls} title={MODULE_HELP[m.id]?.plain ?? m.name + ': planned for a later build'}>
        {ICONS[m.id]}
        <span className="flex-1">{m.nav}</span>
        {!m.built && <span className="rounded border border-slate-300 px-1 text-[10px] font-bold text-slate-500" title="Not in this build">{m.priority}</span>}
        <span className="text-[10px] font-semibold opacity-60">{m.id}</span>
      </NavLink>
    );
  };
  const by = (id: ModuleId) => moduleById(id);
  const show = (id: ModuleId) => (by(id).built ? r.nav.includes(id) : r.seesPlanned);
  const group = (label: string, ids: ModuleId[]) => {
    const vis = ids.filter(show);
    if (vis.length === 0) return null;
    return (
      <div key={label}>
        <p className="mb-1 mt-4 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
        <div className="space-y-0.5">{vis.map((id) => item(by(id)))}</div>
      </div>
    );
  };
  const full = r.seesPlanned;
  return (
    <nav aria-label="Modules" className="w-60 shrink-0 border-r border-slate-200 bg-white p-3">
      <div className="mb-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Viewing as</p>
        <p className="text-sm font-semibold leading-snug text-navy">{r.persona}</p>
        <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{r.cares}</p>
      </div>
      {r.home && (
        <NavLink to="/home" className={({ isActive }) => cn('mb-1 flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive ? 'bg-navy text-white' : 'text-navy hover:bg-navy-50')}>
          <Home size={16} aria-hidden /> My workspace
        </NavLink>
      )}
      <PendingLink />
      {full ? (
        <>
          {group('Overview', ['M1', 'M2', 'M0'])}
          {group('NBA criteria', ['M3', 'M5', 'M4', 'M6', 'M7', 'M8', 'M9', 'M10'])}
          {group('Evidence and output', ['M11', 'M12', 'M13', 'M14', 'M15'])}
        </>
      ) : (
        group('Your tools', r.nav)
      )}
      <NavLink to="/guide" className={({ isActive }) => cn('mt-4 flex items-center gap-2 rounded-md border border-sky/40 bg-sky-50 px-3 py-2 text-sm font-semibold text-navy focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive && 'ring-2 ring-sky')}>
        <HelpCircle size={16} aria-hidden /> Demo guide
      </NavLink>
      {full && (
        <p className="mt-5 px-3 text-[11px] leading-snug text-slate-500">
          <Layers size={12} className="mr-1 inline" aria-hidden />
          P1 / P2 modules are the next build waves and are not in this build.
        </p>
      )}
    </nav>
  );
}

function Toast() {
  const toast = useStore((s) => s.toast);
  if (!toast) return null;
  return (
    <div key={toast.id} role="status" className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 animate-fadeIn rounded-md bg-navy px-4 py-2 text-sm text-white shadow-lg">
      {toast.msg}
    </div>
  );
}

export function Layout() {
  const role = useStore((st) => st.role);
  const notify = useStore((st) => st.notify);
  const { pathname } = useLocation();
  const session = useStore((st) => st.session);
  const blocked = !!session && !canOpen(role, pathname);
  useEffect(() => { if (blocked) notify("That area is not part of this role's workspace."); }, [blocked, notify]);
  if (!session) return <Navigate to="/signin" replace />;
  if (blocked) return <Navigate to={roleById(role).landing} replace />;
  return (
    <div className="min-h-screen bg-slate-50">
      <TopBar />
      <div className="flex">
        <SideNav />
        <main className="min-w-0 flex-1 p-5">
          <Outlet />
        </main>
      </div>
      <SubCriterionDrawer />
      <Toast />
    </div>
  );
}

export interface ScreenDef {
  id: string;
  label: string;
  render: () => ReactNode;
}

/** Module header strip (name, reality tag, sample marker, last import), screen tabs and edit permission. */
export function ModulePage({ id, screens }: { id: ModuleId; screens: ScreenDef[] }) {
  const meta = moduleById(id);
  const canEdit = useCanEdit(id);
  const role = useStore((s) => s.role);
  const whatIf = useStore((s) => s.whatIf);
  const resetWhatIf = useStore((s) => s.resetWhatIf);
  const [sp, setSp] = useSearchParams();
  const active = screens.find((s) => s.id === sp.get('s')) ?? screens[0];
  const whatIfActive = (Object.keys(NO_WHAT_IF) as (keyof typeof NO_WHAT_IF)[]).some((k) => whatIf[k] !== 0);
  const roleLabel = ROLES.find((r) => r.id === role)!.label;

  return (
    <div className="mx-auto max-w-[1240px] space-y-4">
      <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
        <div className={cn('absolute right-0 top-0 h-1 w-full', meta.reality === 'PARTLY LIVE' ? 'bg-sky' : 'bg-slate-300')} aria-hidden />
        <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-xs font-bold text-sky-700">{meta.id} · Priority {meta.priority}</p>
            <h1 className="text-xl font-bold text-navy">{meta.name}</h1>
            {MODULE_HELP[id] && <p className="mt-1 max-w-2xl text-sm text-slate-700">{MODULE_HELP[id]!.plain}</p>}
            <p className="mt-0.5 text-xs text-slate-500">NBA scope: {meta.scope}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-2">
              <RealityTag tag={meta.reality} />
              <SampleChip />
            </div>
            <p className="flex items-center gap-1 text-xs text-slate-600"><CalendarClock size={12} aria-hidden /> Last data import: 18 Nov 2026 (sample file)</p>
          </div>
        </div>
        <div className="px-4">
          <Tabs
            label={`${meta.name} screens`}
            tabs={screens.map((s) => ({ key: s.id, label: s.label, sub: s.id }))}
            active={active.id}
            onChange={(k) => setSp({ s: k }, { replace: true })}
          />
        </div>
      </div>

      {whatIfActive && (
        <Callout tone="warn">
          <span className="flex flex-wrap items-center gap-3">
            <AlertTriangle size={15} aria-hidden />
            <span>What-if overlay is active (from M1 / S1.3). Numbers on every screen include it.</span>
            <Btn size="sm" variant="outline" onClick={resetWhatIf}>Reset what-if</Btn>
          </span>
        </Callout>
      )}
      {!canEdit && (
        <Callout tone="info">
          <span className="flex items-center gap-2"><Lock size={14} aria-hidden /> Read-only for the <strong>{roleLabel}</strong> role. Switch role in the top bar to edit.</span>
        </Callout>
      )}

      <fieldset disabled={!canEdit} className="m-0 min-w-0 border-0 p-0" style={{ display: 'contents' }}>
        <div className="mt-4 space-y-4" role="tabpanel" aria-labelledby={`tab-${active.id}`}>
          {active.render()}
        </div>
      </fieldset>
    </div>
  );
}

export function ScreenIntro({ id, goal, children }: { id: string; goal: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
      <Chip tone="sky">{id}</Chip>
      <span className="italic">{goal}</span>
      {children}
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="flex items-start gap-1.5 text-xs text-slate-600"><Info size={13} className="mt-0.5 shrink-0" aria-hidden /> <span>{children}</span></p>;
}

export function PlannedBadge() {
  return <ClipboardCheck size={14} aria-hidden />;
}
