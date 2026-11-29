import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';

/**
 * "Teilen" on event and place pages: the system share sheet. Where there is none (web without the Share API) the link
 * is copied instead: a toast says so, with the success haptic from `copyLink`.
 */
export function ShareButton({ path, title, compact }: { path: string; title: string; /** The icon alone, next to the page's filled button. */ compact?: boolean }) {
  const shareLink = useShareLink();
  const share = () => void shareLink(path, title);
  return compact ? (
    <IconButton icon="share" label={t('action.share')} iconSize="body" onPress={share} />
  ) : (
    <Button variant="tonal" icon="share" label={t('action.share')} style={{ flex: 1 }} onPress={share} />
  );
}
