// The month as a crowd: one small friend per group that came with a deal (owner, 2026-12-29: nothing that only fits a bar).
import { useState } from 'react';
import { View } from 'react-native';

import { monthLine } from '@convex/lib/nudges';
import { cardSurface } from '@/components/card';
import { Pop } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColors, control, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { monthNames } from '@/utils/format';

import type { RecapData } from '../recap';

const FAMILIES = ['pink', 'blue', 'yellow', 'green', 'violet', 'orange'] as const;
// shortcut: this many are drawn, the rest is a number; a busy month stays a bounded number of views.
const MAX = 40;
const EMPTY = 3;

/** One friend: a round face in one of the six colours. `quiet`: nobody yet, only the place for one. */
function Friend({ at, quiet }: { at: number; quiet?: boolean }) {
  const eye = <View style={{ width: space.xs, height: space.xs, borderRadius: radius.full, backgroundColor: categoryColors.on }} />;
  return (
    <View style={{ width: control.sm, height: control.sm, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', opacity: quiet ? 0.35 : 1, backgroundColor: categoryColors[FAMILIES[(at * 5 + Math.floor(at / 6)) % FAMILIES.length]].soft }}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {eye}
        {eye}
      </View>
      <View style={{ width: space.md, height: space.xs + space.xxs, marginTop: space.xxs, borderBottomWidth: space.xxs, borderBottomColor: categoryColors.on, borderBottomLeftRadius: radius.full, borderBottomRightRadius: radius.full }} />
    </View>
  );
}

/** `best`: the most groups a finished month had. A tap leads to every redemption. */
export function Crowd({ data, best, onPress }: { data: RecapData; best: number; onPress: () => void }) {
  const { groups, prev, people } = data;
  // Who was there when the page opened just stands there; whoever comes while it is open pops in.
  const [initial] = useState(groups);
  const month = monthNames[Number(data.month.slice(5)) - 1];
  const line = monthLine(groups, prev, best);
  const title = groups ? t('manage.guided.crowd.groups', { count: groups, month }) : t('manage.guided.crowd.empty');
  const body = !groups ? t('manage.guided.crowd.emptyBody') : line ? t(`manage.guided.crowd.${line.key}`, { count: line.count }) : t('manage.guided.crowd.people', { count: people });
  const more = groups - MAX;
  const words = (
    <>
      <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs }}>
        {Array.from({ length: Math.min(groups, MAX) || EMPTY }, (_, i) => (
          <Pop key={i} art play={groups > 0 && i >= initial}>
            <Friend at={i} quiet={!groups} />
          </Pop>
        ))}
        {more > 0 ? <ThemedText variant="headline">{t('manage.guided.crowd.others', { count: more })}</ThemedText> : null}
      </View>
      <View style={{ gap: space.xxs }}>
        <ThemedText variant="displayStub">{title}</ThemedText>
        <ThemedText tone="secondaryLabel">{body}</ThemedText>
      </View>
    </>
  );
  const style = [cardSurface, { padding: space.lg, gap: space.lg }];
  return groups ? (
    <Touchable accessibilityRole="link" accessibilityLabel={`${title}. ${body} ${t('manage.guided.crowd.all')}`} onPress={onPress} style={style}>
      {words}
    </Touchable>
  ) : (
    <View style={style}>{words}</View>
  );
}
