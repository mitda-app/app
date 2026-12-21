import { useLocalSearchParams } from 'expo-router';

import { t } from '@/i18n';
import { Claim } from '@/screens/site/claim';
import { pageMeta } from '@/utils/seo';

/** A Place's own page (docs/tech/OUTREACH.md): its link is its key, so never indexed, and the preview names no Place. */
export function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  return { ...pageMeta({ path: `/claim/${String(params.code)}`, title: t('claim.pageTitle'), description: t('claim.pageDescription'), index: false, request }), robots: 'noindex, nofollow' };
}

export default function ClaimRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <Claim code={code} />; // its bar options sit in the root layout, beside /for-places/start
}
