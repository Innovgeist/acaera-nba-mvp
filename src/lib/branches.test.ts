import { describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { deriveModel } from './model';
import { countBy, dueDays, statusOf, tasksFor, visibleTo } from './tasks';

describe('branches', () => {
  it('derive finite scores for every branch', () => {
    BRANCHES.forEach((b) => {
      const m = deriveModel(branchData(b.id), 'II');
      expect(Number.isFinite(m.total)).toBe(true);
      expect(m.total).toBeGreaterThan(0);
    });
  });
  it('CSE keeps the spec total', () => {
    expect(deriveModel(branchData('CSE'), 'II').total).toBeCloseTo(698.35, 1);
  });
  it('branches differ', () => {
    const t = BRANCHES.map((b) => deriveModel(branchData(b.id), 'II').total);
    expect(new Set(t.map((x) => x.toFixed(1))).size).toBeGreaterThan(1);
  });
});

describe('pending tasks', () => {
  const build = (id: 'CSE' | 'ECE') => { const d = branchData(id); return tasksFor(id, d, deriveModel(d, 'II'), id === 'CSE'); };
  it('are deterministic', () => {
    expect(build('ECE').map((t) => t.days)).toEqual(build('ECE').map((t) => t.days));
    expect(dueDays('x', 0)).toBe(dueDays('x', 0));
  });
  it('status follows days', () => {
    expect(statusOf(-1)).toBe('overdue');
    expect(statusOf(3)).toBe('due_soon');
    expect(statusOf(20)).toBe('on_track');
  });
  it('scope: professor sees only own course tasks, HoD only own branch', () => {
    const all = [...build('CSE'), ...build('ECE')];
    const prof = visibleTo(all, { role: 'faculty', branch: 'CSE', person: 'F-014' });
    expect(prof.length).toBeGreaterThan(0);
    expect(prof.every((t) => t.professorId === 'F-014' && t.branch === 'CSE')).toBe(true);
    const hod = visibleTo(all, { role: 'hod', branch: 'ECE' });
    expect(hod.every((t) => t.branch === 'ECE')).toBe(true);
    expect(visibleTo(all, { role: 'dean', branch: 'CSE' }).length).toBe(all.length);
    expect(countBy(all).total).toBe(all.length);
  });
  it('professor F-014 teaches more than one CSE course', () => {
    expect(branchData('CSE').courses.filter((c) => c.faculty === 'Faculty F-014').length).toBeGreaterThan(1);
  });
});
