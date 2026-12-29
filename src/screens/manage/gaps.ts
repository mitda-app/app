import type { Gap } from '@convex/lib/placeGaps';
import { weekday } from '@/components/hours';
import { t } from '@/i18n';

/** A profile gap in words ("Öffnungszeiten für Di, So"): the same on "Heute" and for admins. */
export const gapLabel = (gap: Gap) =>
  gap.key === 'hoursDays' ? t('manage.shell.gaps.hoursDays', { days: gap.days.map((d) => weekday(d)).join(', ') }) : t(`manage.shell.gaps.${gap.key}`);
