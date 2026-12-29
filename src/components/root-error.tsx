import { ScreenMessage } from '@/components/screen-state';
import { t } from '@/i18n';
import { adminError } from '@/utils/manage-error';

/**
 * What the root error boundary shows in the app: a retry. The web has its own (root-error.web.tsx), so native never loads the site.
 * @use The `ErrorBoundary` of the root layout (`src/app/_layout.tsx`) only.
 * @not A route's own error boundary (`RouteError`). A failed load or an empty result inside a screen (`Message`, `OfflineMessage`).
 */
export function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ScreenMessage icon="warning" title={t('site.lost.broken.title')} body={t('site.lost.broken.body')} detail={adminError(error)} action={{ label: t('common.retry'), onPress: retry, variant: 'tonal' }} />;
}
