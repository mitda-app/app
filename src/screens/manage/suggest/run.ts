import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { errorCode, errorText } from '@/utils/manage-error';

/** `useRun` for whatever we suggest: our own stop (the day's limit, a switch) is said in the Place's words, without what is behind it. */
export const useSuggestRun = (own?: (code: string) => string | undefined) =>
  useRun((e) => {
    const code = errorCode(e);
    return own?.(code) ?? (code === 'ai cap' || code === 'ai off' ? t('manage.suggest.paused') : errorText(e));
  });
