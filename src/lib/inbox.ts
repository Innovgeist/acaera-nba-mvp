import { can, type Actor } from './access';
import { reviewerRole } from './docflow';
import { fileTarget } from './docs';
import type { BranchId, DocRecord, DocRequest, EvidenceFile } from '../types';

/** What is waiting on one person: documents to review, requests asked of them, changes asked of them, and their own uploads and requests. */

export interface InboxDoc { doc: DocRecord; file: EvidenceFile }
/** All the documents of one file that wait on the same person, shown as one row. */
export interface InboxGroup { file: EvidenceFile; branch: BranchId | 'College'; docs: DocRecord[] }
export interface InboxRequest { request: DocRequest; file: EvidenceFile }
export interface Inbox {
  /** Files with documents waiting for this person to review or verify, when it is their turn, not their own uploads. One row per file. */
  awaiting: InboxGroup[];
  /** Open requests naming this person. */
  asked: InboxRequest[];
  /** Their own documents the reviewer sent back for changes. */
  changes: InboxDoc[];
  /** Every document they uploaded. */
  uploads: InboxDoc[];
  /** Requests they made that are still open. */
  askedByMe: InboxRequest[];
  /** Things that need action now: reviews, requests and changes. */
  actionCount: number;
}

export function buildInbox(actor: Actor, docs: DocRecord[], requests: DocRequest[], filesByBranch: Record<BranchId, EvidenceFile[]>): Inbox {
  const find = (fileId: string, b: BranchId | 'College'): { file: EvidenceFile; ctx: BranchId } | undefined => {
    const ctx: BranchId = b === 'College' ? 'CSE' : b;
    const file = filesByBranch[ctx]?.find((f) => f.id === fileId);
    return file ? { file, ctx } : undefined;
  };
  const me = actor.userId;
  const live = docs.filter((d) => !d.deleted);

  const withFile = (list: DocRecord[], keep?: (d: DocRecord, file: EvidenceFile, ctx: BranchId) => boolean): InboxDoc[] =>
    list.flatMap((doc) => {
      const hit = find(doc.fileId, doc.branch);
      return hit && (!keep || keep(doc, hit.file, hit.ctx)) ? [{ doc, file: hit.file }] : [];
    });

  const mineToReview = withFile(
    live.filter((d) => d.createdBy !== me),
    (d, f, ctx) => reviewerRole(d.state, f.scope) === actor.role && can(actor, d.state === 'approved' ? 'doc.verify' : 'doc.review', fileTarget(f, ctx, actor, { uploaderId: d.createdBy })),
  );
  const groups = new Map<string, InboxGroup>();
  for (const { doc, file } of mineToReview) {
    const key = `${doc.branch}|${file.id}`;
    const g = groups.get(key);
    if (g) g.docs.push(doc); else groups.set(key, { file, branch: doc.branch, docs: [doc] });
  }
  const awaiting = [...groups.values()];
  const changes = withFile(live.filter((d) => d.state === 'changes_requested' && d.createdBy === me));
  const uploads = withFile(live.filter((d) => d.createdBy === me));
  const reqs = (list: DocRequest[]): InboxRequest[] => list.flatMap((request) => { const hit = find(request.fileId, request.branch); return hit ? [{ request, file: hit.file }] : []; });
  const asked = reqs(requests.filter((r) => r.status === 'open' && r.assigneeId === me));
  const askedByMe = reqs(requests.filter((r) => r.status === 'open' && r.createdBy === me));

  const byDate = (a: InboxDoc, b: InboxDoc) => b.doc.versions[b.doc.versions.length - 1].uploadedAt.localeCompare(a.doc.versions[a.doc.versions.length - 1].uploadedAt);
  const newest = (g: InboxGroup) => g.docs.map((d) => d.versions[d.versions.length - 1].uploadedAt).sort().pop()!;
  awaiting.sort((a, b) => newest(b).localeCompare(newest(a)));
  changes.sort(byDate); uploads.sort(byDate);
  asked.sort((a, b) => a.request.due.localeCompare(b.request.due));
  askedByMe.sort((a, b) => a.request.due.localeCompare(b.request.due));
  return { awaiting, asked, changes, uploads, askedByMe, actionCount: awaiting.length + asked.length + changes.length };
}

/** "3 days ago", "yesterday", "just now". */
export function ago(iso: string, now: Date = new Date()): string {
  const mins = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}
