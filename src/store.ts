import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { BRANCHES, branchData } from './data/branches';
import { seedExtras, seedUsers } from './data/users';
import { can, denyReason, type Action, type Actor, type Target } from './lib/access';
import { daysUntil, eligibleAssignees, fileLink, isoDate, reviewerIds, seedActivity, shortTitle } from './lib/activity';
import { ACTION_KIND, ACTION_LABEL, ACTION_PERMISSION, NEEDS_REASON, STATE_LABEL, describe, nextState, selfReviewWhy, type FlowAction } from './lib/docflow';
import { hashPassword, inviteCode, randomHex, sha256Hex, verifyPassword, passwordProblem } from './lib/crypto';
import { MIME_BY_EXT, TOTAL_CAP_BYTES, branchOfFile, currentVersion, extOf, fileTarget, formatBytes, liveDocs, seedAll, syncFiles, validateUpload, yearsLabel } from './lib/docs';
import { NO_WHAT_IF, baselineModel, deriveModel } from './lib/model';
import { ROLES, type ModuleId } from './lib/modules';
import { blobGet, blobPut, stateStorage, wipeAll } from './lib/persist';
import { base64ToBytes, buildSnapshot, parseSnapshot } from './lib/snapshot';
import type { AppNotification, AuditEvent, BranchId, DataState, DocComment, DocRecord, DocRequest, EvidenceFile, RoleId, Session, Tier, User, UserStatus, WhatIf } from './types';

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
  /** Every uploaded or sample document, for all branches and the institute. The bytes are in IndexedDB. */
  documents: DocRecord[];
  /** Discussion and review decisions on documents. */
  comments: DocComment[];
  /** Documents people have been asked to provide, with due dates. */
  requests: DocRequest[];
  /** In-app inbox messages for every user. No email is sent. */
  notifications: AppNotification[];
  /** Course owners chosen on the Users screen, keyed "BRANCH|CODE". They override the sample owner and survive a reload. */
  courseOwners: Record<string, string>;
  /** The sample history (reviews, requests, notifications, audit) has been created once. */
  activitySeeded: boolean;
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

export type Res = { ok: true } | { ok: false; message: string };

export interface UploadInput {
  fileId: string;
  /** The department the file is being viewed in. Institute files belong to the whole college whatever this is. */
  branch: BranchId;
  years: number[];
  files: File[];
  description?: string;
  docDate?: string;
  containsPersonalData?: boolean;
}
export type UploadResult = { ok: true; added: DocRecord[]; skipped: string[] } | { ok: false; message: string };

export interface RequestInput {
  fileId: string;
  branch: BranchId;
  years: number[];
  assigneeId: string;
  /** YYYY-MM-DD, today or later. */
  due: string;
  note?: string;
}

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
  /** Give a course to a professor (by professor ID), or hand it back to its sample owner with `person` = null. IQAC only. */
  assignCourse: (branch: BranchId, code: string, person: string | null) => { ok: boolean; message?: string };
  log: (action: string, target: string, detail?: string) => void;

  uploadDocuments: (input: UploadInput) => Promise<UploadResult>;
  /** Replace a document with a newer file. Earlier versions are kept. */
  addVersion: (docId: string, file: File, note?: string) => Promise<Res>;
  deleteDocument: (docId: string) => Res;
  restoreDocument: (docId: string) => Res;
  /** Flag a document as older than the assessment window, or clear the flag. */
  setOutdated: (docId: string, outdated: boolean) => Res;
  /** Final verification of every submitted document of one file (IQAC Coordinator). Documents waiting for changes are skipped. */
  verifyFile: (fileId: string, branch: BranchId) => Res;
  /** Move one document through review: start review, approve, request changes (with a reason), resubmit or verify. */
  reviewDocument: (docId: string, action: FlowAction, reason?: string) => Res;
  addComment: (docId: string, body: string) => Res;
  createRequest: (input: RequestInput) => Res;
  cancelRequest: (requestId: string) => Res;
  markRead: (notificationId: string) => void;
  markAllRead: () => void;
  /** Send an in-app reminder to one person. */
  remind: (toUserId: string, text: string, path: string, branch?: BranchId) => void;
  /** Wipe everything stored in this browser and start from the seeded demo. */
  resetDemo: () => Promise<void>;
  /** The whole workspace as JSON text (IQAC Coordinator only). */
  exportDemo: () => Promise<{ ok: true; text: string; documents: number; files: number } | { ok: false; message: string }>;
  /** Replace the workspace with an export. Everyone is signed out (IQAC Coordinator only). */
  importDemo: (text: string) => Promise<Res>;
}

let toastId = 0;
let eventId = 0;
let initRun: Promise<void> | null = null;
const MAX_AUDIT = 2000;
const MAX_NOTES = 600;
const LOCK_AFTER = 5;
const LOCK_MS = 30_000;

const allBranches = (): Record<BranchId, DataState> =>
  Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState>;

/** Put the chosen course owners onto the branch datasets (the current one and every stashed one). */
function applyOwners(s: { data: DataState; stash: Record<BranchId, DataState>; branch: BranchId; courseOwners: Record<string, string> }): void {
  const apply = (b: BranchId, d: DataState) => d.courses.forEach((c) => { const p = s.courseOwners[`${b}|${c.code}`]; if (p) c.faculty = `Faculty ${p}`; });
  apply(s.branch, s.data);
  (Object.keys(s.stash) as BranchId[]).forEach((b) => { if (b !== s.branch) apply(b, s.stash[b]); });
}

/** One Head of Department per department: an invited or active one blocks a second. Suspended accounts do not count. */
export function hodProblem(users: User[], branch: BranchId | undefined, exceptUserId?: string): string | null {
  const other = users.find((u) => u.role === 'hod' && u.branch === branch && u.status !== 'suspended' && u.id !== exceptUserId);
  return other ? `${branch} already has a Head of Department (${other.email}). Suspend that account or change its role first.` : null;
}

/** Professors are known by pseudonym IDs (F-014), never by name, and one ID belongs to one account. */
export function personProblem(users: User[], person: string | undefined, exceptUserId?: string): string | null {
  const p = person?.trim();
  if (!p) return 'Choose which professor ID this account is.';
  if (!/^F-[0-9]{3}$/.test(p)) return 'Use a professor ID such as F-014 (letter F, a dash, three digits), not a name.';
  if (users.some((u) => u.person === p && u.id !== exceptUserId)) return `${p} already has an account.`;
  return null;
}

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
      /** What the signed-in person may manage: everyone (IQAC Coordinator), the professors and courses of their own department (Head of Department), or nothing. */
      const manageScope = (): { all: boolean; branch?: BranchId } | null => {
        const u = me();
        if (!u) return null;
        if (canManage()) return { all: true };
        return can({ role: u.role, userId: u.id, branch: u.branch, person: u.person }, 'dept.manage') && u.branch ? { all: false, branch: u.branch } : null;
      };
      const DEPT_ONLY = 'Heads of Department can manage professors of their own department only.';
      /** Recompute the cached status, years covered and counts of every evidence file from the documents. */
      const syncAll = (s: UiState) => {
        syncFiles(s.data.files, s.documents, s.branch);
        for (const b of BRANCHES) if (b.id !== s.branch) syncFiles(s.stash[b.id].files, s.documents, b.id);
      };
      /** Who is acting, as the permission engine sees them. Null when nobody is signed in. */
      const actorNow = (): Actor | null => {
        const sess = get().session;
        return sess ? { role: sess.role, userId: sess.userId, branch: sess.branch, person: sess.person } : null;
      };
      /** The evidence file as seen from a branch (institute files are the same everywhere). */
      const fileIn = (fileId: string, branch: BranchId): EvidenceFile | undefined => {
        const s = get();
        const d = branch === s.branch ? s.data : s.stash[branch];
        return d.files.find((f) => f.id === fileId);
      };
      const actorUser = (s: UiState) => s.users.find((x) => x.id === s.sessionUserId);
      const uid = (p: string) => `${p}-${Date.now().toString(36)}-${randomHex(3)}`;
      const nameOf = (s: UiState, id?: string) => s.users.find((u) => u.id === id)?.displayName ?? 'Someone';
      /** Leave a message in people's bells. Skips the person who did the thing and anyone who cannot sign in. */
      const tell = (s: UiState, to: string[], kind: AppNotification['kind'], text: string, fileId: string, branch: BranchId | 'College', except?: string) => {
        const at = new Date().toISOString();
        new Set(to).forEach((id) => {
          if (id === except || !s.users.some((u) => u.id === id && u.status === 'active')) return;
          s.notifications.push({ id: uid('n'), toUserId: id, kind, text, path: fileLink(fileId), branch: branch === 'College' ? undefined : branch, at });
        });
        if (s.notifications.length > MAX_NOTES) s.notifications.splice(0, s.notifications.length - MAX_NOTES);
      };
      /** An upload that covers the years of an open request completes it, whoever uploads. */
      const fulfil = (s: UiState, f: EvidenceFile, owner: BranchId | 'College', years: number[], by?: User) => {
        s.requests.filter((r) => r.status === 'open' && r.fileId === f.id && r.branch === owner && r.years.every((y) => years.includes(y))).forEach((r) => {
          r.status = 'fulfilled'; r.fulfilledBy = by?.id; r.fulfilledAt = new Date().toISOString();
          tell(s, [r.createdBy], 'fulfilled', `${by?.displayName ?? 'Someone'} provided ${f.id} ${shortTitle(f)}`, f.id, owner, by?.id);
          push(s, by, 'request.fulfilled', `${owner}/${f.id}`, `request ${r.id}`);
        });
      };
      /** Record a review decision in the thread and the audit trail, and tell the right people. Does not change the state. */
      const recordFlow = (s: UiState, d: DocRecord, action: FlowAction, by: User | undefined, body: string, f: EvidenceFile, ctx: BranchId) => {
        s.comments.push({ id: uid('c'), docId: d.id, authorId: by?.id ?? 'session', kind: ACTION_KIND[action], body, at: new Date().toISOString() });
        push(s, by, `doc.${action}`, `${d.branch}/${d.fileId}`, body.slice(0, 120));
        const who = by?.displayName ?? 'Someone';
        const what = `${f.id} ${shortTitle(f)}`;
        if (action === 'request_changes') tell(s, [d.createdBy], 'changes_requested', `${who} asked for changes to ${what}`, f.id, d.branch, by?.id);
        else if (action === 'approve') {
          tell(s, [d.createdBy], 'approved', `${who} approved ${what}`, f.id, d.branch, by?.id);
          tell(s, s.users.filter((u) => u.role === 'iqac').map((u) => u.id), 'approved', `${what} is approved and ready for you to verify`, f.id, d.branch, by?.id);
        } else if (action === 'verify') tell(s, [d.createdBy], 'verified', `${who} verified ${what}`, f.id, d.branch, by?.id);
        else if (action === 'resubmit' || action === 'submit') tell(s, reviewerIds(s.users, f, ctx, by?.id), 'submitted', `${who} resubmitted ${what} for review`, f.id, d.branch, by?.id);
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
        documents: [],
        comments: [],
        requests: [],
        notifications: [],
        courseOwners: {},
        activitySeeded: false,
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
          applyOwners(s); // chosen course owners are account settings, so they stay
          syncAll(s); // uploaded documents are kept, so the evidence files still reflect them
        }),

        init: () => {
          if (get().ready) return Promise.resolve();
          // One run at a time: hydration and the App both ask, and seeding twice would replace saved users.
          if (initRun) return initRun;
          const run = (async () => {
            try {
              if (get().users.length === 0) {
                const ex = await seedExtras();
                const users = [...(await seedUsers()), ...ex.users];
                set((s) => { s.users = users; push(s, undefined, 'demo.seed', 'directory', `${users.length} demo accounts created`); s.audit.push(...ex.audit); });
              }
              if (get().documents.length === 0) {
                // First run: create sample documents that reproduce the sample evidence files. Branch data is still the untouched sample here.
                const docs = seedAll(BRANCHES.map((b) => ({ id: b.id, data: b.id === get().branch ? get().data : get().stash[b.id] })));
                set((s) => { s.documents = docs; });
              }
              if (!get().activitySeeded) {
                // Sample history: reviews, discussions, requests with due dates, notifications and an audit trail. Created once.
                const files = BRANCHES.map((b) => ({ id: b.id, files: (b.id === get().branch ? get().data : get().stash[b.id]).files }));
                const act = seedActivity({ docs: get().documents, users: get().users, files });
                set((s) => {
                  s.documents = act.docs; s.comments = act.comments; s.requests = act.requests; s.notifications = act.notifications;
                  s.audit = [...act.audit, ...s.audit].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)); s.activitySeeded = true;
                });
              }
              set((s) => { applyOwners(s); syncAll(s); });
              const saved = get().sessionUserId;
              const u = saved ? get().users.find((x) => x.id === saved && x.status === 'active') : undefined;
              if (u) get().signIn(sessionOf(u));
              else set((s) => { s.session = null; s.sessionUserId = null; });
            } finally {
              set((s) => { s.ready = true; });
            }
          })();
          initRun = run;
          // Clear the flag only after it has been set (when nothing is awaited the work above finishes first).
          void run.finally(() => { if (initRun === run) initRun = null; });
          return run;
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
          const scope = manageScope();
          if (!scope) return { ok: false, message: 'Only the IQAC Coordinator or a Head of Department can invite users.' };
          if (!scope.all && (input.role !== 'faculty' || input.branch !== scope.branch)) return { ok: false, message: 'A Head of Department can invite professors to their own department only.' };
          const email = norm(input.email);
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: 'Enter a valid email address.' };
          if (get().users.some((u) => u.email === email)) return { ok: false, message: 'A user with this email already exists.' };
          if ((input.role === 'hod' || input.role === 'faculty') && !input.branch) return { ok: false, message: 'Choose a department for this role.' };
          if (input.role === 'faculty') { const m = personProblem(get().users, input.person); if (m) return { ok: false, message: m }; }
          if (input.role === 'hod') { const m = hodProblem(get().users, input.branch); if (m) return { ok: false, message: m }; }
          const user: User = {
            id: `u-${randomHex(4)}`, email, displayName: input.displayName.trim() || email, role: input.role, branch: input.branch, person: input.person,
            status: 'invited', inviteCode: inviteCode(), createdBy: get().sessionUserId ?? 'system', createdAt: new Date().toISOString(),
          };
          set((s) => { s.users.push(user); push(s, s.users.find((x) => x.id === s.sessionUserId), 'user.invite', email, `role ${input.role}`); });
          return { ok: true, user };
        },

        setUserStatus: (userId, status) => {
          const scope = manageScope();
          if (!scope) return { ok: false, message: 'Only the IQAC Coordinator or a Head of Department can change users.' };
          const target = get().users.find((u) => u.id === userId);
          if (!target) return { ok: false, message: 'User not found.' };
          if (!scope.all && !(target.role === 'faculty' && target.branch === scope.branch)) return { ok: false, message: DEPT_ONLY };
          if (userId === get().sessionUserId && status === 'suspended') return { ok: false, message: 'You cannot suspend your own account.' };
          const admins = get().users.filter((u) => u.role === 'iqac' && u.status === 'active');
          if (target.role === 'iqac' && status === 'suspended' && admins.length <= 1) return { ok: false, message: 'At least one active IQAC Coordinator must remain.' };
          if (target.role === 'hod' && status !== 'suspended' && target.status === 'suspended') { const m = hodProblem(get().users, target.branch, userId); if (m) return { ok: false, message: m }; }
          set((s) => {
            const u = s.users.find((x) => x.id === userId)!;
            u.status = status;
            push(s, s.users.find((x) => x.id === s.sessionUserId), status === 'suspended' ? 'user.suspend' : 'user.reactivate', u.email);
          });
          return { ok: true };
        },

        changeUserRole: (userId, input) => {
          if (!canManage()) return { ok: false, message: 'Only the IQAC Coordinator can change roles.' };
          const target = get().users.find((u) => u.id === userId);
          if (!target) return { ok: false, message: 'User not found.' };
          const admins = get().users.filter((u) => u.role === 'iqac' && u.status === 'active');
          if (target.role === 'iqac' && input.role !== 'iqac' && admins.length <= 1) return { ok: false, message: 'At least one active IQAC Coordinator must remain.' };
          if ((input.role === 'hod' || input.role === 'faculty') && !input.branch) return { ok: false, message: 'Choose a department for this role.' };
          if (input.role === 'faculty') { const m = personProblem(get().users, input.person, userId); if (m) return { ok: false, message: m }; }
          if (input.role === 'hod' && target.status !== 'suspended') { const m = hodProblem(get().users, input.branch, userId); if (m) return { ok: false, message: m }; }
          set((s) => {
            const u = s.users.find((x) => x.id === userId)!;
            const before = `${u.role}${u.branch ? '/' + u.branch : ''}`;
            u.role = input.role; u.branch = input.branch; u.person = input.person;
            push(s, s.users.find((x) => x.id === s.sessionUserId), 'user.role_change', u.email, `${before} to ${input.role}${input.branch ? '/' + input.branch : ''}`);
          });
          return { ok: true };
        },

        assignCourse: (branch, code, person) => {
          const scope = manageScope();
          if (!scope) return { ok: false, message: 'Only the IQAC Coordinator or a Head of Department can assign courses.' };
          if (!scope.all && branch !== scope.branch) return { ok: false, message: 'A Head of Department can allocate courses in their own department only.' };
          const s0 = get();
          const course = (branch === s0.branch ? s0.data : s0.stash[branch]).courses.find((c) => c.code === code);
          if (!course) return { ok: false, message: 'That course does not exist.' };
          if (person !== null && !s0.users.some((u) => u.role === 'faculty' && u.branch === branch && u.person === person && u.status !== 'suspended')) return { ok: false, message: `${person} is not an active professor in ${branch}.` };
          set((s) => {
            const key = `${branch}|${code}`;
            const was = (branch === s.branch ? s.data : s.stash[branch]).courses.find((c) => c.code === code)!.faculty;
            if (person === null) delete s.courseOwners[key]; else s.courseOwners[key] = person;
            const sample = branchData(branch).courses.find((c) => c.code === code)!.faculty;
            const d = branch === s.branch ? s.data : s.stash[branch];
            d.courses.find((c) => c.code === code)!.faculty = person === null ? sample : `Faculty ${person}`;
            push(s, s.users.find((x) => x.id === s.sessionUserId), 'user.assign_course', `${branch}/${code}`, `${was.replace('Faculty ', '')} to ${(person === null ? sample : `Faculty ${person}`).replace('Faculty ', '')}`);
          });
          return { ok: true };
        },

        reissueInvite: (userId) => {
          const scope = manageScope();
          if (!scope) return { ok: false, message: 'Only the IQAC Coordinator or a Head of Department can change users.' };
          const target = get().users.find((u) => u.id === userId);
          if (target && !scope.all && !(target.role === 'faculty' && target.branch === scope.branch)) return { ok: false, message: DEPT_ONLY };
          if (!target || target.status !== 'invited') return { ok: false, message: 'Only users who have not activated yet can get a new code.' };
          set((s) => { const u = s.users.find((x) => x.id === userId)!; u.inviteCode = inviteCode(); push(s, s.users.find((x) => x.id === s.sessionUserId), 'user.reinvite', u.email); });
          return { ok: true };
        },

        log: (action, target, detail) => set((s) => { push(s, s.users.find((x) => x.id === s.sessionUserId), action, target, detail); }),

        uploadDocuments: async (input) => {
          const actor = actorNow();
          if (!actor) return { ok: false, message: 'Sign in to upload.' };
          const file = fileIn(input.fileId, input.branch);
          if (!file) return { ok: false, message: 'That evidence file does not exist.' };
          const why = denyReason(actor, 'doc.upload', fileTarget(file, input.branch, actor));
          if (why) return { ok: false, message: why };
          const years = [...new Set(input.years)].filter((y) => y >= 1 && y <= 3).sort();
          if (years.length === 0) return { ok: false, message: 'Choose at least one year this document covers.' };
          if (input.files.length === 0) return { ok: false, message: 'Choose a file to upload.' };

          const owner = branchOfFile(file, input.branch);
          let used = get().documents.reduce((n, d) => n + d.versions.filter((v) => !v.seeded).reduce((a, v) => a + v.size, 0), 0);
          const added: DocRecord[] = [];
          const skipped: string[] = [];
          for (const f of input.files) {
            const bad = validateUpload(f.name, f.size);
            if (bad) { skipped.push(bad); continue; }
            if (used + f.size > TOTAL_CAP_BYTES) { skipped.push(`${f.name}: the demo storage limit of ${formatBytes(TOTAL_CAP_BYTES)} would be exceeded.`); continue; }
            const sha = await sha256Hex(new Uint8Array(await f.arrayBuffer()));
            const twin = liveDocs(get().documents.concat(added), file.id, owner).find((d) => d.versions.some((v) => v.sha256 === sha));
            if (twin) { skipped.push(`${f.name}: the same file is already attached as "${currentVersion(twin).filename}".`); continue; }
            const vid = `v-${randomHex(6)}`;
            try { await blobPut(vid, f); } catch { skipped.push(`${f.name}: the browser could not store it (storage full or blocked).`); continue; }
            const now = new Date().toISOString();
            const ext = extOf(f.name);
            added.push({
              id: `d-${randomHex(5)}`, fileId: file.id, branch: owner, title: f.name.replace(/\.[^.]+$/, ''), description: input.description?.trim() ?? '',
              docDate: input.docDate || now.slice(0, 10), years, state: 'submitted', containsPersonalData: !!input.containsPersonalData, visitVisible: !input.containsPersonalData,
              versions: [{ id: vid, n: 1, filename: f.name, mime: f.type || MIME_BY_EXT[ext] || 'application/octet-stream', size: f.size, sha256: sha, uploadedBy: actor.userId ?? 'session', uploadedAt: now, note: '' }],
              createdBy: actor.userId ?? 'session', createdAt: now,
            });
            used += f.size;
          }
          if (added.length === 0) return { ok: false, message: skipped.join(' ') || 'Nothing was uploaded.' };
          set((s) => {
            s.documents.push(...added);
            syncAll(s);
            const me = actorUser(s);
            added.forEach((d) => {
              push(s, me, 'doc.upload', `${d.branch}/${d.fileId}`, `${d.versions[0].filename} (${yearsLabel(d.years)})`);
              tell(s, reviewerIds(s.users, file, input.branch, actor.userId), 'submitted', `${me?.displayName ?? 'Someone'} submitted ${file.id} ${shortTitle(file)} for review`, file.id, owner, actor.userId);
              fulfil(s, file, owner, d.years, me);
            });
          });
          return { ok: true, added, skipped };
        },

        addVersion: async (docId, f, note) => {
          const actor = actorNow();
          const d = get().documents.find((x) => x.id === docId);
          if (!actor || !d) return { ok: false, message: 'Document not found.' };
          const branch = d.branch === 'College' ? (get().branch) : d.branch;
          const file = fileIn(d.fileId, branch);
          if (!file) return { ok: false, message: 'That evidence file does not exist.' };
          const why = denyReason(actor, 'doc.version', fileTarget(file, branch, actor, { uploaderId: d.createdBy }));
          if (why) return { ok: false, message: why };
          if (d.deleted) return { ok: false, message: 'Restore this document before adding a version.' };
          const bad = validateUpload(f.name, f.size);
          if (bad) return { ok: false, message: bad };
          const sha = await sha256Hex(new Uint8Array(await f.arrayBuffer()));
          if (d.versions.some((v) => v.sha256 === sha)) return { ok: false, message: 'This is the same file as an existing version.' };
          const used = get().documents.reduce((n, x) => n + x.versions.filter((v) => !v.seeded).reduce((a, v) => a + v.size, 0), 0);
          if (used + f.size > TOTAL_CAP_BYTES) return { ok: false, message: `The demo storage limit of ${formatBytes(TOTAL_CAP_BYTES)} would be exceeded.` };
          const vid = `v-${randomHex(6)}`;
          try { await blobPut(vid, f); } catch { return { ok: false, message: 'The browser could not store the file (storage full or blocked).' }; }
          const ext = extOf(f.name);
          set((s) => {
            const x = s.documents.find((q) => q.id === docId)!;
            x.versions.push({
              id: vid, n: x.versions.length + 1, filename: f.name, mime: f.type || MIME_BY_EXT[ext] || 'application/octet-stream', size: f.size, sha256: sha,
              uploadedBy: actor.userId ?? 'session', uploadedAt: new Date().toISOString(), note: note?.trim() ?? '',
            });
            // New content has not been reviewed, and it replaces whatever was outdated.
            if (x.state === 'verified' || x.state === 'approved' || x.state === 'changes_requested') x.state = 'submitted';
            delete x.outdated;
            syncAll(s);
            const me = actorUser(s);
            push(s, me, 'doc.version', `${x.branch}/${x.fileId}`, `${f.name} as version ${x.versions.length}`);
            s.comments.push({ id: uid('c'), docId: x.id, authorId: actor.userId ?? 'session', kind: 'resubmitted', body: `Uploaded version ${x.versions.length}${note?.trim() ? `: ${note.trim()}` : ''}`, at: new Date().toISOString() });
            tell(s, reviewerIds(s.users, file, branch, actor.userId), 'submitted', `${me?.displayName ?? 'Someone'} uploaded version ${x.versions.length} of ${file.id} ${shortTitle(file)}`, file.id, x.branch, actor.userId);
            fulfil(s, file, x.branch, x.years, me);
          });
          return { ok: true };
        },

        deleteDocument: (docId) => {
          const actor = actorNow();
          const d = get().documents.find((x) => x.id === docId);
          if (!actor || !d || d.deleted) return { ok: false, message: 'Document not found.' };
          const branch = d.branch === 'College' ? get().branch : d.branch;
          const file = fileIn(d.fileId, branch);
          const why = file ? denyReason(actor, 'doc.delete', fileTarget(file, branch, actor, { uploaderId: d.createdBy })) : 'That evidence file does not exist.';
          if (why) return { ok: false, message: why };
          if ((d.state === 'verified' || d.state === 'approved') && actor.role !== 'iqac') return { ok: false, message: 'Only the IQAC Coordinator can delete a verified document.' };
          set((s) => {
            const x = s.documents.find((q) => q.id === docId)!;
            x.deleted = { by: actor.userId ?? 'session', at: new Date().toISOString() };
            syncAll(s);
            push(s, actorUser(s), 'doc.delete', `${x.branch}/${x.fileId}`, currentVersion(x).filename);
          });
          return { ok: true };
        },

        restoreDocument: (docId) => {
          const actor = actorNow();
          const d = get().documents.find((x) => x.id === docId);
          if (!actor || !d || !d.deleted) return { ok: false, message: 'Document not found in the recycle bin.' };
          const branch = d.branch === 'College' ? get().branch : d.branch;
          const file = fileIn(d.fileId, branch);
          const why = file ? denyReason(actor, 'doc.delete', fileTarget(file, branch, actor, { uploaderId: d.createdBy })) : 'That evidence file does not exist.';
          if (why) return { ok: false, message: why };
          set((s) => {
            const x = s.documents.find((q) => q.id === docId)!;
            delete x.deleted;
            syncAll(s);
            push(s, actorUser(s), 'doc.restore', `${x.branch}/${x.fileId}`, currentVersion(x).filename);
          });
          return { ok: true };
        },

        setOutdated: (docId, outdated) => {
          const actor = actorNow();
          const d = get().documents.find((x) => x.id === docId);
          if (!actor || !d) return { ok: false, message: 'Document not found.' };
          const branch = d.branch === 'College' ? get().branch : d.branch;
          const file = fileIn(d.fileId, branch);
          const why = file ? denyReason(actor, 'doc.review', fileTarget(file, branch, actor)) : 'That evidence file does not exist.';
          if (why) return { ok: false, message: why };
          set((s) => {
            const x = s.documents.find((q) => q.id === docId)!;
            if (outdated) x.outdated = true; else delete x.outdated;
            syncAll(s);
            push(s, actorUser(s), outdated ? 'doc.outdated' : 'doc.current', `${x.branch}/${x.fileId}`, currentVersion(x).filename);
          });
          return { ok: true };
        },

        verifyFile: (fileId, branch) => {
          const actor = actorNow();
          if (!actor) return { ok: false, message: 'Sign in first.' };
          const file = fileIn(fileId, branch);
          if (!file) return { ok: false, message: 'That evidence file does not exist.' };
          const why = denyReason(actor, 'doc.verify', fileTarget(file, branch, actor));
          if (why) return { ok: false, message: why };
          const owner = branchOfFile(file, branch);
          const live = liveDocs(get().documents, fileId, owner);
          const todoAll = live.filter((d) => nextState(d.state, 'verify') !== null);
          const todo = todoAll.filter((d) => !selfReviewWhy('verify', d.createdBy, actor.userId));
          if (todo.length === 0 && todoAll.length > 0) return { ok: false, message: 'You uploaded this document, so someone else has to verify it.' };
          if (todo.length === 0) {
            const waiting = live.filter((d) => d.state === 'changes_requested').length;
            return { ok: false, message: waiting ? `${waiting} document${waiting === 1 ? ' is' : 's are'} waiting for changes from the owner, so there is nothing to verify yet.` : 'There is nothing waiting for verification in this file.' };
          }
          set((s) => {
            const me = actorUser(s);
            todo.forEach((t) => {
              const d = s.documents.find((x) => x.id === t.id)!;
              d.state = 'verified';
              recordFlow(s, d, 'verify', me, 'Verified', file, branch);
            });
            syncAll(s);
          });
          return { ok: true };
        },

        reviewDocument: (docId, action, reason) => {
          const actor = actorNow();
          const d = get().documents.find((x) => x.id === docId);
          if (!actor || !d || d.deleted) return { ok: false, message: 'Document not found.' };
          const ctx = d.branch === 'College' ? get().branch : d.branch;
          const file = fileIn(d.fileId, ctx);
          if (!file) return { ok: false, message: 'That evidence file does not exist.' };
          const next = nextState(d.state, action);
          if (!next) return { ok: false, message: `You cannot ${ACTION_LABEL[action].toLowerCase()} a document that is ${STATE_LABEL[d.state].toLowerCase()}.` };
          const why = denyReason(actor, ACTION_PERMISSION[action], fileTarget(file, ctx, actor, { uploaderId: d.createdBy }));
          if (why) return { ok: false, message: why };
          const selfWhy = selfReviewWhy(action, d.createdBy, actor.userId);
          if (selfWhy) return { ok: false, message: selfWhy };
          const text = reason?.trim() ?? '';
          if (NEEDS_REASON.includes(action) && text.length < 5) return { ok: false, message: 'Write a short reason so the owner knows what to fix.' };
          set((s) => {
            const x = s.documents.find((q) => q.id === docId)!;
            x.state = next;
            recordFlow(s, x, action, actorUser(s), text || describe(action, nameOf(s, actor.userId), file.id), file, ctx);
            syncAll(s);
          });
          return { ok: true };
        },

        addComment: (docId, body) => {
          const actor = actorNow();
          const d = get().documents.find((x) => x.id === docId);
          if (!actor || !d) return { ok: false, message: 'Document not found.' };
          const ctx = d.branch === 'College' ? get().branch : d.branch;
          const file = fileIn(d.fileId, ctx);
          if (!file) return { ok: false, message: 'That evidence file does not exist.' };
          const why = denyReason(actor, 'doc.comment', fileTarget(file, ctx, actor, { uploaderId: d.createdBy }));
          if (why) return { ok: false, message: why };
          const text = body.trim();
          if (text.length === 0) return { ok: false, message: 'Write a comment first.' };
          if (text.length > 1000) return { ok: false, message: 'Keep a comment under 1000 characters.' };
          set((s) => {
            s.comments.push({ id: uid('c'), docId, authorId: actor.userId ?? 'session', kind: 'comment', body: text, at: new Date().toISOString() });
            const me = actorUser(s);
            push(s, me, 'doc.comment', `${d.branch}/${d.fileId}`, text.slice(0, 80));
            const talked = s.comments.filter((c) => c.docId === docId).map((c) => c.authorId);
            tell(s, [d.createdBy, ...talked], 'comment', `${me?.displayName ?? 'Someone'} commented on ${file.id}: “${text.slice(0, 70)}${text.length > 70 ? '…' : ''}”`, file.id, d.branch, actor.userId);
          });
          return { ok: true };
        },

        createRequest: (input) => {
          const actor = actorNow();
          if (!actor) return { ok: false, message: 'Sign in first.' };
          const file = fileIn(input.fileId, input.branch);
          if (!file) return { ok: false, message: 'That evidence file does not exist.' };
          const owner = branchOfFile(file, input.branch);
          const why = denyReason(actor, 'doc.assign', { branch: owner });
          if (why) return { ok: false, message: why };
          const years = [...new Set(input.years)].filter((y) => y >= 1 && y <= 3).sort();
          if (years.length === 0) return { ok: false, message: 'Choose at least one year.' };
          if (!/^\d{4}-\d{2}-\d{2}$/.test(input.due)) return { ok: false, message: 'Choose a due date.' };
          if (daysUntil(input.due) < 0) return { ok: false, message: 'The due date cannot be in the past.' };
          const assignee = get().users.find((u) => u.id === input.assigneeId && u.status === 'active');
          if (!assignee) return { ok: false, message: 'Choose who should provide it.' };
          if (!eligibleAssignees(get().users, file, input.branch).some((u) => u.id === assignee.id)) return { ok: false, message: `${assignee.displayName} cannot upload to ${file.id}. Choose someone who can.` };
          const clash = get().requests.find((r) => r.status === 'open' && r.fileId === file.id && r.branch === owner && r.assigneeId === assignee.id && r.years.some((y) => years.includes(y)));
          if (clash) return { ok: false, message: `${assignee.displayName} already has an open request for ${file.id} covering some of these years.` };
          set((s) => {
            const me = actorUser(s);
            const req: DocRequest = { id: uid('r'), fileId: file.id, branch: owner, years, assigneeId: assignee.id, due: input.due, note: input.note?.trim() ?? '', createdBy: actor.userId ?? 'session', createdAt: new Date().toISOString(), status: 'open' };
            s.requests.push(req);
            push(s, me, 'request.create', `${owner}/${file.id}`, `${assignee.displayName}, due ${input.due}`);
            tell(s, [assignee.id], 'request', `${me?.displayName ?? 'Someone'} asked you for ${file.id} ${shortTitle(file)} (${yearsLabel(years)}), due ${input.due}`, file.id, owner, actor.userId);
          });
          return { ok: true };
        },

        cancelRequest: (requestId) => {
          const actor = actorNow();
          const r = get().requests.find((x) => x.id === requestId);
          if (!actor || !r || r.status !== 'open') return { ok: false, message: 'Request not found.' };
          const why = denyReason(actor, 'doc.assign', { branch: r.branch });
          if (why) return { ok: false, message: why };
          set((s) => {
            const x = s.requests.find((q) => q.id === requestId)!;
            x.status = 'cancelled';
            push(s, actorUser(s), 'request.cancel', `${x.branch}/${x.fileId}`, `request ${x.id}`);
            tell(s, [x.assigneeId], 'info', `The request for ${x.fileId} was withdrawn`, x.fileId, x.branch, actor.userId);
          });
          return { ok: true };
        },

        markRead: (id) => set((s) => { const n = s.notifications.find((x) => x.id === id && x.toUserId === s.sessionUserId); if (n && !n.readAt) n.readAt = new Date().toISOString(); }),
        markAllRead: () => set((s) => { const at = new Date().toISOString(); s.notifications.forEach((n) => { if (n.toUserId === s.sessionUserId && !n.readAt) n.readAt = at; }); }),
        remind: (toUserId, text, path, branch) => set((s) => {
          const me = actorUser(s);
          if (!s.users.some((u) => u.id === toUserId && u.status === 'active')) return;
          s.notifications.push({ id: uid('n'), toUserId, kind: 'reminder', text: `${me?.displayName ?? 'Someone'} sent a reminder: ${text}`, path, branch, at: new Date().toISOString() });
          push(s, me, 'reminder.send', toUserId, text.slice(0, 80));
        }),

        resetDemo: async () => {
          await wipeAll();
          const all = allBranches();
          const ex = await seedExtras();
          const users = [...(await seedUsers()), ...ex.users];
          const docs = seedAll(BRANCHES.map((b) => ({ id: b.id, data: all[b.id] })));
          const act = seedActivity({ docs, users, files: BRANCHES.map((b) => ({ id: b.id, files: all[b.id].files })) });
          set((s) => {
            s.users = users;
            s.audit = [...act.audit, ...ex.audit].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
            s.documents = act.docs;
            s.comments = act.comments;
            s.requests = act.requests;
            s.notifications = act.notifications;
            s.activitySeeded = true;
            s.session = null;
            s.sessionUserId = null;
            s.failures = {};
            s.data = all[s.branch];
            s.stash = all;
            s.courseOwners = {};
            s.whatIf = { ...NO_WHAT_IF };
            syncAll(s);
            push(s, undefined, 'demo.reset', 'workspace');
          });
        },

        exportDemo: async () => {
          if (!canManage()) return { ok: false, message: 'Only the IQAC Coordinator can export the workspace.' };
          const s = get();
          const snap = await buildSnapshot(
            { users: s.users, audit: s.audit, documents: s.documents, comments: s.comments, requests: s.requests, notifications: s.notifications, tier: s.tier, cayStart: s.cayStart },
            blobGet,
          );
          set((x) => { push(x, x.users.find((u) => u.id === x.sessionUserId), 'demo.export', 'workspace', `${snap.blobs.length} stored files`); });
          return { ok: true, text: JSON.stringify(snap), documents: s.documents.length, files: snap.blobs.length };
        },

        importDemo: async (text) => {
          if (!canManage()) return { ok: false, message: 'Only the IQAC Coordinator can import a workspace.' };
          const parsed = parseSnapshot(text);
          if (!parsed.ok) return parsed;
          const { state, blobs } = parsed.snap;
          const by = me();
          await wipeAll();
          for (const b of blobs) await blobPut(b.id, new Blob([base64ToBytes(b.b64) as BlobPart], { type: b.mime }));
          const all = allBranches();
          set((s) => {
            s.users = state.users; s.audit = state.audit; s.documents = state.documents; s.comments = state.comments;
            s.requests = state.requests; s.notifications = state.notifications; s.tier = state.tier; s.cayStart = state.cayStart;
            s.activitySeeded = true;
            s.session = null; s.sessionUserId = null; s.failures = {};
            s.data = all[s.branch]; s.stash = all; s.courseOwners = {}; s.whatIf = { ...NO_WHAT_IF };
            syncAll(s);
            push(s, undefined, 'demo.import', 'workspace', `imported by ${by?.email ?? 'unknown'}: ${state.users.length} users, ${state.documents.length} documents`);
          });
          return { ok: true };
        },
      };
    }),
    {
      name: 'acaera-nba-state',
      version: 1,
      storage: createJSONStorage(() => stateStorage),
      partialize: (s) => ({ users: s.users, audit: s.audit, documents: s.documents, comments: s.comments, requests: s.requests, notifications: s.notifications, courseOwners: s.courseOwners, activitySeeded: s.activitySeeded, sessionUserId: s.sessionUserId, tier: s.tier, cayStart: s.cayStart }) as unknown as UiState & Actions,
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
