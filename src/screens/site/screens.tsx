// What the phone on the start page shows (src/screens/site/phone.tsx): three small drawings of the real app, made of its
// own type and components at their real size, with the week's real events in them. Nothing in here can be pressed, and
// the phone hides it from screen readers: the steps beside it say the same in words.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { Media, type Credit } from '@/components/media';
import { StubTile } from '@/components/stub-tile';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, brandSurface, categoryColors, colors, radius, space, timelineRow, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import type { FeedItem } from '@/screens/feed/event-card';
import { formatDate, formatDay, formatTime } from '@/utils/format';

import { m } from './motion';
import { dry, realShots } from './shots';

type Props = { /** Real events to show, in time order; may be empty or still loading. */ items: readonly FeedItem[] };

/** An event as the drawings need it. Without `time` it is a stand-in: a category, never an invented event. */
type Shot = { id: string; title: string; time?: string; day?: string; place?: string; startsAt?: number; image: string | null; credit?: Credit | null; categories: readonly string[] };

const STAND_INS = ['music', 'quiz', 'culture', 'market'] as const;

/** The first events of the week the page may show; while there are none (or too few for a plan), categories stand in. */
function shots(items: readonly FeedItem[], count: number): Shot[] {
  const real = realShots(items, count);
  if (!real.length) return STAND_INS.slice(0, count).map((c) => ({ id: c, title: t(`category.${c}`), image: null, categories: [c] }));
  return real.map((e) => ({
    id: e._id,
    title: e.title,
    time: formatTime(e.startsAt),
    day: formatDay(e.startsAt),
    place: e.place?.name,
    startsAt: e.startsAt,
    image: e.noImage ? null : e.image,
    credit: e.credit,
    categories: dry(e.categories),
  }));
}

/** "20:00 Fr. · Weltecho", the time in the display font as on the feed's cards. `day`: only when it is not all today. `place`: beside it, where there is room. */
function When({ shot, day, place }: { shot: Shot; day?: boolean; place?: boolean }) {
  if (!shot.time) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', columnGap: space.sm }}>
      <ThemedText variant="displayStub" style={{ fontVariant: ['tabular-nums'] }}>
        {shot.time}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} style={{ flex: 1 }}>
        {[day ? shot.day : null, place ? shot.place : null].filter(Boolean).join(' · ')}
      </ThemedText>
    </View>
  );
}

/** A small square picture. A stock photo's credit cannot be read at this size, so those get the brand art (as in the feed's rows). */
function Thumb({ shot }: { shot: Shot }) {
  return (
    <View style={{ width: timelineRow.thumb, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
      <Media image={shot.credit ? null : shot.image} kind="event" seed={shot.id} categories={shot.categories} aspect={1} />
    </View>
  );
}

/** A screen of the app: its display title on top, as on every tab root. `tag`: the screen shows an example. */
function Screen({ title, tag, children }: { title: string; tag?: boolean; children: ReactNode }) {
  return (
    <View style={{ flex: 1, paddingHorizontal: space.md, paddingTop: space.xl, gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.xs }}>
        {/* The display title a size down: the real one is set for a screen a third wider. */}
        <ThemedText variant="displaySmall" numberOfLines={1} style={{ flexShrink: 1 }}>
          {title}
        </ThemedText>
        {tag ? <Badge label={t('site.how.mock.example')} muted /> : null}
      </View>
      {children}
    </View>
  );
}

/** Step 1 in the phone: Entdecken, with real events. The first one goes into the plan: its + turns into a check. */
export function FindScreen({ items }: Props) {
  const brand = useBrand();
  const [today] = useState(() => formatDate(Date.now()));
  const [lead, ...rows] = shots(items, 4);
  // "Heute Abend." only when it is true of everything below it.
  const tonight = [lead, ...rows].every((s) => !s.startsAt || formatDate(s.startsAt) === today);
  return (
    <Screen title={t(tonight ? 'feed.hero.tonight' : 'site.tonight.week')}>
      <View style={cardSurface}>
        <Media image={lead.image} credit={lead.credit} kind="event" seed={lead.id} categories={lead.categories} aspect={1.8} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md }}>
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="headline" numberOfLines={2}>
              {lead.title}
            </ThemedText>
            <When shot={lead} day={!tonight} place />
          </View>
          <View>
            <View {...m('phone-out', 4)}>
              <Icon name="addToPlan" size="hero" color={colors.secondaryLabel} />
            </View>
            <View {...m('phone-pop', 4)} style={StyleSheet.absoluteFill}>
              <Icon name="inPlan" size="hero" color={brand.selected} />
            </View>
          </View>
        </View>
      </View>
      {rows.map((shot) => (
        <View key={shot.id} style={[cardSurface, { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }]}>
          <Thumb shot={shot} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <When shot={shot} day={!tonight} />
            <ThemedText variant="headline" numberOfLines={1}>
              {shot.title}
            </ThemedText>
            {shot.place ? (
              <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
                {shot.place}
              </ThemedText>
            ) : null}
          </View>
          <Icon name="addToPlan" size="hero" color={colors.secondaryLabel} />
        </View>
      ))}
    </Screen>
  );
}

/** A chat bubble: the planner's own on the right in ink, the others' on the left with their initial. */
function Bubble({ from, beat, children }: { from?: string; beat: number; children: string }) {
  const brand = useBrand();
  return (
    <View {...m('phone-in', beat)} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm, alignSelf: from ? 'flex-start' : 'flex-end', maxWidth: '88%' }}>
      {from ? <AvatarStack names={[from]} size="sm" /> : null}
      <View style={{ flexShrink: 1, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: from ? colors.fill : brand.selected }}>
        <ThemedText variant="subhead" style={[brandBody, from ? null : { color: brand.onSelected }]}>
          {children}
        </ThemedText>
      </View>
    </View>
  );
}

/**
 * Step 2: the plan as a vote link in a group chat. A plain messenger in the app's own colours; the link's card wears
 * the vote page's look. The newest message sits at the bottom, as in any chat: a short phone cuts off the top.
 * The answers come in after a pause, like answers do.
 */
export function VoteScreen({ items }: Props) {
  const options = shots(items, 3);
  const guests = [t('site.how.mock.max'), t('site.how.mock.jule')];
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: 'flex-end', gap: space.sm, padding: space.md, overflow: 'hidden' }}>
        <Bubble beat={0}>{t('site.how.mock.chatMe')}</Bubble>
        {/* The vote page's poster (BRAND.md "Reference look"): flamingo with ink text in light and dark (`data-brand`, global.css). */}
        {/* Native has no `data-brand`: the same ink through the context. */}
        <OnSoft.Provider value>
        <View
          {...({ dataSet: { brand: 'surface', m: 'phone-in', d: 1 } } as object)}
          style={
            {
              alignSelf: 'flex-end',
              width: '88%',
              gap: space.sm,
              padding: space.md,
              borderRadius: radius.xl,
              borderCurve: 'continuous',
              backgroundColor: brandSurface.flamingo,
              backgroundImage: brandSurface.gradientSoft,
            } as ViewStyle
          }>
          <View style={{ gap: space.xs }}>
            <ThemedText variant="displaySmall">{t('site.how.mock.voteTitle')}</ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
              {t('site.how.mock.voteBody', { count: options.length })}
            </ThemedText>
          </View>
          <View style={{ gap: space.xs }}>
            {options.map((o) => (
              <View
                key={o.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs, paddingHorizontal: space.sm, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: brandSurface.card }}>
                <Icon name="unchecked" size="inline" color={colors.tertiaryLabel} />
                <ThemedText variant="label" numberOfLines={1} style={[brandBodyBold, { flex: 1 }]}>
                  {o.title}
                </ThemedText>
              </View>
            ))}
          </View>
          {/* The page has its two blue buttons: this one is a drawing, so it stays ink. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <ThemedText variant="label" style={brandBodyBold}>
              {t('site.how.mock.voteCta')}
            </ThemedText>
            <Icon name="chevron" size="inline" />
          </View>
        </View>
        </OnSoft.Provider>
        <Bubble from={guests[0]} beat={4}>
          {t('site.how.mock.chatMax')}
        </Bubble>
        <Bubble from={guests[1]} beat={6}>
          {t('site.how.mock.chatJule')}
        </Bubble>
      </View>
      {/* The chat's bar: who is in it. The messages run under it. */}
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: space.lg,
          paddingTop: space.lg,
          paddingBottom: space.sm,
          backgroundColor: colors.background,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.separator,
        }}>
        <AvatarStack names={guests} size="sm" />
        <Badge label={t('site.how.mock.example')} muted />
      </View>
    </View>
  );
}

/**
 * Step 3: the plan is fixed. The event is real (the second option, the one the chat went for); the group deal and the
 * connection home are examples, so the screen says so. The picture gives way first on a short phone.
 */
export function GoScreen({ items }: Props) {
  const brand = useBrand();
  const won = shots(items, 2)[1];
  return (
    <Screen title={t('site.how.mock.fixed')} tag>
      <View style={[cardSurface, { flexShrink: 1 }]}>
        <View style={{ flexShrink: 1, minHeight: space.xxxl, overflow: 'hidden', justifyContent: 'center' }}>
          <Media image={won.image} credit={won.credit} kind="event" seed={won.id} categories={won.categories} aspect={1.25} />
        </View>
        <View style={{ gap: space.xxs, padding: space.md }}>
          <ThemedText variant="headline" numberOfLines={2}>
            {won.title}
          </ThemedText>
          <When shot={won} day place />
          {/* The deal's line as on a feed card: plum is the deal. */}
          <View {...m('phone-in', 2)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.xs }}>
            <Icon name="deal" size="inline" color={brand.dealText} />
            <ThemedText variant="label" tone="dealText" numberOfLines={1} style={{ flex: 1 }}>
              {t('site.how.mock.deal')}
            </ThemedText>
          </View>
        </View>
      </View>
      {/* The way home as on an event page: the departure as a ticket stub, then where from. */}
      <View {...m('phone-in', 4)} style={[cardSurface, { gap: space.xs, padding: space.md }]}>
        <StubTile icon="transit" big={t('site.how.mock.homeTime')} color={categoryColors.pink.soft} />
        <View>
          <ThemedText variant="headline" numberOfLines={1}>
            {t('site.how.mock.home')}
          </ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1}>
            {t('site.how.mock.homeFrom')}
          </ThemedText>
        </View>
      </View>
    </Screen>
  );
}
