import { useConvexAuth, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { fitsAge } from '@convex/lib/age';
import { isOverEvent } from '@convex/lib/plan';
import { HOUR, MIN } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { DetailMissing, DetailPage } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { PageTitle } from '@/components/page';
import { useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { TimeRing } from '@/components/time-ring';
import { useToast } from '@/components/toast';
import { WebHomeMark } from '@/components/web-home-mark';
import { brandSurface, onSoft, space, timeRing } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNow } from '@/hooks/use-now';
import { useGate } from '@/hooks/use-nudge';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { EventCard } from '@/screens/feed/event-card';
import { useFlag } from '@/utils/flags';
import { formatDeadline } from '@/utils/format';
import { answerSpan, openGiveaway, prizeText, sentence, standing, type Outcome } from '@/utils/giveaway';
import { people as listed } from '@/utils/people';

import { drawnText } from './enter';
import { entryPath, GiveawayBlock, GiveawayRows, PeopleRows, useGiveawayActions, voice, type Entry } from './parts';

export type EntryData = NonNullable<FunctionReturnType<typeof api.giveaways.page>>;

/**
 * /giveaway/<token>, one page for everything after "Mitmachen" (mock-up giveaways.html, sections 2 and 3): the friend's
 * invitation, in the pot, won, coming, not drawn. What came of it is only for who is in the entry (`mine`).
 */
export function GiveawayPage({ token }: { token: string }) {
  const g = useQuery(api.giveaways.page, { token });
  const router = useRouter();
  const back = useGoBack();
  const toast = useToast();
  const gate = useGate();
  const shareLink = useShareLink();
  const { isAuthenticated } = useConvexAuth();
  const now = useNow();
  const { age } = useAge();
  const on = useFlag('giveaways');
  const { join, yes, no, leave, busy, error } = useGiveawayActions();
  // No form here to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);
  // Leaving takes the entry away (or turns the page into the friends' invitation): it goes back with what it showed.
  const [leaving, setLeaving] = useState(false);
  const [kept, setKept] = useState(g);
  if (g && g !== kept && !leaving) setKept(g);
  const shown = leaving ? kept : g;
  if (!shown) return <DetailMissing loading={g === undefined} title={t('giveaway.missing')} />;
  const enter = () => void join(token);
  const sub: string = t('giveaway.hem.win', { what: prizeText(shown.count, shown.prize) });
  return (
    <EntryView
      g={shown}
      now={now}
      signedIn={isAuthenticated}
      canEnter={on}
      fits={fitsAge(shown, age)}
      busy={busy}
      onJoin={() => {
        if (gate('giveaway', { title: shown.event.title, sub }, enter)) enter();
      }}
      onYes={() => void yes(shown._id)}
      onNo={() => no(shown._id)}
      onLeave={() =>
        leave(shown._id, shown.entry?.people ?? [], (gone) => {
          setLeaving(gone);
          if (gone) back();
        })
      }
      onShare={() => void shareLink(entryPath(token), t('giveaway.shareTitle', { title: shown.event.title }))}
      onEvent={() => router.push(`/e/${shown.event._id}` as Href)}
    />
  );
}

/** The time left inside the ring: "20 Std.", the last hour in minutes. */
const leftText = (ms: number) => (ms >= HOUR ? t('giveaway.ring.hours', { n: Math.floor(ms / HOUR) }) : t('giveaway.ring.minutes', { n: Math.max(1, Math.ceil(ms / MIN)) }));
const nameList = (names: (string | null)[]) => listed(names.map((n) => n ?? t('giveaway.someone')));

type Acts = { onJoin: () => void; onYes: () => void; onNo: () => void; onLeave: () => void; onShare: () => void; onEvent: () => void };
type Props = {
  g: EntryData;
  now: number;
  signedIn: boolean;
  /** The `giveaways` flag: off hides entering, never a result. */
  canEnter: boolean;
  /** The viewer's age is not known to be outside. */
  fits: boolean;
  busy: boolean;
} & Acts;
/** One state of the page. No `title`: its block carries it (a win). `card` false: there is no event to show. */
type Shown = { title?: string; subtitle?: string; content?: ReactNode; quiet?: ReactNode; bar?: ReactNode; card?: false };

/** The page without its query: every state from the data alone. */
export function EntryView(view: Props) {
  const { g, now } = view;
  const state = g.cancelled || g.status === 'off' ? 'off' : g.entry ? standing(g.entry.outcome, g, now) : 'guest';
  const open = g.status === 'open' && !!openGiveaway(g, now);
  const page: Shown =
    state === 'off'
      ? { title: t('giveaway.off.title'), subtitle: t(g.cancelled ? 'giveaway.off.event' : 'giveaway.off.body'), ...(g.cancelled && { card: false }) }
      : state === 'guest' || !g.entry
        ? invitation(view, open)
        : result(view, g.entry, state, open);
  const draw = open ? { title: t('giveaway.hem.win', { what: prizeText(g.count, g.prize) }), line: t('giveaway.invite.draw', { at: formatDeadline(g.drawAt, now) }) } : undefined;
  return (
    <DetailPage
      title={t('giveaway.title')}
      bar={page.bar}
      head={
        page.title ? (
          <PageTitle title={page.title} subtitle={page.subtitle} eyebrow={<WebHomeMark spaced />} />
        ) : process.env.EXPO_OS === 'web' ? (
          <WebHomeMark />
        ) : undefined
      }>
      {/* An answer or the draw changes the page while it is open: it cross-fades into its next state. */}
      <Swap id={state} style={{ gap: space.xl }}>
        {page.content}
        {page.card === false ? null : <EventCard item={g.event} age={undefined} giveaway={draw} />}
        {page.quiet}
      </Swap>
    </DetailPage>
  );
}

/** What somebody with the link sees who is not in the entry. */
function invitation({ g, signedIn, canEnter, fits, busy, onJoin, onEvent }: Props, open: boolean): Shown {
  const toEvent = <Button accessibilityRole="link" label={t('giveaway.invite.toEvent')} style={{ flex: 1 }} onPress={onEvent} />;
  if (!open) return { title: t('giveaway.invite.closed'), subtitle: t('giveaway.invite.closedBody'), bar: toEvent };
  // Why there is no way in, before anybody is asked to sign in for it.
  const stop = !canEnter ? 'paused' : !fits ? 'age' : g.elsewhere ? 'elsewhere' : g.full ? 'fullBody' : null;
  return {
    title: stop === 'fullBody' ? t('giveaway.invite.full') : t('giveaway.invite.title', { name: g.names[0] ?? t('giveaway.someone') }),
    subtitle: stop ? t(`giveaway.invite.${stop}`) : undefined,
    bar: stop ? toEvent : <Button icon="check" label={t('giveaway.invite.yes')} style={{ flex: 1 }} busy={busy} onPress={onJoin} />,
    quiet: (
      <>
        <View style={{ gap: space.md }}>
          <Section>
            <ListRow
              leading={<AvatarStack names={g.names.map((n) => n ?? '?')} max={3} />}
              title={t(`giveaway.invite.in.${voice(g.names)}`, { names: nameList(g.names) })}
              subtitle={t('giveaway.invite.together')}
            />
          </Section>
          {signedIn || stop ? null : (
            <ThemedText variant="subhead" tone="secondaryLabel">
              {[t('giveaway.invite.account'), g.ageMin === null ? null : `${t('deal.agePill', { age: g.ageMin })}.`].filter(Boolean).join(' ')}
            </ThemedText>
          )}
        </View>
        <GiveawayRows g={g} />
      </>
    ),
  };
}

/** What was won, for whom: the lines under a win's title and at the head of "Du bist dabei". */
function Won({ g, n, until }: { g: EntryData; n: number; until?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <ThemedText variant="headline">{t('giveaway.won.what', { what: prizeText(n, g.prize), title: g.event.title })}</ThemedText>
      {[g.detail, g.plus && t('giveaway.plus', { plus: g.plus }), until].map((line) =>
        line ? (
          <ThemedText key={line} variant="subhead">
            {line}
          </ThemedText>
        ) : null,
      )}
    </View>
  );
}

/** What the people in the entry see, from the pot to the door. */
function result({ g, now, canEnter, busy, onYes, onNo, onLeave, onShare, onEvent }: Props, { people, settled }: Entry, state: Outcome, open: boolean): Shown {
  const v = voice(people);
  const many = people.length > 1;
  const over = isOverEvent(g.event, now);
  const yeses = people.filter((p) => p.answer === 'yes').length;
  const quietly = (label: string, onPress: () => void) => (
    <Button variant="plain" tone="secondaryLabel" label={label} disabled={busy} onPress={onPress} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
  );
  // After a win a group sees everyone's answer, and that it keeps the prize only while two of it come (`keeps`, convex/lib/giveaway.ts).
  const answers = many ? (
    <View style={{ gap: space.md }}>
      <PeopleRows answers people={people} />
      {settled || yeses >= 2 ? null : (
        <Appear>
          <ThemedText tone="secondaryLabel">{t('giveaway.won.two')}</ThemedText>
        </Appear>
      )}
    </View>
  ) : null;
  switch (state) {
    case 'in':
      return {
        title: `${t(`giveaway.state.in.${v}`)}.`,
        subtitle: open ? drawnText(g.drawAt, now) : t('giveaway.drawing'),
        content: <PeopleRows people={people} />,
        bar: open && canEnter && !g.full ? <Button icon="share" label={t('giveaway.share')} style={{ flex: 1 }} onPress={onShare} /> : undefined,
        quiet: open ? (
          <>
            <GiveawayRows g={g} />
            {quietly(t('giveaway.leave.action'), onLeave)}
          </>
        ) : null,
      };
    case 'won':
      return {
        content: (
          <>
            <GiveawayBlock>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={1} style={{ flex: 1 }}>
                  {t(`giveaway.state.won.${v}`)}
                </ThemedText>
                {g.confirmBy ? (
                  <TimeRing small until={g.confirmBy} total={answerSpan(g.confirmBy, g.event.startsAt)} size={timeRing.small} color={brandSurface.ink} track={onSoft.fill}>
                    <ThemedText variant="captionStrong" maxFontSizeMultiplier={1.2} style={{ fontVariant: ['tabular-nums'] }}>
                      {leftText(g.confirmBy - now)}
                    </ThemedText>
                  </TimeRing>
                ) : null}
              </View>
              <Won g={g} n={people.filter((p) => p.answer !== 'no').length} until={g.confirmBy ? t('giveaway.won.until', { at: formatDeadline(g.confirmBy, now) }) : undefined} />
            </GiveawayBlock>
            {answers}
            {/* The other answer, in sight of the first and not under the event. */}
            {quietly(t('giveaway.won.no'), onNo)}
          </>
        ),
        bar: <Button icon="check" label={t('giveaway.won.yes')} style={{ flex: 1 }} busy={busy} onPress={onYes} />,
      };
    case 'coming':
      return {
        title: t('giveaway.coming.title'),
        subtitle: t('giveaway.coming.body'),
        content: (
          <>
            <GiveawayBlock>
              <Won g={g} n={yeses} />
            </GiveawayBlock>
            {answers}
          </>
        ),
        quiet: over ? null : quietly(t('giveaway.coming.no'), onNo),
      };
    case 'gone':
      return { title: t('giveaway.gone.title'), subtitle: t('giveaway.gone.body') };
    default: {
      // Not drawn: whoever may still move up hears until when, and the organizer's extra is for everyone in the entry.
      // Everyone by name, never "und 2 weitere": the door reads it.
      const others = people.filter((p) => !p.me).map((p) => p.name ?? t('giveaway.someone'));
      const names = t('social.crew.two', { a: [t('giveaway.lost.forMe'), ...others.slice(0, -1)].join(', '), b: others.at(-1) });
      return {
        title: t('giveaway.lost.title'),
        subtitle: state === 'waiting' ? t(`giveaway.lost.waiting.${v}`, { at: formatDeadline(g.lastCall, now) }) : undefined,
        content:
          g.extra && !over ? (
            <GiveawayBlock>
              <ThemedText variant="headline">{g.organizer ? t(`giveaway.lost.from.${v}`, { name: g.organizer }) : t(`giveaway.lost.still.${v}`)}</ThemedText>
              <ThemedText variant="displaySmall">{sentence(g.extra)}</ThemedText>
              <ThemedText variant="subhead">{[many ? t('giveaway.lost.for', { names }) : null, t('giveaway.lost.show')].filter(Boolean).join(' ')}</ThemedText>
            </GiveawayBlock>
          ) : null,
        bar: over ? undefined : <Button accessibilityRole="link" label={t('giveaway.lost.go')} style={{ flex: 1 }} onPress={onEvent} />,
      };
    }
  }
}
