import { nameProblem, personNameProblem } from '@convex/lib/names';
import { t } from '@/i18n';
import { errorCode } from '@/utils/manage-error';

/**
 * The line for a name the check would refuse (convex/lib/names.ts), before it is sent; undefined when it is fine.
 * `person`: an account's name, of which only the first name is shown and checked.
 */
export function nameRefused(text: string, person = false) {
  const problem = person ? personNameProblem(text) : nameProblem(text);
  return problem ? t(`social.names.${problem}`) : undefined;
}

/** The same line from the server's refusal ('bad words', 'no contact'); undefined for every other failure. */
export function nameError(e: unknown) {
  const code = errorCode(e);
  return code === 'bad words' ? t('social.names.rude') : code === 'no contact' ? t('social.names.contact') : undefined;
}
