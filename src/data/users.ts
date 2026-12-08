import { hashPassword } from '../lib/crypto';
import type { BranchId, RoleId, User } from '../types';
import { BRANCHES } from './branches';

/** Every seeded demo account uses this password. It is shown on the sign-in page on purpose: this is a demo workspace. */
export const DEMO_PASSWORD = 'Acaera@2026';
export const EMAIL_DOMAIN = 'demo-college.example';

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

/** Build the starting directory. Passwords are hashed here, so this is async and runs once per browser. */
export async function seedUsers(): Promise<User[]> {
  const at = new Date().toISOString();
  return Promise.all(
    seedList().map(async (s): Promise<User> => ({
      id: `u-${s.local}`, email: emailOf(s.local), displayName: s.displayName, role: s.role, branch: s.branch, person: s.person,
      status: 'active', pw: await hashPassword(DEMO_PASSWORD), createdBy: 'system', createdAt: at,
    })),
  );
}
