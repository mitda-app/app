import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { fitsAge } from '@convex/lib/age';
import { Icon } from '@/components/icon';
import { Appear, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { brandSurface, radius, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useEventEntry, type EventEntry } from '@/hooks/use-giveaway';
import { useNow } from '@/hooks/use-now';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { useFlag } from '@/utils/flags';
import { openGiveaway, prizeText, standing } from '@/utils/giveaway';

import { entryPath, GiveawayBlock, GiveawayRows, OpenBlock, stateWords, useGiveawayActions } from './parts';

/**
 * The giveaway of an event's page: what to show (`g`, null for nothing) and the page's bar button (`action`): "Mitmachen"
 * while it is open and the viewer is not in, the way to answer after a win. Both read one query, as `useDealClaim`.
 * While a giveaway has the bar the deal keeps its button in its own section (`DealBox` `inline`).
 */
export function useEventGiveaway(event: { _id: string; title: string }, live: boolean) {
  const g = useEventEntry(live ? event._id : undefined);
  const now = useNow();
  const { age } = useAge();
  const on = useFlag('giveaways');
  const router = useRouter();
  const gate = useGate();
  const toast = useToast();
  const { enter, busy, error } = useGiveawayActions();
  // No form here to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);

  const open = on && !!g && g.status === 'open' && !!openGiveaway(g, now);
  if (!g || (!g.mine && !open)) return { g: null, now, action: null };
  const sheet = (solo: boolean) => router.push(`/giveaway-enter?event=${event._id}${solo ? '&solo=1' : ''}` as Href);
  // Nobody to bring: there is no question, so the tap itself enters and the sheet says that it worked.
  const start = async () => {
    if (g.maxGroup > 1 || (await enter(g._id))) sheet(g.maxGroup === 1);
  };
  const tap = () => {
    const sub: string = t('giveaway.hem.win', { what: prizeText(g.count, g.prize) });
    if (gate('giveaway', { title: event.title, sub }, () => void start())) void start();
  };
  const { mine } = g;
  const action = mine
    ? standing(mine.outcome, g, now) === 'won'
      ? { label: t('giveaway.answerNow'), busy: false, onPress: () => router.push(entryPath(mine.token) as Href) }
      : null
    : // The block says who may take part; somebody it is not for gets no button that would refuse them.
      fitsAge(g, age)
      ? { label: t('giveaway.join'), busy, onPress: tap }
      : null;
  return { g, now, action };
}

/** The section itself: everything that matters before the button, or how the viewer's own entry stands. */
export function GiveawaySection({ g, now }: { g: EventEntry; now: number }) {
  return (
    <Appear style={{ gap: space.md }}>
      <Swap id={g.mine ? 'mine' : 'open'}>{g.mine ? <MineBlock g={g} mine={g.mine} now={now} /> : <OpenBlock g={g} now={now} />}</Swap>
      <GiveawayRows g={g} />
    </Appear>
  );
}

function MineBlock({ g, mine, now }: { g: EventEntry; mine: NonNullable<EventEntry['mine']>; now: number }) {
  const words = stateWords(standing(mine.outcome, g, now), g, mine.people, now);
  return (
    <Touchable
      accessibilityRole="link"
      accessibilityLabel={[words.title, words.line].filter(Boolean).join(', ')}
      href={entryPath(mine.token) as Href}
      style={{ borderRadius: radius.xl, borderCurve: 'continuous' }}>
      <GiveawayBlock>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Icon name="tickets" size="button" color={brandSurface.ink} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="headline">{words.title}</ThemedText>
            {words.line ? <ThemedText variant="subhead">{words.line}</ThemedText> : null}
          </View>
          <Icon name="chevron" size="inline" color={brandSurface.ink} />
        </View>
      </GiveawayBlock>
    </Touchable>
  );
}
