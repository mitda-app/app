// Choices more than one page of the dashboard offers. No screen in here: the forms and the fact cells load it on their own.
import { ROLES } from '@convex/lib/roles';
import { t } from '@/i18n';

export const SETTINGS = (['indoor', 'outdoor', 'mixed'] as const).map((value) => ({ value, label: t(`setting.${value}`) }));
export const ROLE_OPTIONS = ROLES.map((value) => ({ value, label: t(`manage.team.role.${value}`) }));

/** Known keys plus whatever the place already has, so saving never drops a label we have no copy for. */
export const options = (scope: 'category' | 'tag', known: string[], current: string[]) =>
  [...new Set([...known, ...current])].map((value) => ({ value, label: t(scope === 'tag' ? `facts.tag.${value}.label` : `category.${value}`, { defaultValue: value }) }));
