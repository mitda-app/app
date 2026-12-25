// The pieces of a Verlosung that its surfaces share: the event's page, the sheet, the entry's page and Pläne.
import { useMutation } from 'convex/react';
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { AvatarStack } from '@/components/avatar-stack';
import { cardSurface } from '@/components/card';
import type { GiveawayWords } from '@/components/card-frame';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandSurface, colors, space, type icons } from '@/constants/theme';
import type { EventEntry } from '@/hooks/use-giveaway';
import { t } from '@/i18n';
import { useRoundAction } from '@/screens/round/action';
import { confirm } from '@/utils/confirm';
import { deviceId } from '@/utils/device';
import { formatDeadline } from '@/utils/format';
import { prizeText, sentence, type Outcome } from '@/utils/giveaway';

export type Entry = NonNullable<EventEntry['mine']>;
/** The facts of a giveaway that everyone may read (`giveawayOut`, convex/giveaways.ts). */
export type Facts = Omit<EventEntry, 'mine'>;

export const entryPath = (token: string) => `/giveaway/${token}`;
/** `one` or `many`: is somebody alone or a group spoken to? */
export const voice = (people: readonly unknown[]) => (people.length > 1 ? 'many' : 'one');

/** The mutations of a giveaway with their haptics, sentences and the ways to the name and the age (`useRoundAction`). */
export function useGiveawayActions() {
  const { run, busy, error } = useRoundAction('giveaway.error', '/age');
  const enter = useMutation(api.giveaways.enter);
  const join = useMutation(api.giveaways.join);
  const leave = useMutation(api.giveaways.leave);
  const answer = useMutation(api.giveaways.answer);
  return {
    busy,
    error,
    enter: (giveawayId: Id<'giveaways'>) => run(() => enter({ giveawayId, deviceId: deviceId() })),
    join: (token: string) => run(() => join({ token, deviceId: deviceId() }), { done: t('giveaway.solo.title') }),
    yes: (giveawayId: Id<'giveaways'>) => run(() => answer({ giveawayId, yes: true }), { done: t('giveaway.won.said') }),
    /** A no is final, so it asks. */
    no: (giveawayId: Id<'giveaways'>) =>
      confirm({
        title: t('giveaway.won.askTitle'),
        body: t('giveaway.won.askBody'),
        action: t('giveaway.won.no'),
        onConfirm: () => void run(() => answer({ giveawayId, yes: false }), { done: t('giveaway.won.saidNo') }),
      }),
    /** `then(true)` as it goes out, `then(false)` when it did not work. */
    leave: (giveawayId: Id<'giveaways'>, people: Entry['people'], then?: (gone: boolean) => void) =>
      confirm({
        title: t('giveaway.leave.title'),
        body: t(`giveaway.leave.${voice(people)}`),
        action: t('giveaway.leave.action'),
        onConfirm: () => {
          then?.(true);
          void run(() => leave({ giveawayId }), { done: t('giveaway.leave.done') }).then((ok) => ok || then?.(false));
        },
      }),
  };
}

/** An entry's standing in a card's hem or at the head of its block: "Ihr seid im Topf", "Ziehung am Mi. 18:00". */
export function stateWords(state: Outcome, g: Facts, people: Entry['people'], now: number): GiveawayWords {
  const v = voice(people);
  const line =
    state === 'in'
      ? t('giveaway.invite.draw', { at: formatDeadline(g.drawAt, now) })
      : state === 'won' && g.confirmBy
        ? t('giveaway.line.won', { at: formatDeadline(g.confirmBy, now) })
        : state === 'coming'
          ? t('giveaway.line.coming')
          : state === 'waiting'
            ? t(`giveaway.line.waiting.${v}`, { at: formatDeadline(g.lastCall, now) })
            : state === 'lost' && g.extra
              ? `${t(`giveaway.lost.still.${v}`)}: ${g.extra}`
              : undefined;
  return { title: t(`giveaway.state.${state}.${v}`), line };
}

/** The flamingo block a giveaway stands in on a page: never plum, and ink in light and dark. */
export function GiveawayBlock({ children }: { children: ReactNode }) {
  return (
    <OnSoft.Provider value>
      <View style={[cardSurface, { gap: space.md, padding: space.lg, backgroundColor: brandSurface.flamingo }]}>{children}</View>
    </OnSoft.Provider>
  );
}

const Fact = ({ icon, text }: { icon: keyof typeof icons; text: string }) => (
  <View style={{ flexDirection: 'row', gap: space.md }}>
    <Icon name={icon} size="button" color={brandSurface.ink} />
    <ThemedText variant="label" style={{ flex: 1 }}>
      {text}
    </ThemedText>
  </View>
);

/** Who may take part, in words; the ID is needed either way, the door compares the name. */
const ageFact = ({ ageMin: min, ageMax: max }: Facts) =>
  min !== null && max !== null
    ? t('giveaway.facts.ages', { min, max })
    : min !== null
      ? t('giveaway.facts.age', { age: min })
      : max !== null
        ? t('giveaway.facts.ageMax', { age: max })
        : t('giveaway.facts.id');

/** Everything that matters before the button, on the event's page. */
export function OpenBlock({ g, now }: { g: Facts; now: number }) {
  return (
    <GiveawayBlock>
      <View style={{ gap: space.xs }}>
        {/* Web: an <h2> under the page's title. */}
        <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2}>
          {sentence(t('giveaway.hem.win', { what: prizeText(g.count, g.prize) }))}
        </ThemedText>
        {g.detail ? <ThemedText variant="subhead">{g.detail}</ThemedText> : null}
      </View>
      {g.maxGroup > 1 ? <Fact icon="group" text={t('giveaway.facts.group', { n: g.maxGroup })} /> : null}
      <Fact icon="time" text={t('giveaway.facts.until', { at: formatDeadline(g.drawAt, now) })} />
      <Fact icon="idCard" text={ageFact(g)} />
      {g.extra ? <Fact icon="deal" text={sentence(t('giveaway.facts.extra', { extra: g.extra }))} /> : null}
    </GiveawayBlock>
  );
}

/** What comes on top of the prize, and the way to the rules. */
export function GiveawayRows({ g }: { g: Facts }) {
  return (
    <Section tiles>
      {g.plus ? <ListRow key="plus" icon="add" title={t('giveaway.plus', { plus: g.plus })} subtitle={t('giveaway.plusFor')} /> : null}
      <ListRow key="rules" icon="terms" title={t('giveaway.rules.row')} subtitle={t('giveaway.rules.hint')} href={'/legal/giveaways' as Href} />
    </Section>
  );
}

/** Who is in the entry. `answers`: after a win each row says whether that person comes. */
export function PeopleRows({ people, answers }: { people: Entry['people']; answers?: boolean }) {
  return (
    <Section>
      {people.map((p, i) => {
        const status = answers ? (p.answer ?? 'open') : 'in';
        const sure = status === 'in' || status === 'yes';
        return (
          <ListRow
            key={i}
            leading={<AvatarStack names={[p.name ?? '?']} />}
            title={p.me ? t('giveaway.you') : (p.name ?? t('giveaway.someone'))}
            trailing={
              // Friends answer while the page is open: the word cross-fades in place.
              <Swap id={status} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                {sure ? <Icon name="checked" size="inline" color={colors.label} /> : null}
                <ThemedText variant="label" tone={sure ? 'label' : 'secondaryLabel'}>
                  {t(`giveaway.status.${status}`)}
                </ThemedText>
              </Swap>
            }
          />
        );
      })}
    </Section>
  );
}
