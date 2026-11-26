import { useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';

const sent = new Set<string>();

/** Counts an open of a detail page for the social proof (docs/tech/HYPE.md): once per item per app session, no person attached. */
export function useSeen(id: string | undefined) {
  const seen = useMutation(api.hype.seen);
  useEffect(() => {
    if (!id || sent.has(id)) return;
    sent.add(id);
    seen({ id }).catch(() => sent.delete(id)); // offline: the next open counts
  }, [id, seen]);
}
