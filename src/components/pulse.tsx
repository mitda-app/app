import { useAuthToken } from '@convex-dev/auth/react';
import { useConvexAuth } from 'convex/react';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { pulse } from '@/utils/pulse';
import { reviewDay } from '@/utils/store-review';

/**
 * Tells the server this install is in use (docs/tech/NUMBERS.md): on app start, on every return to the foreground and
 * while it stays there, at most every 10 minutes (`pulse`), and right away when someone signs in or out. Renders nothing.
 * @use Mounted once in the root layout (`src/app/_layout.tsx`), inside the auth provider.
 * @not Anywhere else: a second one sends every beat twice. A one-off beat from code calls `pulse` (`utils/pulse.ts`).
 */
export function Pulse() {
  const { isLoading } = useConvexAuth();
  const token = useAuthToken();
  const signedIn = token !== null;
  // The token is renewed now and then: the beats read the latest one, and only signing in or out sends a new one.
  const latest = useRef(token);
  useEffect(() => {
    latest.current = token;
  }, [token]);
  useEffect(() => {
    // Once the saved session is read, so the first beat already knows about the account.
    if (!isLoading) pulse(latest.current, true);
    reviewDay();
  }, [isLoading, signedIn]);
  useEffect(() => {
    const beat = () => {
      if (AppState.currentState !== 'active') return;
      pulse(latest.current);
      reviewDay(); // a day of use, for the store review's "not on the first day"
    };
    const sub = AppState.addEventListener('change', beat);
    // Checked by the minute: `pulse` itself keeps the 10 minutes.
    const id = setInterval(beat, 60_000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);
  return null;
}
