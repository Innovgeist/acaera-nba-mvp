/**
 * Sample data pack (spec Section 6): "Demo College of Engineering, Lucknow" — entirely fictional.
 * Aggregates only: no student-level records, no real faculty names, no PAN or other personal identifiers.
 * Faculty are pseudonymised as F-001 .. F-037.
 */
import type {
  AdmissionYear, CourseSheet, DataState, Dept, EvidenceFile, Faculty, FacultyAttr, FdpEntry, FileStatus, VisitingEntry,
} from '../types';

/* ------------------------------------------------------------------ roster */

/**
 * Built so that, per year (CAYm2, CAYm1, CAY):
 *   headcount 29 / 31 / 33, PhD 7 / 8 / 9, M.Tech 22 / 23 / 24,
 *   Professors 2 / 3 / 3, Associates 5 / 5 / 6, Assistants 22 / 23 / 24,
 * and CSE tenure buckets at CAY of A3 B4 C4 D3 E8 (22 faculty).
 */
function buildRoster(): Faculty[] {
  const out: Faculty[] = [];
  let n = 0;
  const asst: FacultyAttr = { deg: 'M.Tech', desig: 'Assistant Professor' };
  const assoc: FacultyAttr = { deg: 'PhD', desig: 'Associate Professor' };
  const prof: FacultyAttr = { deg: 'PhD', desig: 'Professor' };
  const add = (dept: Dept, joinK: number, attrs: [FacultyAttr, FacultyAttr, FacultyAttr], leaveK?: number) => {
    n += 1;
    out.push({
      id: `F-${String(n).padStart(3, '0')}`, dept, nature: 'Regular', fullTime: true, joinK, leaveK, attrs,
      counts: true, countReason: 'Teaching load, full-time', firstYearOnly: false,
    });
  };
  const same = (a: FacultyAttr): [FacultyAttr, FacultyAttr, FacultyAttr] => [a, a, a];

  // A: joined CAY
  for (let i = 0; i < 3; i++) add('CSE', 0, same(asst));
  // B: joined CAYm1 (first CSE hire is a PhD Professor)
  add('CSE', 1, same(prof));
  for (let i = 0; i < 3; i++) add('CSE', 1, same(asst));
  add('IT', 1, same(asst));
  // C: joined CAYm2
  for (let i = 0; i < 4; i++) add('CSE', 2, same(asst));
  for (let i = 0; i < 2; i++) add('IT', 2, same(asst));
  // D: joined CAYm3
  for (let i = 0; i < 3; i++) add('CSE', 3, same(asst));
  for (let i = 0; i < 2; i++) add('IT', 3, same(asst));
  // E: joined CAYm4 or earlier
  add('CSE', 8, same(prof));
  add('CSE', 7, same(assoc));
  add('CSE', 6, same(assoc));
  add('CSE', 6, same(assoc));
  add('CSE', 5, [assoc, asst, asst]); // PhD and promotion in CAY
  for (let i = 0; i < 3; i++) add('CSE', 4 + (i % 2), same(asst));
  add('IT', 9, same(prof));
  add('IT', 7, same(assoc));
  add('IT', 6, same(assoc));
  for (let i = 0; i < 3; i++) add('IT', 4 + i, same(asst));
  // leavers (active earlier, not counted in CAY)
  add('CSE', 5, same(asst), 1);
  add('IT', 6, same(asst), 2);
  add('CSE', 7, same(asst), 2);
  add('IT', 5, same(asst), 2);
  return out;
}

/* ------------------------------------------------------------- FDP register */

function buildFdp(roster: Faculty[]): FdpEntry[] {
  const ids = roster.filter((f) => f.leaveK === undefined).map((f) => f.id);
  const out: FdpEntry[] = [];
  const plan: Record<1 | 2 | 3, number[]> = {
    1: [6, 6, 6, 6, 6, 6, 3, 3],
    2: [6, 6, 6, 6, 6, 3, 3, 3],
    3: [6, 6, 6, 6, 6, 3, 3],
  };
  const topics = ['Outcome-based education', 'Data science workshop', 'Cyber security', 'Cloud computing', 'Research methods', 'Pedagogy and assessment'];
  ([1, 2, 3] as const).forEach((yk) => {
    plan[yk].forEach((days, i) => {
      out.push({
        id: `FDP-${yk}-${i + 1}`,
        facultyId: ids[(i * 3 + yk * 2) % ids.length],
        programme: `${topics[(i + yk) % topics.length]} (sample)`,
        days,
        yearK: yk,
      });
    });
  });
  // make faculty ids distinct inside a year (cap is per faculty per year)
  ([1, 2, 3] as const).forEach((yk) => {
    const seen = new Set<string>();
    out.filter((e) => e.yearK === yk).forEach((e, i) => {
      let idx = ids.indexOf(e.facultyId);
      while (seen.has(ids[idx % ids.length])) idx += 1;
      e.facultyId = ids[idx % ids.length];
      seen.add(e.facultyId);
      void i;
    });
  });
  return out;
}

/* ----------------------------------------------------------- evidence files */

const FILE_TABLE: { id: string; title: string; links: string[]; owner: string }[] = [
  { id: 'I.1', title: 'First-year SFR records; first-year faculty details; retention (3 years)', links: ['9.1', '5.5'], owner: 'Registrar / HR' },
  { id: 'I.2', title: 'Mentoring system records and sample mentor diaries', links: ['9.2'], owner: 'IQAC' },
  { id: 'I.3', title: 'Feedback on teaching-learning and facilities, analysis, corrective measures', links: ['9.3'], owner: 'IQAC' },
  { id: 'I.4', title: 'Training, placement cell, start-up and entrepreneurship cell records', links: ['9.4', '9.5'], owner: 'T&P' },
  { id: 'I.5', title: 'Composition of governing bodies, functions, external member attendance', links: ['id:9.6.1/9.6.2'], owner: 'Registrar' },
  { id: 'I.6', title: 'Rules, policies, procedures, academic regulations on the website', links: ['id:9.6.2/9.6.3'], owner: 'Registrar' },
  { id: 'I.7', title: 'Budget allocation and utilisation (college and program), CA-audited statements', links: ['9.7', '9.8'], owner: 'Accounts' },
  { id: 'I.8', title: 'Library, digital library and self-learning facilities', links: ['9.9', '2.6'], owner: 'Librarian' },
  { id: 'I.9', title: 'Faculty Performance Appraisal and Development System and implementation', links: ['9.13'], owner: 'HR' },
  { id: 'I.10', title: 'E-governance, strategic plan, SDG initiatives, innovative initiatives, outreach', links: ['9.10', '9.11', '9.12', '9.14', 'id:—/9.6.1'], owner: 'IQAC' },
  { id: 'P.1', title: 'Process of defining vision, mission, PEO, PSO; PEO matrix justification', links: ['1.1.3', '1.1.5', '1.3.1'], owner: 'HoD' },
  { id: 'P.2', title: 'Dissemination of vision, mission, PEO, PO, PSO; awareness programs', links: ['1.1.4'], owner: 'HoD' },
  { id: 'P.3', title: 'Curriculum records, components, compliance structure and process', links: ['1.2'], owner: 'HoD' },
  { id: 'P.4', title: 'Quality of curriculum; education-policy initiatives at program level', links: ['1.2.4'], owner: '' },
  { id: 'P.5', title: 'Course outcomes for all courses; course to PO/PSO mapping', links: ['1.3.2', '1.4.1', '1.4.2', '1.5'], owner: 'HoD / Faculty' },
  { id: 'P.6', title: 'Instructional methods and pedagogical initiatives; support for weak and bright students', links: ['2.1'], owner: 'HoD' },
  { id: 'P.7', title: 'Industry-institute partnerships, internships, summer training; impact', links: ['2.3', '2.8'], owner: 'HoD' },
  { id: 'P.8', title: 'Capstone, mini/micro projects, rubrics and outcomes', links: ['2.2', '2.4', '3.5'], owner: 'Project coordinator' },
  { id: 'P.9', title: 'Case studies and real-life examples', links: ['2.5'], owner: 'Faculty' },
  { id: 'P.10', title: 'Students certified through MOOCs (SWAYAM/NPTEL etc.)', links: ['2.6'], owner: 'Faculty' },
  { id: 'P.11', title: 'Complex engineering problems with sustainability goals; department SDG initiatives', links: ['2.7', '3.6'], owner: 'HoD' },
  { id: 'P.12', title: 'PO/PSO assessment tools, attainment, observations, actions', links: ['3.8', '8.1.2'], owner: 'HoD / IQAC' },
  { id: 'P.13', title: 'Quality of continuous internal evaluation and semester end examination', links: ['3.1', '3.2'], owner: 'Faculty' },
  { id: 'P.14', title: 'Course file: delivery plan, question papers, answer scripts, assignments, reports, lab list', links: ['2.1', '3.1', '3.2', '3.3', '3.4'], owner: 'Faculty' },
  { id: 'P.15', title: 'CO assessment tools, attainment for all courses, observations, actions', links: ['3.7', '8.1.1'], owner: 'Faculty / HoD' },
  { id: 'P.16', title: 'Seats filled by quota; quality of admitted students, 3 years', links: ['4.1'], owner: 'Admissions' },
  { id: 'P.17', title: 'Success rate, academic performance of years 1 to 3, improvement over 3 years', links: ['4.2', '4.3', '4.4', '4.5', '8.4'], owner: 'Exam cell' },
  { id: 'P.18', title: 'Placement, higher studies, entrepreneurship lists, 3 years', links: ['4.6'], owner: 'T&P' },
  { id: 'P.19', title: 'Professional societies and events organised by the department', links: ['4.7.1'], owner: 'HoD' },
  { id: 'P.20', title: 'Technical magazines, newsletters; student participation, publications, awards', links: ['4.7.2', '4.7.3', '4.7.4'], owner: 'HoD' },
  { id: 'P.21', title: 'SFR, qualifications, designations, visiting faculty, appointment letters, retention', links: ['5.1', '5.2', '5.3', '5.4', '5.5', '8.3'], owner: 'HR' },
  { id: 'P.22', title: 'Faculty memberships, FDP/STTP/NPTEL participation, FDPs organised, MOOC contributions', links: ['6.1.1', '6.1.2', '6.1.3', '6.1.4'], owner: 'HoD' },
  { id: 'P.23', title: 'Faculty support for student innovation; faculty internship and industry collaboration', links: ['6.1.5', '6.1.6'], owner: 'HoD' },
  { id: 'P.24', title: 'Publications, books, patents, models, PhD enrolments, R&D and consultancy letters, seed money', links: ['6.2'], owner: 'Research cell' },
  { id: 'P.25', title: 'Labs, project and research labs, industry-supported labs, additional facilities', links: ['7.1', '7.2', '7.5'], owner: 'Lab in-charges' },
  { id: 'P.26', title: 'Lab maintenance and safety measures', links: ['7.3', '7.4'], owner: 'Lab in-charges' },
  { id: 'P.27', title: 'Non-teaching staff records: appointment letters, degrees, skill upgrades', links: ['7.1'], owner: '' },
  { id: 'P.28', title: 'Academic audits and corrective measures; improvement in faculty qualification', links: ['8.2', '8.3'], owner: 'IQAC' },
];

const NOT_STARTED = ['I.9', 'P.4', 'P.9', 'P.23', 'P.27'];
const IN_PROGRESS = ['I.3', 'I.10', 'P.2', 'P.7', 'P.11', 'P.19', 'P.25', 'P.28'];
const STALE = ['P.17'];
const UPLOADED = ['I.2', 'I.4', 'P.5', 'P.12', 'P.15', 'P.20', 'P.22', 'P.26'];

function buildFiles(): EvidenceFile[] {
  return FILE_TABLE.map((f, i) => {
    let status: FileStatus = 'reviewed';
    if (NOT_STARTED.includes(f.id)) status = 'not_started';
    else if (IN_PROGRESS.includes(f.id)) status = 'in_progress';
    else if (STALE.includes(f.id)) status = 'stale';
    else if (UPLOADED.includes(f.id)) status = 'uploaded';

    let coverage: [boolean, boolean, boolean] = [true, true, true];
    if (status === 'not_started') coverage = [false, false, false];
    if (status === 'in_progress') coverage = i % 2 === 0 ? [true, true, false] : [true, false, false];
    if (status === 'stale') coverage = [false, true, true];

    const day = 3 + ((i * 5) % 24);
    return {
      id: f.id, scope: f.id.startsWith('I.') ? 'Institute' : 'Program', title: f.title, links: f.links, owner: f.owner,
      status, coverage,
      updated: status === 'not_started' ? '—' : status === 'stale' ? '12 Mar 2025' : `${String(day).padStart(2, '0')} Nov 2026`,
      evidence: status === 'not_started' ? 0 : status === 'in_progress' ? 1 + (i % 2) : 3 + (i % 4),
      note: status === 'stale' ? 'Success-rate evidence is older than CAYm3.' : '',
      uploads: [],
    };
  });
}

/* ------------------------------------------------------------------ courses */

const courses = (): CourseSheet[] => [
  {
    code: 'CS301', title: 'Data Structures', sem: 3, studyYear: 2, faculty: 'Faculty F-014', roll: 60, assessed: 58,
    instruments: [
      { name: 'CIE tests', weight: 20 }, { name: 'Assignments', weight: 10 }, { name: 'Laboratory', weight: 20 }, { name: 'Semester end exam', weight: 50 },
    ],
    indirect: 2.4,
    locked: false,
    cos: [
      { id: 'CO1', statement: 'Implement linear data structures: arrays, stacks, queues and linked lists.', questions: 'T1-Q1, T1-Q3, A1', pct: 78, map: { PO1: 3, PO2: 2, PSO1: 3 } },
      { id: 'CO2', statement: 'Apply recursion and tree traversals to structured data.', questions: 'T1-Q5, T2-Q1, A2', pct: 66, map: { PO1: 2, PO3: 3, PO5: 1, PSO1: 2 } },
      { id: 'CO3', statement: 'Analyse time and space complexity of algorithms.', questions: 'T2-Q2, T2-Q4', pct: 58, map: { PO2: 3, PO3: 2, PO4: 1 } },
      { id: 'CO4', statement: 'Construct balanced trees and hash tables for lookup problems.', questions: 'T2-Q5, L3, L4', pct: 72, map: { PO1: 2, PO5: 3, PSO2: 3 } },
      { id: 'CO5', statement: 'Evaluate graph algorithms for connectivity and shortest paths.', questions: 'SEE-Q6, SEE-Q7', pct: 45, map: { PO3: 2, PO4: 3 } },
    ],
  },
  {
    code: 'CS302', title: 'Computer Networks', sem: 5, studyYear: 3, faculty: 'Faculty F-021', roll: 62, assessed: 12,
    instruments: [
      { name: 'CIE tests', weight: 20 }, { name: 'Assignments', weight: 10 }, { name: 'Laboratory', weight: 20 }, { name: 'Semester end exam', weight: 50 },
    ],
    indirect: 2.3,
    locked: false,
    cos: [
      { id: 'CO1', statement: 'Explain layered network architectures and protocol functions.', questions: 'T1-Q1, T1-Q2', pct: 72, map: { PO1: 3, PO2: 2, PSO1: 2 } },
      { id: 'CO2', statement: 'Design subnetting and routing schemes for a given topology.', questions: 'T1-Q4, A1', pct: 64, map: { PO3: 3, PO5: 2 } },
      { id: 'CO3', statement: 'Analyse transport-layer performance under congestion.', questions: 'T2-Q1', pct: 55, map: { PO2: 2, PO4: 3 } },
      { id: 'CO4', statement: 'Configure and troubleshoot a small switched network.', questions: 'L1, L2', pct: 68, map: { PO1: 2, PSO2: 3 } },
    ],
  },
];

/* ------------------------------------------------------------------- state */

const admissions = (): AdmissionYear[] => {
  const n1 = [104, 99, 96, 110, 112, 108, 104];
  // sanctioned intake of the batches that graduated as LYGm1 / LYGm2 was lower (see spec note on A = 124 / 122)
  const n = [120, 120, 120, 120, 120, 118, 116];
  return n1.map((v, i) => ({ n: n[i], n1: v, n2: 6, n3: 0, n4: 0, n5: 0, n6: 0 }));
};

export function initialData(): DataState {
  const roster = buildRoster();
  return {
    institute: {
      name: 'Demo College of Engineering, Lucknow (fictional)', established: 2009, location: 'Lucknow, Uttar Pradesh',
      address: 'Demo Campus Road, Lucknow (fictional address)', website: 'https://demo-college.example', email: 'nba.cell@demo-college.example',
      phone: '+91 00000 00000 (fictional)', head: 'Principal (fictional)', headDesignation: 'Principal', headAppointment: 'Regular',
      coordinator: 'IQAC / NBA Coordinator (fictional)', university: 'State Technical University (fictional)',
      type: 'Non-Autonomous (Affiliated)', ownership: 'Self-financing', programTitleMatches: true, programFullTime: true,
    },
    programs: [
      { level: 'UG', name: 'B.Tech Computer Science and Engineering', start: 2009, closure: '—', dept: 'Computer Science and Engineering', intake: [120, 120, 120, 120, 120], approval: '2025-26' },
      { level: 'UG', name: 'B.Tech Information Technology', start: 2012, closure: '—', dept: 'Information Technology', intake: [60, 60, 60, 60, 60], approval: '2025-26' },
    ],
    allied: ['B.Tech Information Technology'],
    admissions: admissions(),
    batchB: [98, 94, 87],
    api: [
      [{ gpa: 6.9, successful: 100, appeared: 112 }, { gpa: 6.8, successful: 97, appeared: 110 }, { gpa: 6.7, successful: 92, appeared: 108 }],
      [{ gpa: 7.1, successful: 108, appeared: 112 }, { gpa: 7.0, successful: 104, appeared: 110 }, { gpa: 6.9, successful: 101, appeared: 109 }],
      [{ gpa: 7.3, successful: 110, appeared: 112 }, { gpa: 7.2, successful: 106, appeared: 109 }, { gpa: 7.1, successful: 103, appeared: 107 }],
    ],
    placement: [
      { x: 78, y: 8, z: 2, fsRaw: 118 },
      { x: 72, y: 7, z: 1, fsRaw: 114 },
      { x: 66, y: 6, z: 0, fsRaw: 110 },
    ],
    students: [0, 1, 2].map(() => ({ cse: [126, 126, 126] as [number, number, number], it: [63, 63, 63] as [number, number, number] })),
    roster,
    visiting: [
      { id: 'V-01', designation: 'Adjunct Professor', org: 'Software firm (fictional)', courses: 'Cloud computing', type: 'Adjunct', hours: [30, 25, 20] },
      { id: 'V-02', designation: 'Visiting Faculty', org: 'Research institute (fictional)', courses: 'Machine learning', type: 'Visiting', hours: [20, 20, 10] },
      { id: 'V-03', designation: 'Visiting Faculty', org: 'Industry expert (fictional)', courses: 'Cyber security', type: 'Visiting', hours: [12, 10, 8] },
    ] as VisitingEntry[],
    visitingProvision: false,
    fdp: buildFdp(roster),
    contrib: {
      resourcePersons: [4, 3, 4],
      moocCertified: [10, 8, 6],
      fdpOrganised: [1, 2, 1],
      innovationMentors: [9, 7, 5],
      industryExposure: [7, 6, 4],
      publications: [{ j: 14, c: 22, b: 2 }, { j: 11, c: 18, b: 1 }, { j: 9, c: 15, b: 1 }],
      patents: { granted: 1, published: 3, models: 4 },
      sponsoredLakh: 7.2,
      consultancyLakh: 3.6,
      seedLakh: 3.5,
      seedUtilisation: 3,
    },
    hod: { regular: true, phd: true },
    aicteLetters: 5,
    courses: courses(),
    att: {
      completenessPct: 75, l3: 70, l2: 60, l1: 50, wDirect: 80, target: 2.0, assessmentThreshold: 60,
      rationale: 'Levels 1/2/3 need 50% / 60% / 70% of assessed students at or above the 60% mark threshold. Target level 2.0 follows the department process document reviewed by the IQAC.',
      approved: '14 Jul 2025 (sample)',
      indirect: {
        PO1: { value: 2.4, source: 'Exit survey, CAYm1 batch' }, PO2: { value: 2.2, source: 'Exit survey, CAYm1 batch' },
        PO3: { value: 2.5, source: 'Employer survey, 2025' }, PO4: { value: 2.0, source: 'Alumni survey, 2025' },
        PO5: { value: 2.6, source: 'Employer survey, 2025' }, PSO1: { value: 2.7, source: 'Exit survey, CAYm1 batch' },
        PSO2: { value: 2.5, source: 'Alumni survey, 2025' },
      },
    },
    files: buildFiles(),
    actions: [],
  };
}

export const POS = Array.from({ length: 11 }, (_, i) => `PO${i + 1}`);
export const PSOS = ['PSO1', 'PSO2', 'PSO3'];
