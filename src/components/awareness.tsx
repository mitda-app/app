import Animated from 'react-native-reanimated';

import type { AwarenessKey } from '@convex/lib/awareness';
import { SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { slide } from '@/components/motion';
import { space } from '@/constants/theme';
import { t } from '@/i18n';

/**
 * The awareness signals of a place or an event on its detail page: each with one plain line on what it means.
 * Cards only carry the one "Awareness" badge. Nothing is drawn without a signal.
 */
export function AwarenessList({ signals = [] }: { signals?: AwarenessKey[] }) {
  if (signals.length === 0) return null;
  return (
    // It glides when a block above it comes, goes or grows.
    <Animated.View layout={slide} style={{ gap: space.sm }}>
      <SectionHeader title={t('awareness.title')} />
      <Section footer={t('awareness.source')}>
        {signals.map((k) => (
          <ListRow key={k} title={t(`awareness.signal.${k}.label`)} subtitle={t(`awareness.signal.${k}.hint`)} />
        ))}
      </Section>
    </Animated.View>
  );
}
