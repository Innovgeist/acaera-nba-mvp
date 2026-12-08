import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { seedUsers } from '../data/users';
import { useStore } from '../store';
import { MAX_FILE_BYTES } from './docs';
import { loadBlob } from './docblobs';
import type { BranchId, DataState, User } from '../types';

let seeded: User[];
beforeAll(async () => { seeded = await seedUsers(); }, 60_000);

const pdf = (name: string, text = name) => new File([new TextEncoder().encode(`%PDF-1.4 ${text}`)], name, { type: 'application/pdf' });
const st = () => useStore.getState();
const file = (id: string, branch: BranchId = 'CSE') => (branch === st().branch ? st().data : st().stash[branch]).files.find((f) => f.id === id)!;
const counts = () => {
  const n = (s: string) => st().data.files.filter((f) => f.status === s).length;
  return [n('not_started'), n('in_progress'), n('uploaded'), n('reviewed'), n('stale')];
};

async function fresh() {
  useStore.setState({
    users: JSON.parse(JSON.stringify(seeded)), documents: [], comments: [], requests: [], notifications: [], activitySeeded: false, audit: [], session: null, sessionUserId: null, ready: false, failures: {},
    branch: 'CSE', data: branchData('CSE'), stash: Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState>,
  });
  await st().init();
}
const as = (id: string) => st().switchUser(id);

describe('first run', () => {
  beforeEach(fresh);
  it('creates sample documents and keeps the published file counts', () => {
    expect(st().documents.length).toBeGreaterThan(100);
    expect(counts()).toEqual([5, 8, 8, 16, 1]);
  });
  it('can rebuild the bytes of a sample document', async () => {
    const d = st().documents[0];
    const title = file(d.fileId, d.branch === 'College' ? 'CSE' : d.branch).title;
    const blob = await loadBlob(d, d.versions[0], title);
    expect(blob?.type).toBe('application/pdf');
    expect(blob!.size).toBe(d.versions[0].size);
    // the rebuilt bytes hash to what the record says
    const { sha256Hex } = await import('./crypto');
    expect(await sha256Hex(new Uint8Array(await blob!.arrayBuffer()))).toBe(d.versions[0].sha256);
  });
});

describe('the hand-off: Library uploads, IQAC verifies', () => {
  beforeEach(fresh);

  it('turns a reviewed file into uploaded, then reviewed again, across every branch', async () => {
    expect(file('I.8').status).toBe('reviewed');
    as('u-library');
    const before = file('I.8').evidence;
    const r = await st().uploadDocuments({ fileId: 'I.8', branch: 'CSE', years: [1], files: [pdf('library-annual-report.pdf')] });
    expect(r.ok).toBe(true);
    expect(file('I.8')).toMatchObject({ status: 'uploaded', evidence: before + 1 });
    expect(file('I.8').uploads).toContain('library-annual-report.pdf');
    expect(file('I.8', 'IT').status).toBe('uploaded'); // institute files are shared by the whole college

    // the Library cannot verify its own upload
    expect(st().verifyFile('I.8', 'CSE').ok).toBe(false);
    as('u-iqac');
    expect(st().verifyFile('I.8', 'CSE')).toEqual({ ok: true });
    expect(file('I.8').status).toBe('reviewed');
    expect(file('I.8', 'IT').status).toBe('reviewed');
    expect(st().verifyFile('I.8', 'CSE').ok).toBe(false); // nothing left to verify

    const acts = st().audit.map((e) => e.action);
    expect(acts).toEqual(expect.arrayContaining(['doc.upload', 'doc.verify', 'auth.switch_user']));
    const up = st().audit.filter((e) => e.action === 'doc.upload').pop()!;
    expect(up.actorId).toBe('u-library');
    expect(up.detail).toContain('library-annual-report.pdf');
  });

  it('starts a not-started file and moves it through in progress to uploaded', async () => {
    as('u-iqac');
    const nf = st().data.files.find((f) => f.status === 'not_started' && f.scope === 'Program')!;
    expect(nf.evidence).toBe(0);
    await st().uploadDocuments({ fileId: nf.id, branch: 'CSE', years: [1, 2], files: [pdf('a.pdf')] });
    expect(file(nf.id).status).toBe('in_progress');
    expect(file(nf.id).coverage).toEqual([true, true, false]);
    await st().uploadDocuments({ fileId: nf.id, branch: 'CSE', years: [3], files: [pdf('b.pdf')] });
    expect(file(nf.id).status).toBe('uploaded');
  });
});

describe('who may upload where', () => {
  beforeEach(fresh);
  const up = (fileId: string, branch: BranchId = 'CSE') => st().uploadDocuments({ fileId, branch, years: [1], files: [pdf(`${fileId}-${Math.random()}.pdf`)] });

  it('keeps each office to its own files', async () => {
    as('u-library');
    expect((await up('I.7')).ok).toBe(false);
    expect((await up('P.14')).ok).toBe(false);
    expect((await up('I.8')).ok).toBe(true);
    as('u-registrar');
    expect((await up('P.17', 'IT')).ok).toBe(true);
  });
  it('keeps a HoD to program files of the own department', async () => {
    as('u-hod.cse');
    expect((await up('P.1')).ok).toBe(true);
    expect((await up('P.1', 'IT')).ok).toBe(false);
    expect((await up('I.8')).ok).toBe(false);
  });
  it('lets a professor upload only to Faculty-owned files', async () => {
    as('u-f014');
    expect((await up('P.14')).ok).toBe(true);
    expect((await up('P.1')).ok).toBe(false);
  });
  it('stops the Director, Dean and consultant, and a signed-out visitor', async () => {
    for (const id of ['u-director', 'u-dean', 'u-consultant']) { as(id); expect((await up('P.1')).ok, id).toBe(false); }
    st().signOut();
    const r = await up('P.1');
    expect(r).toEqual({ ok: false, message: 'Sign in to upload.' });
  });
});

describe('upload checks', () => {
  beforeEach(async () => { await fresh(); as('u-iqac'); });

  it('rejects a duplicate, a bad type, an empty file and an oversized file, and explains each', async () => {
    const a = await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [1], files: [pdf('one.pdf', 'same content')] });
    expect(a.ok).toBe(true);
    const dup = await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [2], files: [pdf('two.pdf', 'same content')] });
    expect(dup).toMatchObject({ ok: false });
    if (!dup.ok) expect(dup.message).toMatch(/already attached/);
    const exe = await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [1], files: [new File(['x'], 'run.exe')] });
    expect(exe.ok).toBe(false);
    const empty = await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [1], files: [new File([], 'empty.pdf')] });
    expect(empty.ok).toBe(false);
    const big = await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [1], files: [new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'big.pdf')] });
    expect(big.ok).toBe(false);
    if (!big.ok) expect(big.message).toMatch(/limit/);
  });
  it('uploads the good files and reports the skipped ones', async () => {
    const r = await st().uploadDocuments({ fileId: 'P.2', branch: 'CSE', years: [1], files: [pdf('good.pdf'), new File(['x'], 'bad.exe')] });
    expect(r.ok).toBe(true);
    if (r.ok) { expect(r.added).toHaveLength(1); expect(r.skipped).toHaveLength(1); }
  });
  it('needs at least one year and one file', async () => {
    expect((await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [], files: [pdf('a.pdf')] })).ok).toBe(false);
    expect((await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [1], files: [] })).ok).toBe(false);
    expect((await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [7], files: [pdf('a.pdf')] })).ok).toBe(false);
  });
  it('keeps personal-data uploads out of the visit pack by default', async () => {
    const r = await st().uploadDocuments({ fileId: 'P.2', branch: 'CSE', years: [1], files: [pdf('marks.pdf')], containsPersonalData: true });
    if (r.ok) expect(r.added[0]).toMatchObject({ containsPersonalData: true, visitVisible: false });
    else throw new Error('upload failed');
  });
});

describe('versions, recycle bin and outdated', () => {
  beforeEach(async () => { await fresh(); as('u-iqac'); });
  // The department head uploads; the IQAC Coordinator (who may not review their own uploads) verifies.
  const first = async () => {
    as('u-hod.cse');
    const r = await st().uploadDocuments({ fileId: 'P.2', branch: 'CSE', years: [1, 2, 3], files: [pdf('policy.pdf', 'v1')] });
    as('u-iqac');
    if (!r.ok) throw new Error(r.message);
    return r.added[0];
  };
  const doc = (id: string) => st().documents.find((d) => d.id === id)!;

  it('keeps old versions and sends a verified document back for review', async () => {
    const d = await first();
    st().verifyFile('P.2', 'CSE');
    expect(doc(d.id).state).toBe('verified');
    expect((await st().addVersion(d.id, pdf('policy-v2.pdf', 'v2'), 'Updated after BoS meeting')).ok).toBe(true);
    expect(doc(d.id).versions.map((v) => v.n)).toEqual([1, 2]);
    expect(doc(d.id).versions[1].note).toBe('Updated after BoS meeting');
    expect(doc(d.id).state).toBe('submitted');
    expect(file('P.2').uploads).toContain('policy-v2.pdf');
    expect(file('P.2').uploads).not.toContain('policy.pdf');
    expect((await st().addVersion(d.id, pdf('same.pdf', 'v2'))).ok).toBe(false); // identical to version 2
  });
  it('deletes to a recycle bin and restores', async () => {
    const d = await first();
    const n = file('P.2').evidence;
    expect(st().deleteDocument(d.id)).toEqual({ ok: true });
    expect(file('P.2').evidence).toBe(n - 1);
    expect((await st().addVersion(d.id, pdf('x.pdf', 'other'))).ok).toBe(false);
    expect(st().restoreDocument(d.id)).toEqual({ ok: true });
    expect(file('P.2').evidence).toBe(n);
  });
  it('lets only IQAC delete a verified document', async () => {
    const d = await first();
    st().verifyFile('P.2', 'CSE');
    as('u-hod.cse');
    const r = st().deleteDocument(d.id);
    expect(r.ok).toBe(false);
    as('u-iqac');
    expect(st().deleteDocument(d.id).ok).toBe(true);
  });
  it('flags a document outdated, which makes the file stale until a new version arrives', async () => {
    const d = await first();
    st().verifyFile('P.2', 'CSE');
    as('u-library');
    expect(st().setOutdated(d.id, true).ok).toBe(false);
    as('u-hod.cse');
    expect(st().setOutdated(d.id, true).ok).toBe(true);
    expect(file('P.2').status).toBe('stale');
    as('u-iqac');
    await st().addVersion(d.id, pdf('fresh.pdf', 'fresh'));
    expect(doc(d.id).outdated).toBeUndefined();
    expect(file('P.2').status).toBe('uploaded');
  });
});

describe('reset', () => {
  it('restores the sample documents and the published counts', async () => {
    await fresh();
    as('u-iqac');
    await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [1], files: [pdf('x.pdf')] });
    await st().resetDemo();
    expect(st().documents.some((d) => d.versions.some((v) => !v.seeded))).toBe(false);
    expect(counts()).toEqual([5, 8, 8, 16, 1]);
    expect(st().session).toBeNull();
  }, 30_000);
});
