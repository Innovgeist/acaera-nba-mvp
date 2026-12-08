import type { Action } from './access';
import type { DocComment, DocState } from '../types';

/**
 * The review workflow for one document, as a small state machine.
 *
 *   submitted ── start review ──▶ in review
 *   submitted / in review ── approve ──▶ approved (department head)
 *   submitted / in review / approved ── request changes ──▶ changes requested (needs a reason)
 *   changes requested ── resubmit ──▶ submitted
 *   submitted / in review / approved ── verify ──▶ verified (IQAC Coordinator, final)
 *
 * Verified is final: a new version sends the document back to submitted (see the store). Who may do each step is the permission
 * named in ACTION_PERMISSION, checked with `can` against the document's file.
 */

export type FlowAction = 'submit' | 'start_review' | 'approve' | 'request_changes' | 'resubmit' | 'verify';

const NEXT: Record<DocState, Partial<Record<FlowAction, DocState>>> = {
  draft: { submit: 'submitted' },
  submitted: { start_review: 'in_review', approve: 'approved', request_changes: 'changes_requested', verify: 'verified' },
  in_review: { approve: 'approved', request_changes: 'changes_requested', verify: 'verified' },
  approved: { request_changes: 'changes_requested', verify: 'verified' },
  changes_requested: { resubmit: 'submitted' },
  verified: {},
};

export const ACTION_PERMISSION: Record<FlowAction, Action> = {
  submit: 'doc.submit', resubmit: 'doc.submit', start_review: 'doc.review', approve: 'doc.review', request_changes: 'doc.review', verify: 'doc.verify',
};

export const ACTION_LABEL: Record<FlowAction, string> = {
  submit: 'Submit', resubmit: 'Resubmit', start_review: 'Start review', approve: 'Approve', request_changes: 'Request changes', verify: 'Verify',
};

/** What each action leaves in the discussion thread. */
export const ACTION_KIND: Record<FlowAction, DocComment['kind']> = {
  submit: 'resubmitted', resubmit: 'resubmitted', start_review: 'review_started', approve: 'approved', request_changes: 'changes_requested', verify: 'verified',
};

/** Actions that must come with a written reason. */
export const NEEDS_REASON: FlowAction[] = ['request_changes'];

export const nextState = (state: DocState, action: FlowAction): DocState | null => NEXT[state][action] ?? null;

export const availableActions = (state: DocState): FlowAction[] => Object.keys(NEXT[state]) as FlowAction[];

export const STATE_LABEL: Record<DocState, string> = {
  draft: 'Draft', submitted: 'Submitted', in_review: 'In review', changes_requested: 'Changes requested', approved: 'Approved', verified: 'Verified',
};

/** A document waiting on a reviewer (as opposed to waiting on its uploader or finished). */
export const awaitsReview = (s: DocState): boolean => s === 'submitted' || s === 'in_review' || s === 'approved';

/**
 * Whose turn it is on a document that is waiting for review. Program files go to the department head first and the IQAC
 * Coordinator verifies after approval; institute files go straight to the IQAC Coordinator. Null when nobody needs to review it now.
 */
export function reviewerRole(state: DocState, scope: 'Institute' | 'Program'): 'hod' | 'iqac' | null {
  if (!awaitsReview(state)) return null;
  if (scope === 'Institute') return 'iqac';
  return state === 'approved' ? 'iqac' : 'hod';
}

/** Review steps that someone other than the uploader must take. Resubmitting is the owner's own step. */
export const REVIEW_ACTIONS: FlowAction[] = ['start_review', 'approve', 'request_changes', 'verify'];

/** The reason a person may not review a document they uploaded themselves, or null. Applies to every role, the IQAC Coordinator included. */
export const selfReviewWhy = (action: FlowAction, uploaderId: string | undefined, actorId: string | undefined): string | null =>
  REVIEW_ACTIONS.includes(action) && !!actorId && uploaderId === actorId ? 'You uploaded this document, so someone else has to review it.' : null;

/** A sentence for the thread and the notifications. */
export function describe(action: FlowAction, who: string, file: string): string {
  switch (action) {
    case 'submit': case 'resubmit': return `${who} resubmitted ${file} for review`;
    case 'start_review': return `${who} started reviewing ${file}`;
    case 'approve': return `${who} approved ${file}`;
    case 'request_changes': return `${who} asked for changes to ${file}`;
    case 'verify': return `${who} verified ${file}`;
  }
}
