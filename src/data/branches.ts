import type { BranchId, CourseSheet, DataState, FileStatus } from '../types';
import { initialData } from './sample';

export interface Branch {
  id: BranchId;
  name: string;
  program: string;
  /** Professors who teach in this branch (ids only; no names). */
  professors: string[];
  /** Variation applied to the CSE sample so branch dashboards differ. */
  tweak: { phdDemote: number; apiF: number; placeF: number; courseDelta: number; fileSlip: number };
  courses: { code: string; title: string; prof: string; assessed: number; roll: number; sem: number; studyYear: number }[];
}

export const BRANCHES: Branch[] = [
  {
    id: 'CSE', name: 'Computer Science and Engineering', program: 'B.Tech Computer Science and Engineering', professors: ['F-014', 'F-021'],
    tweak: { phdDemote: 0, apiF: 1, placeF: 1, courseDelta: 0, fileSlip: 0 },
    courses: [],
  },
  {
    id: 'IT', name: 'Information Technology', program: 'B.Tech Information Technology', professors: ['F-114', 'F-121'],
    tweak: { phdDemote: 2, apiF: 0.97, placeF: 0.88, courseDelta: -3, fileSlip: 3 },
    courses: [
      { code: 'IT301', title: 'Database Systems', prof: 'F-114', assessed: 57, roll: 58, sem: 3, studyYear: 2 },
      { code: 'IT302', title: 'Web Technologies', prof: 'F-121', assessed: 40, roll: 60, sem: 5, studyYear: 3 },
      { code: 'IT303', title: 'Information Security', prof: 'F-114', assessed: 30, roll: 60, sem: 5, studyYear: 3 },
      { code: 'IT304', title: 'Cloud Computing', prof: 'F-121', assessed: 56, roll: 58, sem: 7, studyYear: 4 },
    ],
  },
  {
    id: 'ECE', name: 'Electronics and Communication Engineering', program: 'B.Tech Electronics and Communication Engineering', professors: ['F-214', 'F-221'],
    tweak: { phdDemote: 6, apiF: 0.84, placeF: 0.62, courseDelta: -8, fileSlip: 7 },
    courses: [
      { code: 'EC301', title: 'Signals and Systems', prof: 'F-214', assessed: 55, roll: 60, sem: 3, studyYear: 2 },
      { code: 'EC302', title: 'Digital Electronics', prof: 'F-221', assessed: 10, roll: 60, sem: 3, studyYear: 2 },
      { code: 'EC303', title: 'VLSI Design', prof: 'F-214', assessed: 22, roll: 58, sem: 5, studyYear: 3 },
      { code: 'EC304', title: 'Communication Systems', prof: 'F-221', assessed: 15, roll: 58, sem: 5, studyYear: 3 },
    ],
  },
  {
    id: 'MECH', name: 'Mechanical Engineering', program: 'B.Tech Mechanical Engineering', professors: ['F-314', 'F-321'],
    tweak: { phdDemote: 4, apiF: 0.9, placeF: 0.75, courseDelta: -5, fileSlip: 5 },
    courses: [
      { code: 'ME301', title: 'Thermodynamics', prof: 'F-314', assessed: 54, roll: 60, sem: 3, studyYear: 2 },
      { code: 'ME302', title: 'Fluid Mechanics', prof: 'F-321', assessed: 35, roll: 60, sem: 3, studyYear: 2 },
      { code: 'ME303', title: 'Machine Design', prof: 'F-314', assessed: 20, roll: 56, sem: 5, studyYear: 3 },
      { code: 'ME304', title: 'Manufacturing Processes', prof: 'F-321', assessed: 52, roll: 56, sem: 5, studyYear: 3 },
    ],
  },
];

export const branchById = (id: BranchId): Branch => BRANCHES.find((b) => b.id === id)!;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Course sheets for non-CSE branches: cloned from the CS301 structure with branch-specific titles, owners and marks. */
function branchCourses(b: Branch, template: CourseSheet): CourseSheet[] {
  return b.courses.map((c, i) => {
    const t = JSON.parse(JSON.stringify(template)) as CourseSheet;
    t.code = c.code;
    t.title = c.title;
    t.sem = c.sem;
    t.studyYear = c.studyYear;
    t.faculty = `Faculty ${c.prof}`;
    t.roll = c.roll;
    t.assessed = c.assessed;
    t.cos = t.cos.map((co, k) => ({ ...co, pct: clamp(co.pct + b.tweak.courseDelta + ((i + k) % 3) * 2 - 2, 25, 92) }));
    return t;
  });
}

/** Extra CSE courses so one professor (F-014) teaches several. Appended after CS301 and CS302 so the spec numbers are unchanged. */
function extraCseCourses(template: CourseSheet): CourseSheet[] {
  const mk = (code: string, title: string, prof: string, assessed: number, sem: number, studyYear: number): CourseSheet => {
    const t = JSON.parse(JSON.stringify(template)) as CourseSheet;
    return { ...t, code, title, faculty: `Faculty ${prof}`, assessed, sem, studyYear, roll: 60 };
  };
  return [mk('CS303', 'Operating Systems', 'F-014', 34, 5, 3), mk('CS304', 'Database Management', 'F-021', 18, 5, 3)];
}

/** Whole-branch dataset. CSE is the spec sample; other branches are deterministic variations of it. */
export function branchData(id: BranchId): DataState {
  const d = initialData();
  const b = branchById(id);
  if (id === 'CSE') {
    d.courses = [...d.courses, ...extraCseCourses(d.courses[0])];
    return d;
  }
  d.programs[0] = { ...d.programs[0], name: b.program, dept: b.name };
  d.programs = [d.programs[0]];
  d.allied = [];
  d.api = d.api.map((yr) => yr.map((a) => ({ ...a, successful: Math.min(a.appeared, Math.round(a.successful * b.tweak.apiF)) })));
  d.placement = d.placement.map((p) => ({ ...p, x: Math.round(p.x * b.tweak.placeF), fsRaw: Math.round(p.fsRaw * b.tweak.placeF) }));
  let left = b.tweak.phdDemote;
  d.roster.forEach((f) => {
    if (left > 0 && f.attrs[0].deg === 'PhD') {
      f.attrs = f.attrs.map((a) => ({ ...a, deg: 'M.Tech' as const })) as typeof f.attrs;
      left -= 1;
    }
  });
  d.courses = branchCourses(b, d.courses[0]);
  // degrade some program files so branches show different pending work
  const slip: FileStatus[] = ['in_progress', 'not_started', 'stale'];
  let n = b.tweak.fileSlip;
  d.files.forEach((f, i) => {
    if (n > 0 && f.scope === 'Program' && f.status === 'reviewed' && i % 3 === 0) {
      const st = slip[n % 3];
      f.status = st;
      f.coverage = st === 'not_started' ? [false, false, false] : st === 'stale' ? [false, true, true] : [true, false, false];
      f.evidence = st === 'not_started' ? 0 : 1;
      f.updated = st === 'not_started' ? '—' : st === 'stale' ? '12 Mar 2025' : f.updated;
      n -= 1;
    }
  });
  return d;
}
