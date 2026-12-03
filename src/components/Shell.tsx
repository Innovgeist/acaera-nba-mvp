import { AlertTriangle, Home, HelpCircle, ListChecks, LogOut, UserCircle2, BookOpenCheck, ClipboardCheck, Download, FolderOpen, Gauge, GraduationCap, LayoutDashboard, Lock, Plug, Settings, ShieldCheck, Target, Users, Wrench, Eye, FlaskConical, Building2, Info } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MODULES, MODULE_HELP, ROLES, canOpen, moduleById, roleById, type ModuleId, type ModuleMeta } from '../lib/modules';
import { cayLabel, useCanEdit, useModel, useStore } from '../store';
import { BRANCHES } from '../data/branches';
import { countBy, useTasks } from '../lib/tasks';
import { NO_WHAT_IF } from '../lib/model';
import { Btn, Callout, Chip, PageHeader, PageLoader, RealityTag, SampleChip, Select, Tabs, cn } from './ui';
import { NAV_DELAY_MS } from '../lib/config';
import { SubCriterionDrawer } from './Drawer';
import type { Tier } from '../types';

export function Logo({ dark = true }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2" aria-label="Acaera">
      <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', dark && 'bg-white')}>
        <img src="/acaera-icon.png" alt="" width={26} height={26} className="h-[26px] w-[26px] object-contain" />
      </span>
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
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <Logo dark={false} />
        <div className="hidden min-w-0 border-l border-slate-200 pl-4 lg:block">
          <p className="truncate text-sm font-semibold text-navy">{data.institute.name}</p>
          <p className="text-[11px] text-slate-500">NBA Readiness Workspace</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
          {role !== 'office' && (
            r.switchBranch ? (
              <label className="flex items-center gap-1.5 text-xs text-slate-600">
                Branch
                <Select ariaLabel="Branch" value={branch} onChange={setBranch} options={BRANCHES.map((x) => ({ value: x.id, label: x.id }))} />
              </label>
            ) : (
              <span className="rounded-md bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy" title="Fixed for this role">Dept: {branch}</span>
            )
          )}

          <div role="radiogroup" aria-label="Accreditation tier" className="flex overflow-hidden rounded-md border border-slate-300 text-xs font-semibold">
            {(['I', 'II'] as Tier[]).map((t) => (
              <button
                key={t}
                role="radio"
                aria-checked={tier === t}
                type="button"
                onClick={() => setTier(t)}
                className={cn('px-3 py-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', tier === t ? 'bg-navy text-white' : 'bg-white text-slate-700 hover:bg-slate-50')}
              >
                Tier {t}
              </button>
            ))}
          </div>

          <Select ariaLabel="Current academic year" value={cayStart} onChange={setCay} options={cayOptions} />

          <span className="flex items-center gap-2 border-l border-slate-200 pl-3 text-xs text-slate-700">
            <span className="flex items-center gap-1 font-semibold text-navy"><UserCircle2 size={16} aria-hidden /> {who}</span>
            <button type="button" onClick={() => { signOut(); nav('/signin'); }} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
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
  const issues = [
    part && 'Part-time program: not considered',
    fewBatches && 'Fewer than two batches graduated: not eligible',
    mismatch && 'Program title does not match approval letter: warning',
  ].filter(Boolean) as string[];
  const all = `Full-time program, ${m.core.batchesGraduated} batches graduated (two needed), program title matches approval letters`;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50 px-4 py-1 text-xs" aria-label="Eligibility strip" title={issues.length === 0 ? all : undefined}>
      {issues.length === 0 ? (
        <span className="text-emerald-800">✓ Eligibility: all 3 checks pass</span>
      ) : (
        <>
          <span className="font-semibold text-amber-900">Eligibility:</span>
          {issues.map((i) => <Chip key={i} tone="amber" className="!text-[11px]">! {i}</Chip>)}
        </>
      )}
    </div>
  );
}

function PendingLink() {
  const { mine } = useTasks();
  const c = countBy(mine);
  return (
    <NavLink to="/pending" className={({ isActive }) => cn('flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive ? 'bg-navy-50 text-navy' : 'text-navy hover:bg-slate-100')}>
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
      cn('flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-sky',
        isActive ? 'bg-navy-50 font-semibold text-navy' : m.built ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-500 hover:bg-slate-100');
    return (
      <NavLink key={m.id} to={m.path} end={m.path === '/'} className={cls} title={MODULE_HELP[m.id]?.plain ?? `${m.id} ${m.name}: planned for a later build (${m.priority})`}>
        {ICONS[m.id]}
        <span className="flex-1">{m.nav}</span>
      </NavLink>
    );
  };
  const by = (id: ModuleId) => moduleById(id);
  const group = (label: string, ids: ModuleId[]) => {
    const vis = ids.filter((id) => by(id).built && r.nav.includes(id));
    if (vis.length === 0) return null;
    return (
      <div key={label}>
        <p className="mb-1 mt-5 px-3 text-xs font-semibold text-slate-500">{label}</p>
        <div className="space-y-0.5">{vis.map((id) => item(by(id)))}</div>
      </div>
    );
  };
  const later = MODULES.filter((m) => !m.built);
  const top = ({ isActive }: { isActive: boolean }) =>
    cn('flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive ? 'bg-navy-50 text-navy' : 'text-navy hover:bg-slate-100');
  return (
    <nav aria-label="Modules" className="sticky top-[78px] max-h-[calc(100vh-78px)] w-56 shrink-0 self-start overflow-y-auto border-r border-slate-200 bg-white p-3">
      {r.home && <NavLink to="/home" className={top}><Home size={16} aria-hidden /> My workspace</NavLink>}
      <PendingLink />
      {r.seesPlanned ? (
        <>
          {group('Overview', ['M1', 'M2', 'M0'])}
          {group('NBA criteria', ['M4', 'M6', 'M7'])}
          {group('Evidence and output', ['M11', 'M13'])}
        </>
      ) : (
        group('Your tools', r.nav)
      )}
      {r.seesPlanned && (
        <details className="mt-5">
          <summary className="cursor-pointer list-none rounded-md px-3 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100">Coming later ({later.length})</summary>
          <div className="mt-1 space-y-0.5">{later.map((m) => item(m))}</div>
        </details>
      )}
      <NavLink to="/guide" className={({ isActive }) => cn('mt-5 flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive && 'bg-navy-50 font-semibold text-navy')}>
        <HelpCircle size={16} aria-hidden /> Demo guide
      </NavLink>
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

  // Page-to-page navigation shows the loader for NAV_DELAY_MS. Tab switches stay on the same path, so they are never delayed.
  const [shown, setShown] = useState(pathname);
  useEffect(() => {
    if (shown === pathname) return;
    const t = setTimeout(() => setShown(pathname), NAV_DELAY_MS);
    return () => clearTimeout(t);
  }, [pathname, shown]);
  const loading = shown !== pathname && NAV_DELAY_MS > 0;

  if (!session) return <Navigate to="/signin" replace />;
  if (blocked) return <Navigate to={roleById(role).landing} replace />;
  const pageName = MODULES.find((m) => m.path === pathname)?.name ?? (pathname === '/home' ? 'your workspace' : pathname === '/pending' ? 'pending actions' : pathname === '/guide' ? 'the demo guide' : 'the page');
  return (
    <div className="min-h-screen bg-paper">
      <TopBar />
      <div className="flex">
        <SideNav />
        <main className="min-w-0 flex-1 p-5">
          {loading ? <PageLoader label={pageName} /> : <Outlet />}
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
      <PageHeader
        title={<span title={`${meta.id}, priority ${meta.priority}. NBA scope: ${meta.scope}`}>{meta.name}</span>}
        description={MODULE_HELP[id]?.plain}
        tags={<><RealityTag tag={meta.reality} /><SampleChip /></>}
      >
        <div className="mt-2">
          <Tabs
            label={`${meta.name} screens`}
            tabs={screens.map((s) => ({ key: s.id, label: s.label, sub: s.id }))}
            active={active.id}
            onChange={(k) => setSp({ s: k }, { replace: true })}
          />
        </div>
      </PageHeader>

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
          <span className="flex items-center gap-2"><Lock size={14} aria-hidden /> Read-only for the <strong>{roleLabel}</strong> role. Sign in as an IQAC Coordinator or the owner to edit.</span>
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
    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600" data-screen={id}>
      <span>{goal}</span>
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
