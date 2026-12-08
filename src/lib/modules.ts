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
  { id: 'M15', name: 'Roles, Sign-off and Audit Trail', nav: 'Admin', path: '/admin', reality: 'CONCEPT', priority: 'P2', scope: 'SAR Part C declaration', built: true },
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
  M15: {
    plain: 'Who can sign in and what each role may do, plus the record of every action, and the controls to reset or move the demo data.',
    tryIt: ['Open Users: see invited and suspended accounts, invite someone and read their one-time code.', 'Open What each role can do: the grid the whole app obeys.', 'Open Audit trail: filter by person or kind of action and download it as CSV.', 'Open Demo data: export the workspace, import it on another laptop, or reset to the starting demo.'],
    say: 'Every action is attributable, and access follows one published table, so the college can see who may do what and who did what.',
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
  /** What this role can do, in one line, for the sign-in page. */
  scope: string;
  editable: ModuleId[];
  /** Modules this role can open. Others are hidden from the nav and blocked by the route guard. */
  nav: ModuleId[];
  /** Has a tailored /home page. */
  home: boolean;
  /** Sees the unbuilt (P1/P2) modules in the nav. */
  seesPlanned: boolean;
  /** Show the eligibility strip under the top bar. */
  strip: boolean;
  /** May switch between branches (departments). HoD and Professor are tied to one branch. */
  switchBranch: boolean;
}

const ALL_BUILT: ModuleId[] = ['M0', 'M1', 'M2', 'M4', 'M6', 'M7', 'M11', 'M13', 'M15'];
const COLLEGE_NAV: ModuleId[] = ['M1', 'M2', 'M4', 'M6', 'M7', 'M11', 'M13', 'M15'];

/** Role changes the landing page, the navigation, the branch scope and which cards are editable. No authentication. */
export const ROLES: RoleMeta[] = [
  { id: 'director', label: 'Director', persona: 'Director (college level)', landing: '/home', cares: 'Which branches are on track, what is delayed and who it is waiting on', scope: 'You see all branches and can open any one.', editable: ['M1'], nav: COLLEGE_NAV, home: true, seesPlanned: true, strip: true, switchBranch: true },
  { id: 'dean', label: 'Dean', persona: 'Dean (college level)', landing: '/home', cares: 'Which branches are on track, what is delayed and who it is waiting on', scope: 'You see all branches, with the same view as the Director.', editable: ['M1'], nav: COLLEGE_NAV, home: true, seesPlanned: true, strip: true, switchBranch: true },
  { id: 'hod', label: 'Head of Department', persona: 'Head of Department', landing: '/home', cares: "Your department's numbers, and what your professors have not finished", scope: 'You see your own department in full detail.', editable: ['M4', 'M7', 'M11'], nav: ['M1', 'M2', 'M4', 'M6', 'M7', 'M11', 'M15'], home: true, seesPlanned: false, strip: true, switchBranch: false },
  { id: 'faculty', label: 'Professor', persona: 'Professor', landing: '/home', cares: 'Your courses, and what is still pending in each one', scope: 'You see your own courses only. Use the tabs to switch between them.', editable: ['M4', 'M11'], nav: ['M4', 'M11'], home: true, seesPlanned: false, strip: false, switchBranch: false },
  { id: 'iqac', label: 'IQAC Coordinator', persona: 'IQAC Coordinator', landing: '/', cares: 'Completeness, deadlines and one place for evidence', scope: 'You see everything in all branches and can edit it.', editable: ALL_BUILT, nav: ALL_BUILT, home: false, seesPlanned: true, strip: true, switchBranch: true },
  { id: 'registrar', label: 'Registrar', persona: 'Registrar (admissions, HR, exam cell, research cell)', landing: '/home', cares: 'The files you need to provide, and for which year', scope: 'You see only the files the Registrar office must provide.', editable: ['M6', 'M11'], nav: ['M6', 'M11'], home: true, seesPlanned: false, strip: false, switchBranch: false },
  { id: 'tnp', label: 'Training and Placement', persona: 'Training and Placement officer', landing: '/home', cares: 'The files you need to provide, and for which year', scope: 'You see only the files the Training and Placement cell must provide.', editable: ['M6', 'M11'], nav: ['M6', 'M11'], home: true, seesPlanned: false, strip: false, switchBranch: false },
  { id: 'library', label: 'Librarian', persona: 'Librarian', landing: '/home', cares: 'The files you need to provide, and for which year', scope: 'You see only the files the Library must provide.', editable: ['M6', 'M11'], nav: ['M6', 'M11'], home: true, seesPlanned: false, strip: false, switchBranch: false },
  { id: 'accounts', label: 'Accounts', persona: 'Accounts officer', landing: '/home', cares: 'The files you need to provide, and for which year', scope: 'You see only the files the Accounts office must provide.', editable: ['M6', 'M11'], nav: ['M6', 'M11'], home: true, seesPlanned: false, strip: false, switchBranch: false },
  { id: 'consultant', label: 'External consultant', persona: 'External consultant (read-only)', landing: '/', cares: 'Mock scoring and comments', scope: 'You can see everything but not change it.', editable: [], nav: ALL_BUILT, home: false, seesPlanned: true, strip: true, switchBranch: true },
];

export const roleById = (id: RoleId): RoleMeta => ROLES.find((r) => r.id === id)!;

/** Route guard: may this role open this path? /home, /pending, /inbox and /guide are open to everyone signed in. */
export function canOpen(role: RoleId, pathname: string): boolean {
  const r = roleById(role);
  if (pathname === '/guide' || pathname === '/pending' || pathname === '/inbox') return true;
  if (pathname === '/home') return r.home;
  if (pathname.startsWith('/planned/')) return r.seesPlanned;
  const m = MODULES.find((x) => x.path === pathname);
  return m ? r.nav.includes(m.id) : true;
}

export interface ModuleSummary {
  /** What the module is, in two sentences. */
  summary: string;
  /** What it will do for the user. */
  does: string[];
  /** Which build phase it belongs to. */
  phase: string;
  /** Used when the module carries no marks of its own. */
  noMarks?: string;
}

/** Short summaries for modules that are planned but not built, shown on their placeholder pages. */
export const MODULE_SUMMARY: Partial<Record<ModuleId, ModuleSummary>> = {
  M3: {
    summary: 'Criterion 1 covers the outcome-based curriculum: vision and mission, programme outcomes, curriculum design and how it is reviewed. This module keeps the PEOs, POs and curriculum mapping in one place.',
    does: ['Maintain vision, mission, PEOs and POs with the approval trail', 'Map courses to outcomes and show coverage gaps', 'Track curriculum revisions and stakeholder feedback'],
    phase: 'P1 (second build wave)',
  },
  M5: {
    summary: 'Criteria 2 and 3.1 to 3.6 cover teaching-learning and assessment: how courses are delivered and how students are assessed. The module collects the evidence and scores it against the manual.',
    does: ['Record course delivery plans and assessment methods', 'Check question papers and assignments against course outcomes', 'Link the evidence to the right sub-criteria'],
    phase: 'P1 (second build wave)',
  },
  M8: {
    summary: 'Criterion 7 covers facilities and technical support: laboratories, equipment, library and the staff who run them. The module tracks adequacy and maintenance.',
    does: ['List laboratories, equipment and utilisation', 'Track technical staff and maintenance records', 'Score adequacy against the manual'],
    phase: 'P2 (later build wave)',
  },
  M9: {
    summary: 'Criterion 8 covers continuous improvement: acting on gaps found in outcomes and audits and showing the result. The module turns gaps from attainment and eligibility into tracked actions.',
    does: ['Receive improvement actions queued from the attainment and eligibility screens', 'Assign owners and due dates and show closure', 'Show before and after evidence for the visiting team'],
    phase: 'P1 (second build wave)',
  },
  M10: {
    summary: 'Criterion 9 covers student support and governance: mentoring, grievance handling, governing bodies and policies. It has 14 sub-criteria, so the module is a structured checklist.',
    does: ['Capture policies, committees and minutes against each sub-criterion', 'Track student support schemes and outcomes', 'Show which sub-criteria still lack evidence'],
    phase: 'P1 (second build wave)',
  },
  M12: {
    summary: 'Visit-day mode and mock evaluation prepare the college for the NBA visit: the schedule, who presents what, and a practice scoring run.',
    does: ['Show the visit schedule and who is responsible for each slot', 'Open the right evidence file in one click during the visit', 'Run a mock evaluation and list weak spots'],
    phase: 'P1 (second build wave)',
    noMarks: 'No marks of its own. It supports every criterion during the visit.',
  },
  M14: {
    summary: 'The integration hub lets the college bring data in from existing systems (ERP, exam results, library) through an import file instead of typing it again.',
    does: ['Import student, faculty and result data from files', 'Match imported data to the right screens', 'Show what was imported and when'],
    phase: 'P2 (later build wave)',
    noMarks: 'No marks of its own. It feeds data to other modules.',
  },
  M15: {
    summary: 'Roles, sign-off and audit trail make the product accountable: who entered what, who approved it, and the declaration that goes with the SAR.',
    does: ['Real user accounts and role assignment', 'Sign-off steps before submission', 'A history of every change'],
    phase: 'P2 (later build wave)',
    noMarks: 'No marks of its own. It governs how the submission is approved.',
  },
};
