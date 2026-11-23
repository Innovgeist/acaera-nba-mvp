import { useMemo } from 'react';
import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { initialData } from './data/sample';
import { NO_WHAT_IF, baselineModel, deriveModel } from './lib/model';
import { ROLES, type ModuleId } from './lib/modules';
import type { DataState, RoleId, Tier, WhatIf } from './types';

interface UiState {
  tier: Tier;
  /** CAY start year, e.g. 2025 for 2025-26 */
  cayStart: number;
  role: RoleId;
  program: string;
  whatIf: WhatIf;
  drawerRow: string | null;
  toast: { id: number; msg: string } | null;
  data: DataState;
}

interface Actions {
  setTier: (t: Tier) => void;
  setCay: (y: number) => void;
  setRole: (r: RoleId) => void;
  setProgram: (p: string) => void;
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

export const useStore = create<UiState & Actions>()(
  immer((set) => ({
    tier: 'II',
    cayStart: 2025,
    role: 'iqac',
    program: 'B.Tech Computer Science and Engineering',
    whatIf: { ...NO_WHAT_IF },
    drawerRow: null,
    toast: null,
    data: initialData(),
    setTier: (t) => set((s) => { s.tier = t; }),
    setCay: (y) => set((s) => { s.cayStart = y; }),
    setRole: (r) => set((s) => { s.role = r; }),
    setProgram: (p) => set((s) => { s.program = p; }),
    setWhatIf: (w) => set((s) => { s.whatIf = { ...s.whatIf, ...w }; }),
    resetWhatIf: () => set((s) => { s.whatIf = { ...NO_WHAT_IF }; }),
    openDrawer: (id) => set((s) => { s.drawerRow = id; }),
    closeDrawer: () => set((s) => { s.drawerRow = null; }),
    notify: (msg) => set((s) => { s.toast = { id: ++toastId, msg }; }),
    mutate: (fn) => set((s) => { fn(s.data); }),
    resetData: () => set((s) => { s.data = initialData(); s.whatIf = { ...NO_WHAT_IF }; }),
  })),
);

/** Derived readiness model for the current tier, data and what-if overlay. */
export function useModel() {
  const data = useStore((s) => s.data);
  const tier = useStore((s) => s.tier);
  const w = useStore((s) => s.whatIf);
  return useMemo(() => deriveModel(data, tier, w), [data, tier, w]);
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
