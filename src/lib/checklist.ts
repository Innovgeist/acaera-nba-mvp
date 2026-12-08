import type { BranchId, DocRecord } from '../types';
import { liveDocs } from './docs';

/** The Annexure VI files a professor supplies for every course, in the order a reviewer reads them. */
export const COURSE_FILES: { fileId: string; label: string; why: string; sheet?: boolean }[] = [
  { fileId: 'P.5', label: 'Course outcomes and PO mapping', why: 'Each course outcome and the programme outcomes it supports.', sheet: true },
  { fileId: 'P.14', label: 'Course file', why: 'Delivery plan, question papers, answer scripts, assignments, lab list.' },
  { fileId: 'P.13', label: 'Internal evaluation and exam quality', why: 'How continuous evaluation and the end-semester exam were set and checked.' },
  { fileId: 'P.15', label: 'CO assessment and attainment', why: 'Assessment tools, attainment, observations and actions.', sheet: true },
];

export type ItemState = 'todo' | 'review' | 'changes' | 'done';

export interface ChecklistItem {
  fileId: string;
  label: string;
  why: string;
  state: ItemState;
  /** How many documents this person has on the file. */
  mine: number;
  /** Items backed by the course attainment sheet: is the sheet complete? */
  sheetOk?: boolean;
}

/** Where a professor stands on each course file. Documents attach to the department's file, so this counts the person's own uploads. */
export function courseChecklist(docs: DocRecord[], userId: string | undefined, branch: BranchId, sheetComplete: boolean): ChecklistItem[] {
  return COURSE_FILES.map((c) => {
    const mine = liveDocs(docs, c.fileId, branch).filter((d) => d.createdBy === userId);
    const state: ItemState = mine.length === 0 ? 'todo'
      : mine.some((d) => d.state === 'changes_requested') ? 'changes'
      : mine.every((d) => d.state === 'approved' || d.state === 'verified') ? 'done' : 'review';
    return { fileId: c.fileId, label: c.label, why: c.why, state, mine: mine.length, sheetOk: c.sheet ? sheetComplete : undefined };
  });
}

export const STATE_WORD: Record<ItemState, string> = { todo: 'To upload', review: 'In review', changes: 'Changes requested', done: 'Approved' };
