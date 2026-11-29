import { ScreenMessage } from '@/components/screen-state';
import { t } from '@/i18n';

/** What the root error boundary shows in the app: a retry. The web has its own (root-error.web.tsx), so native never loads the site. */
export function RootError({ retry }: { retry: () => void }) {
  return <ScreenMessage icon="offline" title={t('site.lost.broken.title')} body={t('site.lost.broken.body')} action={{ label: t('site.lost.retry'), onPress: retry }} />;
}
