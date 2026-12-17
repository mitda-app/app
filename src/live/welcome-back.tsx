// A returning sign-in's ending (docs/design/PSYCHOLOGY.md P3): whichever way it went (a code, the mailed link, Apple,
// Google), the toast says "Da bist du wieder, Lena." First-timers get the setup's own done step instead.
import { useConvexAuth } from 'convex/react';
import { useEffect, useRef } from 'react';

import { useToast } from '@/components/toast';
import { firstName, useMe } from '@/hooks/use-me';
import { t } from '@/i18n';

/**
 * Mounted once in the root layout, inside the toast's provider; draws nothing.
 * @use Once in the root layout, inside `ToastProvider`.
 * @not Anywhere else, or to greet a first sign-up (the setup's done step does that).
 * @limit Only a sign-in during this session: an app start already signed in says nothing.
 */
export function WelcomeBack() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const me = useMe();
  const toast = useToast();
  const was = useRef<boolean>(undefined);
  // Signed in just now; the greeting waits for the account to arrive.
  const greet = useRef(false);
  useEffect(() => {
    if (isLoading) return;
    if (was.current === false && isAuthenticated) greet.current = true;
    if (!isAuthenticated) greet.current = false;
    was.current = isAuthenticated;
    if (!greet.current || !me) return;
    greet.current = false;
    if (!me.setupDoneAt) return;
    const name = firstName(me.name);
    toast.show(name ? t('konto.saved.back', { name }) : t('konto.saved.backPlain'), { hand: true });
  }, [isAuthenticated, isLoading, me, toast]);
  return null;
}
