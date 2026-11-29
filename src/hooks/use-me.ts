import { useConvexAuth, useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { firstName as first } from '@convex/lib/social';
import { CATEGORIES, type Category } from '@/utils/categories';

/** The signed-in user's row (null when signed out, undefined while loading). */
export function useMe() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const me = useQuery(api.users.me, isAuthenticated ? {} : 'skip');
  return isLoading ? undefined : isAuthenticated ? me : null;
}

/** "Lena Schmidt" → "Lena": the brand speaks first-name only. */
export const firstName = (name?: string) => first(name) || undefined;

/** A person's interests among today's categories. "Everything" follows the list, so new categories are in by themselves. */
export const interestsOf = (me: { interests?: string[]; allInterests?: boolean }): Category[] =>
  me.allInterests ? CATEGORIES : CATEGORIES.filter((c) => me.interests?.includes(c));
