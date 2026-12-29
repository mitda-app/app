// Curated lists (docs/tech/GUIDES.md): one list's page (/lists/<slug>), "Alle Listen" (/lists) and who wrote a list (the /author sheet).
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { router, Stack, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { DetailMissing } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { AuthorAvatar, GuideRow, type GuideCardData } from '@/components/guide';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Page, pageContent, PageTitle } from '@/components/page';
import { Message, OfflineMessage, useOffline, VisibleCenter } from '@/components/screen-state';
import { ShareButton } from '@/components/share-button';
import { Sheet, useGoBack } from '@/components/sheet';
import { SkeletonRows } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WebHomeMark } from '@/components/web-home-mark';
import { colors, icons, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useCity } from '@/hooks/use-city';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { FeedRow } from '@/screens/feed/event-card';
import { queryClock } from '@/utils/clock';
import { byText, guidePath, linkLabel } from '@/utils/guide';
import { openUrl } from '@/utils/share';

type Guide = NonNullable<FunctionReturnType<typeof api.guides.get>>;
const os = process.env.EXPO_OS;

/**
 * Opens the /author sheet. `from`: the list it is opened from, so that list's row closes the sheet instead of opening
 * the page again. `now`: the page's clock, so the sheet shares the page's subscription and has its answer at once.
 */
const openAuthor = (slug: string, from: string, now: number) => router.push(`/author?slug=${slug}&from=${from}&now=${now}` as Href);

/** Share in the native bar: the bar's own button on iOS (a button of ours is stretched into a capsule by the glass bar). */
function BarShare({ path, title }: { path: string; title: string }) {
  const share = useShareLink();
  if (os === 'ios') {
    return (
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button icon={icons.share.ios} accessibilityLabel={t('action.share')} onPress={() => void share(path, title)} />
      </Stack.Toolbar>
    );
  }
  return <Stack.Screen options={{ headerRight: () => <ShareButton compact path={path} title={title} /> }} />;
}

/** One curated list by its address (/lists/<slug>): public, so it works on the web without an account. */
export function GuidePage({ slug }: { slug: string }) {
  // Fixed per mount: a moving clock would resubscribe the query on every render.
  const [now] = useState(() => queryClock());
  const guide = useQuery(api.guides.get, { slug, now });
  // Asked with the page, not a round trip after the tap: the author sheet shares this subscription.
  useQuery(api.guides.author, guide ? { slug: guide.author.slug, now } : 'skip');
  // The skeleton fades into the page, never a blink. Loading too long without a connection: `DetailMissing` says so.
  return (
    <>
      {/* Beside `Swap`, outside the scroll view. The web has no bar on a shared-link page: its share sits in the content. */}
      {guide && os !== 'web' ? <BarShare path={guidePath(guide.slug)} title={guide.title} /> : null}
      <Swap id={guide === undefined ? 'loading' : guide ? 'list' : 'missing'} style={{ flex: 1 }}>
        {guide ? <List guide={guide} now={now} /> : <DetailMissing loading={guide === undefined} title={t('guides.missing')} />}
      </Swap>
    </>
  );
}

function List({ guide, now }: { guide: Guide; now: number }) {
  const { age } = useAge();
  const path = guidePath(guide.slug);
  return (
    <Page>
      {/* A shared-link page: the list's own title in the display font under an empty bar (the layout clears the bar's). */}
      <Stack.Screen options={{ title: guide.title }} />
      <PageTitle title={guide.title} eyebrow={<WebHomeMark spaced />}>
        <Touchable
          accessibilityRole="button"
          accessibilityLabel={t('guides.by', { name: guide.author.name })}
          onPress={() => openAuthor(guide.author.slug, guide.slug, now)}
          style={{ alignSelf: 'flex-start', minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <AuthorAvatar author={guide.author} />
          <ThemedText variant="label">{byText(guide.author)}</ThemedText>
          <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
        </Touchable>
        {guide.intro ? <ThemedText tone="secondaryLabel">{guide.intro}</ThemedText> : null}
      </PageTitle>
      {os === 'web' ? (
        <View style={{ flexDirection: 'row' }}>
          <ShareButton path={path} title={guide.title} />
        </View>
      ) : null}
      {guide.rows.length === 0 ? (
        // Every entry is over or taken down: say so, and lead to the other lists.
        <Message icon="empty" title={t('guides.goneTitle')} body={t('guides.gone')} action={{ label: t('guides.all'), onPress: () => router.replace('/lists' as Href) }} />
      ) : (
        // A plain map like the Drop: at most 20 entries (GUIDE_MAX_ITEMS), in the author's order.
        <View style={{ gap: space.md }}>
          {guide.rows.map((row, i) => {
            const item = row.kind === 'event' ? row.event : row.place;
            return (
              <StaggerIn key={item._id} index={i}>
                <FeedRow item={item} age={age} why={row.why ?? undefined} dated tz={guide.city.timezone} />
              </StaggerIn>
            );
          })}
        </View>
      )}
    </Page>
  );
}

/** "Alle Listen" (/lists): the house's lists, then the ones by people from town. A group without lists is left out. */
export function GuidesPage() {
  const { slug } = useCity();
  const [now] = useState(() => queryClock());
  const lists = useQuery(api.guides.list, { citySlug: slug, now });
  const { offline, retry } = useOffline(lists === undefined);
  const state = offline ? 'offline' : !lists ? 'loading' : lists.house.length + lists.people.length === 0 ? 'empty' : 'lists';
  // shortcut: a plain map, the backend caps a region at 60 lists; a virtualized list once a region comes near that.
  const group = (title: string, guides: GuideCardData[], by?: boolean) =>
    guides.length ? (
      <View style={{ gap: space.md }}>
        <SectionHeader level="editorial" title={title} />
        <Section>
          {guides.map((guide, i) => (
            <StaggerIn key={guide.slug} index={i}>
              <GuideRow guide={guide} by={by} />
            </StaggerIn>
          ))}
        </Section>
      </View>
    ) : null;
  return (
    <Page title={t('guides.title')}>
      {/* The skeleton fades into the lists, never a blink. */}
      <Swap id={state}>
        {offline ? (
          <VisibleCenter tabBar={false}>
            <OfflineMessage onRetry={retry} />
          </VisibleCenter>
        ) : !lists ? (
          <SkeletonRows rows={5} title="editorial" lead="thumb" />
        ) : state === 'empty' ? (
          <VisibleCenter tabBar={false}>
            <Message icon="empty" title={t('guides.emptyTitle')} body={t('guides.empty')} action={{ label: t('common.toFeed'), onPress: () => router.navigate('/') }} />
          </VisibleCenter>
        ) : (
          <View style={{ gap: pageContent.gap }}>
            {group(t('guides.rail'), lists.house)}
            {group(t('guides.people'), lists.people, true)}
          </View>
        )}
      </Swap>
    </Page>
  );
}

/**
 * Who wrote a list (/author, a sheet opened from a list's byline): picture, name, what they do, a few words, their
 * lists, their one link, and that nobody pays for a spot. No follow, no page of their own in the app.
 */
export function AuthorSheet({ slug, from, now }: { slug?: string; /** The list the sheet was opened from. */ from?: string; /** That page's clock. */ now?: number }) {
  const close = useGoBack();
  const [clock] = useState(() => now || queryClock());
  // No slug: no query (its argument check would throw and take the screen below down with it).
  const author = useQuery(api.guides.author, slug ? { slug, now: clock } : 'skip');

  if (!slug || author === null) {
    return <Sheet title={t('guides.author.gone')} actions={<Button label={t('guides.all')} onPress={() => router.replace('/lists' as Href)} />} />;
  }
  // Only when opened by a link: from a list's page the answer is already there.
  if (!author) {
    return (
      <Sheet title={t('guides.author.title')}>
        <SkeletonRows rows={2} lead="thumb" />
      </Sheet>
    );
  }
  // The sheet gives way to the page (the web's sheet is a route over the page: it pushes).
  const open = (guide: string) => (guide === from ? close() : os === 'web' ? router.push(guidePath(guide) as Href) : router.replace(guidePath(guide) as Href));
  const link = author.link;
  return (
    <Sheet
      kind="moment"
      hero={<AuthorAvatar author={author} size="xl" />}
      title={author.name}
      body={author.role || undefined}
      footnote={author.house ? t('guides.author.noteHouse') : t('guides.author.note', { name: author.first })}>
      {author.bio ? <ThemedText>{author.bio}</ThemedText> : null}
      {author.guides.length ? (
        <Section>
          {author.guides.map((guide) => (
            <GuideRow key={guide.slug} guide={guide} onPress={() => open(guide.slug)} />
          ))}
        </Section>
      ) : null}
      {link ? (
        <Section tiles>
          <ListRow accessibilityRole="link" icon="link" title={linkLabel(link)} accessory="external" onPress={() => void openUrl(link)} />
        </Section>
      ) : null}
    </Sheet>
  );
}
