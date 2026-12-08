import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { DEMO_PASSWORD, emailOf, seedUsers } from '../data/users';
import { useStore } from '../store';
import { deriveModel } from './model';
import { ownsFile } from './offices';
import { tasksFor, visibleTo } from './tasks';
import type { User } from '../types';

let seeded: User[];
beforeAll(async () => { seeded = await seedUsers(); }, 60_000);

const reset = () => useStore.setState({ users: JSON.parse(JSON.stringify(seeded)), audit: [], session: null, sessionUserId: null, ready: false, failures: {} });
const st = () => useStore.getState();

describe('seeded directory', () => {
  it('has one account per role, one HoD per branch and one per professor, with fictional emails', () => {
    const roles = seeded.map((u) => u.role);
    for (const r of ['director', 'dean', 'iqac', 'registrar', 'tnp', 'library', 'accounts', 'consultant']) expect(roles.filter((x) => x === r)).toHaveLength(1);
    expect(roles.filter((x) => x === 'hod')).toHaveLength(BRANCHES.length);
    expect(roles.filter((x) => x === 'faculty')).toHaveLength(BRANCHES.reduce((n, b) => n + b.professors.length, 0));
    expect(new Set(seeded.map((u) => u.email)).size).toBe(seeded.length);
    for (const u of seeded) { expect(u.email.endsWith('@demo.acaera.in')).toBe(true); expect(u.status).toBe('active'); expect(u.pw).toBeDefined(); }
  });
  it('shows no real names or student data', () => {
    for (const u of seeded) expect(u.displayName).toMatch(/^(Director|Dean|IQAC Coordinator|Registrar|Training and Placement officer|Librarian|Accounts officer|External consultant|Head of Department, [A-Z]+|Professor F-\d+)$/);
  });
});

describe('sign-in', () => {
  beforeEach(reset);

  it('signs in with the right email and password', async () => {
    const r = await st().login(emailOf('hod.ece'), DEMO_PASSWORD);
    expect(r.ok).toBe(true);
    expect(st().session).toMatchObject({ role: 'hod', branch: 'ECE', userId: 'u-hod.ece' });
    expect(st().branch).toBe('ECE');
    expect(st().audit.map((e) => e.action)).toContain('auth.login');
  });
  it('is case and space tolerant on the email but not on the password', async () => {
    expect((await st().login('  IQAC@Demo.Acaera.IN ', DEMO_PASSWORD)).ok).toBe(true);
    st().signOut();
    expect((await st().login(emailOf('iqac'), DEMO_PASSWORD.toLowerCase())).ok).toBe(false);
  });
  it('gives the same message for an unknown email and a wrong password', async () => {
    const a = await st().login('nobody@demo.acaera.in', 'whatever1');
    const b = await st().login(emailOf('dean'), 'wrong-pass1');
    expect(a.ok || b.ok).toBe(false);
    if (!a.ok && !b.ok) expect(a.message).toBe(b.message);
  });
  it('locks the email for a while after five wrong attempts', async () => {
    for (let i = 0; i < 5; i++) await st().login(emailOf('dean'), 'wrong-pass1');
    const r = await st().login(emailOf('dean'), DEMO_PASSWORD);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('locked');
  });
  it('refuses a suspended user even with the right password', async () => {
    await st().login(emailOf('iqac'), DEMO_PASSWORD);
    expect(st().setUserStatus('u-library', 'suspended').ok).toBe(true);
    st().signOut();
    const r = await st().login(emailOf('library'), DEMO_PASSWORD);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('suspended');
  });
  it('init restores a saved session for an active user and drops it for a suspended one', async () => {
    useStore.setState({ sessionUserId: 'u-dean' });
    await st().init();
    expect(st().session?.role).toBe('dean');
    expect(st().ready).toBe(true);
    reset();
    useStore.setState({ sessionUserId: 'u-dean', users: st().users.map((u) => (u.id === 'u-dean' ? { ...u, status: 'suspended' as const } : u)) });
    await st().init();
    expect(st().session).toBeNull();
  });
});

describe('invitations and administration', () => {
  beforeEach(async () => { reset(); await st().login(emailOf('iqac'), DEMO_PASSWORD); });

  it('invites, activates with the code, then signs in with the new password', async () => {
    const inv = st().inviteUser({ email: 'new.prof@demo.acaera.in', displayName: 'Professor F-099', role: 'faculty', branch: 'CSE', person: 'F-099' });
    expect(inv.ok).toBe(true);
    if (!inv.ok) return;
    expect(inv.user.status).toBe('invited');
    expect(inv.user.inviteCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    st().signOut();

    const early = await st().login('new.prof@demo.acaera.in', 'Anything123');
    expect(early.ok).toBe(false);
    if (!early.ok) expect(early.reason).toBe('invited');

    expect((await st().activate('new.prof@demo.acaera.in', 'WRNG-CODE', 'Newpass2026')).ok).toBe(false);
    expect((await st().activate('new.prof@demo.acaera.in', inv.user.inviteCode!, 'short')).ok).toBe(false);
    expect((await st().activate('new.prof@demo.acaera.in', inv.user.inviteCode!.toLowerCase(), 'Newpass2026')).ok).toBe(true);
    expect((await st().login('new.prof@demo.acaera.in', 'Newpass2026')).ok).toBe(true);
    expect(st().session).toMatchObject({ role: 'faculty', person: 'F-099', branch: 'CSE' });
    expect(st().users.find((u) => u.id === inv.user.id)?.inviteCode).toBeUndefined();
    expect((await st().activate('new.prof@demo.acaera.in', inv.user.inviteCode!, 'Another2026')).ok).toBe(false);
  });
  it('rejects bad invitations', () => {
    expect(st().inviteUser({ email: 'not-an-email', displayName: 'x', role: 'dean' }).ok).toBe(false);
    expect(st().inviteUser({ email: emailOf('dean'), displayName: 'x', role: 'dean' }).ok).toBe(false);
    expect(st().inviteUser({ email: 'a@b.example', displayName: 'x', role: 'hod' }).ok).toBe(false);
    expect(st().inviteUser({ email: 'a@b.example', displayName: 'x', role: 'faculty', branch: 'CSE' }).ok).toBe(false);
  });
  it('lets only the IQAC Coordinator manage users', async () => {
    st().signOut();
    await st().login(emailOf('hod.cse'), DEMO_PASSWORD);
    expect(st().inviteUser({ email: 'x@y.example', displayName: 'x', role: 'dean' }).ok).toBe(false);
    expect(st().setUserStatus('u-dean', 'suspended').ok).toBe(false);
    expect(st().changeUserRole('u-dean', { role: 'iqac' }).ok).toBe(false);
  });
  it('protects the last active IQAC Coordinator and your own account', () => {
    expect(st().setUserStatus('u-iqac', 'suspended').ok).toBe(false);
    expect(st().changeUserRole('u-iqac', { role: 'dean' }).ok).toBe(false);
  });
  it('changes a role and records the change in the audit trail', () => {
    expect(st().changeUserRole('u-f014', { role: 'hod', branch: 'CSE' }).ok).toBe(false); // CSE already has a Head of Department
    expect(st().changeUserRole('u-f014', { role: 'hod', branch: 'CSE' }).ok).toBe(false);
    expect(st().setUserStatus('u-hod.cse', 'suspended').ok).toBe(true);
    expect(st().changeUserRole('u-f014', { role: 'hod', branch: 'CSE' }).ok).toBe(true);
    expect(st().users.find((u) => u.id === 'u-f014')).toMatchObject({ role: 'hod', branch: 'CSE', person: undefined });
    const last = st().audit[st().audit.length - 1];
    expect(last.action).toBe('user.role_change');
    expect(last.actorId).toBe('u-iqac');
  });
  it('switch user changes identity and logs it, and ignores suspended users', () => {
    st().switchUser('u-accounts');
    expect(st().session).toMatchObject({ role: 'accounts', userId: 'u-accounts' });
    expect(st().audit.some((e) => e.action === 'auth.switch_user')).toBe(true);
    st().switchUser('u-iqac');
    st().setUserStatus('u-tnp', 'suspended');
    st().switchUser('u-tnp');
    expect(st().session?.userId).toBe('u-iqac');
  });
});

describe('office roles see only their own files', () => {
  it('scopes pending work to the office that owns it', () => {
    const data = branchData('CSE');
    const tasks = tasksFor('CSE', data, deriveModel(data, 'II'), true);
    for (const role of ['registrar', 'tnp', 'library', 'accounts'] as const) {
      const mine = visibleTo(tasks, { role, branch: 'CSE' });
      for (const t of mine) expect(ownsFile(role, t.holder), `${role} ${t.title}`).toBe(true);
    }
    const all = ['registrar', 'tnp', 'library', 'accounts'].flatMap((r) => visibleTo(tasks, { role: r as 'registrar', branch: 'CSE' }));
    expect(all.length).toBeGreaterThan(0); // the sample has pending office files (an office with none sees an empty list)
    expect(new Set(all.map((t) => t.id)).size).toBe(all.length); // no task is shown to two offices
  });
});
