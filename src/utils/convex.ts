import { ConvexReactClient } from 'convex/react';

const url = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!url) throw new Error('EXPO_PUBLIC_CONVEX_URL is not set (see .env.example)');
/** The app's one Convex client (the root layout provides it): for an action that reads a query once, outside render. */
export const convex = new ConvexReactClient(url);
