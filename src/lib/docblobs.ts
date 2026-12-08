import { seededBytes } from './docs';
import { blobGet } from './persist';
import type { DocRecord, DocVersion } from '../types';

/** The bytes of one version: from IndexedDB for uploads, rebuilt on demand for generated sample documents. */
export async function loadBlob(d: DocRecord, v: DocVersion, fileTitle: string): Promise<Blob | null> {
  const stored = await blobGet(v.id);
  if (stored) return stored;
  if (v.seeded) return new Blob([seededBytes(d, fileTitle) as BlobPart], { type: 'application/pdf' });
  return null;
}

/** Save a version to the user's computer. */
export function saveToDisk(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
