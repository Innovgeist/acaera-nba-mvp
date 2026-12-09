import { BellRing, ExternalLink, ListChecks } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isReadOnlyRole } from '../lib/access';
import { Btn, Callout, Card, Chip, EmptyState, PageHeader, RealityTag, SampleChip, Select, Tabs, cn, td, th, ScrollTable } from '../components/ui';
import { BRANCHES } from '../data/branches';
import { roleById } from '../lib/modules';
import { isOffice } from '../lib/offices';
import { countBy, dueLabel, recipientOf, useTasks, type Task, type TaskStatus } from '../lib/tasks';
import { useStore } from '../store';
import type { BranchId } from '../types';

export const TONE: Record<TaskStatus, 'red' | 'amber' | 'green'> = { overdue: 'red', due_soon: 'amber', on_track: 'green' };
export const STATUS_TEXT: Record<TaskStatus, string> = { overdue: 'Overdue', due_soon: 'Due soon', on_track: 'On track' };

export function DueChip({ t }: { t: Task }) {
  return <Chip tone={TONE[t.status]} title={STATUS_TEXT[t.status]}>{t.status === 'overdue' ? '! ' : ''}{dueLabel(t.days)}</Chip>;
}

/** Sends a real in-app reminder to whoever the task is waiting on. It appears in their bell and inbox. */
export function useNotify() {
  const notify = useStore((s) => s.notify);
  const remind = useStore((s) => s.remind);
  const users = useStore((s) => s.users);
  return (t: Task) => {
    const to = recipientOf(t, users);
    if (!to) { notify(`No account found for ${t.holder}, so no reminder was sent.`); return; }
    remind(to.id, `${t.title}${t.days < 0 ? ` (${-t.days} day${t.days === -1 ? '' : 's'} overdue)` : ''}`, t.path, t.branch === 'College' ? undefined : t.branch);
    notify(`Reminder sent to ${to.displayName}. It is in their bell.`);
  };
}

export function useOpenTask() {
  const setBranch = useStore((s) => s.setBranch);
  const role = useStore((s) => s.role);
  const nav = useNavigate();
  const canSwitch = roleById(role).switchBranch;
  return (t: Task) => {
    if (t.branch !== 'College' && canSwitch) setBranch(t.branch);
    nav(t.path);
  };
}

type GroupBy = 'holder' | 'branch' | 'type' | 'course';
const KIND_LABEL: Record<Task['kind'], string> = { file: 'Evidence file', course: 'Course marks', outcome: 'Outcome below target', gate: 'Award gate', request: 'Document request' };

export default function Pending() {
  const { mine } = useTasks();
  const session = useStore((s) => s.session)!;
  const role = session.role;
  const r = roleById(role);
  const notify = useNotify();
  const open = useOpenTask();
  const [status, setStatus] = useState<'all' | TaskStatus>('all');
  const [scope, setScope] = useState<'all' | BranchId>('all');
  const [course, setCourse] = useState<string>('all');
  const [group, setGroup] = useState<GroupBy>(role === 'faculty' ? 'course' : role === 'hod' ? 'holder' : r.switchBranch ? 'branch' : 'holder');

  const myCourses = Array.from(new Set(mine.map((t) => t.courseCode).filter(Boolean))) as string[];
  let rows = mine;
  if (r.switchBranch && scope !== 'all') rows = rows.filter((t) => t.branch === scope);
  if (role === 'faculty' && course !== 'all') rows = rows.filter((t) => t.courseCode === course);
  const counts = countBy(rows);
  const shown = status === 'all' ? rows : rows.filter((t) => t.status === status);

  const keyOf = (t: Task): string =>
    group === 'holder' ? t.holder : group === 'branch' ? (t.branch === 'College' ? 'College-wide' : BRANCHES.find((b) => b.id === t.branch)!.name) : group === 'type' ? KIND_LABEL[t.kind] : t.courseCode ?? 'Not tied to a course';
  const groups = new Map<string, Task[]>();
  shown.forEach((t) => { const k = keyOf(t); groups.set(k, [...(groups.get(k) ?? []), t]); });
  const ordered = Array.from(groups.entries()).sort((a, b) => b[1].filter((t) => t.status === 'overdue').length - a[1].filter((t) => t.status === 'overdue').length);

  const heading =
    role === 'faculty' ? 'What is pending in your courses' : role === 'hod' ? 'What is pending in your department, and with whom' :
    isOffice(role) ? 'Files your office needs to provide' : 'What is pending across the college, and with whom';

  return (
    <div className="mx-auto max-w-[1240px] space-y-4">
      <PageHeader
        icon={<ListChecks size={18} className="text-sky-700" aria-hidden />}
        title={heading}
        description={`Every open item, with who it is waiting on and when it was due. Your Inbox shows only what is waiting on you personally. ${r.switchBranch ? 'Use Notify to nudge the person. ' : ''}Notify sends an in-app reminder to that person's bell (no email is sent in the prototype).`}
        tags={<><RealityTag tag="CONCEPT" /><SampleChip /></>}
      />

      {isReadOnlyRole(role) && <Callout tone="info">This is an overview. Your role is read-only, so none of these items is yours to do. The person each item is waiting on is shown beside it.</Callout>}

      {role === 'faculty' && (
        <Tabs
          label="My courses"
          tabs={[{ key: 'all', label: 'All my courses' }, ...myCourses.map((c) => ({ key: c, label: c }))]}
          active={course}
          onChange={setCourse}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {([['all', `All (${counts.total})`], ['overdue', `Overdue (${counts.overdue})`], ['due_soon', `Due in 7 days (${counts.dueSoon})`], ['on_track', `On track (${counts.onTrack})`]] as const).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setStatus(k as 'all' | TaskStatus)}
            aria-pressed={status === k}
            className={cn('rounded-full border px-3 py-1 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-sky', status === k ? 'border-navy bg-navy text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto flex flex-wrap items-center gap-3 text-xs text-slate-600">
          {r.switchBranch && (
            <label className="flex items-center gap-1.5">Branch
              <Select ariaLabel="Branch filter" value={scope} onChange={setScope} options={[{ value: 'all' as const, label: 'All branches' }, ...BRANCHES.map((b) => ({ value: b.id as 'all' | BranchId, label: b.id }))]} />
            </label>
          )}
          <label className="flex items-center gap-1.5">Group by
            <Select ariaLabel="Group by" value={group} onChange={setGroup} options={[{ value: 'holder', label: 'Waiting on' }, ...(r.switchBranch ? [{ value: 'branch' as const, label: 'Branch' }] : []), { value: 'type', label: 'Type' }, { value: 'course', label: 'Course' }]} />
          </label>
        </span>
      </div>

      {ordered.length === 0 && <EmptyState title="Nothing pending here" hint="Everything in this view is up to date." />}
      {ordered.map(([name, items]) => {
        const c = countBy(items);
        return (
          <Card key={name} pad={false} title={<span className="flex flex-wrap items-center gap-2">{name} <Chip>{items.length} pending</Chip>{c.overdue > 0 && <Chip tone="red">{c.overdue} overdue</Chip>}</span>}>
            <ScrollTable className="w-full">
              <thead><tr><th className={th}>What is pending</th>{r.switchBranch && <th className={th}>Branch</th>}<th className={th}>Course</th><th className={th}>Waiting on</th><th className={th}>Due</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {items.map((t) => (
                  <tr key={t.id}>
                    <td className={td}><p className="font-medium text-slate-900">{t.title}</p><p className="text-xs text-slate-600">{t.detail}</p></td>
                    {r.switchBranch && <td className={td}>{t.branch}</td>}
                    <td className={td}>{t.courseCode ?? '—'}</td>
                    <td className={td}>{t.holder}</td>
                    <td className={td}><DueChip t={t} /></td>
                    <td className={cn(td, 'whitespace-nowrap')}>
                      <Btn size="sm" variant="outline" onClick={() => open(t)}><ExternalLink size={12} aria-hidden /> Open</Btn>
                      {role !== 'faculty' && <Btn size="sm" variant="ghost" onClick={() => notify(t)}><BellRing size={12} aria-hidden /> Notify</Btn>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </ScrollTable>
          </Card>
        );
      })}
    </div>
  );
}
