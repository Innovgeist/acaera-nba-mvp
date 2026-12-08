import type { AppNotification, AuditEvent, DocComment, DocRecord, DocRequest, RoleId, Tier, User } from '../types';
import { ROLES } from './modules';

/**
 * Export and import of the whole demo workspace as one JSON file, so a prepared demo can move between laptops.
 * The file holds the user directory (with password hashes), the audit trail, documents with their bytes, discussions,
 * requests and notifications. Pure functions: the store supplies and receives the data.
 */

export const SNAPSHOT_APP = 'acaera-nba-demo';
export const SNAPSHOT_VERSION = 1;

export interface SnapshotState {
  users: User[];
  audit: AuditEvent[];
  documents: DocRecord[];
  comments: DocComment[];
  requests: DocRequest[];
  notifications: AppNotification[];
  tier: Tier;
  cayStart: number;
}

export interface SnapshotBlob { id: string; mime: string; b64: string }

export interface Snapshot {
  app: typeof SNAPSHOT_APP;
  version: number;
  exportedAt: string;
  state: SnapshotState;
  /** Bytes of uploaded versions. Generated sample documents are rebuilt on demand and are not stored. */
  blobs: SnapshotBlob[];
}

export function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) s += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(s);
}

export function base64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Ids of the versions whose bytes must travel with the snapshot. */
export const uploadedVersionIds = (docs: DocRecord[]): string[] => docs.flatMap((d) => d.versions.filter((v) => !v.seeded).map((v) => v.id));

export async function buildSnapshot(state: SnapshotState, getBlob: (id: string) => Promise<Blob | null>, now: Date = new Date()): Promise<Snapshot> {
  const blobs: SnapshotBlob[] = [];
  for (const id of uploadedVersionIds(state.documents)) {
    const b = await getBlob(id);
    if (b) blobs.push({ id, mime: b.type, b64: bytesToBase64(new Uint8Array(await b.arrayBuffer())) });
  }
  return { app: SNAPSHOT_APP, version: SNAPSHOT_VERSION, exportedAt: now.toISOString(), state, blobs };
}

const ROLE_IDS = new Set<string>(ROLES.map((r) => r.id as RoleId));
const STATUSES = new Set(['active', 'invited', 'suspended']);
const isArr = (x: unknown): x is unknown[] => Array.isArray(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);

export type ParseResult = { ok: true; snap: Snapshot } | { ok: false; message: string };

/** Check a file the user chose before anything is replaced. Refuses anything that would leave the workspace unusable. */
export function parseSnapshot(text: string): ParseResult {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, message: 'This file is not valid JSON. Choose a file exported from this demo.' }; }
  if (!isObj(raw) || raw.app !== SNAPSHOT_APP) return { ok: false, message: 'This is not an Acaera demo export.' };
  if (raw.version !== SNAPSHOT_VERSION) return { ok: false, message: `This export is version ${String(raw.version)}; this app reads version ${SNAPSHOT_VERSION}.` };
  const st = raw.state;
  if (!isObj(st)) return { ok: false, message: 'The export has no workspace data.' };
  for (const k of ['users', 'audit', 'documents', 'comments', 'requests', 'notifications'] as const) {
    if (!isArr(st[k])) return { ok: false, message: `The export is missing "${k}".` };
  }
  const users = st.users as unknown[];
  const bad = users.find((u) => !isObj(u) || typeof u.id !== 'string' || typeof u.email !== 'string' || !ROLE_IDS.has(String(u.role)) || !STATUSES.has(String(u.status)));
  if (bad) return { ok: false, message: 'The export has a user record that is not valid.' };
  const typed = users as User[];
  if (!typed.some((u) => u.role === 'iqac' && u.status === 'active' && u.pw)) return { ok: false, message: 'The export has no active IQAC Coordinator with a password, so nobody could sign in or manage users.' };
  if (new Set(typed.map((u) => u.email)).size !== typed.length || new Set(typed.map((u) => u.id)).size !== typed.length) return { ok: false, message: 'The export has duplicate users.' };
  if ((st.documents as unknown[]).some((d) => !isObj(d) || !isArr(d.versions) || d.versions.length === 0 || typeof d.fileId !== 'string')) return { ok: false, message: 'The export has a document record that is not valid.' };
  if (!isArr(raw.blobs) || raw.blobs.some((b) => !isObj(b) || typeof b.id !== 'string' || typeof b.b64 !== 'string')) return { ok: false, message: 'The export has stored files that are not valid.' };
  return { ok: true, snap: { ...(raw as unknown as Snapshot), state: { ...(st as unknown as SnapshotState), tier: st.tier === 'I' ? 'I' : 'II', cayStart: typeof st.cayStart === 'number' ? st.cayStart : 2025 } } };
}

/** A name such as acaera-demo-2026-12-08.json. */
/** YYYY-MM-DD in the viewer's local time (so file names match the calendar on their screen). */
export const localDay = (d: Date = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const snapshotName = (now: Date = new Date()): string => `acaera-demo-${localDay(now)}.json`;

// ---- Audit trail helpers ----

export const AUDIT_GROUPS: { id: string; label: string; prefixes: string[] }[] = [
  { id: 'auth', label: 'Sign-in', prefixes: ['auth.'] },
  { id: 'user', label: 'Users and roles', prefixes: ['user.'] },
  { id: 'doc', label: 'Documents and reviews', prefixes: ['doc.', 'pack.'] },
  { id: 'request', label: 'Requests and reminders', prefixes: ['request.', 'reminder.'] },
  { id: 'demo', label: 'Demo data', prefixes: ['demo.'] },
];

export const auditGroupOf = (action: string): string => AUDIT_GROUPS.find((g) => g.prefixes.some((p) => action.startsWith(p)))?.id ?? 'other';

const WORDS: Record<string, string> = {
  'auth.login': 'Signed in', 'auth.login_failed': 'Failed sign-in', 'auth.activate': 'Activated account', 'auth.switch_user': 'Switched user (demo shortcut)',
  'user.invite': 'Invited a user', 'user.suspend': 'Suspended a user', 'user.reactivate': 'Reactivated a user', 'user.role_change': 'Changed a role', 'user.reinvite': 'Issued a new invitation code', 'user.assign_course': 'Assigned a course',
  'doc.upload': 'Uploaded a document', 'doc.version': 'Uploaded a new version', 'doc.delete': 'Deleted a document', 'doc.restore': 'Restored a document', 'doc.outdated': 'Flagged as outdated',
  'doc.start_review': 'Started a review', 'doc.approve': 'Approved a document', 'doc.request_changes': 'Asked for changes', 'doc.resubmit': 'Resubmitted a document', 'doc.verify': 'Verified a document', 'doc.submit': 'Submitted a document', 'doc.comment': 'Commented',
  'request.create': 'Asked for a document', 'request.cancel': 'Cancelled a request', 'request.fulfilled': 'Request fulfilled', 'reminder.send': 'Sent a reminder',
  'pack.export': 'Exported a visit pack', 'demo.seed': 'Created the demo accounts', 'demo.reset': 'Reset the demo', 'demo.import': 'Imported a demo export', 'demo.export': 'Exported the demo',
};

/** Plain words for an audit action; falls back to the raw code so nothing is hidden. */
export const auditWords = (action: string): string => WORDS[action] ?? action;

export interface AuditFilter { group: string; actorId: string; text: string; from: string; to: string }
export const NO_AUDIT_FILTER: AuditFilter = { group: 'all', actorId: 'all', text: '', from: '', to: '' };

/** Newest first. `from` and `to` are YYYY-MM-DD, inclusive, in local time. */
export function filterAudit(events: AuditEvent[], f: AuditFilter): AuditEvent[] {
  const q = f.text.trim().toLowerCase();
  const day = (iso: string): string => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  return events
    .filter((e) => (f.group === 'all' || auditGroupOf(e.action) === f.group)
      && (f.actorId === 'all' || e.actorId === f.actorId)
      && (!f.from || day(e.at) >= f.from) && (!f.to || day(e.at) <= f.to)
      && (!q || `${e.actorLabel} ${auditWords(e.action)} ${e.action} ${e.target} ${e.detail ?? ''}`.toLowerCase().includes(q)))
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

export const csvCell = (s: string): string => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** CSV of the events shown, oldest first. */
export function auditCsv(events: AuditEvent[]): string {
  const rows = [...events].sort((a, b) => (a.at < b.at ? -1 : 1)).map((e) => [e.at, e.actorLabel, auditWords(e.action), e.action, e.target, e.detail ?? ''].map(csvCell).join(','));
  return ['When,Who,What,Code,Target,Detail', ...rows].join('\n');
}

/**
 * The part of the audit trail a person may read. College-wide roles read everything; a Head of Department reads only
 * what their own department's people did, or what touched their department's files. Mirrors the `audit.view` scope.
 */
export function auditVisibleTo(events: AuditEvent[], users: User[], scope: 'college' | 'branch' | undefined, branch?: string): AuditEvent[] {
  if (scope === 'college') return events;
  if (scope !== 'branch' || !branch) return [];
  const inBranch = new Set(users.filter((u) => u.branch === branch).flatMap((u) => [u.id, u.email]));
  return events.filter((e) => inBranch.has(e.actorId) || inBranch.has(e.target) || e.target.startsWith(`${branch}/`));
}
