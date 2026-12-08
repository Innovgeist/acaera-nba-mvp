import { describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { emailOf, seedList } from '../data/users';
import { can } from './access';
import { addDays, daysUntil, eligibleAssignees, isoDate, ownerUserId, reviewerIds, seedActivity } from './activity';
import { ACTION_PERMISSION, availableActions, awaitsReview, nextState } from './docflow';
import { fileTarget, seedAll, syncFiles } from './docs';
import type { BranchId, User } from '../types';

const users: User[] = seedList().map((s) => ({
  id: `u-${s.local}`, email: emailOf(s.local), displayName: s.displayName, role: s.role, branch: s.branch, person: s.person, status: 'active', createdBy: 'system', createdAt: '2026-01-01T00:00:00.000Z',
}));
const NOW = new Date(2026, 11, 8, 12); // 8 Dec 2026, local
const sets = () => BRANCHES.map((b) => ({ id: b.id, data: branchData(b.id) }));
const make = () => {
  const s = sets();
  const docs = seedAll(s);
  return { s, docs, act: seedActivity({ docs, users, files: s.map((x) => ({ id: x.id, files: x.data.files })), now: NOW }) };
};
const actor = (u: User) => ({ role: u.role, userId: u.id, branch: u.branch, person: u.person });

describe('workflow state machine', () => {
  it('moves through the review steps', () => {
    expect(nextState('submitted', 'start_review')).toBe('in_review');
    expect(nextState('in_review', 'approve')).toBe('approved');
    expect(nextState('approved', 'verify')).toBe('verified');
    expect(nextState('submitted', 'request_changes')).toBe('changes_requested');
    expect(nextState('changes_requested', 'resubmit')).toBe('submitted');
    expect(nextState('draft', 'submit')).toBe('submitted');
  });
  it('refuses moves that make no sense', () => {
    expect(nextState('verified', 'approve')).toBeNull();
    expect(nextState('changes_requested', 'approve')).toBeNull();
    expect(nextState('changes_requested', 'verify')).toBeNull();
    expect(nextState('draft', 'verify')).toBeNull();
    expect(availableActions('verified')).toEqual([]);
    expect(availableActions('changes_requested')).toEqual(['resubmit']);
  });
  it('asks the permission table who may take each step', () => {
    expect(ACTION_PERMISSION.verify).toBe('doc.verify');
    expect(ACTION_PERMISSION.approve).toBe('doc.review');
    expect(ACTION_PERMISSION.resubmit).toBe('doc.submit');
  });
  it('knows which states wait on a reviewer', () => {
    expect(['submitted', 'in_review', 'approved'].every((s) => awaitsReview(s as 'submitted'))).toBe(true);
    expect(awaitsReview('changes_requested')).toBe(false);
    expect(awaitsReview('verified')).toBe(false);
  });
});

describe('dates', () => {
  it('counts calendar days to a due date', () => {
    expect(daysUntil('2026-12-08', NOW)).toBe(0);
    expect(daysUntil('2026-12-10', NOW)).toBe(2);
    expect(daysUntil('2026-12-05', NOW)).toBe(-3);
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(isoDate(NOW)).toBe('2026-12-08');
  });
});

describe('who owns and who reviews', () => {
  const f = (id: string, b: BranchId = 'CSE') => branchData(b).files.find((x) => x.id === id)!;
  it('maps owner labels to the demo accounts', () => {
    expect(ownerUserId(f('I.8'), 'CSE')).toBe('u-library');
    expect(ownerUserId(f('I.7'), 'CSE')).toBe('u-accounts');
    expect(ownerUserId(f('P.17'), 'IT')).toBe('u-registrar');
    expect(ownerUserId(f('I.2'), 'CSE')).toBe('u-iqac');
    expect(ownerUserId(f('P.1', 'ECE'), 'ECE')).toBe('u-hod.ece');
    expect(ownerUserId(f('P.14', 'IT'), 'IT')).toBe('u-f114');
    expect(ownerUserId(f('P.25'), 'CSE')).toBe('u-hod.cse');
  });
  it('picks the department head and IQAC as reviewers, never the uploader', () => {
    expect(reviewerIds(users, f('P.5'), 'CSE').sort()).toEqual(['u-hod.cse', 'u-iqac']);
    expect(reviewerIds(users, f('I.4'), 'CSE')).toEqual(['u-iqac']);
    expect(reviewerIds(users, f('P.5'), 'CSE', 'u-iqac')).toEqual(['u-hod.cse']);
  });
  it('lists only people allowed to upload as possible assignees', () => {
    expect(eligibleAssignees(users, f('I.8'), 'CSE').map((u) => u.id).sort()).toEqual(['u-iqac', 'u-library']);
    expect(eligibleAssignees(users, f('P.14'), 'CSE').map((u) => u.id)).toEqual(expect.arrayContaining(['u-iqac', 'u-hod.cse', 'u-f014', 'u-f021']));
    expect(eligibleAssignees(users, f('P.14'), 'CSE').map((u) => u.id)).not.toContain('u-hod.it');
    // professors of other departments are not eligible for this department's course file
    expect(eligibleAssignees(users, f('P.14'), 'CSE').map((u) => u.id).filter((id) => /^u-f/.test(id)).sort()).toEqual(['u-f014', 'u-f021']);
  });
});

describe('seeded activity', () => {
  const { s, docs, act } = make();

  it('does not change any file status, years covered or count', () => {
    for (const b of s) {
      const fresh = branchData(b.id);
      const before = fresh.files.map((f) => [f.id, f.status, f.coverage, f.evidence, f.updated]);
      syncFiles(fresh.files, act.docs, b.id);
      expect(fresh.files.map((f) => [f.id, f.status, f.coverage, f.evidence, f.updated])).toEqual(before);
    }
  });
  it('leaves the same number of documents and only changes generated ones', () => {
    expect(act.docs).toHaveLength(docs.length);
    const orig = new Map(docs.map((d) => [d.id, d]));
    for (const d of act.docs) expect(orig.get(d.id)!.fileId).toBe(d.fileId);
  });
  it('puts documents at different points of review in several departments', () => {
    const states = (b: string) => new Set(act.docs.filter((d) => d.branch === b).map((d) => d.state));
    expect(states('CSE')).toEqual(new Set(['verified', 'submitted', 'in_review', 'approved', 'changes_requested']));
    for (const b of ['IT', 'ECE', 'MECH']) expect(states(b).has('in_review') && states(b).has('changes_requested'), b).toBe(true);
    expect(states('College').has('in_review') && states('College').has('changes_requested')).toBe(true);
  });
  it('gives generated documents a real owner and keeps everything referenced valid', () => {
    const ids = new Set(users.map((u) => u.id));
    expect(act.docs.every((d) => ids.has(d.createdBy))).toBe(true);
    const docIds = new Set(act.docs.map((d) => d.id));
    act.comments.forEach((c) => { expect(docIds.has(c.docId)).toBe(true); expect(ids.has(c.authorId)).toBe(true); expect(c.body.length).toBeGreaterThan(5); });
    act.notifications.forEach((n) => { expect(ids.has(n.toUserId)).toBe(true); expect(n.path).toMatch(/^\/evidence\?s=S11\.2&f=[IP]\.\d+$/); });
    act.audit.forEach((e) => expect(ids.has(e.actorId)).toBe(true));
    for (const arr of [act.comments, act.requests, act.notifications, act.audit]) expect(new Set(arr.map((x) => x.id)).size).toBe(arr.length);
  });
  it('seeds requests with a mix of overdue, due soon and on-track dates, plus completed ones', () => {
    const open = act.requests.filter((r) => r.status === 'open');
    const d = open.map((r) => daysUntil(r.due, NOW));
    expect(open.length).toBeGreaterThanOrEqual(8);
    expect(d.some((x) => x < 0) && d.some((x) => x >= 0 && x <= 7) && d.some((x) => x > 7)).toBe(true);
    expect(act.requests.filter((r) => r.status === 'fulfilled').length).toBeGreaterThanOrEqual(2);
    act.requests.filter((r) => r.status === 'fulfilled').forEach((r) => expect(r.fulfilledAt && r.fulfilledBy).toBeTruthy());
  });
  it('only asks people who may upload to that file, never the person asking', () => {
    const byId = new Map(users.map((u) => [u.id, u]));
    for (const r of act.requests) {
      const b: BranchId = r.branch === 'College' ? 'CSE' : r.branch;
      const f = s.find((x) => x.id === b)!.data.files.find((x) => x.id === r.fileId)!;
      const assignee = byId.get(r.assigneeId)!;
      expect(can(actor(assignee), 'doc.upload', fileTarget(f, b, actor(assignee))), `${r.fileId} -> ${r.assigneeId}`).toBe(true);
      expect(r.assigneeId).not.toBe(r.createdBy);
      expect(can(actor(byId.get(r.createdBy)!), 'doc.assign', { branch: r.branch }), `${r.createdBy} may assign`).toBe(true);
    }
  });
  it('requests only files that really lack documents', () => {
    for (const r of act.requests.filter((x) => x.status === 'open')) {
      const live = act.docs.filter((d) => d.fileId === r.fileId && d.branch === r.branch && !d.deleted);
      const covered = new Set(live.flatMap((d) => d.years));
      expect(r.years.every((y) => !covered.has(y)), `${r.fileId} ${r.years}`).toBe(true);
    }
  });
  it('gives the IQAC Coordinator, a HoD and an office something unread', () => {
    for (const id of ['u-iqac', 'u-hod.cse', 'u-library', 'u-registrar']) {
      const mine = act.notifications.filter((n) => n.toUserId === id);
      expect(mine.length, id).toBeGreaterThan(0);
    }
    expect(act.notifications.some((n) => n.toUserId === 'u-iqac' && !n.readAt)).toBe(true);
    expect(act.notifications.some((n) => n.readAt)).toBe(true);
  });
  it('writes an audit trail in time order', () => {
    expect(act.audit.length).toBeGreaterThan(25);
    const times = act.audit.map((e) => e.at);
    expect([...times].sort()).toEqual(times);
    expect(new Set(act.audit.map((e) => e.action))).toEqual(expect.objectContaining(new Set(['doc.upload', 'auth.login', 'request.create'])));
  });
  it('is the same every time for the same moment', () => {
    expect(JSON.stringify(make().act)).toBe(JSON.stringify(act));
  });
});
