import { beforeAll, describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { seedExtras, seedUsers } from '../data/users';
import { useStore } from '../store';
import { ROLES, canOpen } from './modules';
import { blobGet } from './persist';
import { NO_AUDIT_FILTER, auditCsv, auditVisibleTo, auditWords, filterAudit, parseSnapshot, snapshotName } from './snapshot';
import type { AuditEvent, BranchId, DataState, User } from '../types';

const st = () => useStore.getState();
const pdf = (name: string) => new File([new TextEncoder().encode(`%PDF-1.4 ${name}`)], name, { type: 'application/pdf' });
const ev = (id: string, at: string, actorId: string, action: string, target: string, detail?: string): AuditEvent => ({ id, at, actorId, actorLabel: actorId, action, target, detail });

let base: User[];
beforeAll(async () => { base = [...(await seedUsers()), ...(await seedExtras()).users]; }, 60_000);

describe('the demo ships with every account state to show', () => {
  it('has two waiting invitations with codes and one suspended account', async () => {
    const ex = await seedExtras(new Date(2026, 11, 8, 12));
    expect(ex.users.filter((u) => u.status === 'invited').every((u) => !!u.inviteCode && !u.pw)).toBe(true);
    expect(ex.users.filter((u) => u.status === 'invited')).toHaveLength(2);
    expect(ex.users.filter((u) => u.status === 'suspended')).toHaveLength(1);
    expect(ex.audit).toHaveLength(3);
    expect(ex.audit.every((e) => e.actorId === 'u-iqac')).toBe(true);
  });
  it('cannot be signed in as, and the demo ids stay unique', () => {
    expect(new Set(base.map((u) => u.id)).size).toBe(base.length);
    expect(new Set(base.map((u) => u.email)).size).toBe(base.length);
  });
});

describe('professor IDs', () => {
  it('must look like F-014 and belong to one account', async () => {
    const { personProblem } = await import('../store');
    expect(personProblem(base, 'F-040')).toBeNull();
    expect(personProblem(base, 'Dr Sharma')).toMatch(/not a name/);
    expect(personProblem(base, 'F-14')).not.toBeNull();
    expect(personProblem(base, '')).not.toBeNull();
    expect(personProblem(base, 'F-014')).toMatch(/already/);
    expect(personProblem(base, 'F-014', 'u-f014')).toBeNull(); // keeping their own ID
  });
});

describe('admin route', () => {
  it('is open to the roles that may see users or the audit trail, and to nobody else', () => {
    const open = ROLES.filter((r) => canOpen(r.id, '/admin')).map((r) => r.id).sort();
    expect(open).toEqual(['consultant', 'dean', 'director', 'hod', 'iqac']);
  });
});

describe('audit helpers', () => {
  const events = [
    ev('1', '2026-12-01T10:00:00.000Z', 'u-iqac', 'user.invite', 'a@x.example', 'role faculty'),
    ev('2', '2026-12-02T10:00:00.000Z', 'u-f014', 'doc.upload', 'CSE/P.5', 'file, "quoted"'),
    ev('3', '2026-12-03T10:00:00.000Z', 'u-f114', 'doc.upload', 'IT/P.5'),
    ev('4', '2026-12-04T10:00:00.000Z', 'system', 'demo.seed', 'directory'),
  ];
  it('filters by kind, person, text and date, newest first', () => {
    expect(filterAudit(events, NO_AUDIT_FILTER).map((e) => e.id)).toEqual(['4', '3', '2', '1']);
    expect(filterAudit(events, { ...NO_AUDIT_FILTER, group: 'doc' }).map((e) => e.id)).toEqual(['3', '2']);
    expect(filterAudit(events, { ...NO_AUDIT_FILTER, actorId: 'u-iqac' }).map((e) => e.id)).toEqual(['1']);
    expect(filterAudit(events, { ...NO_AUDIT_FILTER, text: 'uploaded a document' })).toHaveLength(2);
    expect(filterAudit(events, { ...NO_AUDIT_FILTER, from: '2026-12-02', to: '2026-12-03' }).map((e) => e.id)).toEqual(['3', '2']);
  });
  it('writes a CSV that survives commas and quotes', () => {
    const csv = auditCsv(events);
    expect(csv.split('\n')).toHaveLength(5);
    expect(csv).toContain('"file, ""quoted"""');
    expect(csv.split('\n')[0]).toBe('When,Who,What,Code,Target,Detail');
  });
  it('shows a head of department only their own department', () => {
    expect(auditVisibleTo(events, base, 'college')).toHaveLength(4);
    const cse = auditVisibleTo(events, base, 'branch', 'CSE').map((e) => e.id);
    expect(cse).toEqual(['2']); // f014 is CSE; f114 is IT; the system and IQAC events are not theirs
    expect(auditVisibleTo(events, base, undefined)).toEqual([]);
    expect(auditVisibleTo(events, base, 'branch')).toEqual([]);
  });
  it('has plain words, and keeps the raw code when it has none', () => {
    expect(auditWords('doc.verify')).toBe('Verified a document');
    expect(auditWords('weird.thing')).toBe('weird.thing');
  });
});

describe('snapshot validation', () => {
  const good = () => ({ app: 'acaera-nba-demo', version: 1, exportedAt: '2026-12-08T00:00:00.000Z', blobs: [], state: { users: base, audit: [], documents: [], comments: [], requests: [], notifications: [], tier: 'II', cayStart: 2025 } });
  it('accepts a good export', () => { expect(parseSnapshot(JSON.stringify(good())).ok).toBe(true); });
  it('refuses things that are not an export', () => {
    expect(parseSnapshot('not json').ok).toBe(false);
    expect(parseSnapshot('{}').ok).toBe(false);
    expect(parseSnapshot(JSON.stringify({ ...good(), version: 9 })).ok).toBe(false);
    const g = good(); (g.state as { users: unknown }).users = 'nope';
    expect(parseSnapshot(JSON.stringify(g)).ok).toBe(false);
  });
  it('refuses an export nobody could sign in to or that has duplicates', () => {
    const noAdmin = good(); noAdmin.state.users = base.filter((u) => u.role !== 'iqac');
    expect(parseSnapshot(JSON.stringify(noAdmin))).toMatchObject({ ok: false });
    const dup = good(); dup.state.users = [...base, base[0]];
    expect(parseSnapshot(JSON.stringify(dup))).toMatchObject({ ok: false });
    const badRole = good(); badRole.state.users = base.map((u, i) => (i === 0 ? { ...u, role: 'wizard' as never } : u));
    expect(parseSnapshot(JSON.stringify(badRole))).toMatchObject({ ok: false });
  });
  it('names the file by date', () => { expect(snapshotName(new Date(2026, 11, 8, 10))).toBe('acaera-demo-2026-12-08.json'); });
});

describe('export, import and reset in the store', () => {
  const fresh = async () => {
    await st().resetDemo();
    useStore.setState({ ready: true, branch: 'CSE', data: branchData('CSE'), stash: Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState> });
  };

  it('starts the reset demo with the extra accounts and a time-ordered audit trail', async () => {
    await fresh();
    expect(st().users.filter((u) => u.status === 'invited')).toHaveLength(2);
    expect(st().users.filter((u) => u.status === 'suspended')).toHaveLength(1);
    const times = st().audit.map((e) => e.at);
    expect(times).toEqual([...times].sort());
    expect(st().audit.some((e) => e.action === 'user.suspend')).toBe(true);
  }, 60_000);

  it('only lets the IQAC Coordinator export, import or reset-by-import', async () => {
    await fresh();
    st().switchUser('u-hod.cse');
    expect(await st().exportDemo()).toMatchObject({ ok: false });
    expect(await st().importDemo('{}')).toMatchObject({ ok: false });
  }, 60_000);

  it('round-trips uploads, comments and accounts, and signs everyone out', async () => {
    await fresh();
    st().switchUser('u-iqac');
    const up = await st().uploadDocuments({ fileId: 'P.1', branch: 'CSE', years: [1], files: [pdf('roundtrip.pdf')] });
    expect(up.ok).toBe(true);
    st().inviteUser({ email: 'new.person@demo.acaera.in', displayName: 'New person', role: 'tnp' });
    const out = await st().exportDemo();
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.files).toBe(1);
    const sent = JSON.parse(out.text);
    expect(sent.blobs[0].b64.length).toBeGreaterThan(10);

    await st().resetDemo(); // wipes the upload
    expect(st().users.some((u) => u.email === 'new.person@demo.acaera.in')).toBe(false);
    st().switchUser('u-iqac');
    const back = await st().importDemo(out.text);
    expect(back.ok).toBe(true);
    expect(st().session).toBeNull();
    expect(st().users.some((u) => u.email === 'new.person@demo.acaera.in' && u.status === 'invited')).toBe(true);
    const doc = st().documents.find((d) => d.versions.some((v) => v.filename === 'roundtrip.pdf'))!;
    expect(doc).toBeDefined();
    const stored = await blobGet(doc.versions[doc.versions.length - 1].id);
    expect(new TextDecoder().decode(new Uint8Array(await stored!.arrayBuffer()))).toContain('roundtrip.pdf');
    expect(st().audit.some((e) => e.action === 'demo.import')).toBe(true);
    // evidence status is rebuilt from the imported documents
    expect(st().data.files.find((f) => f.id === 'P.1')!.status).not.toBe('not_started');
  }, 60_000);

  it('leaves the data alone when an import is refused', async () => {
    await fresh();
    st().switchUser('u-iqac');
    const n = st().documents.length;
    expect(await st().importDemo('{"app":"other"}')).toMatchObject({ ok: false });
    expect(st().documents).toHaveLength(n);
    expect(st().session).not.toBeNull();
  }, 60_000);
});

describe('review rules and department rules', () => {
  const fresh = async () => {
    await st().resetDemo();
    useStore.setState({ ready: true, branch: 'CSE', data: branchData('CSE'), stash: Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState> });
  };

  it('stops anyone, the IQAC Coordinator included, from reviewing their own upload', async () => {
    await fresh();
    st().switchUser('u-iqac');
    const fid = st().data.files.find((f) => f.status === 'not_started' && f.scope === 'Program')!.id; // nobody else has uploaded to it
    const up = await st().uploadDocuments({ fileId: fid, branch: 'CSE', years: [1], files: [pdf('own-policy.pdf')] });
    expect(up.ok).toBe(true);
    const id = (up as { added: { id: string }[] }).added[0].id;
    expect(st().verifyFile(fid, 'CSE')).toMatchObject({ ok: false, message: expect.stringMatching(/someone else/) });
    expect(st().reviewDocument(id, 'approve')).toMatchObject({ ok: false, message: expect.stringMatching(/someone else/) });
    expect(st().documents.find((d) => d.id === id)!.state).toBe('submitted');
    st().switchUser('u-hod.cse'); // a different person can
    expect(st().reviewDocument(id, 'approve')).toEqual({ ok: true });
  }, 60_000);

  it('allows one Head of Department per department until the first is suspended', async () => {
    await fresh();
    st().switchUser('u-iqac');
    const second = st().inviteUser({ email: 'deputy@demo.acaera.in', displayName: 'Head of Department, CSE (deputy)', role: 'hod', branch: 'CSE' });
    expect(second).toMatchObject({ ok: false, message: expect.stringMatching(/already has a Head of Department/) });
    expect(st().setUserStatus('u-hod.cse', 'suspended').ok).toBe(true);
    const ok = st().inviteUser({ email: 'deputy@demo.acaera.in', displayName: 'Head of Department, CSE (acting)', role: 'hod', branch: 'CSE' });
    expect(ok.ok).toBe(true);
    expect(st().setUserStatus('u-hod.cse', 'active')).toMatchObject({ ok: false }); // cannot bring the old one back beside the new one
    expect(st().inviteUser({ email: 'hod2@demo.acaera.in', displayName: 'Head of Department, IT', role: 'hod', branch: 'IT' })).toMatchObject({ ok: false }); // IT has its own
  }, 60_000);

  it('gives courses to a professor, keeps them through a data reset, and clears them on a demo reset', async () => {
    await fresh();
    st().switchUser('u-iqac');
    const inv = st().inviteUser({ email: 'new.prof2@demo.acaera.in', displayName: 'Professor F-088', role: 'faculty', branch: 'CSE', person: 'F-088' });
    expect(inv.ok).toBe(true);
    const code = st().data.courses[0].code;
    expect(st().assignCourse('CSE', code, 'F-088')).toEqual({ ok: true });
    expect(st().data.courses.find((c) => c.code === code)!.faculty).toBe('Faculty F-088');
    expect(st().assignCourse('CSE', code, 'F-999').ok).toBe(false); // not a professor with an account here
    expect(st().assignCourse('CSE', 'NOPE', 'F-088').ok).toBe(false);
    st().resetData();
    expect(st().data.courses.find((c) => c.code === code)!.faculty).toBe('Faculty F-088');
    expect(st().assignCourse('CSE', code, null)).toEqual({ ok: true }); // hand it back
    expect(st().data.courses.find((c) => c.code === code)!.faculty).toBe(branchData('CSE').courses.find((c) => c.code === code)!.faculty);
    st().switchUser('u-f014');
    expect(st().assignCourse('CSE', code, 'F-088').ok).toBe(false); // only IQAC
    await st().resetDemo();
    expect(st().courseOwners).toEqual({});
  }, 60_000);

  it('treats Director, Dean and the Consultant as read-only roles', async () => {
    const { isReadOnlyRole } = await import('./access');
    for (const r of ['director', 'dean', 'consultant'] as const) expect(isReadOnlyRole(r)).toBe(true);
    for (const r of ['iqac', 'hod', 'faculty', 'library', 'registrar'] as const) expect(isReadOnlyRole(r)).toBe(false);
  });

  it('seeds a recent sign-in for every active account, never in the future', async () => {
    const users = await seedUsers();
    const now = Date.now();
    expect(users.every((u) => !!u.lastSignIn && Date.parse(u.lastSignIn) < now && now - Date.parse(u.lastSignIn) < 8 * 86_400_000)).toBe(true);
  }, 60_000);
});

describe('plain names in the pending lists', () => {
  it('names each holder once: the Head of Department and professors by role and ID', async () => {
    await st().resetDemo();
    const { tasksFor } = await import('./tasks');
    const { deriveModel } = await import('./model');
    const s = st();
    const tasks = BRANCHES.flatMap((b, i) => { const d = b.id === s.branch ? s.data : s.stash[b.id]; return tasksFor(b.id, d, deriveModel(d, s.tier), i === 0, s.requests, s.users); });
    const holders = new Set(tasks.map((t) => t.holder));
    expect([...holders].filter((h) => /^Head of Department,/.test(h))).toEqual([]);
    expect([...holders].filter((h) => /^Faculty F-/.test(h))).toEqual([]);
    expect(holders.has('Head of Department')).toBe(true);
    expect([...holders].some((h) => /^Professor F-\d{3}$/.test(h))).toBe(true);
  }, 60_000);
});

describe('sample history never lies in the future', () => {
  it('keeps every seeded event before now, even just after midnight', async () => {
    const { seedActivity } = await import('./activity');
    await st().resetDemo();
    const s = st();
    const files = BRANCHES.map((b) => ({ id: b.id, files: (b.id === s.branch ? s.data : s.stash[b.id]).files }));
    const now = new Date(Date.UTC(2026, 11, 9, 0, 30)); // 06:00 in India
    const act = seedActivity({ docs: s.documents, users: s.users, files, now });
    const late = [...act.audit.map((e) => e.at), ...act.comments.map((c) => c.at), ...act.notifications.map((n) => n.at)].filter((t) => Date.parse(t) > now.getTime());
    expect(late).toEqual([]);
  }, 60_000);
});

describe('a Head of Department manages their own department', () => {
  const fresh = async () => {
    await st().resetDemo();
    useStore.setState({ ready: true, branch: 'CSE', data: branchData('CSE'), stash: Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState> });
  };

  it('invites a professor to their own department only, as a professor only', async () => {
    await fresh();
    st().switchUser('u-hod.cse');
    expect(st().inviteUser({ email: 'f090@demo.acaera.in', displayName: 'Professor F-090', role: 'faculty', branch: 'CSE', person: 'F-090' }).ok).toBe(true);
    expect(st().inviteUser({ email: 'f091@demo.acaera.in', displayName: 'Professor F-091', role: 'faculty', branch: 'IT', person: 'F-091' }).ok).toBe(false); // another department
    expect(st().inviteUser({ email: 'x@demo.acaera.in', displayName: 'Library', role: 'library' }).ok).toBe(false); // not a professor
    expect(st().inviteUser({ email: 'h@demo.acaera.in', displayName: 'HoD', role: 'hod', branch: 'CSE' }).ok).toBe(false);
  }, 60_000);

  it('allocates courses and suspends professors in their department, but not elsewhere and not roles', async () => {
    await fresh();
    st().switchUser('u-hod.cse');
    const code = st().data.courses[0].code;
    expect(st().assignCourse('CSE', code, 'F-021')).toEqual({ ok: true });
    expect(st().data.courses.find((c) => c.code === code)!.faculty).toBe('Faculty F-021');
    expect(st().assignCourse('IT', st().stash.IT.courses[0].code, 'F-114').ok).toBe(false);
    expect(st().setUserStatus('u-f021', 'suspended').ok).toBe(true);
    const itProf = st().users.find((u) => u.role === 'faculty' && u.branch === 'IT')!;
    expect(st().setUserStatus(itProf.id, 'suspended').ok).toBe(false);
    expect(st().setUserStatus('u-hod.it', 'suspended').ok).toBe(false);
    expect(st().changeUserRole('u-f014', { role: 'registrar' }).ok).toBe(false);
    expect(st().exportDemo()).resolves.toMatchObject({ ok: false });
  }, 60_000);

  it('gives the HoD the department Users view and nobody else below IQAC', async () => {
    const { can } = await import('./access');
    const hod = { role: 'hod' as const, branch: 'CSE' as BranchId };
    expect(can(hod, 'dept.manage', { branch: 'CSE' })).toBe(true);
    expect(can(hod, 'dept.manage', { branch: 'IT' })).toBe(false);
    for (const r of ['faculty', 'director', 'dean', 'library', 'consultant'] as const) expect(can({ role: r }, 'dept.manage')).toBe(false);
    expect(can({ role: 'iqac' }, 'dept.manage', { branch: 'IT' })).toBe(true);
  });
});
