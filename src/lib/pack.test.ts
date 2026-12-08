import { describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { emailOf, seedList } from '../data/users';
import { seedActivity } from './activity';
import { courseChecklist } from './checklist';
import { seedAll, seededBytes } from './docs';
import { JOURNEYS } from './journeys';
import { buildPack, planPack } from './pack';
import { crc32, buildZip, readZip } from './zip';
import type { Actor } from './access';
import type { DocRecord, User } from '../types';

const users: User[] = seedList().map((s) => ({ id: `u-${s.local}`, email: emailOf(s.local), displayName: s.displayName, role: s.role, branch: s.branch, person: s.person, status: 'active', createdBy: 'system', createdAt: '2026-01-01T00:00:00.000Z' }));
const sets = BRANCHES.map((b) => ({ id: b.id, data: branchData(b.id) }));
const act = seedActivity({ docs: seedAll(sets), users, files: sets.map((x) => ({ id: x.id, files: x.data.files })), now: new Date(2026, 11, 8, 12) });
const actor = (id: string): Actor => { const u = users.find((x) => x.id === id)!; return { role: u.role, userId: u.id, branch: u.branch, person: u.person }; };
const titleOf = (id: string) => sets[0].data.files.find((f) => f.id === id)?.title ?? id;
const load = async (d: DocRecord) => new Blob([seededBytes(d, titleOf(d.fileId)) as BlobPart], { type: 'application/pdf' });

describe('zip', () => {
  it('has the standard CRC-32 check value', () => { expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926); });
  it('round-trips names (including non-ASCII) and bytes', () => {
    const z = buildZip([{ name: 'a/b.txt', data: new TextEncoder().encode('hello') }, { name: 'é.bin', data: new Uint8Array([0, 1, 2, 255]) }, { name: 'empty', data: new Uint8Array() }]);
    const back = readZip(z);
    expect(back.map((e) => e.name)).toEqual(['a/b.txt', 'é.bin', 'empty']);
    expect(back.every((e) => e.crcOk)).toBe(true);
    expect(Array.from(back[1].data)).toEqual([0, 1, 2, 255]);
    expect(z[0]).toBe(0x50); expect(z[1]).toBe(0x4b); // PK
  });
});

describe('visit pack', () => {
  it('holds only approved or verified, non-personal documents of one department and the institute', () => {
    const plan = planPack(act.docs, actor('u-iqac'), 'CSE');
    expect(plan.include.length).toBeGreaterThan(20);
    for (const d of plan.include) {
      expect(['approved', 'verified']).toContain(d.state);
      expect(d.containsPersonalData).toBe(false);
      expect(d.deleted).toBeUndefined();
      expect(['CSE', 'College']).toContain(d.branch);
    }
    expect(plan.left.notApproved).toBeGreaterThan(0); // seeded reviews are still open
  });
  it('keeps personal-data and unapproved documents out', () => {
    const docs = act.docs.map((d, i) => (i === 0 ? { ...d, state: 'verified' as const, containsPersonalData: true, branch: 'CSE' as const } : d));
    const plan = planPack(docs, actor('u-iqac'), 'CSE');
    expect(plan.include.some((d) => d.id === docs[0].id)).toBe(false);
    expect(plan.left.personalData).toBeGreaterThan(0);
  });
  it('refuses roles that may not export, and hides what is not visible to visitors', () => {
    expect(planPack(act.docs, actor('u-f014'), 'CSE').include).toHaveLength(0);
    expect(planPack(act.docs, actor('u-library'), 'CSE').include).toHaveLength(0);
    const hidden = act.docs.map((d) => ({ ...d, visitVisible: false }));
    expect(planPack(hidden, actor('u-consultant'), 'CSE').include).toHaveLength(0);
    expect(planPack(act.docs, actor('u-consultant'), 'CSE').include.length).toBeGreaterThan(0);
  });
  it('builds a valid ZIP with an index that matches its contents', async () => {
    const plan = planPack(act.docs, actor('u-iqac'), 'CSE');
    const res = await buildPack(plan, { branch: 'CSE', titleOf, nameOf: (id) => users.find((u) => u.id === id)?.displayName ?? 'x', load, generatedBy: 'IQAC', now: new Date(2026, 11, 8) });
    expect(res.count).toBe(plan.include.length);
    expect(res.missing).toEqual([]);
    expect(res.name).toBe('acaera-visit-pack-CSE-2026-12-08.zip');
    const files = readZip(res.zip);
    expect(files.every((f) => f.crcOk)).toBe(true);
    expect(new Set(files.map((f) => f.name)).size).toBe(files.length);
    const index = new TextDecoder().decode(files.find((f) => f.name === 'index.csv')!.data).split('\n');
    expect(index).toHaveLength(plan.include.length + 1);
    expect(files.map((f) => f.name)).toContain('README.txt');
    expect(files.length).toBe(plan.include.length + 2);
  });
  it('lists nothing but the pack folders', async () => {
    const plan = planPack(act.docs, actor('u-iqac'), 'IT');
    const res = await buildPack(plan, { branch: 'IT', titleOf, nameOf: () => 'x', load, generatedBy: 'IQAC' });
    const names = readZip(res.zip).map((f) => f.name).filter((n) => n.includes('/'));
    expect(names.every((n) => /^(Institute|IT)\/[IP]\.\d+\//.test(n))).toBe(true);
  });
});

describe('course checklist', () => {
  it('starts as to-do and follows the person\'s own documents', () => {
    const p = users.find((u) => u.id === 'u-f014')!;
    const items = courseChecklist(act.docs, p.id, 'CSE', true);
    expect(items.map((i) => i.fileId)).toEqual(['P.5', 'P.14', 'P.13', 'P.15']);
    expect(items.find((i) => i.fileId === 'P.15')!.sheetOk).toBe(true);
    expect(items.find((i) => i.fileId === 'P.14')!.sheetOk).toBeUndefined();
    const blank = courseChecklist([], p.id, 'CSE', false);
    expect(blank.every((i) => i.state === 'todo' && i.mine === 0)).toBe(true);
    // someone else's documents never count
    expect(courseChecklist(act.docs, 'u-nobody', 'CSE', false).every((i) => i.state === 'todo')).toBe(true);
    // F-014 has a document sent back on P.15 in the seed
    expect(items.find((i) => i.fileId === 'P.15')!.state).toBe('changes');
  });
});

describe('journeys', () => {
  const locals = new Set(seedList().map((s) => s.local));
  it('use real accounts and in-app paths, with at least one step and a line to say', () => {
    expect(JOURNEYS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(JOURNEYS.map((j) => j.id)).size).toBe(JOURNEYS.length);
    for (const j of JOURNEYS) {
      expect(j.who.every((w) => locals.has(w)), j.id).toBe(true);
      expect(j.steps.length, j.id).toBeGreaterThan(0);
      expect(j.say.length).toBeGreaterThan(10);
      for (const s of j.steps) if (s.path) expect(s.path.startsWith('/'), s.path).toBe(true);
    }
  });
});
