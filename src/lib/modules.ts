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

export interface ModuleHelp {
  /** One plain-English sentence for a non-expert. */
  plain: string;
  /** Things to click during a demo. */
  tryIt: string[];
  /** Suggested talking point for the client. */
  say: string;
}

/** Plain-language help for built modules. Used by the in-app Demo guide and the module header. */
export const MODULE_HELP: Partial<Record<ModuleId, ModuleHelp>> = {
  M0: {
    plain: 'Pick the program, the accreditation tier (I or II), the academic year and who is using the tool.',
    tryIt: ['Flip Tier I / Tier II in the top bar: marks and clause numbers change on every screen.', 'Change Role in the top bar: the landing page and what can be edited change.', 'Use "Restore sample data" on Tier and program to reset all demo edits.'],
    say: 'One setup, and the whole workspace adapts to the college, the NBA tier and the person using it.',
  },
  M1: {
    plain: 'A one-page scoreboard: total out of 1,000, a grade for each of the nine criteria, and what stands between the college and a 6-year award.',
    tryIt: ['Click any criterion tile to see its sub-criteria and marks.', 'Click a line in Top risks to jump to the weak spot.', 'Open What-if simulator, add one PhD faculty member and watch the 30% gate turn green.'],
    say: 'Leadership sees in 10 seconds where the college stands and what to fix first, instead of waiting for a consultant report.',
  },
  M2: {
    plain: 'Checks the entry conditions for NBA and the award rules, and tells you what is blocking a 6-year or 3-year award.',
    tryIt: ['Read the pre-qualifier checklist: each gate shows pass or fail with the reason.', 'Open Gap-closer: it says how many hires or changes are needed to pass a failing gate.'],
    say: 'The college learns early whether it is even eligible, and exactly what closes the gap.',
  },
  M4: {
    plain: 'Turns course marks into Course Outcome and Programme Outcome attainment, the part NBA reviewers examine most closely.',
    tryIt: ['Open Course attainment sheet for CS301 and change a target or a mark.', 'See PO / PSO attainment update. CS302 is a draft and is left out of the roll-up until complete.', 'Open Gap list and hand-off to see unmet outcomes and queue improvement actions.'],
    say: 'Faculty enter course data once; attainment, gaps and improvement actions follow automatically.',
  },
  M6: {
    plain: 'Calculators for Criterion 4 (student performance): admissions, enrolment, success rate, academic results, placement and higher studies.',
    tryIt: ['Change the number of students admitted or placed and watch the marks recompute.', 'Open Success rate to see how the batch base is worked out.'],
    say: 'The formulas from the NBA manual are built in, so no one calculates marks by hand in spreadsheets.',
  },
  M7: {
    plain: 'The faculty roster plus the Criterion 5 and 6 calculators: student-faculty ratio, qualifications, retention, development and research.',
    tryIt: ['Open Faculty roster: staff are shown as F-001 style IDs (no names).', 'Open SFR calculator for the three-year ratio and marks.', 'Change faculty counts and see the dashboard total move.'],
    say: 'Faculty data drives two criteria worth 220 marks; here it is entered once and reused everywhere.',
  },
  M11: {
    plain: 'A tracker for the 38 files the NBA visiting team expects, with status, owner and links to the criteria they support.',
    tryIt: ['Open File tracker and filter by status.', 'Open File detail to see what the file must contain.', 'Check Stale and missing alerts for what needs attention before the visit.'],
    say: 'Visit-readiness becomes a visible checklist with owners, not a scramble the week before.',
  },
  M13: {
    plain: 'Prepares the numbers for the official SAR and DCS submission and checks them for consistency.',
    tryIt: ['Open DCS preview and Consistency checker.', 'Open Export and publish and try the CSV summary and Print / Save as PDF.'],
    say: 'The same data produces the submission tables, so figures cannot disagree between sections.',
  },
};

export const moduleById =(id: ModuleId): ModuleMeta => MODULES.find((m) => m.id === id)!;

export interface RoleMeta {
  id: RoleId;
  label: string;
  /** Who the demo user is (no real names). */
  persona: string;
  landing: string;
  cares: string;
  editable: ModuleId[];
  /** Modules this role can open. Others are hidden from the nav and blocked by the route guard. */
  nav: ModuleId[];
  /** Has a tailored /home page. */
  home: boolean;
  /** Sees the unbuilt (P1/P2) modules in the nav. */
  seesPlanned: boolean;
  /** Show the eligibility strip under the top bar. */
  strip: boolean;
}

const ALL_BUILT: ModuleId[] = ['M0', 'M1', 'M2', 'M4', 'M6', 'M7', 'M11', 'M13'];

/** Spec S0.1 / 3.2: role changes the landing page, the navigation and which cards are editable. No authentication. */
export const ROLES: RoleMeta[] = [
  { id: 'iqac', label: 'IQAC Coordinator', persona: 'IQAC Coordinator', landing: '/', cares: 'Completeness, deadlines, one place for evidence', editable: ALL_BUILT, nav: ALL_BUILT, home: false, seesPlanned: true, strip: true },
  { id: 'principal', label: 'Principal', persona: 'Principal', landing: '/home', cares: 'Will we qualify, for how many years, what is blocking us', editable: ['M1'], nav: ['M1', 'M2', 'M13'], home: true, seesPlanned: false, strip: true },
  { id: 'hod', label: 'Head of Department', persona: 'Head of Department, CSE', landing: '/home', cares: "My program's numbers, my faculty's missing documents", editable: ['M4', 'M7', 'M11'], nav: ['M4', 'M6', 'M7', 'M11'], home: true, seesPlanned: false, strip: true },
  { id: 'faculty', label: 'Faculty', persona: 'Faculty F-014 (CSE)', landing: '/home', cares: 'Entering course data once; seeing attainment for my courses', editable: ['M4'], nav: ['M4'], home: true, seesPlanned: false, strip: false },
  { id: 'office', label: 'Office owner (Registrar / T&P / Library / Accounts)', persona: 'Office owner (Registrar, T&P, Library, Accounts)', landing: '/home', cares: 'Clear asks: which file, which year', editable: ['M6', 'M11'], nav: ['M6', 'M11'], home: true, seesPlanned: false, strip: false },
  { id: 'consultant', label: 'External consultant', persona: 'External consultant (read-only)', landing: '/', cares: 'Mock scoring, comments', editable: [], nav: ALL_BUILT, home: false, seesPlanned: true, strip: true },
];

export const roleById = (id: RoleId): RoleMeta => ROLES.find((r) => r.id === id)!;

/** Route guard: may this role open this path? /home and /guide are open to everyone. */
export function canOpen(role: RoleId, pathname: string): boolean {
  const r = roleById(role);
  if (pathname === '/guide') return true;
  if (pathname === '/home') return r.home;
  if (pathname.startsWith('/planned/')) return r.seesPlanned;
  const m = MODULES.find((x) => x.path === pathname);
  return m ? r.nav.includes(m.id) : true;
}
