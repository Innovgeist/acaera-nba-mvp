import type { Reality, RoleId } from '../types';

export type ModuleId = 'M0' | 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6' | 'M7' | 'M8' | 'M9' | 'M10' | 'M11' | 'M12' | 'M13' | 'M14' | 'M15';

export interface ModuleMeta {
  id: ModuleId;
  name: string;
  nav: string;
  path: string;
  reality: Reality;
  priority: 'P0' | 'P1' | 'P2';
  scope: string;
  built: boolean;
  criteria?: number[];
}

/** Spec Section 3.1 (reality tags and priorities exactly as specified). */
export const MODULES: ModuleMeta[] = [
  { id: 'M0', name: 'Shell, Setup and Tier Toggle', nav: 'Setup', path: '/setup', reality: 'CONCEPT', priority: 'P0', scope: 'Part A of SAR / DCS Part A; Annexure III (allied departments)', built: true },
  { id: 'M1', name: 'Readiness Dashboard', nav: 'Dashboard', path: '/', reality: 'CONCEPT', priority: 'P0', scope: 'All 9 criteria; award rules (Tier I manual 4.2)', built: true },
  { id: 'M2', name: 'Eligibility and Pre-Qualifier Checker', nav: 'Eligibility', path: '/eligibility', reality: 'CONCEPT', priority: 'P0', scope: 'Pre-qualifiers (Annexure I); award conditions 4.2.1 and 4.2.2', built: true },
  { id: 'M3', name: 'Criterion 1 - Outcome-Based Curriculum', nav: 'Curriculum', path: '/planned/M3', reality: 'PARTLY LIVE', priority: 'P1', scope: '1.1 to 1.5 (120 marks)', built: false, criteria: [1] },
  { id: 'M5', name: 'Teaching-Learning and Assessment Evidence', nav: 'Teaching and Assessment', path: '/planned/M5', reality: 'PARTLY LIVE', priority: 'P1', scope: 'Criterion 2 (120 marks) and 3.1 to 3.6 (70 marks)', built: false, criteria: [2, 3] },
  { id: 'M4', name: 'CO-PO Attainment and Closing the Loop', nav: 'Attainment', path: '/attainment', reality: 'PARTLY LIVE', priority: 'P0', scope: '3.7.1, 3.7.2, 3.8 (75 marks) and feeds 8.1.1, 8.1.2 (40 marks)', built: true },
  { id: 'M6', name: 'Student Performance Calculators', nav: 'Student Performance', path: '/performance', reality: 'CONCEPT', priority: 'P0', scope: 'Criterion 4 (120 marks)', built: true },
  { id: 'M7', name: 'Faculty Information and Contributions', nav: 'Faculty', path: '/faculty', reality: 'CONCEPT', priority: 'P0', scope: 'Criterion 5 (100 marks) and Criterion 6 (120 marks)', built: true },
  { id: 'M8', name: 'Facilities and Technical Support', nav: 'Facilities', path: '/planned/M8', reality: 'CONCEPT', priority: 'P2', scope: 'Criterion 7 (100 marks)', built: false, criteria: [7] },
  { id: 'M9', name: 'Continuous Improvement Tracker', nav: 'Improvement', path: '/planned/M9', reality: 'PARTLY LIVE', priority: 'P1', scope: 'Criterion 8 (80 marks)', built: false, criteria: [8] },
  { id: 'M10', name: 'Student Support and Governance', nav: 'Governance', path: '/planned/M10', reality: 'CONCEPT', priority: 'P1', scope: 'Criterion 9 (120 marks; 14 sub-criteria)', built: false, criteria: [9] },
  { id: 'M11', name: 'Evidence Vault and Visit File Tracker', nav: 'Evidence Vault', path: '/evidence', reality: 'CONCEPT', priority: 'P0', scope: 'Annexure VI: 10 institute files and 28 program files; all criteria', built: true },
  { id: 'M12', name: 'Visit-Day Mode and Mock Evaluation', nav: 'Visit Mode', path: '/planned/M12', reality: 'CONCEPT', priority: 'P1', scope: 'Annexure V visit schedule', built: false },
  { id: 'M13', name: 'SAR and DCS Export Pack', nav: 'Export', path: '/export', reality: 'CONCEPT', priority: 'P0', scope: 'e-SAR tables; Data Capturing Points (DCS) report', built: true },
  { id: 'M14', name: 'Integration Hub (Sidecar Import)', nav: 'Integration', path: '/planned/M14', reality: 'CONCEPT', priority: 'P2', scope: 'Cross-cutting', built: false },
  { id: 'M15', name: 'Roles, Sign-off and Audit Trail', nav: 'Admin', path: '/planned/M15', reality: 'CONCEPT', priority: 'P2', scope: 'SAR Part C declaration', built: false },
];

export const moduleById = (id: ModuleId): ModuleMeta => MODULES.find((m) => m.id === id)!;

export interface RoleMeta {
  id: RoleId;
  label: string;
  landing: string;
  cares: string;
  editable: ModuleId[];
}

/** Spec S0.1 / 3.2: role changes the landing page and which cards are editable. No authentication. */
export const ROLES: RoleMeta[] = [
  { id: 'iqac', label: 'IQAC Coordinator', landing: '/', cares: 'Completeness, deadlines, one place for evidence', editable: ['M0', 'M1', 'M2', 'M4', 'M6', 'M7', 'M11', 'M13'] },
  { id: 'principal', label: 'Principal', landing: '/', cares: 'Will we qualify, for how many years, what is blocking us', editable: ['M1'] },
  { id: 'hod', label: 'Head of Department', landing: '/faculty', cares: "My program's numbers, my faculty's missing documents", editable: ['M4', 'M7', 'M11'] },
  { id: 'faculty', label: 'Faculty', landing: '/attainment', cares: 'Entering course data once; seeing attainment for my courses', editable: ['M4'] },
  { id: 'office', label: 'Office owner (Registrar / T&P / Library / Accounts)', landing: '/evidence', cares: 'Clear asks: which file, which year', editable: ['M6', 'M11'] },
  { id: 'consultant', label: 'External consultant', landing: '/', cares: 'Mock scoring, comments', editable: [] },
];
