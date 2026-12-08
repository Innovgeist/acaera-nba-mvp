import { useMemo } from 'react';
import type { BranchId, DataState, DocRequest, Session, User } from '../types';
import { daysUntil, fileLink, shortTitle } from './activity';
import { yearsLabel } from './docs';
import { courseResults, deriveModel, type Model } from './model';
import { officeOfOwner, ownsFile } from './offices';

import { useAllBranches, useStore } from '../store';

/**
 * Pending-work engine. Tasks are derived from the sample data (missing or stale evidence files, incomplete course sheets,
 * outcomes below target, failing award gates). Due dates are deterministic and relative to today so the demo always shows a mix
 * of overdue, due-soon and on-track items. This single list is what the future notification system will read.
 */

export type TaskKind = 'file' | 'course' | 'outcome' | 'gate' | 'request';
export type TaskStatus = 'overdue' | 'due_soon' | 'on_track';
export type HolderRole = 'faculty' | 'hod' | 'office' | 'iqac';

export interface Task {
  id: string;
  /** 'College' for institute-level items that belong to no single branch. */
  branch: BranchId | 'College';
  kind: TaskKind;
  title: string;
  detail: string;
  courseCode?: string;
  /** Who the task is waiting on, as shown to the user. */
  holder: string;
  holderRole: HolderRole;
  /** The person this is waiting on, for requests someone made. Overrides the role-based scoping below. */
  assigneeId?: string;
  /** Professor id when the task belongs to a professor (e.g. F-014). */
  professorId?: string;
  /** Days until due; negative means overdue by that many days. */
  days: number;
  status: TaskStatus;
  path: string;
}

const hash = (s: string): number => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};

/** Deterministic offset in days from today. `late` pushes the item toward overdue. */
export const dueDays = (key: string, late: number): number => (hash(key) % 36) - 9 - late;

export const statusOf = (days: number): TaskStatus => (days < 0 ? 'overdue' : days <= 7 ? 'due_soon' : 'on_track');

export const dueLabel = (days: number): string =>
  days < 0 ? `${-days} day${days === -1 ? '' : 's'} overdue` : days === 0 ? 'due today' : `due in ${days} day${days === 1 ? '' : 's'}`;

function holderOf(owner: string): { holder: string; role: HolderRole } {
  if (!owner.trim()) return { holder: 'Unassigned (needs an owner)', role: 'hod' };
  if (/HoD/.test(owner)) return { holder: 'Head of Department', role: 'hod' };
  if (/IQAC/.test(owner)) return { holder: 'IQAC', role: 'iqac' };
  if (/Faculty|Lab in-charges|Project coordinator/.test(owner)) return { holder: `${owner} (department)`, role: 'hod' };
  return { holder: owner, role: 'office' };
}

const FILE_STATE: Record<string, { label: string; late: number }> = {
  not_started: { label: 'Not started', late: 5 },
  in_progress: { label: 'In progress', late: 0 },
  stale: { label: 'Needs refresh', late: 4 },
};

/** One name per person in the lists: a Head of Department is always "Head of Department", a professor is "Professor F-014". */
const holderName = (u?: User): string => (!u ? 'Unassigned' : u.role === 'hod' ? 'Head of Department' : u.role === 'faculty' && u.person ? `Professor ${u.person}` : u.role === 'iqac' ? 'IQAC' : u.displayName);

const roleToHolder = (role?: string): HolderRole => (role === 'faculty' ? 'faculty' : role === 'hod' ? 'hod' : role === 'iqac' ? 'iqac' : 'office');

export function tasksFor(
  branch: BranchId, data: DataState, model: Model, includeInstitute: boolean,
  requests: DocRequest[] = [], users: User[] = [], now: Date = new Date(),
): Task[] {
  const out: Task[] = [];
  const add = (t: Omit<Task, 'status'>) => out.push({ ...t, status: statusOf(t.days) });

  // Requests that someone made, with the due date they chose. These replace the generic "file not ready" item for the same file.
  const open = requests.filter((r) => r.status === 'open' && (r.branch === 'College' ? includeInstitute : r.branch === branch));
  const asked = new Set(open.map((r) => `${r.branch}|${r.fileId}`));
  open.forEach((r) => {
    const f = data.files.find((x) => x.id === r.fileId);
    if (!f) return;
    const assignee = users.find((u) => u.id === r.assigneeId);
    const creator = users.find((u) => u.id === r.createdBy);
    add({
      id: `req:${r.id}`, branch: r.branch, kind: 'request', title: `Provide ${f.id}: ${shortTitle(f)}`,
      detail: `${yearsLabel(r.years)} · asked by ${creator?.displayName ?? 'someone'}${r.note ? ` · ${r.note}` : ''}`,
      holder: holderName(assignee), holderRole: roleToHolder(assignee?.role), professorId: assignee?.person, assigneeId: r.assigneeId,
      days: daysUntil(r.due, now), path: fileLink(f.id),
    });
  });

  data.files.forEach((f) => {
    const st = FILE_STATE[f.status];
    if (!st) return;
    if (f.scope === 'Institute' && !includeInstitute) return;
    if (asked.has(`${f.scope === 'Institute' ? 'College' : branch}|${f.id}`)) return;
    const { holder, role } = holderOf(f.owner);
    const key = `${branch}:${f.id}`;
    add({
      id: `file:${key}`, branch: f.scope === 'Institute' ? 'College' : branch, kind: 'file', title: f.title,
      detail: `Evidence file ${f.id} · ${st.label} · ${f.coverage.filter(Boolean).length} of 3 years covered`,
      holder, holderRole: role, days: dueDays(key, st.late), path: '/evidence',
    });
  });

  const res = courseResults(data);
  data.courses.forEach((c, i) => {
    const pid = c.faculty.replace('Faculty ', '');
    const r = res[i];
    if (!r.completeness.complete) {
      const key = `${branch}:${c.code}:marks`;
      add({
        id: `course:${key}`, branch, kind: 'course', courseCode: c.code, professorId: pid,
        title: `${c.code} ${c.title}: enter remaining marks`,
        detail: `${c.assessed} of ${c.roll} students assessed. Attainment is held back as DRAFT until the sheet is complete.`,
        holder: `Professor ${pid}`, holderRole: 'faculty', days: dueDays(key, 3), path: '/attainment',
      });
    } else {
      r.cos.filter((co) => co.status !== 'met').forEach((co) => {
        const key = `${branch}:${c.code}:${co.id}`;
        add({
          id: `outcome:${key}`, branch, kind: 'outcome', courseCode: c.code, professorId: pid,
          title: `${c.code} ${co.id} is below target: plan an improvement action`,
          detail: `Attainment level ${co.level} against a target of ${data.att.target}.`,
          holder: `Professor ${pid}`, holderRole: 'faculty', days: dueDays(key, 0), path: '/attainment',
        });
      });
    }
  });

  model.award.six.filter((g) => !g.pass).forEach((g) => {
    const key = `${branch}:gate:${g.id}`;
    add({
      id: `gate:${key}`, branch, kind: 'gate', title: `Award gate not met: ${g.label}`,
      detail: `Required ${g.required}; now ${g.actual}.`,
      holder: 'Head of Department', holderRole: 'hod', days: dueDays(key, 1), path: '/eligibility',
    });
  });

  return out;
}

/** Which tasks a signed-in user may see. */
export function visibleTo(tasks: Task[], s: Session): Task[] {
  // A request names one person; everything else is scoped by role as before.
  const forMe = (t: Task) => t.assigneeId === s.userId;
  switch (s.role) {
    case 'faculty': return tasks.filter((t) => (t.assigneeId ? forMe(t) : t.professorId === s.person && t.branch === s.branch));
    case 'hod': return tasks.filter((t) => t.branch === s.branch);
    case 'registrar': case 'tnp': case 'library': case 'accounts':
      return tasks.filter((t) => (t.assigneeId ? forMe(t) : t.holderRole === 'office' && ownsFile(s.role, t.holder)));
    default: return tasks; // director, dean, iqac, consultant: every branch
  }
}

/** The account a reminder about this task should go to, or undefined when no one has an account for it. */
export function recipientOf(t: Task, users: User[]): User | undefined {
  const active = users.filter((u) => u.status === 'active');
  if (t.assigneeId) return active.find((u) => u.id === t.assigneeId);
  if (t.holderRole === 'faculty') return active.find((u) => u.role === 'faculty' && u.person === t.professorId);
  if (t.holderRole === 'hod') return active.find((u) => u.role === 'hod' && u.branch === (t.branch === 'College' ? undefined : t.branch));
  if (t.holderRole === 'iqac') return active.find((u) => u.role === 'iqac');
  const office = officeOfOwner(t.holder);
  return office ? active.find((u) => u.role === office) : undefined;
}

export const sortTasks = (a: Task, b: Task): number => a.days - b.days;

/** All pending tasks across branches plus the subset visible to the signed-in user. */
export function useTasks(): { all: Task[]; mine: Task[] } {
  const branches = useAllBranches();
  const tier = useStore((s) => s.tier);
  const session = useStore((s) => s.session);
  const requests = useStore((s) => s.requests);
  const users = useStore((s) => s.users);
  const all = useMemo(() => {
    const t: Task[] = [];
    branches.forEach((b, i) => t.push(...tasksFor(b.id, b.data, deriveModel(b.data, tier), i === 0, requests, users)));
    return t.sort(sortTasks);
  }, [branches, tier, requests, users]);
  const mine = useMemo(() => (session ? visibleTo(all, session) : []), [all, session]);
  return { all, mine };
}

export const countBy = (tasks: Task[]) => ({
  overdue: tasks.filter((t) => t.status === 'overdue').length,
  dueSoon: tasks.filter((t) => t.status === 'due_soon').length,
  onTrack: tasks.filter((t) => t.status === 'on_track').length,
  total: tasks.length,
});

export const ROLE_HOLDER_LABEL: Record<HolderRole, string> = { faculty: 'Professor', hod: 'Head of Department', office: 'Office', iqac: 'IQAC' };
