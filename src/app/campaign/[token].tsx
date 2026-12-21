import { Stack, useLocalSearchParams } from 'expo-router';

import { noBarTitle } from '@/constants/theme';
import { t } from '@/i18n';
import { CampaignReport } from '@/screens/site/campaign-report';
import { pageMeta } from '@/utils/seo';

/** A brand's report (docs/tech/CAMPAIGNS.md): its link is its key, so never indexed, and the preview names no brand. */
export function generateMetadata(request: { url: string } | undefined, params: Record<string, string | string[]>) {
  return {
    ...pageMeta({ path: `/campaign/${String(params.token)}`, title: t('campaign.report.pageTitle'), description: t('campaign.report.pageDescription'), index: false, request }),
    robots: 'noindex, nofollow',
  };
}

export default function CampaignReportRoute() {
  const { token } = useLocalSearchParams<{ token: string }>();
  return (
    <>
      {/* The bar as the site's other link pages have it (/claim): none on the web, where the page brings its own top. */}
      <Stack.Screen options={{ title: t('campaign.report.pageTitle'), headerTitle: noBarTitle, headerShown: process.env.EXPO_OS !== 'web' }} />
      <CampaignReport token={token} />
    </>
  );
}
