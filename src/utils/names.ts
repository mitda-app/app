import { nameProblem } from '@convex/lib/names';
import { t } from '@/i18n';
import { errorCode } from '@/utils/manage-error';

/** The line for a name the check would refuse (convex/lib/names.ts), before it is sent; undefined when it is fine. */
export function nameRefused(text: string) {
  const problem = nameProblem(text);
  return problem ? t(`social.names.${problem}`) : undefined;
}

/** The same line from the server's refusal ('bad words', 'no contact'); undefined for every other failure. */
export function nameError(e: unknown) {
  const code = errorCode(e);
  return code === 'bad words' ? t('social.names.rude') : code === 'no contact' ? t('social.names.contact') : undefined;
}
