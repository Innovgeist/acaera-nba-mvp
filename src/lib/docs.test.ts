import { describe, expect, it } from 'vitest';
import { BRANCHES, branchData } from '../data/branches';
import { can } from './access';
import { MAX_FILE_BYTES, deriveFile, extOf, fileTarget, fmtDate, formatBytes, isoFromLabel, placeholderPdf, seedAll, standardName, syncFiles, validateUpload, yearState } from './docs';
import { deriveModel } from './model';
import type { BranchId, DocRecord, EvidenceFile } from '../types';

const datasets = () => BRANCHES.map((b) => ({ id: b.id, data: branchData(b.id) }));
const baseline = (files: EvidenceFile[]) => files.map((f) => ({ id: f.id, status: f.status, coverage: f.coverage, evidence: f.evidence, updated: f.updated }));

describe('seeded documents reproduce the sample evidence files', () => {
  const sets = datasets();
  const docs = seedAll(sets);

  for (const b of BRANCHES) {
    it(`${b.id}: status, years covered, item count and date are unchanged after syncing`, () => {
      const fresh = branchData(b.id);
      const before = baseline(fresh.files);
      syncFiles(fresh.files, docs, b.id as BranchId);
      expect(baseline(fresh.files)).toEqual(before);
    });
  }

  it('CSE keeps the published counts: 5 not started, 8 in progress, 8 uploaded, 16 reviewed, 1 stale', () => {
    const cse = branchData('CSE');
    syncFiles(cse.files, docs, 'CSE');
    const n = (s: string) => cse.files.filter((f) => f.status === s).length;
    expect([n('not_started'), n('in_progress'), n('uploaded'), n('reviewed'), n('stale')]).toEqual([5, 8, 8, 16, 1]);
  });

  it('does not change a single score, grade or mark', () => {
    for (const b of BRANCHES) {
      const a = branchData(b.id);
      const c = branchData(b.id);
      syncFiles(c.files, docs, b.id);
      expect(JSON.stringify(deriveModel(c, 'II'))).toBe(JSON.stringify(deriveModel(a, 'II')));
    }
  });

  it('shares institute documents across branches and keeps program documents per branch', () => {
    expect(docs.filter((d) => d.branch === 'College').every((d) => d.fileId.startsWith('I.'))).toBe(true);
    expect(docs.filter((d) => d.fileId.startsWith('P.')).every((d) => d.branch !== 'College')).toBe(true);
    const ids = new Set(docs.map((d) => d.id));
    expect(ids.size).toBe(docs.length);
  });

  it('gives every sample document a valid PDF with a stable hash', () => {
    for (const d of docs.slice(0, 40)) {
      const v = d.versions[0];
      expect(v.seeded).toBe(true);
      expect(v.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(v.filename).toMatch(/\.pdf$/);
    }
    const again = seedAll(datasets());
    expect(again.map((d) => d.versions[0].sha256)).toEqual(docs.map((d) => d.versions[0].sha256));
  });
});

const doc = (over: Partial<DocRecord>): DocRecord => ({
  id: 'd1', fileId: 'P.14', branch: 'CSE', title: 't', description: '', docDate: '2026-11-05', years: [1, 2, 3], state: 'submitted', containsPersonalData: false, visitVisible: true,
  versions: [{ id: 'v1', n: 1, filename: 'a.pdf', mime: 'application/pdf', size: 10, sha256: 'x', uploadedBy: 'u', uploadedAt: '2026-11-05T12:00:00.000Z', note: '' }],
  createdBy: 'u', createdAt: '2026-11-05T12:00:00.000Z', ...over,
});

describe('deriveFile', () => {
  it('is not started with no documents', () => {
    expect(deriveFile([])).toMatchObject({ status: 'not_started', coverage: [false, false, false], evidence: 0, updated: '—' });
  });
  it('is in progress while a year has no submitted document', () => {
    expect(deriveFile([doc({ years: [1, 2] })]).status).toBe('in_progress');
    expect(deriveFile([doc({ years: [1, 2, 3], state: 'draft' })])).toMatchObject({ status: 'in_progress', coverage: [false, false, false] });
  });
  it('is uploaded when all three years are submitted and reviewed once every year has a verified document', () => {
    expect(deriveFile([doc({})]).status).toBe('uploaded');
    expect(deriveFile([doc({ state: 'verified' })]).status).toBe('reviewed');
    expect(deriveFile([doc({ id: 'a', years: [1, 2], state: 'verified' }), doc({ id: 'b', years: [3], state: 'submitted' })]).status).toBe('uploaded');
    expect(deriveFile([doc({ id: 'a', years: [1, 2], state: 'verified' }), doc({ id: 'b', years: [3], state: 'verified' })]).status).toBe('reviewed');
  });
  it('drops back to uploaded when a new document is added to a reviewed file, and ignores drafts when judging review', () => {
    expect(deriveFile([doc({ id: 'a', state: 'verified' }), doc({ id: 'b', years: [2], state: 'submitted' })]).status).toBe('uploaded');
    expect(deriveFile([doc({ id: 'a', state: 'verified' }), doc({ id: 'b', years: [2], state: 'draft' })]).status).toBe('reviewed');
  });
  it('is stale when any document is flagged outdated, and deleted documents do not count', () => {
    expect(deriveFile([doc({ state: 'verified', outdated: true })]).status).toBe('stale');
    expect(deriveFile([doc({ state: 'verified' })].filter((d) => !d.deleted)).status).toBe('reviewed');
  });
  it('counts items, lists current file names and reports the latest date', () => {
    const r = deriveFile([doc({ id: 'a' }), doc({ id: 'b', versions: [{ ...doc({}).versions[0], id: 'v2', filename: 'b.pdf', uploadedAt: '2026-11-20T12:00:00.000Z' }] })]);
    expect(r.evidence).toBe(2);
    expect(r.uploads).toEqual(['a.pdf', 'b.pdf']);
    expect(r.updated).toBe('20 Nov 2026');
  });
});

describe('yearState', () => {
  it('reports the strongest state per year', () => {
    const docs = [doc({ id: 'a', years: [1], state: 'verified' }), doc({ id: 'b', years: [2], state: 'submitted' }), doc({ id: 'c', years: [3], state: 'draft' })];
    expect([1, 2, 3].map((y) => yearState(docs, y))).toEqual(['verified', 'submitted', 'draft']);
    expect(yearState([], 1)).toBe('missing');
    expect(yearState([doc({ years: [1], state: 'verified', outdated: true })], 1)).toBe('outdated');
    expect(yearState([doc({ id: 'a', years: [1], state: 'verified' }), doc({ id: 'b', years: [1], state: 'submitted' })], 1)).toBe('submitted');
  });
});

describe('upload rules and names', () => {
  it('accepts office and image types, rejects others and empty or oversized files', () => {
    expect(validateUpload('plan.pdf', 1000)).toBeNull();
    expect(validateUpload('Marks.XLSX', 1000)).toBeNull();
    expect(validateUpload('run.exe', 1000)).toMatch(/not accepted/);
    expect(validateUpload('archive.zip', 1000)).toMatch(/not accepted/);
    expect(validateUpload('noext', 1000)).toMatch(/not accepted/);
    expect(validateUpload('a.pdf', 0)).toMatch(/empty/);
    expect(validateUpload('a.pdf', MAX_FILE_BYTES + 1)).toMatch(/limit/);
  });
  it('builds the standard name and formats sizes and dates', () => {
    expect(standardName('CSE', 'P.14', [2, 1], 2, 'pdf')).toBe('CSE_P.14_CAYm1-CAYm2_v2.pdf');
    expect(standardName('College', 'I.8', [1, 2, 3], 1, 'docx')).toBe('College_I.8_CAYm1-CAYm2-CAYm3_v1.docx');
    expect(extOf('a.b.PDF')).toBe('pdf');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(fmtDate(isoFromLabel('05 Nov 2026'))).toBe('05 Nov 2026');
    expect(fmtDate('garbage')).toBe('—');
  });
});

describe('placeholder PDF', () => {
  const text = (b: Uint8Array) => new TextDecoder().decode(b);
  it('is a well-formed PDF whose xref offsets point at the objects', () => {
    const s = text(placeholderPdf(['SAMPLE (with) parentheses \\ and backslash', '', 'é non-ascii']));
    expect(s.startsWith('%PDF-1.4')).toBe(true);
    expect(s.trimEnd().endsWith('%%EOF')).toBe(true);
    const start = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(start, start + 4)).toBe('xref');
    const offs = [...s.slice(start).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
    expect(offs).toHaveLength(5);
    offs.forEach((o, i) => expect(s.slice(o, o + `${i + 1} 0 obj`.length)).toBe(`${i + 1} 0 obj`));
    expect(s).toContain('\\(with\\)');
  });
  it('is deterministic', () => {
    expect(text(placeholderPdf(['a', 'b']))).toBe(text(placeholderPdf(['a', 'b'])));
  });
});

describe('who may touch which file', () => {
  const files = branchData('CSE').files;
  const f = (id: string) => files.find((x) => x.id === id)!;
  const hod = { role: 'hod' as const, branch: 'CSE' as BranchId, userId: 'u-hod' };
  it('keeps an office to the files it owns, in any branch', () => {
    const lib = { role: 'library' as const, userId: 'u-lib' };
    expect(can(lib, 'doc.upload', fileTarget(f('I.8'), 'CSE', lib))).toBe(true);
    expect(can(lib, 'doc.upload', fileTarget(f('I.7'), 'CSE', lib))).toBe(false);
    expect(can(lib, 'doc.upload', fileTarget(f('P.14'), 'CSE', lib))).toBe(false);
    const reg = { role: 'registrar' as const, userId: 'u-reg' };
    expect(can(reg, 'doc.upload', fileTarget(f('P.17'), 'IT', reg))).toBe(true);
  });
  it('keeps a HoD to program files of the own branch', () => {
    expect(can(hod, 'doc.upload', fileTarget(f('P.1'), 'CSE', hod))).toBe(true);
    expect(can(hod, 'doc.upload', fileTarget(f('P.1'), 'IT', hod))).toBe(false);
    expect(can(hod, 'doc.upload', fileTarget(f('I.8'), 'CSE', hod))).toBe(false);
  });
  it('lets a professor reach only files owned by Faculty, in the own department', () => {
    const prof = { role: 'faculty' as const, branch: 'CSE' as BranchId, person: 'F-014', userId: 'u-f014' };
    expect(can(prof, 'doc.upload', fileTarget(f('P.14'), 'CSE', prof))).toBe(true);
    expect(can(prof, 'doc.upload', fileTarget(f('P.1'), 'CSE', prof))).toBe(false);
    expect(can(prof, 'doc.upload', fileTarget(f('P.14'), 'IT', prof))).toBe(false); // another department's course file
  });
});
