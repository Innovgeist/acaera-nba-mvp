import type { OfficeRole, RoleId } from '../types';

/**
 * Which office owns which institute-level or shared file. The owner strings are the ones used in the Annexure VI file table
 * (`FILE_TABLE` in data/sample.ts). One place to change if a college assigns offices differently.
 */
export const OFFICE_OWNS: Record<OfficeRole, { label: string; owners: string[] }> = {
  registrar: { label: 'Registrar', owners: ['Registrar / HR', 'Registrar', 'HR', 'Admissions', 'Exam cell', 'Research cell'] },
  tnp: { label: 'Training and Placement', owners: ['T&P'] },
  library: { label: 'Librarian', owners: ['Librarian'] },
  accounts: { label: 'Accounts', owners: ['Accounts'] },
};

export const OFFICE_ROLES = Object.keys(OFFICE_OWNS) as OfficeRole[];

export const isOffice = (role: RoleId): role is OfficeRole => role in OFFICE_OWNS;

/** The office role that owns a file, from its owner string. Undefined when the owner is not an office. */
export function officeOfOwner(owner: string): OfficeRole | undefined {
  const o = owner.trim();
  return OFFICE_ROLES.find((r) => OFFICE_OWNS[r].owners.includes(o));
}

/** Does this office role own a file with this owner string? */
export const ownsFile = (role: RoleId, owner: string): boolean => isOffice(role) && officeOfOwner(owner) === role;

/** Owner labels offered when assigning a file. Office labels map to office roles through OFFICE_OWNS. */
export const OWNER_CHOICES = ['Registrar / HR', 'Registrar', 'HR', 'IQAC', 'T&P', 'Accounts', 'Librarian', 'HoD', 'HoD / Faculty', 'Faculty', 'Faculty / HoD', 'HoD / IQAC', 'Project coordinator', 'Admissions', 'Exam cell', 'Research cell', 'Lab in-charges'];
