// Curated lists on the public site (docs/tech/SITE.md; mock-up docs/design/mockups/listen-tipp-autoren.html, frames 7-10):
// one list's page (/lists/<slug>), all lists (/lists), an author's profile (/by/<slug>) and the start page's band.
// In the app the lists are quiet; here the people who write them are in front: a face, a name and a profile page are what
// readers and search engines trust. The lists' own sentences come from the backend as written (convex/guides.ts).
// Before launch (SITE.md "Before launch") the pages link nowhere into the app and their action is the waitlist.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Link, Stack, useRouter, type Href } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { AuthorAvatar, GuideFan, type GuideCardData } from '@/components/guide';
import { hoursLabel } from '@/components/hours';
import { Icon } from '@/components/icon';
import { JsonLd } from '@/components/json-ld';
import { Media } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, colors, control, onPoster, radius, site, siteGuide, siteShell, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { faceOf, teaserFor } from '@/screens/feed/event-card';
import { launched } from '@/utils/app-links';
import { categoryWords } from '@/utils/categories';
import { queryClock } from '@/utils/clock';
import { DEFAULT_CITY_NAME, eventHref, placeHref } from '@/utils/entry';
import { formatDate, formatDateTime } from '@/utils/format';
import { authorPath, bandPicks, countWord, guidePath, linkLabel } from '@/utils/guide';
import { clearPlan, PLAN_MAX, togglePlan } from '@/utils/plan-tray';
import { authorLd, guideLd } from '@/utils/structured-data';

import { JoinBar } from './join-bar';
import { Lost } from './lost';
import { m } from './motion';
import { Band, Closing, P, Pitch, SiteLink, SitePage } from './shell';
import { Waitlist } from './waitlist';

const web = process.env.EXPO_OS === 'web';
// Into the app: after launch, and always in the app itself (as on the start page).
const open = launched || !web;
/** The `nativeID` of a list page's action: the sticky pill hides while it is in view. */
const ACTION = 'list-go';

export type Guide = NonNullable<FunctionReturnType<typeof api.guides.get>>;
export type Lists = FunctionReturnType<typeof api.guides.list>;
export type Author = NonNullable<FunctionReturnType<typeof api.guides.author>>;

// The first band holds the page while its one query is out, so the footer never jumps up and down again.
const first = [{ paddingTop: space.lg, gap: space.xxl }, web ? ({ minHeight: '100vh' } as object) : null] as ViewStyle[];
const card = { padding: space.xl, borderRadius: radius.xxl, borderCurve: 'continuous' } as const;

/** A heading in the body font: an entry's or a card's name. */
function Name({ children, level }: { children: string; level: 2 | 3 }) {
  return (
    <ThemedText variant="title" accessibilityRole="header" aria-level={level} style={brandBodyBold}>
      {children}
    </ThemedText>
  );
}

/** The quiet bold line over a block ("Wer schreibt hier", "Schreibt für mitda"). */
function Kicker({ children, enter }: { children: string; enter?: boolean }) {
  return (
    <ThemedText {...(enter ? m('in') : null)} variant="label" tone="secondaryLabel" style={brandBodyBold}>
      {children}
    </ThemedText>
  );
}

/**
 * A list as a card of the site: the fan, the title, and who wrote it with their face (`by`), else when it was last
 * checked (an author's own page). `raised`: it lies on a soft band.
 */
function ListCard({ guide, by, raised, level }: { guide: GuideCardData; by: boolean; raised?: boolean; level: 2 | 3 }) {
  const ground = raised ? colors.surfaceRaised : colors.surface;
  const { author } = guide;
  return (
    <Touchable accessibilityRole="link" href={guidePath(guide.slug) as Href} style={{ ...card, flex: 1, gap: space.md, backgroundColor: ground }}>
      <GuideFan pictures={guide.pictures} seed={guide.slug} on={ground} />
      <Name level={level}>{guide.title}</Name>
      {by ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: 'auto' }}>
          <AuthorAvatar author={author} size="lg" />
          <View style={{ flex: 1 }}>
            <ThemedText variant="label" style={brandBodyBold}>
              {author.name}
            </ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
              {author.role || t(`guides.count.${countWord(guide.events)}`, { count: guide.count })}
            </ThemedText>
          </View>
        </View>
      ) : (
        <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
          {t('site.lists.checkedShort', { date: formatDate(guide.checkedAt) })}
        </ThemedText>
      )}
    </Touchable>
  );
}

/** List cards side by side, three in the page's column; they wrap by themselves and never stretch past a card's width. */
function Cards({ guides, by = true, raised, level = 3 }: { guides: readonly GuideCardData[]; by?: boolean; raised?: boolean; level?: 2 | 3 }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
      {guides.map((guide, i) => (
        <View key={guide.slug} {...m('reveal', i % 3)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, maxWidth: site.wide }}>
          <View {...m('lift')} style={{ flex: 1 }}>
            <ListCard guide={guide} by={by} raised={raised} level={level} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** The last poster of the index and of a profile: on to the feed, before launch the waitlist (as on /about). */
function End() {
  const router = useRouter();
  return (
    <Closing hand title={t('site.closing.title')} cta={t('site.closing.cta')} onPress={open ? () => router.replace('/') : undefined}>
      <Waitlist center />
    </Closing>
  );
}

/**
 * The start page's band under the week board (frame 7): up to three lists with the face of who wrote them, and the way
 * to all of them. No lists (or none yet): no band.
 */
export function ListsBand({ lists }: { lists: Lists | undefined }) {
  const picks = lists ? bandPicks(lists) : [];
  if (!picks.length) return null;
  return (
    <Band tone="soft">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', columnGap: space.xxxl, rowGap: space.sm }}>
        <View style={{ flexShrink: 1, gap: space.lg }}>
          <Pitch>{t('site.lists.bandTitle')}</Pitch>
          <P lead>{t('site.lists.bandBody')}</P>
        </View>
        <SiteLink href="/lists" label={t('guides.all')} chevron />
      </View>
      <Cards guides={picks} raised />
    </Band>
  );
}

/**
 * /lists on the web: the locals' lists first, each with the face, name and role, then the house's. `initial`: what the
 * web server read for the first HTML (the route's `loader`), until the live query answers; null there is "not known".
 */
export function GuidesSite({ initial }: { initial?: Lists | null }) {
  const [now] = useState(() => queryClock());
  const live = useQuery(api.guides.list, { citySlug: DEFAULT_CITY, now });
  const lists = live ?? initial ?? undefined;
  const group = (title: string, guides: GuideCardData[]) =>
    guides.length ? (
      <View style={{ gap: space.lg }}>
        <Pitch style={siteShell.type.answer}>{title}</Pitch>
        <Cards guides={guides} />
      </View>
    ) : null;
  return (
    <SitePage top="canvas">
      <Stack.Screen options={{ title: t('site.lists.meta.indexTitle', { city: DEFAULT_CITY_NAME }) }} />
      <Band nav style={first}>
        <View style={{ gap: space.lg }}>
          <Pitch level={1} enter={0}>
            {t('site.lists.indexTitle', { city: DEFAULT_CITY_NAME })}
          </Pitch>
          <P lead enter={1}>
            {t('site.lists.bandBody')}
          </P>
        </View>
        {lists ? (
          lists.people.length + lists.house.length ? (
            <>
              {group(t('guides.people'), lists.people)}
              {group(t('guides.rail'), lists.house)}
            </>
          ) : (
            <View {...m('in', 2)} style={{ gap: space.sm }}>
              <Pitch style={siteShell.type.answer}>{t('guides.emptyTitle')}</Pitch>
              {open ? <P>{t('guides.empty')}</P> : null}
            </View>
          )
        ) : null}
      </Band>
      <End />
    </SitePage>
  );
}

/** What holds for an entry today, in one line: its kind, where, open until or the event's date, and that a deal waits. */
function useEntryLine(tz: string | undefined) {
  const { age } = useAge();
  const now = useNow();
  return (row: Guide['rows'][number]) => {
    const item = row.kind === 'place' ? row.place : row.event;
    // Unknown hours are left out, as on every card: a row never says "we don't know".
    const hours = row.kind === 'place' ? hoursLabel(row.place.hours, now, tz) : null;
    return [
      categoryWords(item.categories)[0],
      row.kind === 'place' ? row.place.town : row.event.place?.name,
      row.kind === 'place' ? hours !== t('hours.unknown') && hours !== t('hours.mayDiffer') && hours : formatDateTime(row.event.startsAt),
      // Only a deal this visitor may have (docs/tech/AGE.md), as on the feed's rows.
      teaserFor(item.deal, age) ? t('feed.dealsTitle') : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };
}

/** "Wer schreibt hier": the author's face, name and a few words, and the way to their profile. */
function AuthorBox({ author }: { author: Guide['author'] }) {
  const words = author.bio ?? (author.house ? t('guides.author.noteHouse') : null);
  return (
    <View {...m('reveal')} style={{ ...card, flexDirection: 'row', gap: space.lg, backgroundColor: colors.surface }}>
      <AuthorAvatar author={author} size="xl" />
      <View style={{ flex: 1, gap: space.xs }}>
        <Kicker>{t('site.lists.who')}</Kicker>
        <Name level={2}>{author.name}</Name>
        {words ? <ThemedText style={brandBody}>{words}</ThemedText> : null}
        <SiteLink href={authorPath(author.slug)} label={t('site.lists.allBy', { name: author.first })} chevron />
      </View>
    </View>
  );
}

/**
 * /lists/<slug> on the web (frames 8 and 9): the title as people search for it, right under it who wrote it and when
 * it was last checked, the entries numbered in the author's order with what holds today and the one sentence why, and
 * the author's box at the end. The action: these entries (the first `PLAN_MAX`, a vote takes no more) go into the plan
 * tray and the plan sheet opens over the page, so a vote starts here without an account. It stands beside the entries
 * on a wide window and as the sticky pill on a phone, until the card itself is in view. Before launch: the waitlist.
 */
export function GuideSite({ slug, initial }: { slug: string; initial?: Guide | null }) {
  const router = useRouter();
  const [now] = useState(() => queryClock());
  const live = useQuery(api.guides.get, { slug, now });
  // The server's copy (`initial`) stands in until the live query answers; a null from the server is "not known", not "missing".
  const guide = live === undefined ? (initial ?? undefined) : live;
  const lineOf = useEntryLine(guide?.city.timezone);
  if (guide === null) return <Lost kind="missing" />;

  const votes = launched && !!guide?.rows.length;
  const vote = () => {
    if (!guide) return;
    // The list replaces what was in the tray: "these" go to the group, not these and yesterday's picks.
    clearPlan();
    for (const row of guide.rows.slice(0, PLAN_MAX)) {
      const item = row.kind === 'place' ? row.place : row.event;
      togglePlan(item._id, row.kind, faceOf(item));
    }
    router.push('/plan');
  };
  const bar: ReactNode = !guide ? null : votes ? <JoinBar bottom={ACTION} text={t('site.lists.cta.title')} cta={t('site.lists.cta.go')} onPress={vote} /> : launched ? null : <JoinBar bottom={ACTION} />;

  return (
    <SitePage top="canvas" overlay={bar}>
      {guide ? <Stack.Screen options={{ title: guide.title }} /> : null}
      <JsonLd data={guide && guideLd(guide)} />
      <Band nav style={first}>
        {guide ? (
          <>
            <View style={{ gap: space.lg }}>
              <View {...m('in')} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
                <SiteLink href="/lists" label={t('guides.title')} />
                <Icon name="chevron" size="inline" color={colors.secondaryLabel} />
                <ThemedText variant="label" tone="secondaryLabel" style={brandBodyBold}>
                  {guide.city.name}
                </ThemedText>
              </View>
              <Pitch level={1} enter={1}>
                {guide.title}
              </Pitch>
              <View {...m('in', 2)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <AuthorAvatar author={guide.author} size="lg" />
                <View style={{ flex: 1, alignItems: 'flex-start' }}>
                  <SiteLink href={authorPath(guide.author.slug)} label={t('site.lists.by', { name: guide.author.name })} />
                  <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
                    {[guide.author.role, t('site.lists.checked', { date: formatDate(guide.checkedAt) })].filter(Boolean).join(' · ')}
                  </ThemedText>
                </View>
              </View>
              {guide.intro ? (
                <P lead enter={3}>
                  {guide.intro}
                </P>
              ) : null}
            </View>

            {/* Two columns that wrap by themselves: on a phone the action card lands under the author's box. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: space.xxxl, rowGap: space.xxl }}>
              <View style={{ flexGrow: 3, flexShrink: 1, flexBasis: site.wide, gap: space.xl }}>
                {guide.rows.length ? (
                  <View role="list">
                    {guide.rows.map((row, i) => {
                      const item = row.kind === 'place' ? row.place : row.event;
                      const name = row.kind === 'place' ? row.place.name : row.event.title;
                      return (
                        <View
                          key={item._id}
                          role="listitem"
                          {...m('reveal', i % 3)}
                          style={{ flexDirection: 'row', gap: space.md, paddingVertical: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }}>
                          <ThemedText variant="displaySmall" tone="secondaryLabel" style={{ minWidth: space.xl, fontVariant: ['tabular-nums'] }}>
                            {i + 1}
                          </ThemedText>
                          <View style={{ width: siteGuide.art, alignSelf: 'flex-start', borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
                            {/* The picture as the feed's rows show it: a stock photo's credit has no room at this size, so brand art. */}
                            <Media image={faceOf(item).image} crop={item.crop} kind={row.kind} seed={item._id} categories={item.categories} aspect={1} />
                          </View>
                          <View style={{ flex: 1, gap: space.xxs, alignItems: 'flex-start' }}>
                            {/* Before launch the site links nowhere into the app: the name stands alone. */}
                            {open ? (
                              <Touchable accessibilityRole="link" href={row.kind === 'place' ? placeHref(item._id) : eventHref(item._id)} style={{ minHeight: control.md, justifyContent: 'center' }}>
                                <Name level={2}>{name}</Name>
                              </Touchable>
                            ) : (
                              <Name level={2}>{name}</Name>
                            )}
                            <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
                              {lineOf(row)}
                            </ThemedText>
                            {row.why ? <ThemedText style={brandBody}>{row.why}</ThemedText> : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  // Every entry is over or taken down: say so, and lead to the other lists.
                  <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
                    <Pitch style={siteShell.type.answer}>{t('guides.goneTitle')}</Pitch>
                    <P>{t('guides.gone')}</P>
                    <SiteLink href="/lists" label={t('guides.all')} chevron />
                  </View>
                )}
                <AuthorBox author={guide.author} />
              </View>
              {votes ? (
                <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, position: 'sticky', top: space.xl } as object}>
                  <View nativeID={ACTION} {...m('in', 4)} style={{ ...card, gap: space.md, alignItems: 'flex-start', backgroundColor: onPoster.bg, backgroundImage: onPoster.glow } as object}>
                    <ThemedText variant="display" accessibilityRole="header" aria-level={2} style={[siteShell.type.answer, { color: onPoster.label }]}>
                      {t('site.lists.cta.title')}
                    </ThemedText>
                    <ThemedText style={[brandBody, { color: onPoster.secondaryLabel }]}>{t('site.lists.cta.body')}</ThemedText>
                    <Button label={t('site.lists.cta.go')} onPress={vote} style={{ minHeight: control.lg }} />
                    <SiteLink href="/get" label={t('site.nav.app')} color={onPoster.label} chevron />
                  </View>
                </View>
              ) : null}
            </View>
          </>
        ) : null}
      </Band>
      {guide && !launched ? (
        <Closing title={t('site.lists.cta.title')} body={t('site.lists.cta.soon')} cta={t('site.wait.cta')}>
          <Waitlist center id={ACTION} />
        </Closing>
      ) : null}
    </SitePage>
  );
}

/**
 * /by/<slug> (frame 10): an author's own address. The portrait, what they do, a few words, their one link, their lists,
 * and the line that nobody pays for a place on a list. In the app it opens as a pushed page, like the other site routes.
 */
export function AuthorSite({ slug, initial }: { slug: string; initial?: Author | null }) {
  const [now] = useState(() => queryClock());
  const live = useQuery(api.guides.author, { slug, now });
  const author = live === undefined ? (initial ?? undefined) : live;
  if (author === null) return <Lost kind="missing" />;
  // Only a web address becomes a link: the field is free text in the editor.
  const link = author?.link && /^https?:\/\//i.test(author.link) ? author.link : null;
  return (
    <SitePage top="canvas">
      {author ? <Stack.Screen options={{ title: byTitle(author) }} /> : null}
      <JsonLd data={author && authorLd(author)} />
      <Band nav style={first}>
        {author ? (
          <>
            <View style={{ gap: space.lg, alignItems: 'flex-start' }}>
              <View {...m('in')}>
                <AuthorAvatar author={author} size="xl" />
              </View>
              <View style={{ gap: space.xs }}>
                <Kicker enter>{t('site.lists.writes')}</Kicker>
                <Pitch level={1} enter={1}>
                  {author.name}
                </Pitch>
                {author.role ? (
                  <ThemedText {...m('in', 2)} variant="headline" tone="secondaryLabel" style={brandBody}>
                    {author.role}
                  </ThemedText>
                ) : null}
              </View>
              {author.bio ? (
                <P lead enter={3}>
                  {author.bio}
                </P>
              ) : null}
              {link ? (
                <View {...m('in', 4)} style={{ minHeight: control.md, justifyContent: 'center' }}>
                  <ThemedText variant="label" style={brandBodyBold}>
                    {/* Their own page, not our recommendation: search engines do not follow it. */}
                    <Link href={link as Href} target="_blank" rel="nofollow noopener" style={{ textDecorationLine: 'underline' }}>
                      {linkLabel(link)}
                    </Link>
                  </ThemedText>
                </View>
              ) : null}
            </View>
            {author.guides.length ? (
              <View style={{ gap: space.lg }}>
                <Pitch style={siteShell.type.answer}>{t('site.lists.listsBy', { name: author.first })}</Pitch>
                <Cards guides={author.guides} by={false} />
              </View>
            ) : null}
            <P>{author.house ? t('guides.author.noteHouse') : t('guides.author.note', { name: author.first })}</P>
          </>
        ) : null}
      </Band>
      <End />
    </SitePage>
  );
}

/** "Mara Lindner, Barkeeperin": an author's page title, the same on the server (`generateMetadata`) and in the tab. */
export const byTitle = (author: { name: string; role: string }) => [author.name, author.role].filter(Boolean).join(', ');
