import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, selectFade, space, useBrand } from '@/constants/theme';
import { useEventEntry, type EventEntry } from '@/hooks/use-giveaway';
import { useNow } from '@/hooks/use-now';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { formatDeadline, formatDeadlineDay, formatTime } from '@/utils/format';
import { prizeText } from '@/utils/giveaway';
import { haptic } from '@/utils/haptics';

import { entryPath, PeopleRows, useGiveawayActions } from './parts';

type Step = 'who' | 'group' | 'solo';

/** "Am Mi. um 18:00 losen wir aus. …": the app's push tells the result, the web says where it will stand. */
export const drawnText = (drawAt: number, now: number) =>
  t(process.env.EXPO_OS === 'web' ? 'giveaway.drawnWeb' : 'giveaway.drawn', { day: formatDeadlineDay(drawAt, now), time: formatTime(drawAt) });

/**
 * `/giveaway-enter?event=<id>`: the one sheet somebody enters a Verlosung in (mock-up giveaways.html, section 2). One
 * question, "Wer kommt mit?"; both answers make the same entry, and the sheet turns into the group's sharing or says
 * that it worked. `solo=1`: a giveaway for one person each, entered with the tap on the event's page.
 */
export function GiveawayEnterSheet() {
  const { event, solo } = useLocalSearchParams<{ event?: string; solo?: string }>();
  const back = useGoBack();
  const g = useEventEntry(event);
  const { enter, busy, error } = useGiveawayActions();
  const [step, setStep] = useState<Step>(solo ? 'solo' : 'who');
  // Drawn or stopped while the sheet is open, or a reload without an event: nothing left to ask.
  const gone = g === null;
  useEffect(() => {
    if (gone) back();
  }, [gone, back]);
  if (!g) return null;
  const go = async (group: boolean) => {
    if (await enter(g._id)) setStep(group ? 'group' : 'solo');
  };
  return <EnterView g={g} step={step} setStep={setStep} busy={busy} error={error} onEnter={go} onDone={back} />;
}

/** One answer to "Wer kommt mit?": the picked one is ink, as everything picked. The ink fades in over the row's own ground. */
function Option({ icon, title, hint, picked, onPress }: { icon: 'person' | 'group'; title: string; hint: string; picked: boolean; onPress: () => void }) {
  const brand = useBrand();
  const on = picked ? { color: brand.onSelected } : undefined;
  return (
    <Touchable
      row
      accessibilityRole="radio"
      accessibilityLabel={`${title}: ${hint}`}
      accessibilityState={{ checked: picked }}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      style={{ ...cardSurface, backgroundColor: colors.fill, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: brand.selected, opacity: picked ? 1 : 0 }, selectFade]} />
      {/* design-ok: when picked it lies on the ink layer above, not on the card */}
      <Icon name={icon} size="button" color={picked ? brand.onSelected : colors.label} />
      <View style={{ flex: 1, gap: space.xxs }}>
        {/* design-ok: when picked it lies on the ink layer above, not on the card */}
        <ThemedText variant="headline" style={on}>
          {title}
        </ThemedText>
        {/* design-ok: when picked it lies on the ink layer above, not on the card */}
        <ThemedText variant="subhead" tone="secondaryLabel" style={on}>
          {hint}
        </ThemedText>
      </View>
    </Touchable>
  );
}

/** The sheet without its query. */
export function EnterView({
  g,
  step,
  setStep,
  busy,
  error,
  onEnter,
  onDone,
}: {
  g: EventEntry;
  step: Step;
  setStep: (step: Step) => void;
  busy: boolean;
  error?: string;
  onEnter: (group: boolean) => void;
  onDone: () => void;
}) {
  const now = useNow();
  const shareLink = useShareLink();
  const [group, setGroup] = useState(true);
  const people = g.mine?.people ?? [];
  const full = people.length >= g.maxGroup;
  const token = g.mine?.token;
  const body = {
    who: {
      title: t('giveaway.who.title'),
      body: t('giveaway.who.body'),
      children: (
        <View style={{ gap: space.sm }}>
          <Option icon="person" title={t('giveaway.who.me')} hint={t('giveaway.who.meHint', { what: prizeText(1, g.prize) })} picked={!group} onPress={() => setGroup(false)} />
          <Option icon="group" title={t('giveaway.who.group')} hint={t('giveaway.who.groupHint')} picked={group} onPress={() => setGroup(true)} />
        </View>
      ),
      actions: <Button label={t('giveaway.who.next')} busy={busy} onPress={() => onEnter(group)} />,
    },
    group: {
      title: t('giveaway.group.title'),
      body: full ? t('giveaway.group.full') : t('giveaway.group.body', { at: formatDeadline(g.drawAt, now), n: g.maxGroup }),
      children: people.length ? <PeopleRows people={people} /> : null,
      actions: full ? (
        <Button label={t('giveaway.solo.done')} onPress={onDone} />
      ) : (
        <Button icon="share" label={t('giveaway.share')} disabled={!token} onPress={() => token && void shareLink(entryPath(token), t('giveaway.og.title'))} />
      ),
    },
    solo: {
      title: t('giveaway.solo.title'),
      body: drawnText(g.drawAt, now),
      children:
        g.maxGroup > 1 ? (
          <Section tiles>
            <ListRow icon="group" title={t('giveaway.solo.friends')} subtitle={t('giveaway.solo.friendsHint')} onPress={() => setStep('group')} />
          </Section>
        ) : null,
      actions: <Button label={t('giveaway.solo.done')} onPress={onDone} />,
    },
  }[step];
  // Once friends are in there is no way back to "Nur ich": the question is answered.
  const canBack = step !== 'who' && g.maxGroup > 1 && people.length < 2;
  return (
    <Sheet
      title={body.title}
      body={body.body}
      status={step === 'who' ? { text: error, error: true } : undefined}
      onBack={canBack ? () => setStep('who') : undefined}
      actions={<Swap id={step}>{body.actions}</Swap>}>
      <Swap id={step}>
        <View style={{ gap: space.lg }}>{body.children}</View>
      </Swap>
    </Sheet>
  );
}
