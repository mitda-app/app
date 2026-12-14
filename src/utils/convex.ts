import { ConvexReactClient } from 'convex/react';

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url) throw new Error('EXPO_PUBLIC_CONVEX_URL is not set (see .env.example)');
/** The app's one Convex client (the root layout provides it): for an action that reads a query once, outside render. */
export const convex = new ConvexReactClient(url);
// Server render never subscribes, but its first read makes the client connect, and the client then reconnects on
// timers for ever: every rendered copy of the app stayed alive, and the dev server (one copy per request) ran out of
// memory after about ten pages. `sync` is the library's inner client (not in its types): closed, it still answers
// reads during render, with no socket and no timers.
if (typeof window === 'undefined') void (convex as unknown as { sync: { close(): Promise<void> } }).sync.close();
