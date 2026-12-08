import { hashPassword } from '../lib/crypto';
import type { AuditEvent, BranchId, RoleId, User } from '../types';
import { BRANCHES } from './branches';

/** Every seeded demo account uses this password. It is shown on the sign-in page on purpose: this is a demo workspace. */
export const DEMO_PASSWORD = 'Acaera@2026';
export const EMAIL_DOMAIN = 'demo.acaera.in';

interface SeedUser { local: string; displayName: string; role: RoleId; branch?: BranchId; person?: string }

/** One account per role, one HoD per branch, one account per professor. Names are role titles and professor IDs, never real names. */
export function seedList(): SeedUser[] {
  const list: SeedUser[] = [
    { local: 'director', displayName: 'Director', role: 'director' },
    { local: 'dean', displayName: 'Dean', role: 'dean' },
    { local: 'iqac', displayName: 'IQAC Coordinator', role: 'iqac' },
    { local: 'registrar', displayName: 'Registrar', role: 'registrar' },
    { local: 'tnp', displayName: 'Training and Placement officer', role: 'tnp' },
    { local: 'library', displayName: 'Librarian', role: 'library' },
    { local: 'accounts', displayName: 'Accounts officer', role: 'accounts' },
    { local: 'consultant', displayName: 'External consultant', role: 'consultant' },
  ];
  BRANCHES.forEach((b) => {
    list.push({ local: `hod.${b.id.toLowerCase()}`, displayName: `Head of Department, ${b.id}`, role: 'hod', branch: b.id });
    b.professors.forEach((p) => list.push({ local: p.replace('-', '').toLowerCase(), displayName: `Professor ${p}`, role: 'faculty', branch: b.id, person: p }));
  });
  return list;
}

export const emailOf = (local: string): string => `${local}@${EMAIL_DOMAIN}`;

/**
 * Extra accounts that show the lifecycle on the Users screen: two invitations waiting to be activated and one suspended account.
 * They are not signed in as, and not listed on the sign-in page. Returns the users and the audit events that explain them.
 */
export async function seedExtras(now: Date = new Date()): Promise<{ users: User[]; audit: AuditEvent[] }> {
  const ago = (days: number, hour: number): string => { const d = new Date(now); d.setDate(d.getDate() - days); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
  const base = { createdBy: 'u-iqac' };
  const users: User[] = [
    { ...base, id: 'u-f031', email: emailOf('f031'), displayName: 'Professor F-031', role: 'faculty', branch: 'CSE', person: 'F-031', status: 'invited', inviteCode: 'MENT-4K7Q', createdAt: ago(2, 11) },
    { ...base, id: 'u-library.asst', email: emailOf('library.asst'), displayName: 'Assistant Librarian', role: 'library', status: 'invited', inviteCode: 'LIBR-9H2M', createdAt: ago(1, 15) },
    { ...base, id: 'u-accounts.former', email: emailOf('accounts.former'), displayName: 'Accounts officer (former)', role: 'accounts', status: 'suspended', pw: await hashPassword(DEMO_PASSWORD), createdAt: ago(40, 10), lastSignIn: ago(21, 16) },
  ];
  const ev = (n: number, at: string, action: string, u: User, detail?: string): AuditEvent => ({
    id: `e-seed-x${n}`, at, actorId: 'u-iqac', actorLabel: `IQAC Coordinator (${emailOf('iqac')})`, action, target: u.email, detail,
  });
  const audit = [
    ev(1, ago(21, 17), 'user.suspend', users[2]),
    ev(2, users[0].createdAt, 'user.invite', users[0], 'role faculty'),
    ev(3, users[1].createdAt, 'user.invite', users[1], 'role library'),
  ];
  return { users, audit };
}

/** Build the starting directory. Passwords are hashed here, so this is async and runs once per browser. */
export async function seedUsers(): Promise<User[]> {
  const now = Date.now();
  const at = new Date(now).toISOString();
  return Promise.all(
    seedList().map(async (s, i): Promise<User> => ({
      id: `u-${s.local}`, email: emailOf(s.local), displayName: s.displayName, role: s.role, branch: s.branch, person: s.person,
      status: 'active', pw: await hashPassword(DEMO_PASSWORD), createdBy: 'system', createdAt: at,
      // Sample history: every account has signed in some hours or days ago (2 to about 140 hours), never in the future.
      lastSignIn: new Date(now - (2 + ((i * 37) % 139)) * 3_600_000).toISOString(),
    })),
  );
}
