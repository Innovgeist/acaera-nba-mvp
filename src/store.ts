import { useMemo } from 'react';
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { BRANCHES, branchData } from './data/branches';
import { NO_WHAT_IF, baselineModel, deriveModel } from './lib/model';
import { ROLES, type ModuleId } from './lib/modules';
import type { BranchId, DataState, RoleId, Session, Tier, WhatIf } from './types';

interface UiState {
  tier: Tier;
  /** CAY start year, e.g. 2025 for 2025-26 */
  cayStart: number;
  role: RoleId;
  /** Demo sign-in. Null until the presenter signs in. No authentication. */
  session: Session | null;
  /** Branch whose data is currently in `data`. */
  branch: BranchId;
  /** Datasets of the other branches (the active one lives in `data`). */
  stash: Record<BranchId, DataState>;
  whatIf: WhatIf;
  drawerRow: string | null;
  toast: { id: number; msg: string } | null;
  data: DataState;
}

interface Actions {
  setTier: (t: Tier) => void;
  setCay: (y: number) => void;
  signIn: (s: Session) => void;
  signOut: () => void;
  setBranch: (b: BranchId) => void;
  setWhatIf: (w: Partial<WhatIf>) => void;
  resetWhatIf: () => void;
  openDrawer: (id: string) => void;
  closeDrawer: () => void;
  notify: (msg: string) => void;
  /** Edit the in-memory sample data. Nothing is sent anywhere; a page reload restores the sample. */
  mutate: (fn: (d: DataState) => void) => void;
  resetData: () => void;
}

let toastId = 0;

const allBranches = (): Record<BranchId, DataState> =>
  Object.fromEntries(BRANCHES.map((b) => [b.id, branchData(b.id)])) as Record<BranchId, DataState>;

export const useStore = create<UiState & Actions>()(
  immer((set) => ({
    tier: 'II',
    cayStart: 2025,
    role: 'iqac',
    session: null,
    branch: 'CSE',
    stash: allBranches(),
    whatIf: { ...NO_WHAT_IF },
    drawerRow: null,
    toast: null,
    data: branchData('CSE'),
    setTier: (t) => set((s) => { s.tier = t; }),
    setCay: (y) => set((s) => { s.cayStart = y; }),
    signIn: (sess) => set((s) => {
      s.session = sess;
      s.role = sess.role;
      if (sess.branch !== s.branch) {
        s.stash[s.branch] = s.data;
        s.data = s.stash[sess.branch];
        s.branch = sess.branch;
      }
      s.whatIf = { ...NO_WHAT_IF };
    }),
    signOut: () => set((s) => { s.session = null; s.whatIf = { ...NO_WHAT_IF }; }),
    setBranch: (b) => set((s) => {
      if (b === s.branch) return;
      s.stash[s.branch] = s.data;
      s.data = s.stash[b];
      s.branch = b;
      s.whatIf = { ...NO_WHAT_IF };
      if (s.session) s.session.branch = b;
    }),
    setWhatIf: (w) => set((s) => { s.whatIf = { ...s.whatIf, ...w }; }),
    resetWhatIf: () => set((s) => { s.whatIf = { ...NO_WHAT_IF }; }),
    openDrawer: (id) => set((s) => { s.drawerRow = id; }),
    closeDrawer: () => set((s) => { s.drawerRow = null; }),
    notify: (msg) => set((s) => { s.toast = { id: ++toastId, msg }; }),
    mutate: (fn) => set((s) => { fn(s.data); }),
    resetData: () => set((s) => {
      const all = allBranches();
      s.data = all[s.branch];
      s.stash = all;
      s.whatIf = { ...NO_WHAT_IF };
    }),
  })),
);

/** Derived readiness model for the current tier, data and what-if overlay. */
export function useModel() {
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const w = useStore((s) => s.whatIf);
  return useMemo(() => deriveModel(data, tier, w), [data, tier, w]);
}

/** Datasets of every branch (the active one is current, including edits). */
export function useAllBranches(): { id: BranchId; data: DataState }[] {
  const data = useStore((s) => s.data);
  const stash = useStore((s) => s.stash);
  const branch = useStore((s) => s.branch);
  return useMemo(() => BRANCHES.map((b) => ({ id: b.id, data: b.id === branch ? data : stash[b.id] })), [data, stash, branch]);
}

export function useBaseline() {
  const tier = useStore((s) => s.tier);
  return baselineModel(tier);
}

export function useCanEdit(module: ModuleId): boolean {
  const role = useStore((s) => s.role);
  return ROLES.find((r) => r.id === role)!.editable.includes(module);
}

export const cayLabel = (start: number): string => `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
