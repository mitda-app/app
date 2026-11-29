import { useLocalSearchParams } from 'expo-router';

import { Nudge } from '@/screens/nudge';
import { NUDGE_TRIGGERS, type NudgeTrigger } from '@/utils/nudge';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('account.title'));
}

export default function NudgeRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <Nudge from={NUDGE_TRIGGERS.find((trigger) => trigger === from) ?? ('vote' satisfies NudgeTrigger)} />;
}
