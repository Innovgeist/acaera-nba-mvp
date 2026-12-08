import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { seedUsers } from '../data/users';
import { useStore } from '../store';
import { addDays, daysUntil, isoDate } from './activity';
import type { BranchId, DataState, User } from '../types';

let seeded: User[];
beforeAll(async () => { seeded = await seedUsers(); }, 60_000);

const pdf = (name: string, text = name) => new File([new TextEncoder().encode(`%PDF-1.4 ${text}`)], name, { type: 'application/pdf' });
const st = () => useStore.getState();
const file = (id: string, branch: BranchId = 'CSE') => (branch === st().branch ? st().data : st().stash[branch]).files.find((f) => f.id === id)!;
const as = (id: string) => st().switchUser(id);
const mine = (userId: string) => st().notifications.filter((n) => n.toUserId === userId);
const unread = (userId: string) => mine(userId).filter((n) => !n.readAt);
const today = () => isoDate();

async function fresh() {
  useStore.setState({
    users: JSON.parse(JSON.stringify(seeded)), documents: [], comments: [], requests: [], notifications: [], activitySeeded: false, audit: [],
    session: null, sessionUserId: null, ready: false, failures: {}, branch: 'CSE', data: branchData('CSE'),
    stash: Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState>,
  });
  await st().init();
}

describe('what a first-time viewer finds', () => {
  beforeEach(fresh);
  it('has review threads, open requests, notifications and an audit trail waiting', () => {
    expect(st().comments.length).toBeGreaterThan(10);
    expect(st().requests.filter((r) => r.status === 'open').length).toBeGreaterThanOrEqual(8);
    expect(st().audit.length).toBeGreaterThan(25);
    for (const id of ['u-iqac', 'u-hod.cse', 'u-library', 'u-registrar', 'u-tnp', 'u-f014']) expect(unread(id).length, id).toBeGreaterThan(0);
  });
  it('keeps the published file counts', () => {
    const n = (s: string) => st().data.files.filter((f) => f.status === s).length;
    expect([n('not_started'), n('in_progress'), n('uploaded'), n('reviewed'), n('stale')]).toEqual([5, 8, 8, 16, 1]);
  });
  it('shows documents in review, approved and waiting for changes', () => {
    const states = new Set(st().documents.filter((d) => d.branch === 'CSE').map((d) => d.state));
    expect(states).toEqual(new Set(['verified', 'submitted', 'in_review', 'approved', 'changes_requested']));
  });
  it('is created once: starting again does not duplicate it', async () => {
    const before = [st().comments.length, st().requests.length, st().notifications.length];
    useStore.setState({ ready: false });
    await st().init();
    expect([st().comments.length, st().requests.length, st().notifications.length]).toEqual(before);
  });
});

describe('the course-file journey: upload, changes requested, new version, approve, verify', () => {
  beforeEach(fresh);

  it('runs end to end with the right people told at each step', async () => {
    as('u-f014');
    const up = await st().uploadDocuments({ fileId: 'P.14', branch: 'CSE', years: [1, 2, 3], files: [pdf('cs301-course-file.pdf', 'v1')] });
    if (!up.ok) throw new Error(up.message);
    const id = up.added[0].id;
    const doc = () => st().documents.find((d) => d.id === id)!;
    expect(doc().state).toBe('submitted');
    expect(unread('u-hod.cse').some((n) => n.text.includes('P.14') && n.text.includes('submitted'))).toBe(true);

    // a professor cannot review
    expect(st().reviewDocument(id, 'approve').ok).toBe(false);
    as('u-hod.cse');
    expect(st().reviewDocument(id, 'start_review')).toEqual({ ok: true });
    expect(doc().state).toBe('in_review');

    // a reason is required to ask for changes
    expect(st().reviewDocument(id, 'request_changes').ok).toBe(false);
    expect(st().reviewDocument(id, 'request_changes', 'no')).toMatchObject({ ok: false });
    expect(st().reviewDocument(id, 'request_changes', 'The answer-script samples are missing for CAYm2.')).toEqual({ ok: true });
    expect(doc().state).toBe('changes_requested');
    expect(unread('u-f014').some((n) => n.kind === 'changes_requested')).toBe(true);
    expect(file('P.14').status).toBe('uploaded');

    // IQAC cannot verify a document that is waiting for changes
    as('u-iqac');
    expect(st().reviewDocument(id, 'verify').ok).toBe(false);
    expect(st().verifyFile('P.14', 'CSE').ok).toBe(false);

    // the professor answers with a new version, which returns it to review
    as('u-f014');
    expect((await st().addVersion(id, pdf('cs301-course-file-v2.pdf', 'v2'), 'Added the CAYm2 answer scripts')).ok).toBe(true);
    expect(doc().state).toBe('submitted');
    expect(st().comments.filter((c) => c.docId === id).map((c) => c.kind)).toEqual(['review_started', 'changes_requested', 'resubmitted']);

    as('u-hod.cse');
    expect(st().reviewDocument(id, 'approve')).toEqual({ ok: true });
    expect(unread('u-iqac').some((n) => n.kind === 'approved' && n.text.includes('P.14'))).toBe(true);
    as('u-iqac');
    expect(st().reviewDocument(id, 'verify')).toEqual({ ok: true });
    expect(doc().state).toBe('verified');
    expect(st().reviewDocument(id, 'verify').ok).toBe(false); // verified is final
    expect(unread('u-f014').some((n) => n.kind === 'verified')).toBe(true);

    const acts = st().audit.filter((e) => e.target === 'CSE/P.14').map((e) => e.action);
    expect(acts).toEqual(expect.arrayContaining(['doc.upload', 'doc.start_review', 'doc.request_changes', 'doc.version', 'doc.approve', 'doc.verify']));
  });

  it('keeps reviews inside the right department and role', async () => {
    as('u-hod.it');
    const doc = st().documents.find((d) => d.branch === 'CSE' && d.state === 'submitted')!;
    expect(st().reviewDocument(doc.id, 'approve').ok).toBe(false); // another department's document
    as('u-hod.cse');
    const inst = st().documents.find((d) => d.branch === 'College' && d.state === 'submitted' && d.createdBy !== 'u-iqac')!;
    expect(st().reviewDocument(inst.id, 'approve').ok).toBe(false); // institute files are reviewed by IQAC
    as('u-library');
    expect(st().reviewDocument(inst.id, 'approve').ok).toBe(false);
    as('u-iqac');
    expect(st().reviewDocument(inst.id, 'approve')).toEqual({ ok: true });
  });
});

describe('comments', () => {
  beforeEach(fresh);
  it('lets people who may comment write, tells the others, and refuses empty or outsider comments', () => {
    const d = st().documents.find((x) => x.fileId === 'I.8' && !x.deleted)!;
    as('u-iqac');
    expect(st().addComment(d.id, '   ').ok).toBe(false);
    expect(st().addComment(d.id, 'x'.repeat(1001)).ok).toBe(false);
    expect(st().addComment(d.id, 'Please attach the stock register.')).toEqual({ ok: true });
    expect(unread('u-library').some((n) => n.text.includes('stock register'))).toBe(true);
    as('u-accounts');
    expect(st().addComment(d.id, 'Not my file').ok).toBe(false);
    as('u-consultant');
    expect(st().addComment(d.id, 'Mock review: looks complete.').ok).toBe(true);
  });
});

describe('requests', () => {
  beforeEach(fresh);
  const base = () => ({ fileId: 'I.8', branch: 'CSE' as BranchId, years: [1], assigneeId: 'u-library', due: addDays(today(), 5), note: 'Updated annual report please' });

  it('creates a request, tells the assignee, and completes it when a matching upload arrives', async () => {
    as('u-iqac');
    expect(st().createRequest(base())).toEqual({ ok: true });
    const r = st().requests[st().requests.length - 1];
    expect(r).toMatchObject({ fileId: 'I.8', branch: 'College', status: 'open', assigneeId: 'u-library', createdBy: 'u-iqac' });
    expect(unread('u-library').some((n) => n.kind === 'request' && n.text.includes('I.8'))).toBe(true);

    as('u-library');
    const up = await st().uploadDocuments({ fileId: 'I.8', branch: 'CSE', years: [1, 2], files: [pdf('library-2026.pdf', 'lib')] });
    expect(up.ok).toBe(true);
    const after = st().requests.find((x) => x.id === r.id)!;
    expect(after.status).toBe('fulfilled');
    expect(after.fulfilledBy).toBe('u-library');
    expect(unread('u-iqac').some((n) => n.kind === 'fulfilled' && n.text.includes('I.8'))).toBe(true);
  });
  it('does not complete a request when the upload misses a requested year', async () => {
    as('u-iqac');
    st().createRequest({ ...base(), years: [2, 3] });
    const id = st().requests[st().requests.length - 1].id;
    as('u-library');
    await st().uploadDocuments({ fileId: 'I.8', branch: 'CSE', years: [2], files: [pdf('only-year-2.pdf', 'y2')] });
    expect(st().requests.find((x) => x.id === id)!.status).toBe('open');
  });
  it('checks who may ask, whom they may ask and the details', () => {
    as('u-iqac');
    expect(st().createRequest({ ...base(), assigneeId: 'u-accounts' }).ok).toBe(false); // accounts cannot upload the library file
    expect(st().createRequest({ ...base(), assigneeId: 'u-nobody' }).ok).toBe(false);
    expect(st().createRequest({ ...base(), years: [] }).ok).toBe(false);
    expect(st().createRequest({ ...base(), due: addDays(today(), -1) }).ok).toBe(false);
    expect(st().createRequest({ ...base(), due: 'soon' }).ok).toBe(false);
    expect(st().createRequest(base()).ok).toBe(true);
    expect(st().createRequest({ ...base(), years: [1, 2] }).ok).toBe(false); // overlaps an open request for the same person
    as('u-hod.cse');
    expect(st().createRequest(base()).ok).toBe(false); // a HoD cannot ask for institute files
    expect(st().createRequest({ fileId: 'P.1', branch: 'CSE', years: [1], assigneeId: 'u-f014', due: today(), note: '' }).ok).toBe(false); // professor cannot upload P.1
    expect(st().createRequest({ fileId: 'P.14', branch: 'CSE', years: [3], assigneeId: 'u-f014', due: today() }).ok).toBe(true);
    as('u-library');
    expect(st().createRequest(base()).ok).toBe(false);
    as('u-director');
    expect(st().createRequest(base()).ok).toBe(false);
  });
  it('lets the asker cancel, tells the assignee, and refuses outsiders', () => {
    as('u-iqac');
    st().createRequest(base());
    const id = st().requests[st().requests.length - 1].id;
    as('u-library');
    expect(st().cancelRequest(id).ok).toBe(false);
    as('u-iqac');
    expect(st().cancelRequest(id)).toEqual({ ok: true });
    expect(st().requests.find((r) => r.id === id)!.status).toBe('cancelled');
    expect(st().cancelRequest(id).ok).toBe(false);
    expect(unread('u-library').some((n) => n.text.includes('withdrawn'))).toBe(true);
  });
  it('counts due dates in calendar days', () => {
    const open = st().requests.filter((r) => r.status === 'open').map((r) => daysUntil(r.due));
    expect(open.some((d) => d < 0) && open.some((d) => d >= 0 && d <= 7)).toBe(true);
  });
});

describe('notifications', () => {
  beforeEach(fresh);
  it('marks only your own as read', () => {
    as('u-iqac');
    const mineId = unread('u-iqac')[0].id;
    const theirs = unread('u-library')[0].id;
    st().markRead(theirs);
    expect(st().notifications.find((n) => n.id === theirs)!.readAt).toBeUndefined();
    st().markRead(mineId);
    expect(st().notifications.find((n) => n.id === mineId)!.readAt).toBeDefined();
    st().markAllRead();
    expect(unread('u-iqac')).toHaveLength(0);
    expect(unread('u-library').length).toBeGreaterThan(0);
  });
  it('sends a reminder to an active user only', () => {
    as('u-iqac');
    const n = mine('u-library').length;
    st().remind('u-library', 'please upload I.8', '/evidence?s=S11.2&f=I.8');
    expect(mine('u-library')).toHaveLength(n + 1);
    expect(mine('u-library')[n]).toMatchObject({ kind: 'reminder' });
    st().remind('u-nobody', 'x', '/');
    expect(st().notifications.some((x) => x.toUserId === 'u-nobody')).toBe(false);
  });
  it('is restored by Reset demo, with the sample history back', async () => {
    as('u-iqac');
    st().markAllRead();
    await st().resetDemo();
    expect(st().notifications.length).toBeGreaterThan(10);
    expect(st().notifications.some((n) => !n.readAt)).toBe(true);
    expect(st().requests.filter((r) => r.status === 'open').length).toBeGreaterThanOrEqual(8);
  }, 30_000);
});
