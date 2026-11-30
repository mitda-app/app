import { useConvexAuth, useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { guestToken } from '@/utils/guest';

/**
 * On every sign-in, attach this device's earlier guest votes to the account (SHARING.md). Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`).
 * @not Anywhere but the root layout.
 */
export function ClaimGuestVotes() {
  const { isAuthenticated } = useConvexAuth();
  const claim = useMutation(api.users.claimGuestVotes);
  useEffect(() => {
    if (isAuthenticated) claim({ guestToken: guestToken() }).catch(() => {}); // best effort; it retries on the next sign-in
  }, [isAuthenticated, claim]);
  return null;
}
