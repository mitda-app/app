import { useConvexAuth } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { takePendingInvite } from '@/utils/guest';

/**
 * Brings a fresh sign-in back to the invite it started from. Lives in the root layout because the emailed
 * magic link opens /auth/link (often in a new tab or via universal link), which then goes to the feed.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`). Renders nothing.
 * @not Anywhere else. Moving on to setup or a ban screen after sign-in (`SetupGate`).
 */
export function ResumeInvite() {
  const { isAuthenticated } = useConvexAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    // /auth/* leaves by itself once sign-in is done; navigating earlier would race its own redirect.
    if (!isAuthenticated || pathname.startsWith('/auth/')) return;
    const path = takePendingInvite();
    if (path && path !== pathname) router.push(path as Href);
  }, [isAuthenticated, pathname, router]);
  return null;
}
