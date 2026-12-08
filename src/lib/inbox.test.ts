import { describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { emailOf, seedList } from '../data/users';
import { seedActivity } from './activity';
import { reviewerRole } from './docflow';
import { seedAll } from './docs';
import { ago, buildInbox } from './inbox';
import type { BranchId, EvidenceFile, User } from '../types';

const users: User[] = seedList().map((s) => ({
  id: `u-${s.local}`, email: emailOf(s.local), displayName: s.displayName, role: s.role, branch: s.branch, person: s.person, status: 'active', createdBy: 'system', createdAt: '2026-01-01T00:00:00.000Z',
}));
const sets = BRANCHES.map((b) => ({ id: b.id, data: branchData(b.id) }));
const act = seedActivity({ docs: seedAll(sets), users, files: sets.map((x) => ({ id: x.id, files: x.data.files })), now: new Date(2026, 11, 8, 12) });
const filesBy = Object.fromEntries(sets.map((b) => [b.id, b.data.files])) as Record<BranchId, EvidenceFile[]>;
const inboxOf = (id: string) => {
  const u = users.find((x) => x.id === id)!;
  return buildInbox({ role: u.role, userId: u.id, branch: u.branch, person: u.person }, act.docs, act.requests, filesBy);
};

describe('whose turn it is', () => {
  it('sends program documents to the department head first, then IQAC, and institute documents straight to IQAC', () => {
    expect(reviewerRole('submitted', 'Program')).toBe('hod');
    expect(reviewerRole('in_review', 'Program')).toBe('hod');
    expect(reviewerRole('approved', 'Program')).toBe('iqac');
    expect(reviewerRole('submitted', 'Institute')).toBe('iqac');
    expect(reviewerRole('approved', 'Institute')).toBe('iqac');
    expect(reviewerRole('changes_requested', 'Program')).toBeNull();
    expect(reviewerRole('verified', 'Institute')).toBeNull();
  });
});

describe('the seeded inbox of each person', () => {
  it('keeps a department head to their own department and to a sensible number of files', () => {
    for (const b of BRANCHES) {
      const box = inboxOf(`u-hod.${b.id.toLowerCase()}`);
      expect(box.awaiting.every((g) => g.branch === b.id), b.id).toBe(true);
      expect(box.awaiting.every((g) => g.file.scope === 'Program')).toBe(true);
      expect(box.actionCount, b.id).toBeLessThan(25);
    }
    expect(inboxOf('u-hod.cse').awaiting.length).toBeGreaterThan(0);
  });
  it('gives IQAC only files it can act on now, as one row per file', () => {
    const box = inboxOf('u-iqac');
    expect(box.awaiting.length).toBeGreaterThan(0);
    expect(box.actionCount).toBeLessThan(40);
    for (const g of box.awaiting) {
      for (const d of g.docs) expect(reviewerRole(d.state, g.file.scope), `${g.file.id} ${d.state}`).toBe('iqac');
      expect(g.docs.every((d) => d.branch === g.branch)).toBe(true);
    }
    const keys = box.awaiting.map((g) => `${g.branch}|${g.file.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    // none of IQAC's own uploads are waiting on IQAC
    expect(box.awaiting.every((g) => g.docs.every((d) => d.createdBy !== 'u-iqac'))).toBe(true);
  });
  it('shows an office its open requests and its uploads, and nothing to review', () => {
    const box = inboxOf('u-registrar');
    expect(box.awaiting).toHaveLength(0);
    expect(box.asked.every((r) => r.request.assigneeId === 'u-registrar' && r.request.status === 'open')).toBe(true);
    expect(box.uploads.every((u) => u.doc.createdBy === 'u-registrar')).toBe(true);
    expect(box.uploads.length).toBeGreaterThan(0);
  });
  it('shows an uploader the documents that were sent back', () => {
    const sentBack = act.docs.filter((d) => d.state === 'changes_requested' && !d.deleted);
    expect(sentBack.length).toBeGreaterThan(0);
    for (const d of sentBack) expect(inboxOf(d.createdBy).changes.some((c) => c.doc.id === d.id), d.id).toBe(true);
  });
  it('shows IQAC and the department heads the requests they made', () => {
    const open = act.requests.filter((r) => r.status === 'open');
    for (const id of new Set(open.map((r) => r.createdBy))) expect(inboxOf(id).askedByMe.length, id).toBeGreaterThan(0);
  });
  it('shows nothing to review to roles that cannot review', () => {
    for (const id of ['u-director', 'u-dean', 'u-consultant', 'u-library', 'u-f014']) expect(inboxOf(id).awaiting, id).toHaveLength(0);
  });
});

describe('ago', () => {
  const now = new Date('2026-12-08T12:00:00Z');
  it('says it in plain words', () => {
    expect(ago('2026-12-08T11:59:40Z', now)).toBe('just now');
    expect(ago('2026-12-08T11:30:00Z', now)).toBe('30 min ago');
    expect(ago('2026-12-08T09:00:00Z', now)).toBe('3 hours ago');
    expect(ago('2026-12-07T09:00:00Z', now)).toBe('yesterday');
    expect(ago('2026-12-03T12:00:00Z', now)).toBe('5 days ago');
    expect(ago('2025-01-03T12:00:00Z', now)).toMatch(/2025/);
  });
});
