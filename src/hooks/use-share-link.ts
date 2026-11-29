import { useToast } from '@/components/toast';
import { t } from '@/i18n';
import { shareLink } from '@/utils/share';

/**
 * Share a path; where the link is copied instead (desktop web without the Web Share API) a toast says so. The one way to
 * share from a screen: `shareLink` alone gives no feedback on a copy.
 */
export function useShareLink() {
  const toast = useToast();
  return async (path: string, title: string, copied = t('action.copied')) => {
    const result = await shareLink(path, title);
    if (result === 'copied') toast.show(copied);
    else if (result === 'failed') toast.show(t('action.copyFailed'));
    return result;
  };
}
