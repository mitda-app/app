import { useConvexAuth } from 'convex/react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import { takePendingInvite } from '@/utils/guest';

/**
 * Brings a fresh sign-in back to the page it was asked on (an invite, a web gate). Lives in the root layout because the
 * emailed magic link opens /auth/link (often in a new tab or via universal link), which then goes to the feed, and a
 * provider on the web comes back on a fresh /welcome.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`). Renders nothing.
 * @not Anywhere else. Moving on to setup or a ban screen after sign-in (`SetupGate`).
 */
export function ResumeInvite() {
  const { isAuthenticated } = useConvexAuth();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    // /auth/* and the sign-in and setup screens leave by themselves once sign-in is done (`SetupGate`); navigating
    // earlier would race that.
    if (!isAuthenticated || pathname.startsWith('/auth/') || ['/welcome', '/nudge', '/setup'].includes(pathname)) return;
    const path = takePendingInvite();
    if (path && path !== pathname) router.push(path as Href);
  }, [isAuthenticated, pathname, router]);
  return null;
}
