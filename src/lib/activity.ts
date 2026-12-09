import { BRANCHES } from '../data/branches';
import { can, type Actor } from './access';
import { deriveFile, fileTarget, fmtDate, liveDocs, yearsLabel } from './docs';
import { officeOfOwner } from './offices';
import type { AppNotification, AuditEvent, BranchId, DocComment, DocRecord, DocRequest, EvidenceFile, User } from '../types';

/** People, dates and sample activity around documents: who owns a file, who reviews it, what is due, and the seeded history. */

const DAY = 86_400_000;

/** Today's date in the viewer's time zone as YYYY-MM-DD. */
export const isoDate = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Calendar days from today to a due date. Negative means overdue by that many days. */
export function daysUntil(due: string, now: Date = new Date()): number {
  const [y, m, d] = due.split('-').map(Number);
  const a = Date.UTC(y, m - 1, d);
  const b = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((a - b) / DAY);
}

export const addDays = (date: string, n: number): string => {
  const [y, m, d] = date.split('-').map(Number);
  return isoDate(new Date(y, m - 1, d + n));
};

/** First clause of a file title, short enough for a sentence. */
export const shortTitle = (f: Pick<EvidenceFile, 'title'>): string => {
  const first = f.title.split(/[;:]/)[0];
  return first.length > 64 ? `${first.slice(0, 61)}…` : first;
};

export const fileLink = (fileId: string): string => `/evidence?s=S11.2&f=${fileId}`;

/** The demo account that normally provides a file, from its owner label. Matches the ids made in data/users.ts. */
export function ownerUserId(f: Pick<EvidenceFile, 'owner'>, branch: BranchId): string {
  const office = officeOfOwner(f.owner);
  if (office) return `u-${office}`;
  if (/^IQAC/.test(f.owner)) return 'u-iqac';
  if (/^Faculty/.test(f.owner)) {
    const prof = BRANCHES.find((b) => b.id === branch)?.professors[0];
    if (prof) return `u-${prof.replace('-', '').toLowerCase()}`;
  }
  return `u-hod.${branch.toLowerCase()}`;
}

const actorOf = (u: User): Actor => ({ role: u.role, userId: u.id, branch: u.branch, person: u.person });

/** Active users who may review documents of this file (the department's HoD, the IQAC Coordinator), not counting `except`. */
export function reviewerIds(users: User[], f: EvidenceFile, branch: BranchId, except?: string): string[] {
  return users
    .filter((u) => u.status === 'active' && u.id !== except && can(actorOf(u), 'doc.review', fileTarget(f, branch, actorOf(u))))
    .map((u) => u.id);
}

/** Active users who may upload to this file, for the "ask someone to provide it" picker. */
export function eligibleAssignees(users: User[], f: EvidenceFile, branch: BranchId): User[] {
  return users.filter((u) => u.status === 'active' && can(actorOf(u), 'doc.upload', fileTarget(f, branch, actorOf(u))));
}

/* ------------------------------------------------------------------ seeded activity */

export interface SeedActivityInput {
  docs: DocRecord[];
  users: User[];
  /** Each branch's evidence files (owners and titles). */
  files: { id: BranchId; files: EvidenceFile[] }[];
  now?: Date;
}
export interface SeedActivity {
  docs: DocRecord[];
  comments: DocComment[];
  requests: DocRequest[];
  notifications: AppNotification[];
  audit: AuditEvent[];
}

type Kind = DocComment['kind'];
interface Step { by: string; kind: Kind; body: string; daysAgo: number }

const REQUEST_DUE = [-5, -2, 1, 3, 6, 10, 15, -9, 4];

/**
 * Sample history so a first-time viewer sees a workspace in use: documents at different points of review with short discussions,
 * open requests with a mix of overdue, due soon and on-track dates, a few completed requests, notifications and an audit trail.
 * Only generated sample documents are touched, and only between states that keep the file counts unchanged
 * (submitted, in review, approved, changes requested all count as "uploaded").
 */
export function seedActivity({ docs, users, files, now = new Date() }: SeedActivityInput): SeedActivity {
  const at = (daysAgo: number, hour = 10): string => {
    const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const t = base - daysAgo * DAY + hour * 3_600_000;
    // Early in the day "today at 11:00" has not happened yet: move such events into the last few hours, keeping their order.
    return new Date(t < now.getTime() ? t : now.getTime() - (24 - hour) * 600_000).toISOString();
  };
  const have = new Set(users.map((u) => u.id));
  const label = (id: string) => users.find((u) => u.id === id)?.displayName ?? 'Someone';
  const fileOf = (fileId: string, b: BranchId | 'College'): EvidenceFile | undefined =>
    (files.find((x) => x.id === (b === 'College' ? files[0].id : b)) ?? files[0]).files.find((f) => f.id === fileId);

  // Give generated sample documents a plausible owner instead of "system".
  const out: DocRecord[] = docs.map((d) => {
    if (d.createdBy !== 'system' || !d.versions[0]?.seeded) return d;
    const f = fileOf(d.fileId, d.branch);
    const owner = f ? ownerUserId(f, d.branch === 'College' ? 'CSE' : d.branch) : 'u-iqac';
    return have.has(owner) ? { ...d, createdBy: owner, versions: d.versions.map((v) => ({ ...v, uploadedBy: owner })) } : d;
  });
  const byId = new Map(out.map((d) => [d.id, d]));

  const comments: DocComment[] = [];
  const requests: DocRequest[] = [];
  const notifications: AppNotification[] = [];
  const audit: AuditEvent[] = [];
  let nC = 0, nR = 0, nN = 0, nE = 0;

  const note = (to: string, kind: AppNotification['kind'], text: string, fileId: string, when: string, branch: BranchId | 'College', read: boolean) => {
    if (!have.has(to)) return;
    notifications.push({ id: `n-seed-${++nN}`, toUserId: to, kind, text, path: fileLink(fileId), branch: branch === 'College' ? undefined : branch, at: when, readAt: read ? when : undefined });
  };
  const log = (actor: string, action: string, target: string, detail: string, when: string) => {
    if (!have.has(actor)) return;
    audit.push({ id: `e-seed-${++nE}`, at: when, actorId: actor, actorLabel: `${label(actor)} (${users.find((u) => u.id === actor)!.email})`, action, target, detail });
  };

  // 1. review threads on a few submitted documents
  const ACTION_NAME: Record<Exclude<Kind, 'comment'>, string> = { review_started: 'doc.start_review', approved: 'doc.approve', changes_requested: 'doc.request_changes', verified: 'doc.verify', resubmitted: 'doc.resubmit' };
  const thread = (d: DocRecord, final: DocRecord['state'], steps: Step[], reviewer: string) => {
    const f = fileOf(d.fileId, d.branch);
    if (!f) return;
    const live = byId.get(d.id)!;
    byId.set(d.id, { ...live, state: final });
    const uploader = live.createdBy;
    steps.forEach((s) => {
      if (!have.has(s.by)) return;
      const when = at(s.daysAgo, 11);
      comments.push({ id: `c-seed-${++nC}`, docId: d.id, authorId: s.by, kind: s.kind, body: s.body, at: when });
      if (s.kind !== 'comment') log(s.by, ACTION_NAME[s.kind], `${d.branch}/${d.fileId}`, s.body, when);
      else log(s.by, 'doc.comment', `${d.branch}/${d.fileId}`, s.body.slice(0, 80), when);
      // who hears about it
      const them = s.by === uploader ? [reviewer] : [uploader];
      if (s.kind === 'changes_requested') note(uploader, 'changes_requested', `${label(s.by)} asked for changes to ${f.id} ${shortTitle(f)}`, f.id, when, d.branch, false);
      else if (s.kind === 'approved') { note(uploader, 'approved', `${label(s.by)} approved ${f.id} ${shortTitle(f)}`, f.id, when, d.branch, true); note('u-iqac', 'approved', `${f.id} ${shortTitle(f)} is approved and ready for you to verify`, f.id, when, d.branch, false); }
      else if (s.kind === 'comment') them.forEach((t) => note(t, 'comment', `${label(s.by)} commented on ${f.id}: “${s.body.slice(0, 70)}${s.body.length > 70 ? '…' : ''}”`, f.id, when, d.branch, s.daysAgo > 3));
    });
    const up = live.versions[0];
    log(uploader, 'doc.upload', `${d.branch}/${d.fileId}`, `${up.filename} (${yearsLabel(d.years)})`, up.uploadedAt);
    if (final === 'in_review' || final === 'approved' || final === 'changes_requested') {
      reviewerIds(users, f, d.branch === 'College' ? 'CSE' : d.branch, uploader).forEach((r) => note(r, 'submitted', `${label(uploader)} submitted ${f.id} ${shortTitle(f)} for review`, f.id, at(steps[0]?.daysAgo ? steps[0].daysAgo + 1 : 4, 9), d.branch, final !== 'in_review'));
    }
  };

  const candidates = (b: BranchId | 'College'): DocRecord[] => {
    const seen = new Set<string>();
    const list = out.filter((d) => d.branch === b && !d.deleted && d.state === 'submitted' && d.versions.length === 1 && d.versions[0].seeded && !seen.has(d.fileId) && !!seen.add(d.fileId));
    // Prefer files that are fully uploaded and simply waiting for review.
    const uploaded = (d: DocRecord) => deriveFile(liveDocs(out, d.fileId, b)).status === 'uploaded';
    return [...list.filter(uploaded), ...list.filter((d) => !uploaded(d))];
  };
  const hod = (b: BranchId) => `u-hod.${b.toLowerCase()}`;

  const cse = candidates('CSE');
  const fileName = (d: DocRecord) => fileOf(d.fileId, d.branch)?.id ?? d.fileId;
  if (cse[0]) thread(cse[0], 'in_review', [
    { by: hod('CSE'), kind: 'review_started', body: 'Started review', daysAgo: 3 },
    { by: hod('CSE'), kind: 'comment', body: `Checking ${fileName(cse[0])} against the university scheme. I will finish this week.`, daysAgo: 3 },
  ], hod('CSE'));
  if (cse[1]) thread(cse[1], 'approved', [
    { by: hod('CSE'), kind: 'approved', body: 'Complete and consistent with the SAR tables.', daysAgo: 4 },
    { by: 'u-iqac', kind: 'comment', body: 'Thanks. I will verify it once the sub-criteria links are checked.', daysAgo: 2 },
  ], hod('CSE'));
  if (cse[2]) thread(cse[2], 'changes_requested', [
    { by: hod('CSE'), kind: 'changes_requested', body: 'The CAYm2 minutes are not signed. Please upload the signed copy.', daysAgo: 6 },
    { by: cse[2].createdBy, kind: 'comment', body: 'Understood. The signed copy is with the Registrar office. I will upload it by Friday.', daysAgo: 5 },
    { by: 'u-iqac', kind: 'comment', body: `Please name the new file with the year, for example ${'CSE'}_${fileName(cse[2])}_CAYm2_v2.pdf.`, daysAgo: 4 },
  ], hod('CSE'));
  if (cse[3]) thread(cse[3], 'in_review', [
    { by: hod('CSE'), kind: 'review_started', body: 'Started review', daysAgo: 1 },
  ], hod('CSE'));
  for (const b of BRANCHES.filter((x) => x.id !== 'CSE')) {
    const c = candidates(b.id);
    if (c[0]) thread(c[0], 'in_review', [{ by: hod(b.id), kind: 'review_started', body: 'Started review', daysAgo: 2 }], hod(b.id));
    if (c[1]) thread(c[1], 'changes_requested', [
      { by: hod(b.id), kind: 'changes_requested', body: 'Some pages are missing for the latest year. Please upload the complete file.', daysAgo: 5 },
    ], hod(b.id));
  }
  const inst = candidates('College');
  if (inst[0]) thread(inst[0], 'in_review', [
    { by: 'u-iqac', kind: 'review_started', body: 'Started review', daysAgo: 2 },
    { by: 'u-iqac', kind: 'comment', body: 'Reading the three-year records now. Back to you with comments soon.', daysAgo: 2 },
  ], 'u-iqac');
  if (inst[1]) thread(inst[1], 'changes_requested', [
    { by: 'u-iqac', kind: 'changes_requested', body: 'The start-up cell records for the latest year are missing. Please add them.', daysAgo: 7 },
    { by: inst[1].createdBy, kind: 'comment', body: 'Noted. The cell coordinator is collecting them; I will upload next week.', daysAgo: 6 },
  ], 'u-iqac');

  // 1b. questions from IQAC on documents the offices have already provided, so each office opens to something real
  const ask = (fileId: string, body: string, daysAgo: number, reply?: string) => {
    const d = out.map((x) => byId.get(x.id)!).find((x) => x.branch === 'College' && x.fileId === fileId && !x.deleted);
    const f = d && fileOf(fileId, 'College');
    if (!d || !f || !have.has('u-iqac') || !have.has(d.createdBy)) return;
    const when = at(daysAgo, 12);
    comments.push({ id: `c-seed-${++nC}`, docId: d.id, authorId: 'u-iqac', kind: 'comment', body, at: when });
    log('u-iqac', 'doc.comment', `College/${fileId}`, body.slice(0, 80), when);
    note(d.createdBy, 'comment', `IQAC Coordinator commented on ${f.id}: “${body.slice(0, 70)}${body.length > 70 ? '…' : ''}”`, f.id, when, 'College', false);
    if (reply) {
      const w2 = at(Math.max(0, daysAgo - 1), 15);
      comments.push({ id: `c-seed-${++nC}`, docId: d.id, authorId: d.createdBy, kind: 'comment', body: reply, at: w2 });
      log(d.createdBy, 'doc.comment', `College/${fileId}`, reply.slice(0, 80), w2);
      note('u-iqac', 'comment', `${label(d.createdBy)} replied on ${f.id}: “${reply.slice(0, 70)}${reply.length > 70 ? '…' : ''}”`, f.id, w2, 'College', false);
    }
  };
  ask('I.8', 'Please confirm the CAYm3 count of digital subscriptions is final before we verify.', 2);
  ask('I.7', 'Is this the CA-audited copy? The visit team will ask for the signed statements.', 3, 'Yes, it is the audited copy. The signed pages are included from page 4.');
  ask('I.1', 'Please add the first-year SFR sheet for CAYm1 to this file.', 2);

  // 2. requests: open ones for files with nothing or too little, completed ones for files that are done
  let k = 0;
  const addRequest = (b: BranchId | 'College', f: EvidenceFile, years: number[], daysDue: number, createdAgo: number, fulfilled?: { ago: number }) => {
    const assignee = ownerUserId(f, b === 'College' ? 'CSE' : b);
    const creator = b === 'College' || assignee === hod(b) ? 'u-iqac' : hod(b);
    if (assignee === creator || !have.has(assignee) || !have.has(creator)) return;
    const created = at(createdAgo, 9);
    const base = isoDate(now);
    const due = addDays(base, daysDue);
    const req: DocRequest = {
      id: `r-seed-${++nR}`, fileId: f.id, branch: b, years, assigneeId: assignee, due,
      note: fulfilled ? 'Needed for the visit file.' : 'Needed for the visit file. Please upload all the years listed.',
      createdBy: creator, createdAt: created, status: fulfilled ? 'fulfilled' : 'open',
      ...(fulfilled ? { fulfilledBy: assignee, fulfilledAt: at(fulfilled.ago, 15) } : {}),
    };
    requests.push(req);
    log(creator, 'request.create', `${b}/${f.id}`, `${label(assignee)}, due ${fmtDate(`${due}T12:00:00Z`)}`, created);
    note(assignee, 'request', `${label(creator)} asked you for ${f.id} ${shortTitle(f)} (${yearsLabel(years)}), due ${fmtDate(`${due}T12:00:00Z`)}`, f.id, created, b, !fulfilled && k % 3 === 0);
    if (fulfilled) {
      log(assignee, 'request.fulfilled', `${b}/${f.id}`, 'Uploaded', req.fulfilledAt!);
      note(creator, 'fulfilled', `${label(assignee)} provided ${f.id} ${shortTitle(f)}`, f.id, req.fulfilledAt!, b, true);
    }
    k += 1;
  };

  const forBranch = (b: BranchId | 'College') => {
    const f = files.find((x) => x.id === (b === 'College' ? files[0].id : b))!.files;
    return f.filter((x) => (b === 'College' ? x.scope === 'Institute' : x.scope === 'Program'));
  };
  const scan = (b: BranchId | 'College') => {
    const stateOf = (f: EvidenceFile) => deriveFile(liveDocs(out.map((d) => byId.get(d.id)!), f.id, b));
    let open = 0;
    for (const f of forBranch(b)) {
      const s = stateOf(f);
      if (s.status === 'not_started') { addRequest(b, f, [1, 2, 3], REQUEST_DUE[k % REQUEST_DUE.length], 9 + (k % 4)); open += 1; }
      else if (s.status === 'in_progress' && b === 'CSE') {
        const missing = [1, 2, 3].filter((y) => !s.coverage[y - 1]);
        if (missing.length) { addRequest(b, f, missing, REQUEST_DUE[k % REQUEST_DUE.length], 8 + (k % 3)); open += 1; }
      }
      if (open >= (b === 'CSE' ? 9 : 3)) break;
    }
  };
  scan('College');
  scan('CSE');
  for (const b of BRANCHES.filter((x) => x.id !== 'CSE')) scan(b.id);
  let done = 0;
  for (const f of forBranch('CSE')) {
    if (done >= 3) break;
    if (deriveFile(liveDocs(out, f.id, 'CSE')).status === 'reviewed') { addRequest('CSE', f, [1, 2, 3], -16, 24 + done, { ago: 19 - done * 2 }); done += 1; }
  }

  // 3. everyday sign-ins so the audit trail looks used
  ['u-iqac', 'u-hod.cse', 'u-library', 'u-f014', 'u-registrar', 'u-director', 'u-iqac', 'u-hod.it', 'u-tnp', 'u-iqac'].forEach((u, i) => log(u, 'auth.login', users.find((x) => x.id === u)?.email ?? u, '', at(i % 7, 8 + (i % 4))));

  audit.sort((a, b) => a.at.localeCompare(b.at));
  notifications.sort((a, b) => a.at.localeCompare(b.at));
  return { docs: out.map((d) => byId.get(d.id) ?? d), comments, requests, notifications, audit };
}

