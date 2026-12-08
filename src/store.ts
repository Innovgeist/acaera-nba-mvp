import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { BRANCHES, branchData } from './data/branches';
import { seedUsers } from './data/users';
import { can, type Action, type Actor, type Target } from './lib/access';
import { hashPassword, inviteCode, randomHex, verifyPassword, passwordProblem } from './lib/crypto';
import { NO_WHAT_IF, baselineModel, deriveModel } from './lib/model';
import { ROLES, type ModuleId } from './lib/modules';
import { stateStorage, wipeAll } from './lib/persist';
import type { AuditEvent, BranchId, DataState, RoleId, Session, Tier, User, UserStatus, WhatIf } from './types';

interface UiState {
  tier: Tier;
  /** CAY start year, e.g. 2025 for 2025-26 */
  cayStart: number;
  role: RoleId;
  /** Signed-in session. Null until someone signs in. Client-side only: demo access control, not security. */
  session: Session | null;
  /** Branch whose data is currently in `data`. */
  branch: BranchId;
  /** Datasets of the other branches (the active one lives in `data`). */
  stash: Record<BranchId, DataState>;
  whatIf: WhatIf;
  drawerRow: string | null;
  toast: { id: number; msg: string } | null;
  data: DataState;

  /** Workspace directory and audit trail. Persisted in this browser (IndexedDB). */
  users: User[];
  audit: AuditEvent[];
  /** The signed-in user's id, persisted so a reload keeps the session. */
  sessionUserId: string | null;
  /** True once saved state has been read and the directory exists. Pages wait for this before routing. */
  ready: boolean;
  /** Failed sign-in attempts per email, in memory only. */
  failures: Record<string, { n: number; until: number }>;
}

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; reason: 'wrong' | 'suspended' | 'invited' | 'locked'; message: string };

export interface InviteInput { email: string; displayName: string; role: RoleId; branch?: BranchId; person?: string }

interface Actions {
  setTier: (t: Tier) => void;
  setCay: (y: number) => void;
  /** Start a session. Used by tests and by the sign-in flow once a user is verified. */
  signIn: (s: Session) => void;
  signOut: () => void;
  setBranch: (b: BranchId) => void;
  setWhatIf: (w: Partial<WhatIf>) => void;
  resetWhatIf: () => void;
  openDrawer: (id: string) => void;
  closeDrawer: () => void;
  notify: (msg: string) => void;
  /** Edit the in-memory sample data. Nothing is sent anywhere; a page reload restores the sample. */
  mutate: (fn: (d: DataState) => void) => void;
  resetData: () => void;

  /** Read saved state, create the demo directory on first run, and restore the session. */
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<LoginResult>;
  /** Demo shortcut: become another user without a password. Logged in the audit trail. */
  switchUser: (userId: string) => void;
  /** Set the first password with the one-time code from an invitation. */
  activate: (email: string, code: string, newPassword: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  inviteUser: (input: InviteInput) => { ok: true; user: User } | { ok: false; message: string };
  setUserStatus: (userId: string, status: UserStatus) => { ok: boolean; message?: string };
  changeUserRole: (userId: string, input: { role: RoleId; branch?: BranchId; person?: string }) => { ok: boolean; message?: string };
  reissueInvite: (userId: string) => { ok: boolean; message?: string };
  log: (action: string, target: string, detail?: string) => void;
  /** Wipe everything stored in this browser and start from the seeded demo. */
  resetDemo: () => Promise<void>;
}

let toastId = 0;
let eventId = 0;
let initRun: Promise<void> | null = null;
const MAX_AUDIT = 2000;
const LOCK_AFTER = 5;
const LOCK_MS = 30_000;

const allBranches = (): Record<BranchId, DataState> =>
  Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState>;

const norm = (email: string): string => email.trim().toLowerCase();

export const useStore = create<UiState & Actions>()(
  persist(
    immer((set, get) => {
      /** Append an audit event inside a state update. */
      const push = (s: UiState, actor: User | undefined, action: string, target: string, detail?: string) => {
        s.audit.push({
          id: `e-${Date.now().toString(36)}-${++eventId}`, at: new Date().toISOString(), actorId: actor?.id ?? 'system',
          actorLabel: actor ? `${actor.displayName} (${actor.email})` : 'System', action, target, detail,
        });
        if (s.audit.length > MAX_AUDIT) s.audit.splice(0, s.audit.length - MAX_AUDIT);
      };
      const me = (): User | undefined => get().users.find((u) => u.id === get().sessionUserId);
      const canManage = (): boolean => {
        const u = me();
        return !!u && can({ role: u.role, userId: u.id, branch: u.branch, person: u.person }, 'user.manage');
      };
      const sessionOf = (u: User): Session => ({ role: u.role, branch: u.branch ?? get().branch, person: u.person, userId: u.id });

      return {
        tier: 'II',
        cayStart: 2025,
        role: 'iqac',
        session: null,
        branch: 'CSE',
        stash: allBranches(),
        whatIf: { ...NO_WHAT_IF },
        drawerRow: null,
        toast: null,
        data: branchData('CSE'),
        users: [],
        audit: [],
        sessionUserId: null,
        ready: false,
        failures: {},

        setTier: (t) => set((s) => { s.tier = t; }),
        setCay: (y) => set((s) => { s.cayStart = y; }),
        signIn: (sess) => set((s) => {
          s.session = sess;
          s.role = sess.role;
          s.sessionUserId = sess.userId ?? null;
          if (sess.branch !== s.branch) {
            s.stash[s.branch] = s.data;
            s.data = s.stash[sess.branch];
            s.branch = sess.branch;
          }
          s.whatIf = { ...NO_WHAT_IF };
        }),
        signOut: () => set((s) => {
          const u = s.users.find((x) => x.id === s.sessionUserId);
          if (u) push(s, u, 'auth.logout', u.email);
          s.session = null;
          s.sessionUserId = null;
          s.whatIf = { ...NO_WHAT_IF };
        }),
        setBranch: (b) => set((s) => {
          if (b === s.branch) return;
          s.stash[s.branch] = s.data;
          s.data = s.stash[b];
          s.branch = b;
          s.whatIf = { ...NO_WHAT_IF };
          if (s.session) s.session.branch = b;
        }),
        setWhatIf: (w) => set((s) => { s.whatIf = { ...s.whatIf, ...w }; }),
        resetWhatIf: () => set((s) => { s.whatIf = { ...NO_WHAT_IF }; }),
        openDrawer: (id) => set((s) => { s.drawerRow = id; }),
        closeDrawer: () => set((s) => { s.drawerRow = null; }),
        notify: (msg) => set((s) => { s.toast = { id: ++toastId, msg }; }),
        mutate: (fn) => set((s) => { fn(s.data); }),
        resetData: () => set((s) => {
          const all = allBranches();
          s.data = all[s.branch];
          s.stash = all;
          s.whatIf = { ...NO_WHAT_IF };
        }),

        init: () => {
          if (get().ready) return Promise.resolve();
          // One run at a time: hydration and the App both ask, and seeding twice would replace saved users.
          initRun ??= (async () => {
            try {
              if (get().users.length === 0) {
                const users = await seedUsers();
                set((s) => { s.users = users; push(s, undefined, 'demo.seed', 'directory', `${users.length} demo accounts created`); });
              }
              const saved = get().sessionUserId;
              const u = saved ? get().users.find((x) => x.id === saved && x.status === 'active') : undefined;
              if (u) get().signIn(sessionOf(u));
              else set((s) => { s.session = null; s.sessionUserId = null; });
            } finally {
              set((s) => { s.ready = true; });
              initRun = null;
            }
          })();
          return initRun;
        },

        login: async (emailIn, password) => {
          const email = norm(emailIn);
          const f = get().failures[email];
          if (f && f.until > Date.now()) {
            const secs = Math.ceil((f.until - Date.now()) / 1000);
            return { ok: false, reason: 'locked', message: `Too many attempts. Try again in ${secs} seconds.` };
          }
          const user = get().users.find((u) => u.email === email);
          const fail = (reason: 'wrong' | 'suspended' | 'invited', message: string, count: boolean): LoginResult => {
            set((s) => {
              if (count) {
                const cur = s.failures[email] ?? { n: 0, until: 0 };
                const n = cur.n + 1;
                s.failures[email] = n >= LOCK_AFTER ? { n: 0, until: Date.now() + LOCK_MS } : { n, until: 0 };
              }
              push(s, user, 'auth.login_failed', email, reason);
            });
            return { ok: false, reason, message };
          };
          if (!user || !user.pw) {
            if (user?.status === 'invited') return fail('invited', 'This account is not activated yet. Open the Activate tab and use the code from your invitation.', false);
            return fail('wrong', 'Email or password is incorrect.', true);
          }
          if (!(await verifyPassword(password, user.pw))) return fail('wrong', 'Email or password is incorrect.', true);
          if (user.status === 'suspended') return fail('suspended', 'This account is suspended. Ask the IQAC Coordinator to reactivate it.', false);
          if (user.status === 'invited') return fail('invited', 'This account is not activated yet. Open the Activate tab and use the code from your invitation.', false);
          set((s) => {
            delete s.failures[email];
            const u = s.users.find((x) => x.id === user.id)!;
            u.lastSignIn = new Date().toISOString();
            push(s, u, 'auth.login', u.email);
          });
          get().signIn(sessionOf(user));
          return { ok: true, user };
        },

        switchUser: (userId) => {
          const target = get().users.find((u) => u.id === userId && u.status === 'active');
          if (!target) return;
          set((s) => { push(s, s.users.find((x) => x.id === s.sessionUserId), 'auth.switch_user', target.email, 'demo shortcut'); });
          get().signIn(sessionOf(target));
        },

        activate: async (emailIn, code, newPassword) => {
          const email = norm(emailIn);
          const user = get().users.find((u) => u.email === email);
          const clean = code.trim().toUpperCase();
          if (!user || user.status !== 'invited' || !user.inviteCode || user.inviteCode !== clean) {
            return { ok: false, message: 'That email and code do not match an open invitation.' };
          }
          const problem = passwordProblem(newPassword);
          if (problem) return { ok: false, message: problem };
          const pw = await hashPassword(newPassword);
          set((s) => {
            const u = s.users.find((x) => x.id === user.id)!;
            u.pw = pw;
            u.status = 'active';
            delete u.inviteCode;
            push(s, u, 'auth.activate', u.email);
          });
          return { ok: true };
        },

        inviteUser: (input) => {
          if (!canManage()) return { ok: false, message: 'Only the IQAC Coordinator can invite users.' };
          const email = norm(input.email);
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: 'Enter a valid email address.' };
          if (get().users.some((u) => u.email === email)) return { ok: false, message: 'A user with this email already exists.' };
          if ((input.role === 'hod' || input.role === 'faculty') && !input.branch) return { ok: false, message: 'Choose a department for this role.' };
          if (input.role === 'faculty' && !input.person) return { ok: false, message: 'Choose which professor ID this account is.' };
          const user: User = {
            id: `u-${randomHex(4)}`, email, displayName: input.displayName.trim() || email, role: input.role, branch: input.branch, person: input.person,
            status: 'invited', inviteCode: inviteCode(), createdBy: get().sessionUserId ?? 'system', createdAt: new Date().toISOString(),
          };
          set((s) => { s.users.push(user); push(s, s.users.find((x) => x.id === s.sessionUserId), 'user.invite', email, `role ${input.role}`); });
          return { ok: true, user };
        },

        setUserStatus: (userId, status) => {
          if (!canManage()) return { ok: false, message: 'Only the IQAC Coordinator can change users.' };
          const target = get().users.find((u) => u.id === userId);
          if (!target) return { ok: false, message: 'User not found.' };
          if (userId === get().sessionUserId && status === 'suspended') return { ok: false, message: 'You cannot suspend your own account.' };
          const admins = get().users.filter((u) => u.role === 'iqac' && u.status === 'active');
          if (target.role === 'iqac' && status === 'suspended' && admins.length <= 1) return { ok: false, message: 'At least one active IQAC Coordinator must remain.' };
          set((s) => {
            const u = s.users.find((x) => x.id === userId)!;
            u.status = status;
            push(s, s.users.find((x) => x.id === s.sessionUserId), status === 'suspended' ? 'user.suspend' : 'user.reactivate', u.email);
          });
          return { ok: true };
        },

        changeUserRole: (userId, input) => {
          if (!canManage()) return { ok: false, message: 'Only the IQAC Coordinator can change users.' };
          const target = get().users.find((u) => u.id === userId);
          if (!target) return { ok: false, message: 'User not found.' };
          const admins = get().users.filter((u) => u.role === 'iqac' && u.status === 'active');
          if (target.role === 'iqac' && input.role !== 'iqac' && admins.length <= 1) return { ok: false, message: 'At least one active IQAC Coordinator must remain.' };
          if ((input.role === 'hod' || input.role === 'faculty') && !input.branch) return { ok: false, message: 'Choose a department for this role.' };
          if (input.role === 'faculty' && !input.person) return { ok: false, message: 'Choose which professor ID this account is.' };
          set((s) => {
            const u = s.users.find((x) => x.id === userId)!;
            const before = `${u.role}${u.branch ? '/' + u.branch : ''}`;
            u.role = input.role; u.branch = input.branch; u.person = input.person;
            push(s, s.users.find((x) => x.id === s.sessionUserId), 'user.role_change', u.email, `${before} to ${input.role}${input.branch ? '/' + input.branch : ''}`);
          });
          return { ok: true };
        },

        reissueInvite: (userId) => {
          if (!canManage()) return { ok: false, message: 'Only the IQAC Coordinator can change users.' };
          const target = get().users.find((u) => u.id === userId);
          if (!target || target.status !== 'invited') return { ok: false, message: 'Only users who have not activated yet can get a new code.' };
          set((s) => { const u = s.users.find((x) => x.id === userId)!; u.inviteCode = inviteCode(); push(s, s.users.find((x) => x.id === s.sessionUserId), 'user.reinvite', u.email); });
          return { ok: true };
        },

        log: (action, target, detail) => set((s) => { push(s, s.users.find((x) => x.id === s.sessionUserId), action, target, detail); }),

        resetDemo: async () => {
          await wipeAll();
          const all = allBranches();
          const users = await seedUsers();
          set((s) => {
            s.users = users;
            s.audit = [];
            s.session = null;
            s.sessionUserId = null;
            s.failures = {};
            s.data = all[s.branch];
            s.stash = all;
            s.whatIf = { ...NO_WHAT_IF };
            push(s, undefined, 'demo.reset', 'workspace');
          });
        },
      };
    }),
    {
      name: 'acaera-nba-state',
      version: 1,
      storage: createJSONStorage(() => stateStorage),
      partialize: (s) => ({ users: s.users, audit: s.audit, sessionUserId: s.sessionUserId, tier: s.tier, cayStart: s.cayStart }) as unknown as UiState & Actions,
      // Everything else (branch datasets, what-if, toasts) is rebuilt from the sample on each load.
      onRehydrateStorage: () => (state) => {
        // Browsers only: tests and server rendering call init themselves, or do not need the directory.
        // If reading saved data failed, `state` is missing: start from a fresh directory instead of waiting forever.
        if (typeof window !== 'undefined') void (state ?? useStore.getState()).init();
      },
    },
  ),
);

/** Derived readiness model for the current tier, data and what-if overlay. */
export function useModel() {
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const w = useStore((s) => s.whatIf);
  return useMemo(() => deriveModel(data, tier, w), [data, tier, w]);
}

/** Datasets of every branch (the active one is current, including edits). */
export function useAllBranches(): { id: BranchId; data: DataState }[] {
  const data = useStore((s) => s.data);
  const stash = useStore((s) => s.stash);
  const branch = useStore((s) => s.branch);
  return useMemo(() => BRANCHES.map((b) => ({ id: b.id, data: b.id === branch ? data : stash[b.id] })), [data, stash, branch]);
}

export function useBaseline() {
  const tier = useStore((s) => s.tier);
  return baselineModel(tier);
}

export function useCanEdit(module: ModuleId): boolean {
  const role = useStore((s) => s.role);
  return ROLES.find((r) => r.id === role)!.editable.includes(module);
}

/** The signed-in directory user, if any (sessions created without a user, such as in tests, return undefined). */
export function useCurrentUser(): User | undefined {
  const id = useStore((s) => s.sessionUserId);
  const users = useStore((s) => s.users);
  return useMemo(() => users.find((u) => u.id === id), [users, id]);
}

/** The signed-in person as the permission engine sees them. */
export function useActor(): Actor {
  const session = useStore((s) => s.session);
  const role = useStore((s) => s.role);
  return useMemo(() => ({ role: session?.role ?? role, userId: session?.userId, branch: session?.branch, person: session?.person }), [session, role]);
}

/** May the signed-in user do this? Pass a target to check a specific document or file. */
export function useCan(action: Action, target?: Target): boolean {
  const actor = useActor();
  return can(actor, action, target);
}

export const cayLabel = (start: number): string => `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
