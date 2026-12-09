import { ExternalLink, Inbox as InboxIcon } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Btn, Card, Chip, EmptyState, PageHeader, RealityTag, SampleChip, Tabs, cn, td, th, ScrollTable } from '../components/ui';
import { daysUntil, fileLink, shortTitle } from '../lib/activity';
import { STATE_LABEL } from '../lib/docflow';
import { currentVersion, fmtDate, yearsLabel } from '../lib/docs';
import type { InboxDoc, InboxGroup } from '../lib/inbox';
import { useInbox } from '../lib/useInbox';
import { dueLabel, statusOf } from '../lib/tasks';
import { roleById } from '../lib/modules';
import { useStore } from '../store';
import type { BranchId, DocState, EvidenceFile } from '../types';
import { TONE } from './Pending';

type Tab = 'awaiting' | 'asked' | 'changes' | 'uploads' | 'mine';

const STATE_TONE: Record<DocState, 'slate' | 'sky' | 'green' | 'amber' | 'red'> = {
  draft: 'slate', submitted: 'sky', in_review: 'sky', changes_requested: 'amber', approved: 'green', verified: 'green',
};

/** Everything waiting on the signed-in person, in one place. */
export default function Inbox() {
  const box = useInbox();
  const users = useStore((s) => s.users);
  const role = useStore((s) => s.role);
  const setBranch = useStore((s) => s.setBranch);
  const nav = useNavigate();
  const [tab, setTab] = useState<Tab>('awaiting');
  const who = (id: string) => (id === 'system' ? 'Sample data' : users.find((u) => u.id === id)?.displayName ?? 'Unknown user');
  const canSwitch = roleById(role).switchBranch;

  const open = (file: EvidenceFile, branch: BranchId | 'College') => {
    if (branch !== 'College' && canSwitch) setBranch(branch);
    nav(fileLink(file.id));
  };

  const tabs: { key: Tab; label: string; n: number }[] = [
    { key: 'awaiting', label: 'Waiting for my review', n: box.awaiting.length },
    { key: 'asked', label: 'Asked of me', n: box.asked.length },
    { key: 'changes', label: 'Changes requested', n: box.changes.length },
    { key: 'uploads', label: 'My uploads', n: box.uploads.length },
    { key: 'mine', label: 'Asked by me', n: box.askedByMe.length },
  ];

  const docRows = (items: InboxDoc[], empty: string) =>
    items.length === 0 ? <EmptyState title="Nothing here" hint={empty} /> : (
      <ScrollTable className="w-full">
        <thead><tr><th className={th}>File</th><th className={th}>Document</th><th className={th}>Years</th><th className={th}>Uploaded by</th><th className={th}>Date</th><th className={th}>State</th><th className={th}><span className="sr-only">Open</span></th></tr></thead>
        <tbody>
          {items.map(({ doc, file }) => {
            const v = currentVersion(doc);
            return (
              <tr key={doc.id}>
                <td className={td}><span className="font-bold text-sky-700">{file.id}</span> <span className="text-slate-700">{shortTitle(file)}</span>{doc.branch !== 'College' && canSwitch && <span className="ml-1 text-xs text-slate-500">{doc.branch}</span>}</td>
                <td className={cn(td, 'max-w-[240px] truncate')} title={v.filename}>{v.filename}</td>
                <td className={cn(td, 'whitespace-nowrap text-xs')}>{yearsLabel(doc.years)}</td>
                <td className={cn(td, 'text-xs')}>{who(doc.createdBy)}</td>
                <td className={cn(td, 'whitespace-nowrap text-xs')}>{fmtDate(v.uploadedAt)}</td>
                <td className={td}><Chip tone={STATE_TONE[doc.state]}>{STATE_LABEL[doc.state]}</Chip></td>
                <td className={td}><Btn size="sm" variant="outline" onClick={() => open(file, doc.branch)}><ExternalLink size={12} aria-hidden /> Open</Btn></td>
              </tr>
            );
          })}
        </tbody>
      </ScrollTable>
    );

  /** One row per file: every document of it that is waiting on me. */
  const groupRows = (items: InboxGroup[], empty: string) =>
    items.length === 0 ? <EmptyState title="Nothing here" hint={empty} /> : (
      <ScrollTable className="w-full">
        <thead><tr><th className={th}>File</th><th className={th}>Documents</th><th className={th}>Years</th><th className={th}>Latest upload</th><th className={th}>Waiting</th><th className={th}><span className="sr-only">Open</span></th></tr></thead>
        <tbody>
          {items.map(({ file, branch, docs }) => {
            const names = docs.map((d) => currentVersion(d).filename);
            const last = docs.map((d) => currentVersion(d).uploadedAt).sort().pop()!;
            const counts = (['submitted', 'in_review', 'approved'] as DocState[]).map((st) => [st, docs.filter((d) => d.state === st).length] as const).filter(([, n]) => n > 0);
            return (
              <tr key={`${branch}|${file.id}`}>
                <td className={td}><span className="font-bold text-sky-700">{file.id}</span> <span className="text-slate-700">{shortTitle(file)}</span>{branch !== 'College' && canSwitch && <span className="ml-1 text-xs text-slate-500">{branch}</span>}</td>
                <td className={cn(td, 'max-w-[280px] text-xs')} title={names.join(', ')}>{names[0]}{names.length > 1 && <span className="text-slate-500"> and {names.length - 1} more</span>}</td>
                <td className={cn(td, 'whitespace-nowrap text-xs')}>{yearsLabel([...new Set(docs.flatMap((d) => d.years))])}</td>
                <td className={cn(td, 'whitespace-nowrap text-xs')}>{fmtDate(last)}</td>
                <td className={td}><span className="flex flex-wrap gap-1">{counts.map(([st, n]) => <Chip key={st} tone={STATE_TONE[st]}>{n} {STATE_LABEL[st].toLowerCase()}</Chip>)}</span></td>
                <td className={td}><Btn size="sm" variant="outline" onClick={() => open(file, branch)}><ExternalLink size={12} aria-hidden /> Open</Btn></td>
              </tr>
            );
          })}
        </tbody>
      </ScrollTable>
    );

  const reqRows = (items: typeof box.asked, who2: 'assignee' | 'creator', empty: string) =>
    items.length === 0 ? <EmptyState title="Nothing here" hint={empty} /> : (
      <ScrollTable className="w-full">
        <thead><tr><th className={th}>File</th><th className={th}>Years</th><th className={th}>{who2 === 'assignee' ? 'Asked by' : 'Asked of'}</th><th className={th}>Note</th><th className={th}>Due</th><th className={th}><span className="sr-only">Open</span></th></tr></thead>
        <tbody>
          {items.map(({ request: r, file }) => {
            const days = daysUntil(r.due);
            return (
              <tr key={r.id}>
                <td className={td}><span className="font-bold text-sky-700">{file.id}</span> <span className="text-slate-700">{shortTitle(file)}</span>{r.branch !== 'College' && canSwitch && <span className="ml-1 text-xs text-slate-500">{r.branch}</span>}</td>
                <td className={cn(td, 'whitespace-nowrap text-xs')}>{yearsLabel(r.years)}</td>
                <td className={cn(td, 'text-xs')}>{who(who2 === 'assignee' ? r.createdBy : r.assigneeId)}</td>
                <td className={cn(td, 'max-w-[260px] text-xs text-slate-600')}>{r.note || '—'}</td>
                <td className={td}><Chip tone={TONE[statusOf(days)]}>{days < 0 ? '! ' : ''}{dueLabel(days)}</Chip></td>
                <td className={td}><Btn size="sm" variant="outline" onClick={() => open(file, r.branch)}><ExternalLink size={12} aria-hidden /> Open</Btn></td>
              </tr>
            );
          })}
        </tbody>
      </ScrollTable>
    );

  return (
    <div className="mx-auto max-w-[1240px] space-y-4">
      <PageHeader
        icon={<InboxIcon size={18} className="text-sky-700" aria-hidden />}
        title="Your inbox"
        description={`${box.actionCount === 0 ? 'Nothing needs your action right now.' : `${box.actionCount} thing${box.actionCount === 1 ? '' : 's'} need${box.actionCount === 1 ? 's' : ''} your action.`} Reviews, requests and changes asked of you, and what you have uploaded. Pending actions shows every open item in the college and who it is waiting on.`}
        tags={<><RealityTag tag="CONCEPT" /><SampleChip /></>}
      />
      <Tabs<Tab> label="Inbox" active={tab} onChange={setTab} tabs={tabs.map((t) => ({ key: t.key, label: `${t.label} (${t.n})` }))} />
      <Card pad={false}>
        {tab === 'awaiting' && groupRows(box.awaiting, 'Files with documents for you to review or verify appear here when it is your turn.')}
        {tab === 'asked' && reqRows(box.asked, 'assignee', 'When someone asks you to provide a document it appears here, with the due date.')}
        {tab === 'changes' && docRows(box.changes, 'If a reviewer asks you to change a document you uploaded, it appears here.')}
        {tab === 'uploads' && docRows(box.uploads, 'Documents you upload will appear here.')}
        {tab === 'mine' && reqRows(box.askedByMe, 'creator', 'Requests you have made and that are still open appear here.')}
      </Card>
    </div>
  );
}
