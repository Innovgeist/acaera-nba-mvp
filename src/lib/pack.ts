import type { BranchId, DocRecord, DocVersion } from '../types';
import { can, type Actor } from './access';
import { currentVersion, fmtDate, standardName, yearsLabel } from './docs';
import { csvCell, localDay } from './snapshot';
import { buildZip, type ZipEntry } from './zip';

/**
 * The visit pack: the documents a visiting team may see, as one ZIP with an index.
 * Only approved or verified documents, never ones marked as containing personal data, and only what the person may export.
 */

export interface PackPlan {
  include: DocRecord[];
  /** Documents in scope that were left out, by reason. */
  left: { notApproved: number; personalData: number; notVisible: number };
}

export const inPack = (d: DocRecord): boolean => d.state === 'approved' || d.state === 'verified';

/** What goes in the pack for one department (plus the institute files). */
export function planPack(docs: DocRecord[], actor: Actor, branch: BranchId): PackPlan {
  const left = { notApproved: 0, personalData: 0, notVisible: 0 };
  const include: DocRecord[] = [];
  for (const d of docs) {
    if (d.deleted || (d.branch !== 'College' && d.branch !== branch)) continue;
    if (d.containsPersonalData) { left.personalData += 1; continue; }
    if (!d.visitVisible || !can(actor, 'pack.export', { branch: d.branch, visitVisible: d.visitVisible })) { left.notVisible += 1; continue; }
    if (!inPack(d)) { left.notApproved += 1; continue; }
    include.push(d);
  }
  return { include, left };
}

const safe = (s: string): string => s.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'file';

export interface PackOptions {
  branch: BranchId;
  titleOf: (fileId: string) => string;
  nameOf: (userId: string) => string;
  load: (d: DocRecord, v: DocVersion) => Promise<Blob | null>;
  now?: Date;
  generatedBy: string;
}

export interface PackResult { zip: Uint8Array; count: number; missing: string[]; name: string }

export async function buildPack(plan: PackPlan, o: PackOptions): Promise<PackResult> {
  const now = o.now ?? new Date();
  const entries: ZipEntry[] = [];
  const rows: string[] = [['Folder', 'File id', 'File title', 'Years', 'Status', 'Document', 'Stored as', 'Size (bytes)', 'SHA-256', 'Uploaded by', 'Uploaded on'].join(',')];
  const used = new Set<string>();
  const missing: string[] = [];
  const sorted = [...plan.include].sort((a, b) => (a.branch === b.branch ? a.fileId.localeCompare(b.fileId, undefined, { numeric: true }) : a.branch === 'College' ? -1 : 1));
  for (const d of sorted) {
    const v = currentVersion(d);
    const blob = await o.load(d, v);
    if (!blob) { missing.push(`${d.fileId} ${v.filename}`); continue; }
    const folder = `${d.branch === 'College' ? 'Institute' : d.branch}/${d.fileId}`;
    const ext = v.filename.includes('.') ? v.filename.split('.').pop()! : 'bin';
    let stored = `${folder}/${safe(standardName(d.branch, d.fileId, d.years, v.n, ext))}`;
    for (let i = 2; used.has(stored); i++) stored = `${folder}/${safe(standardName(d.branch, d.fileId, d.years, v.n, ext)).replace(/(\.[^.]+)$/, `_${i}$1`)}`;
    used.add(stored);
    entries.push({ name: stored, data: new Uint8Array(await blob.arrayBuffer()), date: new Date(v.uploadedAt) });
    rows.push([folder.split('/')[0], d.fileId, o.titleOf(d.fileId), yearsLabel(d.years), d.state === 'verified' ? 'Verified' : 'Approved', v.filename, stored, String(v.size), v.sha256, o.nameOf(d.createdBy), fmtDate(v.uploadedAt)].map(csvCell).join(','));
  }
  entries.unshift(
    { name: 'index.csv', data: new TextEncoder().encode(rows.join('\n')) },
    { name: 'README.txt', data: new TextEncoder().encode(`Visit pack for ${o.branch} and the institute files.\nGenerated ${fmtDate(now.toISOString())} by ${o.generatedBy}.\nSAMPLE DATA from a prototype: documents are fictional placeholders unless someone uploaded their own.\nIncludes approved and verified documents only. Documents marked as containing personal data are never included.\n`) },
  );
  return { zip: buildZip(entries, now), count: entries.length - 2, missing, name: `acaera-visit-pack-${o.branch}-${localDay(now)}.zip` };
}
