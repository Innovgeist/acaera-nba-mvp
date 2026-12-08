import type { Actor, Target } from './access';
import { officeOfOwner } from './offices';
import { sha256Bytes } from './crypto';
import type { BranchId, DataState, DocRecord, DocVersion, EvidenceFile } from '../types';

/**
 * Documents and the evidence files they belong to. Pure functions only (no storage, no React), so they are easy to test.
 *
 * The 38 Annexure VI files keep their familiar fields (status, coverage, evidence, updated, uploads) because many screens read them.
 * Those fields are a cache of what the documents say: `syncFiles` recomputes them, and is the only place that writes them.
 */

/* ------------------------------------------------------------------ upload rules */

export const ACCEPTED_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'png', 'jpg', 'jpeg'];
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Soft cap on what real uploads may add up to, so a demo never fills the browser's storage. */
export const TOTAL_CAP_BYTES = 200 * 1024 * 1024;

export const extOf = (name: string): string => {
  const i = name.lastIndexOf('.');
  return i < 0 ? '' : name.slice(i + 1).toLowerCase();
};

export const MIME_BY_EXT: Record<string, string> = {
  pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv: 'text/csv', txt: 'text/plain', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
};

/** A message for the person uploading, or null when the file is acceptable. */
export function validateUpload(name: string, size: number): string | null {
  if (!ACCEPTED_EXTENSIONS.includes(extOf(name))) return `${name}: this file type is not accepted. Use PDF, Word, Excel, PowerPoint, CSV, text, PNG or JPG.`;
  if (size === 0) return `${name}: the file is empty.`;
  if (size > MAX_FILE_BYTES) return `${name}: ${formatBytes(size)} is over the ${formatBytes(MAX_FILE_BYTES)} limit for one file.`;
  return null;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const yearsLabel = (years: number[]): string => [...years].sort().map((y) => `CAYm${y}`).join('-');

/** Suggested file name that tells an evaluator what it is, e.g. CSE_P.14_CAYm1-CAYm2_v2.pdf */
export function standardName(branch: BranchId | 'College', fileId: string, years: number[], version: number, ext: string): string {
  return `${branch}_${fileId}_${yearsLabel(years)}_v${version}.${ext}`;
}

/* ------------------------------------------------------------------ dates */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "05 Nov 2026" in the viewer's time zone. */
export function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Parse "05 Nov 2026" to a noon-UTC ISO string (noon keeps the same calendar day in every time zone). */
export function isoFromLabel(label: string): string {
  const m = /^(\d{1,2}) (\w{3}) (\d{4})$/.exec(label);
  if (!m) return new Date(0).toISOString();
  return new Date(Date.UTC(Number(m[3]), MONTHS.indexOf(m[2]), Number(m[1]), 12)).toISOString();
}

/* ------------------------------------------------------------------ deriving a file from its documents */

export const docKey = (fileId: string, branch: BranchId | 'College') => `${branch}|${fileId}`;

/** Documents of a file that are not in the recycle bin. */
export const liveDocs = (docs: DocRecord[], fileId: string, branch: BranchId | 'College'): DocRecord[] =>
  docs.filter((d) => d.fileId === fileId && d.branch === branch && !d.deleted);

export const currentVersion = (d: DocRecord): DocVersion => d.versions[d.versions.length - 1];

/** Which branch's documents belong to this file: institute files are shared by the whole college. */
export const branchOfFile = (f: EvidenceFile, branch: BranchId): BranchId | 'College' => (f.scope === 'Institute' ? 'College' : branch);

type Derived = Pick<EvidenceFile, 'status' | 'coverage' | 'evidence' | 'updated' | 'uploads'>;

/**
 * Status rules:
 *   no documents                                    not started
 *   any document flagged outdated                   stale
 *   some of the three years have no submitted doc    in progress
 *   all three years covered and every submitted document verified   reviewed
 *   all three years covered, something still waiting for verification   uploaded
 * A draft document starts the work (in progress) but does not cover a year until it is submitted.
 * So uploading to a reviewed file makes it "uploaded" again until the new document is verified.
 */
export function deriveFile(live: DocRecord[]): Derived {
  if (live.length === 0) return { status: 'not_started', coverage: [false, false, false], evidence: 0, updated: '—', uploads: [] };
  const coveredBy = (pred: (d: DocRecord) => boolean) => [1, 2, 3].map((y) => live.some((d) => pred(d) && d.years.includes(y))) as [boolean, boolean, boolean];
  const coverage = coveredBy((d) => d.state !== 'draft');
  const allVerified = live.filter((d) => d.state !== 'draft').every((d) => d.state === 'verified');
  let status: EvidenceFile['status'];
  if (live.some((d) => d.outdated)) status = 'stale';
  else if (!coverage.every(Boolean)) status = 'in_progress';
  else status = allVerified ? 'reviewed' : 'uploaded';
  const latest = live.map((d) => currentVersion(d).uploadedAt).sort().pop()!;
  return {
    status, coverage, evidence: live.length, updated: fmtDate(latest),
    uploads: live.map((d) => currentVersion(d).filename),
  };
}

export type YearState = 'verified' | 'submitted' | 'draft' | 'outdated' | 'missing';

/** How one year (1 to 3) of a file looks: the strongest thing any live document says about it. */
export function yearState(live: DocRecord[], year: number): YearState {
  const here = live.filter((d) => d.years.includes(year));
  if (here.length === 0) return 'missing';
  if (here.some((d) => d.outdated)) return 'outdated';
  if (here.every((d) => d.state === 'draft')) return 'draft';
  return here.filter((d) => d.state !== 'draft').every((d) => d.state === 'verified') ? 'verified' : 'submitted';
}

/** Recompute the cached fields of every file of one branch dataset from the documents. Mutates `files` (safe on an immer draft). */
export function syncFiles(files: EvidenceFile[], docs: DocRecord[], branch: BranchId): void {
  for (const f of files) Object.assign(f, deriveFile(liveDocs(docs, f.id, branchOfFile(f, branch))));
}

/* ------------------------------------------------------------------ who may touch a file */

/**
 * The permission target for an Annexure VI file in a branch. Office roles reach the files their office owns (any branch),
 * a professor reaches files whose owner is Faculty (their own slot), a HoD reaches files of their own branch.
 */
export function fileTarget(f: EvidenceFile, branch: BranchId, actor: Actor, extra: Partial<Target> = {}): Target {
  return {
    branch: branchOfFile(f, branch),
    officeRole: officeOfOwner(f.owner) ?? null,
    faculty: /Faculty/.test(f.owner) ? actor.person : undefined,
    visitVisible: true,
    ...extra,
  };
}

/* ------------------------------------------------------------------ placeholder PDF */

function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    if ((line + ' ' + w).trim().length > width) { out.push(line); line = w; } else line = (line + ' ' + w).trim();
  }
  if (line) out.push(line);
  return out;
}

/** A small, valid, one-page PDF for sample documents. Same input always gives the same bytes, so its hash is stable. */
export function placeholderPdf(lines: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').replace(/[^\x20-\x7e]/g, '?');
  const body = lines.flatMap((l) => (l === '' ? [''] : wrap(l, 78)));
  const ops = ['BT', '/F1 13 Tf', '16 TL', '60 740 Td'];
  body.forEach((l) => ops.push(`(${esc(l)}) Tj`, 'T*'));
  ops.push('ET');
  const stream = ops.join('\n');
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let out = '%PDF-1.4\n';
  const offs: number[] = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(out);
}

/** The text of a sample document, from facts stored on its record. */
export function sampleLines(d: Pick<DocRecord, 'fileId' | 'branch' | 'years' | 'title'>, fileTitle: string): string[] {
  return [
    'SAMPLE DOCUMENT', '',
    `Annexure VI file ${d.fileId}: ${fileTitle}`,
    `Department: ${d.branch === 'College' ? 'Institute level' : d.branch}`,
    `Years covered: ${yearsLabel(d.years) || 'none'}`, '',
    'This page stands in for a real document. All data in the Acaera prototype is fictional.',
    'Upload a new version to replace it with your own file.',
  ];
}

/* ------------------------------------------------------------------ seeding */

const SEED_BY = 'system';

/**
 * Documents that reproduce a branch's sample evidence files exactly: the same status, years covered, item count and last-updated date.
 * Pass one branch's files (institute files only from the first branch, since the whole college shares them).
 */
export function seedFor(files: EvidenceFile[], branch: BranchId, includeInstitute: boolean): DocRecord[] {
  const out: DocRecord[] = [];
  for (const f of files) {
    if (f.scope === 'Institute' && !includeInstitute) continue;
    const owner = branchOfFile(f, branch);
    const covered = [1, 2, 3].filter((y) => f.coverage[y - 1]);
    const n = f.status === 'not_started' ? 0 : f.evidence;
    const at = isoFromLabel(f.updated === '—' ? '01 Nov 2026' : f.updated);
    for (let i = 0; i < n; i++) {
      let years = covered.filter((_, idx) => idx % n === i);
      if (years.length === 0) years = [covered[i % covered.length]];
      const rec: DocRecord = {
        id: `d-seed-${owner}-${f.id}-${i + 1}`, fileId: f.id, branch: owner, title: `${f.id} sample evidence ${i + 1}`,
        description: 'Generated sample document', docDate: at.slice(0, 10), years,
        state: f.status === 'reviewed' || f.status === 'stale' ? 'verified' : 'submitted', outdated: f.status === 'stale' ? true : undefined,
        containsPersonalData: false, visitVisible: true, versions: [], createdBy: SEED_BY, createdAt: at,
      };
      const filename = standardName(owner, f.id, years, 1, 'pdf');
      const bytes = placeholderPdf(sampleLines(rec, f.title));
      rec.versions.push({
        id: `v-${rec.id}-1`, n: 1, filename, mime: 'application/pdf', size: bytes.length, sha256: toHex(sha256Bytes(bytes)),
        seeded: true, uploadedBy: SEED_BY, uploadedAt: at, note: 'Sample document',
      });
      out.push(rec);
    }
  }
  return out;
}

const toHex = (b: Uint8Array): string => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

/** Seed documents for every branch dataset. Institute files are taken once, from the first branch. */
export function seedAll(datasets: { id: BranchId; data: DataState }[]): DocRecord[] {
  return datasets.flatMap((b, i) => seedFor(b.data.files, b.id, i === 0));
}

/** Rebuild the bytes of a seeded version (they are never stored). */
export function seededBytes(d: DocRecord, fileTitle: string): Uint8Array {
  return placeholderPdf(sampleLines(d, fileTitle));
}
