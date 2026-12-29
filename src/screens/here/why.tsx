import { useQuery } from 'convex/react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { FACTORS } from '@convex/lib/rank';
import { MIN } from '@convex/lib/time';
import { ListRow, Section } from '@/components/form';
import { SkeletonRows } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';

const h = (key: string, o?: Record<string, unknown>) => t(`here.${key}`, o);
const times = (n: number) => `×${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

/**
 * "Warum hier?" (admins): the score of one event or Place from `why.rankOf`, which runs the feed's own `rank()` over
 * the feed's own row, for a viewer who told us nothing. Every factor that is not 1, strongest first, and what the
 * editorial inputs are (tier, hype, ages), so the admin sees what to change in "Ranking und Hype".
 */
export function WhyHere({ kind, id }: { kind: 'event' | 'place'; id: string }) {
  const now = queryClock(useNow(MIN), MIN);
  const r = useQuery(api.why.rankOf, { kind, id, now });
  if (r === undefined) return <SkeletonRows title="group" lead={null} />;
  if (r === null) return null;
  const counted = FACTORS.filter((f) => r.factors[f] !== 1).sort((a, b) => Math.abs(Math.log(r.factors[b])) - Math.abs(Math.log(r.factors[a])));
  const hype = r.override ? h('hypeHand', { value: r.override === 'never' ? h('hypeNone') : t(`proof.${r.override}`) }) : r.hype ? `${t(`proof.${r.hype}`)} · ${h('hypeAuto')}` : h('hypeNone');
  const ages = r.fitAgeMin != null || r.fitAgeMax != null ? `${r.fitAgeMin ?? '…'}–${r.fitAgeMax ?? '…'}` : null;
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.xxs }}>
        <ThemedText variant="title">{h('score', { score: r.score.toLocaleString(undefined, { maximumFractionDigits: 2 }) })}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {r.pick ? h('pick') : r.tier === 'listed' ? h('noPickListed') : h('noPick')}
        </ThemedText>
      </View>
      <Section>
        <ListRow title={h('factor.tier')} subtitle={`${h(`tier.${r.tier}`)} · ${h(`tierFrom.${r.tierFrom}`)}`} accessory={null} />
        <ListRow title={h('hype')} subtitle={hype} accessory={null} />
        {ages ? <ListRow title={h('fitAge')} subtitle={ages} accessory={null} /> : null}
      </Section>
      <Section title={h('counts')}>
        {counted.length ? (
          counted.map((f) => (
            <ListRow
              key={f}
              title={h(`factor.${f}`)}
              accessory={null}
              trailing={
                <ThemedText variant="body" tone={r.factors[f] > 1 ? 'label' : 'secondaryLabel'} style={{ fontVariant: ['tabular-nums'] }}>
                  {times(r.factors[f])}
                </ThemedText>
              }
            />
          ))
        ) : (
          <View style={{ padding: space.lg }}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {h('nothing')}
            </ThemedText>
          </View>
        )}
      </Section>
    </View>
  );
}
