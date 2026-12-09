import { AlertTriangle, Bell, ChevronDown, Inbox as InboxIcon, Home, HelpCircle, ListChecks, LogOut, UserCircle2, BookOpenCheck, ClipboardCheck, Download, FolderOpen, Gauge, GraduationCap, LayoutDashboard, Lock, Plug, Settings, ShieldCheck, Target, Users, Wrench, Eye, FlaskConical, Building2, Info, Menu, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { MODULES, MODULE_HELP, ROLES, canOpen, moduleById, roleById, type ModuleId, type ModuleMeta } from '../lib/modules';
import { cayLabel, useCanEdit, useCurrentUser, useModel, useStore } from '../store';
import { BRANCHES } from '../data/branches';
import { ago } from '../lib/inbox';
import { useInbox } from '../lib/useInbox';
import { countBy, useTasks } from '../lib/tasks';
import { isReadOnlyRole } from '../lib/access';
import { NO_WHAT_IF } from '../lib/model';
import { Btn, Callout, Chip, PageHeader, PageLoader, RealityTag, SampleChip, Select, Tabs, cn } from './ui';
import { NAV_DELAY_MS, SWITCH_USER_ENABLED } from '../lib/config';
import { isOffice } from '../lib/offices';
import { storageMode } from '../lib/persist';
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

const NOTE_DOT: Record<string, string> = {
  request: 'bg-sky-600', submitted: 'bg-sky-600', changes_requested: 'bg-amber-500', approved: 'bg-emerald-600', verified: 'bg-emerald-600',
  comment: 'bg-slate-500', fulfilled: 'bg-emerald-600', reminder: 'bg-red-600', info: 'bg-slate-400',
};

/** The bell: latest messages for the signed-in person, newest first. Opening one marks it read and goes to the file. */
function NotificationBell() {
  const me = useCurrentUser();
  const notifications = useStore((s) => s.notifications);
  const { markRead, markAllRead, setBranch } = useStore.getState();
  const role = useStore((s) => s.role);
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const mine = useMemo(() => (me ? notifications.filter((n) => n.toUserId === me.id).sort((a, b) => b.at.localeCompare(a.at)) : []), [notifications, me]);
  const unread = mine.filter((n) => !n.readAt).length;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  if (!me) return null;

  return (
    <div ref={box} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onClick={() => setOpen((v) => !v)}
        className="relative rounded-md p-1.5 text-navy hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
        <Bell size={18} aria-hidden />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[16px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-[360px] max-w-[90vw] rounded-md border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2 text-xs">
            <span className="font-semibold text-navy">Notifications {unread > 0 && <span className="font-normal text-slate-500">({unread} unread)</span>}</span>
            <button type="button" disabled={unread === 0} onClick={() => markAllRead()} className="font-semibold text-sky-700 hover:underline disabled:text-slate-400 disabled:no-underline">Mark all read</button>
          </div>
          {mine.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">You are all caught up.</p>
          ) : (
            <ul className="max-h-[360px] overflow-y-auto">
              {mine.slice(0, 15).map((n) => (
                <li key={n.id}>
                  <button type="button" role="menuitem" onClick={() => { markRead(n.id); if (n.branch && roleById(role).switchBranch) setBranch(n.branch); setOpen(false); nav(n.path); }}
                    className={cn('flex w-full items-start gap-2 border-b border-slate-50 px-3 py-2 text-left text-xs hover:bg-slate-50 focus:outline-none focus-visible:bg-sky-50', !n.readAt && 'bg-sky-50/60')}>
                    <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : NOTE_DOT[n.kind] ?? 'bg-sky-600')} aria-hidden />
                    <span className="min-w-0 flex-1"><span className={cn('block', !n.readAt && 'font-semibold text-slate-900')}>{n.text}</span><span className="text-slate-500">{ago(n.at)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-slate-100 px-3 py-2 text-xs">
            <button type="button" onClick={() => { setOpen(false); nav('/inbox'); }} className="font-semibold text-sky-700 hover:underline">Open my inbox</button>
          </div>
        </div>
      )}
    </div>
  );
}

function InboxLink() {
  const box = useInbox();
  return (
    <NavLink to="/inbox" className={({ isActive }) => cn('flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive ? 'bg-navy-50 text-navy' : 'text-navy hover:bg-slate-100')}>
      <InboxIcon size={16} aria-hidden /> Inbox
      {box.actionCount > 0 && <span className="ml-auto rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white" title={`${box.actionCount} need your action`}>{box.actionCount}</span>}
    </NavLink>
  );
}

/** Who is signed in, with Switch user (demo shortcut) and Sign out. */
function UserMenu() {
  const { role, session, signOut, switchUser, users } = useStore();
  const me = useCurrentUser();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const who = me?.displayName ?? (role === 'faculty' && session?.person ? `Professor ${session.person}` : roleById(role).label.split(' (')[0]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const others = users.filter((u) => u.status === 'active');
  return (
    <div ref={box} className="relative border-l border-slate-200 pl-2 text-xs text-slate-700 sm:pl-3">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold text-navy hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
        <UserCircle2 size={16} aria-hidden /> <span className="max-w-[6.5rem] truncate sm:max-w-none">{who}</span> <ChevronDown size={13} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-72 max-w-[90vw] rounded-md border border-slate-200 bg-white p-2 shadow-lg">
          <div className="border-b border-slate-100 px-2 pb-2">
            <p className="text-sm font-semibold text-navy">{who}</p>
            <p className="text-slate-500">{me?.email ?? 'Signed in without an account (test session)'}</p>
            {(roleById(role).label !== who || role === 'hod' || role === 'faculty') && (
              <p className="mt-0.5 text-slate-600">{roleById(role).label}{session?.branch && (role === 'hod' || role === 'faculty') ? ` · ${session.branch}` : ''}</p>
            )}
          </div>
          {SWITCH_USER_ENABLED && others.length > 1 && (
            <div className="border-b border-slate-100 py-2">
              <p className="px-2 pb-1 font-semibold text-slate-500">Switch user <span className="font-normal">(demo shortcut, no password)</span></p>
              <ul className="max-h-60 space-y-0.5 overflow-y-auto">
                {others.map((u) => (
                  <li key={u.id}>
                    <button type="button" role="menuitem" disabled={u.id === me?.id}
                      onClick={() => { switchUser(u.id); setOpen(false); nav(roleById(u.role).landing); }}
                      className={cn('flex w-full items-center justify-between gap-2 rounded px-2 py-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', u.id === me?.id ? 'bg-navy-50 font-semibold text-navy' : 'hover:bg-slate-100')}>
                      <span className="truncate">{u.displayName}</span>
                      {u.id === me?.id && <span className="text-[10px] text-slate-500">current</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <button type="button" role="menuitem" onClick={() => { setOpen(false); signOut(); nav('/signin'); }}
            className="mt-1 flex w-full items-center gap-2 rounded px-2 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky">
            <LogOut size={13} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function TopBar({ onMenu, menuOpen }: { onMenu: () => void; menuOpen: boolean }) {
  const { tier, setTier, cayStart, setCay, role, branch, setBranch, data } = useStore();
  const r = roleById(role);
  const cayOptions = Array.from(new Set([2024, 2025, 2026, 2027, cayStart])).sort().map((y) => ({ value: y, label: `CAY ${cayLabel(y)}` }));
  return (
    <header className="border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:z-40">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4 lg:gap-x-4">
        <button type="button" onClick={onMenu} aria-label="Open the menu" aria-expanded={menuOpen} aria-controls="side-nav"
          className="-ml-1 rounded-md p-1.5 text-navy hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky lg:hidden">
          <Menu size={20} aria-hidden />
        </button>
        <Logo dark={false} />
        <div className="hidden min-w-0 border-l border-slate-200 pl-4 lg:block">
          <p className="truncate text-sm font-semibold text-navy">{data.institute.name}</p>
          <p className="text-[11px] text-slate-500">NBA Readiness Workspace</p>
        </div>

        {/* Branch, tier and year: their own row on narrow screens, inline on wide ones. */}
        <div className="order-3 flex w-full flex-wrap items-center gap-x-3 gap-y-2 lg:order-none lg:ml-auto lg:w-auto">
          {!isOffice(role) && (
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
        </div>

        <div className="order-2 ml-auto flex items-center gap-2 lg:order-none lg:ml-0 lg:gap-3">
          <NotificationBell />
          <UserMenu />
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
  const role = useStore((st) => st.role);
  const c = countBy(mine);
  const watching = isReadOnlyRole(role); // read-only roles oversee these items; the count would read like their own to-do list
  return (
    <NavLink to="/pending" className={({ isActive }) => cn('flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', isActive ? 'bg-navy-50 text-navy' : 'text-navy hover:bg-slate-100')}>
      <ListChecks size={16} aria-hidden /> {watching ? 'Pending (overview)' : 'Pending actions'}
      {!watching && c.overdue > 0 && <span className="ml-auto shrink-0 whitespace-nowrap rounded-full bg-red-600 px-1.5 py-px text-[10px] font-bold text-white" title={`${c.overdue} overdue of ${c.total} items`}>{c.overdue} overdue</span>}
    </NavLink>
  );
}

function SideNav({ open, onClose }: { open: boolean; onClose: () => void }) {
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
    <nav id="side-nav" aria-label="Modules" onClick={(e) => { if ((e.target as HTMLElement).closest('a')) onClose(); }}
      className={cn('overflow-y-auto border-r border-slate-200 bg-white p-3',
        // Narrow screens: a slide-in menu over the page, opened from the header. Wide screens: a fixed column beside the page.
        open ? 'fixed inset-y-0 left-0 z-50 block w-64 max-w-[85vw] shadow-xl' : 'hidden',
        'lg:sticky lg:top-[78px] lg:z-auto lg:block lg:max-h-[calc(100vh-78px)] lg:w-56 lg:max-w-none lg:shrink-0 lg:self-start lg:shadow-none')}>
      <div className="mb-2 flex items-center justify-between lg:hidden">
        <Logo dark={false} />
        <button type="button" onClick={onClose} aria-label="Close the menu" className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky"><X size={18} aria-hidden /></button>
      </div>
      {r.home && <NavLink to="/home" className={top}><Home size={16} aria-hidden /> My workspace</NavLink>}
      <PendingLink />
      <InboxLink />
      {r.seesPlanned ? (
        <>
          {group('Overview', ['M1', 'M2', 'M0'])}
          {group('NBA criteria', ['M4', 'M6', 'M7'])}
          {group('Evidence and output', ['M11', 'M13'])}
          {group('Administration', ['M15'])}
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

const TOAST_MS = 5000;

function Toast() {
  const toast = useStore((s) => s.toast);
  // A message stays long enough to read, then goes. A newer message restarts the timer.
  useEffect(() => {
    if (!toast) return;
    const id = toast.id;
    const t = setTimeout(() => { if (useStore.getState().toast?.id === id) useStore.setState({ toast: null }); }, TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);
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
  // Landing on the generic entry address with another person's session (for example just after switching users) is not worth a warning: it simply opens that person's own home.
  useEffect(() => { if (blocked && pathname !== '/' && pathname !== '/home') notify("That area is not part of this role's workspace."); }, [blocked, notify, pathname]);

  // Page-to-page navigation shows the loader for NAV_DELAY_MS. Tab switches stay on the same path, so they are never delayed.
  const [shown, setShown] = useState(pathname);
  useEffect(() => {
    if (shown === pathname) return;
    const t = setTimeout(() => setShown(pathname), NAV_DELAY_MS);
    return () => clearTimeout(t);
  }, [pathname, shown]);
  const loading = shown !== pathname && NAV_DELAY_MS > 0;

  // The slide-in menu (narrow screens) closes when the page changes or Escape is pressed.
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  if (!session) return <Navigate to="/signin" replace />;
  if (blocked) return <Navigate to={roleById(role).landing} replace />;
  const pageName = MODULES.find((m) => m.path === pathname)?.name ?? (pathname === '/home' ? 'your workspace' : pathname === '/pending' ? 'pending actions' : pathname === '/inbox' ? 'your inbox' : pathname === '/admin' ? 'administration' : pathname === '/guide' ? 'the demo guide' : 'the page');
  return (
    <div className="min-h-screen bg-paper">
      <TopBar onMenu={() => setMenuOpen(true)} menuOpen={menuOpen} />
      {typeof window !== 'undefined' && storageMode() === 'memory' && (
        <div role="alert" className="border-b border-amber-300 bg-amber-50 px-4 py-1.5 text-xs text-amber-900">
          This browser is blocking storage, so accounts and anything you upload will be lost when you reload. Open the demo in a normal (not private) window.
        </div>
      )}
      {menuOpen && <div className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" aria-hidden onClick={() => setMenuOpen(false)} />}
      <div className="flex">
        <SideNav open={menuOpen} onClose={() => setMenuOpen(false)} />
        <main className="min-w-0 flex-1 p-3 sm:p-5">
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
  /** The screen works for read-only roles too (it only reads data or makes a download). */
  readOnlyOk?: boolean;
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
            tabs={screens.map((s) => ({ key: s.id, label: s.label }))}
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
      {!canEdit && !active.readOnlyOk && (
        <Callout tone="info">
          <span className="flex items-center gap-2"><Lock size={14} aria-hidden /> Read-only for the <strong>{roleLabel}</strong> role. Sign in as an IQAC Coordinator or the owner to edit.</span>
        </Callout>
      )}

      <fieldset disabled={!canEdit && !active.readOnlyOk} className="m-0 min-w-0 border-0 p-0" style={{ display: 'contents' }}>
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
