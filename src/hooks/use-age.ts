import { useMutation } from 'convex/react';
import { useEffect, useState, useSyncExternalStore } from 'react';

import { api } from '@convex/_generated/api';
import { ageAt } from '@convex/lib/age';
import { useMe } from '@/hooks/use-me';
import type { Birth } from '@/utils/age';
import { saveBirth, savedBirth } from '@/utils/guest';

// The device store isn't reactive, so the value lives here and every useAge() subscribes to it.
let device = savedBirth();
const listeners = new Set<() => void>();
// One upload per account and session, however many components use the hook.
let pushedFor: string | undefined;

/**
 * The viewer's age from birth month + year (docs/tech/AGE.md). The account's value wins when signed in and set,
 * else the device's. `age` is undefined until answered.
 */
export function useAge() {
  const me = useMe();
  const update = useMutation(api.users.updateProfile);
  const onDevice = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => device,
    () => undefined,
  );
  const account = me?.birthYear && me.birthMonth ? { year: me.birthYear, month: me.birthMonth } : undefined;
  const birth: Birth | undefined = account ?? onDevice;
  // Fixed per mount: an age only changes once a month.
  const [now] = useState(() => Date.now());

  // Answered as a guest, signed in later: the account takes the device's answer.
  // shortcut: an answer removed on another phone comes back from this one; store a "removed" marker if that matters.
  const userId = me?._id;
  const onAccount = !!account;
  useEffect(() => {
    if (!userId || onAccount || !onDevice || pushedFor === userId) return;
    pushedFor = userId;
    update({ birth: onDevice }).catch(() => {});
  }, [userId, onAccount, onDevice, update]);

  const setBirth = (next: Birth | null) => {
    saveBirth(next);
    device = next ?? undefined;
    listeners.forEach((l) => l());
    // 'age locked' (convex/users.ts): the account keeps its pool, so the device goes back to the account's answer.
    if (!me) return Promise.resolve(true);
    return update({ birth: next }).then(
      () => true,
      () => {
        saveBirth(account ?? null);
        device = account;
        listeners.forEach((l) => l());
        return false;
      },
    );
  };

  return { age: birth ? ageAt(birth, now) : undefined, birth, setBirth };
}
