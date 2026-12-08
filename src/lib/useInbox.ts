import { useMemo } from 'react';
import { useActor, useAllBranches, useStore } from '../store';
import { buildInbox, type Inbox } from './inbox';
import type { BranchId, EvidenceFile } from '../types';

/** What is waiting on the signed-in person. */
export function useInbox(): Inbox {
  const actor = useActor();
  const docs = useStore((s) => s.documents);
  const requests = useStore((s) => s.requests);
  const branches = useAllBranches();
  return useMemo(
    () => buildInbox(actor, docs, requests, Object.fromEntries(branches.map((b) => [b.id, b.data.files])) as Record<BranchId, EvidenceFile[]>),
    [actor, docs, requests, branches],
  );
}
