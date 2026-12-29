import { useLocalSearchParams } from 'expo-router';

import { api } from '@convex/_generated/api';
import { HOUR } from '@convex/lib/time';
import { t } from '@/i18n';
import { EveningPage, eveningTitle } from '@/screens/evening';
import { iosAppId, storeUrls } from '@/utils/app-links';
import { queryClock } from '@/utils/clock';
import { noindex, quick, siteUrl } from '@/utils/seo';

/**
 * Link preview for WhatsApp & co., rendered on the server: "Lenas Abend" and the stops ("Bar X → Konzert → Club Y").
 * No picture of its own (like the list page). A slow or missing answer falls back to the generic lines.
 */
export async function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  const token = String(params.token);
  const evening = await quick(api.evenings.get, { token, now: queryClock(Date.now(), HOUR) });
  const title = eveningTitle(evening?.creatorName ?? null, false);
  const names = (evening?.stops ?? []).flatMap((s) => (s.kind === 'place' ? (s.place ? [s.place.name] : []) : s.event ? [s.event.title] : []));
  const description = names.length ? names.join(' → ') : t('eveningPage.ogDescription');
  const appId = iosAppId(storeUrls.ios);
  const url = siteUrl(`/a/${token}`, request);
  return {
    ...noindex(), // a secret link: the preview is for the chat, never for a search index
    title,
    description,
    openGraph: { title, description, type: 'website', siteName: 'mitda', url },
    twitter: { card: 'summary' as const, title, description },
    ...(appId && { itunes: { appId, appArgument: url } }),
  };
}

export default function EveningRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return <EveningPage token={token} />;
}
