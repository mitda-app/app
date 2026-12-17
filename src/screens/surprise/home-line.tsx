import { ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';

import type { HomeCheck } from './way-home';

const where = (stop: string, walkMin: number) => (walkMin > 0 ? t('home.fromWalk', { stop, min: walkMin }) : t('home.from', { stop }));

/**
 * Getting home under the evening's last stop (SURPRISE_ME.md item 5): one row with the last connection, or the warning
 * with a way to end in time. `endBy` set = the evening is already cut for the way home; the row offers to stay instead.
 * Without a home on the device it asks once. Nothing to say (walk, no data): nothing shown.
 */
export function HomeLine({
  hasHome,
  check,
  endBy,
  onEndBy,
  tonight = true,
}: {
  hasHome: boolean;
  check: HomeCheck | undefined;
  endBy: number | undefined;
  onEndBy: (ms: number | undefined) => void;
  /** false = the evening is on another day: "nothing runs tonight" is said about that night. */
  tonight?: boolean;
}) {
  const set = (ms: number | undefined) => {
    haptic.select();
    onEndBy(ms);
  };

  if (!hasHome) {
    return (
      <Appear>
        <Section tiles>
          <ListRow icon="transit" title={t('evening.ask')} subtitle={t('evening.askHint')} href="/home" />
        </Section>
      </Appear>
    );
  }

  const fit = check?.kind === 'late' && check.endBy !== undefined ? check.endBy : undefined;
  const answer =
    check?.kind === 'fits' ? (
      <ListRow icon="transit" title={t('evening.lastHome', { time: formatTime(check.last.departs) })} subtitle={where(check.last.stop, check.last.walkMin)} />
    ) : check?.kind === 'late' ? (
      <ListRow icon="transit" title={t('evening.late', { time: formatTime(check.last.departs) })} subtitle={where(check.last.stop, check.last.walkMin)} />
    ) : check?.kind === 'gone' ? (
      <ListRow icon="transit" title={t(tonight ? 'evening.gone' : 'evening.goneThen')} subtitle={t('evening.firstAt', { time: formatTime(check.first.departs) })} />
    ) : null;
  const action =
    fit !== undefined ? (
      <ListRow icon="time" title={t('evening.fit')} subtitle={t('evening.fitHint', { time: formatTime(fit) })} onPress={() => set(fit)} />
    ) : endBy !== undefined ? (
      <ListRow icon="time" title={t('evening.stay')} subtitle={t('evening.stayHint')} onPress={() => set(undefined)} />
    ) : null;

  if (!answer && !action) return null;
  // The answer arrives after the cards (a request to the planner): it fades in, and a new answer fades over the old.
  return (
    <Appear key={`${check?.kind}-${fit ?? endBy ?? ''}`}>
      <Section tiles>
        {answer}
        {action}
      </Section>
    </Appear>
  );
}
