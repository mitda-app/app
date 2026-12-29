import { useMutation } from 'convex/react';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { useMe } from '@/hooks/use-me';
import { forgetPerson } from '@/utils/forget-person';
import { guestToken, phoneOwner, savePhoneOwner } from '@/utils/guest';

/**
 * On every sign-in, attach this device's earlier guest votes to the account (SHARING.md). What another account left on
 * the phone (its session ended without "Abmelden") is forgotten first, never handed over. Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`).
 * @not Anywhere but the root layout.
 */
export function ClaimGuestVotes() {
  const userId = useMe()?._id;
  const claim = useMutation(api.users.claimGuestVotes);
  useEffect(() => {
    if (!userId) return;
    const owner = phoneOwner();
    if (owner && owner !== userId) forgetPerson();
    // Best effort; it retries on the next start. Only then the phone's things are the account's.
    claim({ guestToken: guestToken() }).then(() => savePhoneOwner(userId), () => {});
  }, [userId, claim]);
  return null;
}
