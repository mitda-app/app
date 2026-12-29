import { useQuery } from 'convex/react';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect } from 'react';

import { api } from '@convex/_generated/api';
import { DetailSkeleton } from '@/components/detail';
import { countingOn } from '@/utils/counting';
import { CONVEX_HTTP } from '@/utils/origins';

import NotFound from '../+not-found';

export { noindex as generateMetadata } from '@/utils/seo';

/**
 * mitda.de/s/<code>: the address printed on a Place's sign (docs/tech/MANAGE.md "The sign"). Counts the scan, then
 * shows the Place's public page. The code belongs to the Place's id, so the paper survives a rename.
 */
export default function SignRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const place = useQuery(api.scans.resolve, { segment: code });
  const found = !!place;
  useEffect(() => {
    if (!found || !CONVEX_HTTP || !countingOn()) return;
    // One anonymous count, fire and forget (as utils/funnel.ts): a missing count never keeps a guest from the page.
    fetch(`${CONVEX_HTTP}/scan`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }), keepalive: true }).catch(() => {});
  }, [found, code]);
  // The answer takes a moment on a bar's Wi-Fi: the Place page's own skeleton, which that page then goes on with.
  if (place === undefined) return <DetailSkeleton />;
  if (!place) return <NotFound />;
  return <Redirect href={`/p/${place.placeId}` as Href} />;
}
