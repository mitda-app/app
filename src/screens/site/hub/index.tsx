import { Redirect } from 'expo-router';

import type { Hub } from './core';

/** In the app a hub page is Entdecken itself; the pages are for whoever searches the web (index.web.tsx). */
export function HubPage(_: { hub: Hub | null }) {
  return <Redirect href="/" />;
}
