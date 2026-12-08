import { describe, expect, it } from 'vitest';
import { ACTIONS, PERMISSIONS, can, denyReason, scopeOf, type Actor } from './access';
import { ROLES } from './modules';
import { OFFICE_ROLES, officeOfOwner, ownsFile } from './offices';
import type { RoleId } from '../types';

const a = (role: RoleId, extra: Partial<Actor> = {}): Actor => ({ role, userId: `u-${role}`, ...extra });

describe('permission table', () => {
  it('has an entry for every role and a doc.view for each', () => {
    for (const r of ROLES) {
      expect(PERMISSIONS[r.id], r.id).toBeDefined();
      expect(scopeOf(r.id, 'doc.view'), r.id).toBeDefined();
    }
  });
  it('gives every action to at least one role', () => {
    for (const act of ACTIONS) expect(ROLES.some((r) => scopeOf(r.id, act.id)), act.id).toBe(true);
  });
  it('lets only the IQAC Coordinator manage users', () => {
    expect(ROLES.filter((r) => can(a(r.id), 'user.manage')).map((r) => r.id)).toEqual(['iqac']);
  });
  it('keeps director, dean and consultant from uploading or reviewing', () => {
    for (const r of ['director', 'dean', 'consultant'] as RoleId[]) {
      for (const act of ['doc.upload', 'doc.version', 'doc.delete', 'doc.submit', 'doc.review', 'doc.verify', 'doc.assign'] as const) {
        expect(can(a(r), act), `${r} ${act}`).toBe(false);
      }
    }
  });
  it('lets only IQAC verify, and only IQAC and HoD review', () => {
    expect(ROLES.filter((r) => can(a(r.id), 'doc.verify')).map((r) => r.id)).toEqual(['iqac']);
    expect(ROLES.filter((r) => can(a(r.id), 'doc.review')).map((r) => r.id).sort()).toEqual(['hod', 'iqac']);
  });
  it('lets only director and dean give sign-off', () => {
    expect(ROLES.filter((r) => can(a(r.id), 'signoff.give')).map((r) => r.id).sort()).toEqual(['dean', 'director']);
  });
  it('treats the four office roles identically', () => {
    for (const r of OFFICE_ROLES) expect(PERMISSIONS[r]).toEqual(PERMISSIONS.registrar);
  });
});

describe('scopes', () => {
  it('college scope reaches every branch and institute files', () => {
    expect(can(a('iqac'), 'doc.upload', { branch: 'ECE' })).toBe(true);
    expect(can(a('iqac'), 'doc.upload', { branch: 'College' })).toBe(true);
  });
  it('branch scope stops at the own department', () => {
    const hod = a('hod', { branch: 'CSE' });
    expect(can(hod, 'doc.review', { branch: 'CSE' })).toBe(true);
    expect(can(hod, 'doc.review', { branch: 'IT' })).toBe(false);
    expect(can(hod, 'doc.review', { branch: 'College' })).toBe(false);
    expect(can(hod, 'doc.verify', { branch: 'CSE' })).toBe(false);
  });
  it('own scope covers own courses and own uploads, and shared documents only for viewing', () => {
    const prof = a('faculty', { branch: 'CSE', person: 'F-014', userId: 'u-f014' });
    expect(can(prof, 'doc.upload', { branch: 'CSE', faculty: 'F-014' })).toBe(true);
    expect(can(prof, 'doc.upload', { branch: 'CSE', faculty: 'F-021' })).toBe(false);
    expect(can(prof, 'doc.version', { branch: 'CSE', uploaderId: 'u-f014' })).toBe(true);
    expect(can(prof, 'doc.view', { branch: 'CSE', faculty: 'F-021', departmentShared: true })).toBe(true);
    expect(can(prof, 'doc.view', { branch: 'IT', faculty: 'F-114', departmentShared: true })).toBe(false);
    expect(can(prof, 'doc.upload', { branch: 'CSE', faculty: 'F-021', departmentShared: true })).toBe(false);
  });
  it('keeps a professor out of another department even for Faculty-owned files', () => {
    const prof = a('faculty', { branch: 'CSE', person: 'F-014', userId: 'u-f014' });
    expect(can(prof, 'doc.upload', { branch: 'IT', faculty: 'F-014' })).toBe(false);
    expect(can(prof, 'doc.upload', { branch: 'College', faculty: 'F-014' })).toBe(false);
    expect(can(prof, 'doc.upload', { branch: 'CSE', faculty: 'F-014' })).toBe(true);
  });
  it('office scope keeps each office to its own files', () => {
    expect(can(a('library'), 'doc.upload', { branch: 'College', officeRole: 'library' })).toBe(true);
    expect(can(a('library'), 'doc.upload', { branch: 'College', officeRole: 'accounts' })).toBe(false);
    expect(can(a('accounts'), 'doc.view', { officeRole: 'library' })).toBe(false);
  });
  it('keeps offices out of files that no office owns', () => {
    for (const r of OFFICE_ROLES) expect(can(a(r), 'doc.upload', { officeRole: null }), r).toBe(false);
  });
  it('visit scope shows only documents marked visible to the visiting team', () => {
    expect(can(a('consultant'), 'doc.view', { visitVisible: true })).toBe(true);
    expect(can(a('consultant'), 'doc.view', { visitVisible: false })).toBe(false);
    expect(can(a('consultant'), 'doc.comment', { visitVisible: true })).toBe(true);
  });
  it('with no target it answers whether the role can ever do the action', () => {
    expect(can(a('faculty'), 'doc.upload')).toBe(true);
    expect(can(a('faculty'), 'doc.review')).toBe(false);
  });
});

describe('denyReason', () => {
  it('is null when allowed and plain language when not', () => {
    expect(denyReason(a('iqac'), 'doc.verify')).toBeNull();
    expect(denyReason(a('director'), 'doc.upload')).toMatch(/cannot upload a document/);
    expect(denyReason(a('hod', { branch: 'CSE' }), 'doc.review', { branch: 'IT' })).toMatch(/only for your own department/);
  });
});

describe('office ownership', () => {
  it('maps every owner string used in the file table to one office or to none', () => {
    expect(officeOfOwner('Librarian')).toBe('library');
    expect(officeOfOwner('T&P')).toBe('tnp');
    expect(officeOfOwner('Accounts')).toBe('accounts');
    expect(officeOfOwner('Registrar / HR')).toBe('registrar');
    expect(officeOfOwner('Exam cell')).toBe('registrar');
    expect(officeOfOwner('HoD')).toBeUndefined();
    expect(ownsFile('library', 'Librarian')).toBe(true);
    expect(ownsFile('library', 'Accounts')).toBe(false);
    expect(ownsFile('hod', 'Librarian')).toBe(false);
  });
});
