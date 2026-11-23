import type { Tier } from './lib/nba';
export type { Tier };

export type RoleId = 'iqac' | 'director' | 'dean' | 'hod' | 'faculty' | 'office' | 'consultant';
export type BranchId = 'CSE' | 'IT' | 'ECE' | 'MECH';

/** Demo sign-in session. No authentication: just who the presenter is pretending to be. */
export interface Session {
  role: RoleId;
  /** For HoD and Professor this is fixed; others may switch branch. */
  branch: BranchId;
  /** Professor id such as F-014 (faculty role only). */
  person?: string;
}
export type Reality = 'PARTLY LIVE' | 'CONCEPT';

export type Degree = 'PhD' | 'M.Tech';
export type Desig = 'Professor' | 'Associate Professor' | 'Assistant Professor';
export type Dept = 'CSE' | 'IT';

export interface FacultyAttr {
  deg: Degree;
  desig: Desig;
}

/** Offsets are years before CAY: 0 = CAY, 1 = CAYm1 ... Names are pseudonymised; PAN is never stored. */
export interface Faculty {
  id: string;
  dept: Dept;
  nature: 'Regular' | 'Contract';
  fullTime: boolean;
  /** offset of the year of joining (0 = joined in CAY); tenure at CAY in whole years */
  joinK: number;
  /** offset of the last active year (undefined = still associated) */
  leaveK?: number;
  /** attributes at CAY, CAYm1, CAYm2 (CAYm3 and earlier reuse CAYm2) */
  attrs: [FacultyAttr, FacultyAttr, FacultyAttr];
  counts: boolean;
  countReason: string;
  firstYearOnly: boolean;
}

export interface AdmissionYear {
  n: number; n1: number; n2: number; n3: number; n4: number; n5: number; n6: number;
}

export interface ApiInput { gpa: number; successful: number; appeared: number }
export interface PlacementBatch { x: number; y: number; z: number; fsRaw: number }
export interface StudentsYear { cse: [number, number, number]; it: [number, number, number] }

export interface VisitingEntry {
  id: string; designation: string; org: string; courses: string; type: 'Adjunct' | 'Visiting' | 'PoP';
  hours: [number, number, number]; // CAY, CAYm1, CAYm2
}
export interface FdpEntry { id: string; facultyId: string; programme: string; days: number; yearK: 1 | 2 | 3 }

export interface Contrib {
  resourcePersons: [number, number, number];
  moocCertified: [number, number, number];
  fdpOrganised: [number, number, number];
  innovationMentors: [number, number, number];
  industryExposure: [number, number, number];
  publications: { j: number; c: number; b: number }[]; // CAYm1..CAYm3
  patents: { granted: number; published: number; models: number };
  sponsoredLakh: number;
  consultancyLakh: number;
  seedLakh: number;
  seedUtilisation: number;
}

export interface CourseCO {
  id: string; statement: string; questions: string; pct: number;
  /** strength 0..3 keyed by outcome code PO1..PO11, PSO1..PSO3 */
  map: Record<string, number>;
}
export interface CourseSheet {
  code: string; title: string; sem: number; studyYear: number; faculty: string;
  roll: number; assessed: number;
  instruments: { name: string; weight: number }[];
  cos: CourseCO[];
  indirect: number;
  locked: boolean;
}
export interface AttConfig {
  completenessPct: number;
  l3: number; l2: number; l1: number;
  wDirect: number; // 0..100
  target: number;
  assessmentThreshold: number;
  rationale: string;
  approved: string;
  /** program-level indirect (survey) values per outcome */
  indirect: Record<string, { value: number; source: string }>;
}

export type FileStatus = 'not_started' | 'in_progress' | 'uploaded' | 'reviewed' | 'stale';
export interface EvidenceFile {
  id: string; scope: 'Institute' | 'Program'; title: string;
  links: string[];
  owner: string; status: FileStatus;
  coverage: [boolean, boolean, boolean]; // CAYm1, CAYm2, CAYm3
  updated: string; evidence: number; note: string;
  uploads: string[];
}

export interface ImprovementAction {
  id: string; source: 'CO' | 'PO/PSO' | 'Gate'; from: 'M2' | 'M4';
  title: string; detail: string; measured?: string; target?: string; course?: string;
  draft?: string; approved?: boolean;
}

export interface InstituteProfile {
  name: string; established: number; location: string; address: string; website: string; email: string; phone: string;
  head: string; headDesignation: string; headAppointment: string; coordinator: string; university: string;
  type: string; ownership: string; programTitleMatches: boolean; programFullTime: boolean;
}

export interface ProgramRow {
  level: 'UG' | 'PG'; name: string; start: number; closure: string; dept: string; intake: number[]; approval: string;
}

export interface DataState {
  institute: InstituteProfile;
  programs: ProgramRow[];
  allied: string[];
  admissions: AdmissionYear[]; // offsets 0..6
  batchB: [number, number, number]; // graduated in stipulated time: LYG, LYGm1, LYGm2
  api: ApiInput[][]; // [studyYear 0..2][CAYm1..CAYm3]
  placement: PlacementBatch[]; // LYG, LYGm1, LYGm2
  students: StudentsYear[]; // CAY, CAYm1, CAYm2
  roster: Faculty[];
  visiting: VisitingEntry[];
  visitingProvision: boolean;
  fdp: FdpEntry[];
  contrib: Contrib;
  hod: { regular: boolean; phd: boolean };
  aicteLetters: number;
  courses: CourseSheet[];
  att: AttConfig;
  files: EvidenceFile[];
  actions: ImprovementAction[];
}

export interface WhatIf {
  extraPhd: number;
  extraOther: number;
  placementDelta: number;
  intakeDelta: number;
}
