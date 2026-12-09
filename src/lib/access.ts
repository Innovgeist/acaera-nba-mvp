import type { BranchId, RoleId } from '../types';

/**
 * Who may do what. One table, used by every screen, the "What each role can do" page and the tests.
 * This is demo access control in the browser, not security. In production the same table would be enforced by a server.
 *
 * A role's entry for an action is the widest scope it holds:
 *   college  every branch and every institute file
 *   branch   its own department only
 *   office   only the institute files its office owns
 *   own      only its own courses and its own uploads
 *   visit    only documents marked visible to the visiting team
 */

export type Action =
  | 'doc.view' | 'doc.download' | 'doc.upload' | 'doc.version' | 'doc.delete' | 'doc.submit'
  | 'doc.review' | 'doc.verify' | 'doc.assign' | 'doc.comment'
  | 'signoff.give' | 'user.view' | 'user.manage' | 'dept.manage' | 'audit.view' | 'pack.export';

export type Scope = 'college' | 'branch' | 'office' | 'own' | 'visit';

export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'doc.view', label: 'View documents' },
  { id: 'doc.download', label: 'Download documents' },
  { id: 'doc.upload', label: 'Upload a document' },
  { id: 'doc.version', label: 'Upload a new version' },
  { id: 'doc.delete', label: 'Delete (to the recycle bin)' },
  { id: 'doc.submit', label: 'Submit for review' },
  { id: 'doc.review', label: 'Review: approve or request changes' },
  { id: 'doc.verify', label: 'Verify (final)' },
  { id: 'doc.assign', label: 'Request a document or assign an owner' },
  { id: 'doc.comment', label: 'Comment' },
  { id: 'signoff.give', label: 'Give sign-off' },
  { id: 'user.view', label: 'See the user directory' },
  { id: 'user.manage', label: 'Invite, suspend and change any user' },
  { id: 'dept.manage', label: 'Invite professors and allocate courses' },
  { id: 'audit.view', label: 'Read the audit trail' },
  { id: 'pack.export', label: 'Export the visit pack' },
];

const OFFICE_RIGHTS: Partial<Record<Action, Scope>> = {
  'doc.view': 'office', 'doc.download': 'office', 'doc.upload': 'office', 'doc.version': 'office', 'doc.delete': 'office',
  'doc.submit': 'office', 'doc.comment': 'office',
};

export const PERMISSIONS: Record<RoleId, Partial<Record<Action, Scope>>> = {
  director: { 'doc.view': 'college', 'doc.download': 'college', 'doc.comment': 'college', 'signoff.give': 'college', 'user.view': 'college', 'audit.view': 'college', 'pack.export': 'college' },
  dean: { 'doc.view': 'college', 'doc.download': 'college', 'doc.comment': 'college', 'signoff.give': 'college', 'user.view': 'college', 'audit.view': 'college', 'pack.export': 'college' },
  iqac: {
    'doc.view': 'college', 'doc.download': 'college', 'doc.upload': 'college', 'doc.version': 'college', 'doc.delete': 'college', 'doc.submit': 'college',
    'doc.review': 'college', 'doc.verify': 'college', 'doc.assign': 'college', 'doc.comment': 'college',
    'user.view': 'college', 'user.manage': 'college', 'dept.manage': 'college', 'audit.view': 'college', 'pack.export': 'college',
  },
  hod: {
    'doc.view': 'branch', 'doc.download': 'branch', 'doc.upload': 'branch', 'doc.version': 'branch', 'doc.delete': 'branch', 'doc.submit': 'branch',
    'doc.review': 'branch', 'doc.assign': 'branch', 'doc.comment': 'branch', 'user.view': 'branch', 'dept.manage': 'branch', 'audit.view': 'branch', 'pack.export': 'branch',
  },
  faculty: { 'doc.view': 'own', 'doc.download': 'own', 'doc.upload': 'own', 'doc.version': 'own', 'doc.delete': 'own', 'doc.submit': 'own', 'doc.comment': 'own' },
  registrar: OFFICE_RIGHTS,
  tnp: OFFICE_RIGHTS,
  library: OFFICE_RIGHTS,
  accounts: OFFICE_RIGHTS,
  consultant: { 'doc.view': 'visit', 'doc.download': 'visit', 'doc.comment': 'visit', 'audit.view': 'college', 'pack.export': 'visit' },
};

/** Roles that can only look (Director, Dean, External consultant): pending counts are oversight for them, not their own to-do list. */
export const isReadOnlyRole = (role: RoleId): boolean => !(['doc.upload', 'doc.review', 'doc.assign'] as Action[]).some((a) => scopeOf(role, a));

/** Who is asking. Built from the signed-in user. */
export interface Actor {
  role: RoleId;
  userId?: string;
  branch?: BranchId;
  /** Professor id such as F-014. */
  person?: string;
}

/** What the action is about. Leave a field out when it does not apply; with no target, `can` answers "may this role ever do this". */
export interface Target {
  /** The branch the document belongs to, or 'College' for institute-level files. */
  branch?: BranchId | 'College';
  /** The office role that owns the file. `null` means no office owns it (so no office role may touch it); leave it out only to ask a general question. */
  officeRole?: RoleId | null;
  /** Professor id of the course owner. */
  faculty?: string;
  uploaderId?: string;
  /** Marked visible to the visiting team. */
  visitVisible?: boolean;
  /** Shared with the whole department (readable by professors of that branch). */
  departmentShared?: boolean;
}

export const scopeOf = (role: RoleId, action: Action): Scope | undefined => PERMISSIONS[role][action];

export function can(actor: Actor, action: Action, target?: Target): boolean {
  const scope = scopeOf(actor.role, action);
  if (!scope) return false;
  if (!target) return true;
  switch (scope) {
    case 'college': return true;
    case 'branch': return target.branch === undefined || (target.branch !== 'College' && target.branch === actor.branch);
    case 'office': return target.officeRole === undefined || target.officeRole === actor.role;
    case 'own': {
      // A professor's own courses are in their own department: the same person id in another department does not count.
      const sameBranch = target.branch === undefined || (target.branch !== 'College' && target.branch === actor.branch);
      if (target.faculty !== undefined && target.faculty === actor.person && sameBranch) return true;
      if (target.uploaderId !== undefined && target.uploaderId === actor.userId) return true;
      return action === 'doc.view' && !!target.departmentShared && target.branch === actor.branch;
    }
    case 'visit': return target.visitVisible === undefined || target.visitVisible === true;
  }
}

const SCOPE_TEXT: Record<Scope, string> = {
  college: 'everything in the college',
  branch: 'your own department',
  office: 'the files your office owns',
  own: 'your own courses and uploads',
  visit: 'documents marked visible to the visiting team',
};

/** A sentence for the UI when an action is refused. Null when it is allowed. */
export function denyReason(actor: Actor, action: Action, target?: Target): string | null {
  if (can(actor, action, target)) return null;
  const label = ACTIONS.find((a) => a.id === action)?.label.toLowerCase() ?? action;
  const scope = scopeOf(actor.role, action);
  if (!scope) return `Your role cannot ${label}.`;
  return `You can ${label} only for ${SCOPE_TEXT[scope]}.`;
}
