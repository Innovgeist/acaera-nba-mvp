import { useMemo } from 'react';
import type { BranchId, DataState, Session } from '../types';
import { courseResults, deriveModel, type Model } from './model';
import { ownsFile } from './offices';

import { useAllBranches, useStore } from '../store';

/**
 * Pending-work engine. Tasks are derived from the sample data (missing or stale evidence files, incomplete course sheets,
 * outcomes below target, failing award gates). Due dates are deterministic and relative to today so the demo always shows a mix
 * of overdue, due-soon and on-track items. This single list is what the future notification system will read.
 */

export type TaskKind = 'file' | 'course' | 'outcome' | 'gate';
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

export function tasksFor(branch: BranchId, data: DataState, model: Model, includeInstitute: boolean): Task[] {
  const out: Task[] = [];
  const add = (t: Omit<Task, 'status'>) => out.push({ ...t, status: statusOf(t.days) });

  data.files.forEach((f) => {
    const st = FILE_STATE[f.status];
    if (!st) return;
    if (f.scope === 'Institute' && !includeInstitute) return;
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
        holder: c.faculty, holderRole: 'faculty', days: dueDays(key, 3), path: '/attainment',
      });
    } else {
      r.cos.filter((co) => co.status !== 'met').forEach((co) => {
        const key = `${branch}:${c.code}:${co.id}`;
        add({
          id: `outcome:${key}`, branch, kind: 'outcome', courseCode: c.code, professorId: pid,
          title: `${c.code} ${co.id} is below target: plan an improvement action`,
          detail: `Attainment level ${co.level} against a target of ${data.att.target}.`,
          holder: c.faculty, holderRole: 'faculty', days: dueDays(key, 0), path: '/attainment',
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
  switch (s.role) {
    case 'faculty': return tasks.filter((t) => t.professorId === s.person && t.branch === s.branch);
    case 'hod': return tasks.filter((t) => t.branch === s.branch);
    case 'registrar': case 'tnp': case 'library': case 'accounts':
      return tasks.filter((t) => t.holderRole === 'office' && ownsFile(s.role, t.holder));
    default: return tasks; // director, dean, iqac, consultant: every branch
  }
}

export const sortTasks = (a: Task, b: Task): number => a.days - b.days;

/** All pending tasks across branches plus the subset visible to the signed-in user. */
export function useTasks(): { all: Task[]; mine: Task[] } {
  const branches = useAllBranches();
  const tier = useStore((s) => s.tier);
  const session = useStore((s) => s.session);
  const all = useMemo(() => {
    const t: Task[] = [];
    branches.forEach((b, i) => t.push(...tasksFor(b.id, b.data, deriveModel(b.data, tier), i === 0)));
    return t.sort(sortTasks);
  }, [branches, tier]);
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
