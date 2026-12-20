import { useLocalSearchParams } from 'expo-router';

import { ReportSheet } from '@/components/report-sheet';
import { t } from '@/i18n';
import { appMeta } from '@/utils/seo';

/** The browser tab's title from the server; an app page, so never indexed (docs/tech/SEO.md). */
export function generateMetadata() {
  return appMeta(t('report.link'));
}

export default function ReportRoute() {
  const { kind, id, about, name } = useLocalSearchParams<{ kind: string; id: string; about?: string; name?: string }>();
  if (kind === 'round') return <ReportSheet kind="round" id={id} about={about} name={name ?? ''} />;
  return <ReportSheet kind={kind === 'place' || kind === 'gathering' ? kind : 'event'} id={id} name={name} />;
}
