import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { softTone, type HitKind, type LinkKind } from '@convex/lib/placePage';
import { siteName } from '@convex/lib/socials';
import NotFound from '@/app/+not-found';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { DealBox, useDealClaim } from '@/components/deal-box';
import { DetailSkeleton } from '@/components/detail';
import { ListRow, Section } from '@/components/form';
import { hoursLabel } from '@/components/hours';
import { Icon } from '@/components/icon';
import { JsonLd } from '@/components/json-ld';
import { openLink } from '@/components/link-card';
import { Media, Photo } from '@/components/media';
import { Swap } from '@/components/motion';
import { Page } from '@/components/page';
import { SocialLogo } from '@/components/social-links';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { avatar, brandSurface, categoryColor, type icons, onSoft, radius, space, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNow } from '@/hooks/use-now';
import { busyLabel } from '@/hooks/use-tonight';
import { t } from '@/i18n';
import { FollowButton } from '@/screens/crew';
import { WayHome } from '@/screens/home';
import { InfoCard } from '@/screens/manage/page';
import { PlaceEvents, WhereSection } from '@/screens/place';
import { queryClock } from '@/utils/clock';
import { countingOn } from '@/utils/counting';
import { perkFrom } from '@/utils/deal-note';
import { formatRun, formatShort } from '@/utils/format';
import { CONVEX_HTTP } from '@/utils/origins';
import { useRoute } from '@/utils/place-route';
import { placeLd } from '@/utils/structured-data';

/** The Place as its link page shows it: what `placePage.get` answers, and what the form's preview puts together. */
export type LinkPlace = NonNullable<FunctionReturnType<typeof api.placePage.get>>;

/** A known kind's icon; `custom` and anything newer than this build: the plain link. */
export const LINK_ICONS: Record<LinkKind, keyof typeof icons> = { menu: 'catFood', booking: 'calendar', tickets: 'tickets', shop: 'store', social: 'link', custom: 'link' };
/** What a link says: the Place's own words; a profile: its platform ("Instagram"), else the site; else our word for its kind. */
export const linkLabel = (l: { kind: string; label?: string; url: string }): string => l.label || (l.kind === 'social' ? siteName(l.url) : t(`placeLink.links.${l.kind}`, { defaultValue: siteName(l.url) })) || '';

/** One anonymous count for the Place, fire and forget (as utils/funnel.ts): a missing count never keeps a guest from a link. */
function hit(handle: string, what: HitKind) {
  if (!CONVEX_HTTP || !countingOn()) return;
  fetch(`${CONVEX_HTTP}/hit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle, what }), keepalive: true }).catch(() => {});
}

/**
 * mitda.de/@handle: the page a Place puts in its bio (docs/tech/PLACE_LINK.md; mock-ups docs/design/mockups/place-link.html
 * direction A, and place-link-2.html for the foot). The Place leads: its logo, name and colour, what it put on top, its
 * links. Only this Place is on it; the foot says what mitda is and why to follow. Web only: the app shows the Place's own
 * page (src/app/[handle].tsx).
 */
export function PlaceLink({ segment }: { segment: string }) {
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => queryClock());
  const place = useQuery(api.placePage.get, { segment, now });
  // A preview is the team looking at its own page: not a view.
  const handle = place && !place.preview ? place.handle : undefined;
  useEffect(() => {
    if (handle) hit(handle, 'view');
  }, [handle]);
  // The skeleton fades into the page, never a blink (MOTION.md §3).
  return (
    <Swap id={place === undefined ? 'loading' : place ? 'page' : 'missing'} style={{ flex: 1 }}>
      {place === undefined ? <DetailSkeleton /> : place ? <PlaceLinkPage place={place} now={now} /> : <NotFound />}
    </Swap>
  );
}

/** The page once the Place is there. */
export function PlaceLinkPage({ place, now }: { place: LinkPlace; now: number }) {
  return (
    <>
      {/* The Place's page, not a page of ours: no bar over it. The tab reads as the server titled it (src/app/[handle].tsx). */}
      <Stack.Screen options={{ headerShown: false, title: `${place.name} · mitda` }} />
      <Page>
        {/* Only the Place's team gets here before it is live (placePage.get): the page says that nobody else sees it yet. */}
        {place.preview ? <InfoCard icon="eyeOff" title={t('placeLink.preview.title')} body={t('placeLink.preview.body')} /> : null}
        <PlaceLinkBody place={place} now={now} />
      </Page>
      <JsonLd data={placeLd(place)} />
    </>
  );
}

/**
 * Everything on the page, top to bottom. Also the live preview in Mein Place (`still`: it counts nothing and the form
 * around it keeps taps away).
 */
// shortcut: busyLabel reads the clock itself; the `clock` arg only makes the compiler run it again each minute
// (it caches a call on its args). Drop this once busyLabel takes a `now`, as phaseLabel does.
const busyAt = (item: { tonightUntil?: number | null }, _clock: number) => busyLabel(item);

export function PlaceLinkBody({ place, now, still }: { place: LinkPlace; now: number; still?: boolean }) {
  const router = useRouter();
  const brand = useBrand();
  const route = useRoute(place);
  const dealClaim = useDealClaim(place.deal);
  const quietly = still || place.preview;
  const count = (what: HitKind) => (quietly ? undefined : hit(place.handle, what));

  // A real new follower, not a tap: the follow lands after the sign-in, which the button itself runs.
  const following = useQuery(api.follows.state, { placeId: place._id });
  const was = useRef(following);
  useEffect(() => {
    if (was.current === false && following && !quietly) hit(place.handle, 'followed');
    was.current = following;
  }, [following, quietly, place.handle]);

  const [next, ...later] = place.events;
  // What the Place put on top, or the next thing down when there is none of it: a link page's top slot takes the most taps.
  const top = place.lead === 'deal' && dealClaim ? 'deal' : place.lead === 'link' && place.links[0] ? 'link' : next ? 'event' : null;
  const first = top === 'link' ? place.links[0] : null;
  // Its profiles stand as their platforms' logos under the name, as on every link page; they are no rows of the list.
  const socials = place.links.filter((l) => l.kind === 'social' && l !== first);
  // "Heute was los" while it is true, then whether it is open. The address is a row further down.
  // A moving clock, not the page's query clock: the labels turn over on a page left open.
  const clock = useNow();
  const live = [busyAt(place, clock), place.hours ? hoursLabel(place.hours, clock) : null].filter(Boolean).join(' · ');
  // The Place's own colour let down to a ground ink reads on; without one its category's, as on its page in the app.
  const ground = place.color ? softTone(place.color) : categoryColor(place.categories).soft;
  const open = (what: HitKind, url: string, tel = false) => {
    count(what);
    void openLink({ url, platform: tel ? 'tel' : 'web' });
  };
  // Its own links in its order, then what the Place's profile already holds (unless a link of that kind is there).
  const rows: { key: string; what: HitKind; icon: keyof typeof icons; label: string; url: string; tel?: boolean }[] = [
    ...place.links.filter((l) => l !== first && l.kind !== 'social').map((l) => ({ key: l.id, what: `l:${l.id}` as HitKind, icon: LINK_ICONS[l.kind] ?? 'link', label: linkLabel(l), url: l.url })),
    ...(place.bookingUrl && !place.links.some((l) => l.kind === 'booking') ? [{ key: 'booking', what: 'booking' as HitKind, icon: 'calendar' as const, label: t('placeLink.links.booking'), url: place.bookingUrl }] : []),
    ...(place.website ? [{ key: 'website', what: 'website' as HitKind, icon: 'link' as const, label: t('placeLink.links.website'), url: place.website }] : []),
    ...(place.phone ? [{ key: 'phone', what: 'phone' as HitKind, icon: 'call' as const, label: t('placeLink.links.phone'), url: `tel:${place.phone}`, tel: true }] : []),
  ];
  const follow = (
    <FollowButton
      placeId={place._id}
      name={place.name}
      render={(on, onPress) => (
        <Button
          variant={on ? 'tonal' : 'filled'}
          icon={on ? 'following' : 'follow'}
          label={t(on ? 'social.crew.followed' : 'social.crew.follow')}
          accessibilityState={{ checked: on }}
          onPress={() => {
            if (!on) count('follow');
            onPress();
          }}
        />
      )}
    />
  );
  /** The ink card of the top slot. */
  const lead = (over: string | null, title: string, onPress: () => void) => (
    <Touchable accessibilityRole="link" onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: brand.selected }}>
      <View style={{ flex: 1, gap: space.xxs }}>
        {over ? (
          <ThemedText variant="label" style={{ color: brand.onSelected }}>
            {over}
          </ThemedText>
        ) : null}
        <ThemedText variant="displayStub" style={{ color: brand.onSelected }}>
          {title}
        </ThemedText>
      </View>
      <Icon name="chevron" size="inline" color={brand.onSelected} />
    </Touchable>
  );
  const programme = top === 'event' ? later : place.events;
  return (
    <>
      <OnSoft.Provider value>
        <View style={{ backgroundColor: ground, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.xl, alignItems: 'center', gap: space.sm }}>
          <View style={{ width: avatar.size.xl, height: avatar.size.xl, borderRadius: radius.full, overflow: 'hidden' }}>
            {place.logo ? (
              <Photo uri={place.logo} frame={1} alt={place.name} />
            ) : (
              <Media image={place.noImage ? null : place.image} kind="place" seed={place._id} categories={place.categories} aspect={1} crop={place.crop} dot={false} alt={place.name} />
            )}
          </View>
          <ThemedText variant="display" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {place.name}
          </ThemedText>
          {place.line ? <ThemedText style={{ textAlign: 'center' }}>{place.line}</ThemedText> : null}
          {live ? (
            <ThemedText variant="label" tone="secondaryLabel" style={{ textAlign: 'center' }}>
              {live}
            </ThemedText>
          ) : null}
          {socials.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
              {socials.map((l) => (
                <SocialLogo key={l.id} url={l.url} label={t('placeLink.social', { place: place.name, name: siteName(l.url) })} color={onSoft.label} onPressIn={() => count(`l:${l.id}`)} />
              ))}
            </View>
          ) : null}
          {/* With nothing on, Folgen moves into the card that says so. */}
          {next ? <View style={{ marginTop: space.sm }}>{follow}</View> : null}
        </View>
      </OnSoft.Provider>

      {top === 'event' && next
        ? lead(formatRun(next) ?? formatShort(next.startsAt), next.title, () => {
            count('event');
            router.push({ pathname: '/e/[id]', params: { id: next._id } });
          })
        : first
          ? lead(null, linkLabel(first), () => open(`l:${first.id}`, first.url))
          : top === 'deal' && dealClaim
            ? <DealBox claim={dealClaim} />
            : null}
      {programme.length ? <PlaceEvents events={programme} onOpen={() => count('event')} /> : null}
      {next ? null : (
        <Card style={{ gap: space.md, alignItems: 'flex-start' }}>
          <View style={{ gap: space.xs }}>
            <ThemedText variant="headline">{t('placeLink.quiet.title')}</ThemedText>
            <ThemedText tone="secondaryLabel">{t('placeLink.quiet.body', { name: place.name })}</ThemedText>
          </View>
          {follow}
        </Card>
      )}

      {dealClaim && top !== 'deal' ? <DealBox claim={dealClaim} /> : null}

      {rows.length ? (
        <Section tiles>
          {rows.map((r) => (
            <ListRow key={r.key} accessibilityRole="link" icon={r.icon} title={r.label} accessory="external" onPress={() => open(r.what, r.url, r.tel)} />
          ))}
        </Section>
      ) : null}

      <WhereSection
        place={place}
        onRoute={() => {
          count('route');
          route.open();
        }}
      />
      <WayHome chapter from={place} after={now} title={place.name} target={`/@${place.handle}`} compact footerCredit={false} />

      <Foot name={place.name} deal={place.deal} follow={follow} onAbout={() => count('about')} />
    </>
  );
}

/**
 * The foot (owner, 2026-12-15: "the page needs a real footer"): why this is a mitda page, what mitda is, what the
 * visitor gets, and the one way in, which is the same Folgen as on top. Ink, the same in light and dark. Nothing here
 * about another Place.
 */
function Foot({ name, deal, follow, onAbout }: { name: string; deal: LinkPlace['deal']; follow: ReactNode; onAbout: () => void }) {
  const { age } = useAge();
  const mine = deal && dealFor(deal, age);
  const tier = mine?.deal.tiers[0];
  const gains: { icon: keyof typeof icons; title: string; body: string }[] = [
    { icon: 'vote', title: t('placeLink.foot.vote.title'), body: t('placeLink.foot.vote.body') },
    // This Place's own deal when it has one: a gain the visitor can picture.
    { icon: 'group', title: t('placeLink.foot.deal.title'), body: tier ? t('placeLink.foot.deal.here', { count: tier.minGroupSize, perk: perkFrom(tier.perk, mine?.kind === 'full' && age === undefined ? mine.deal.ageMin : null) }) : t('placeLink.foot.deal.body') },
    { icon: 'transit', title: t('placeLink.foot.home.title'), body: t('placeLink.foot.home.body') },
  ];
  const on = { color: brandSurface.onInk };
  const muted = { color: brandSurface.onInkMuted };
  return (
    <View style={{ backgroundColor: brandSurface.ink, borderRadius: radius.xl, borderCurve: 'continuous', padding: space.xl, gap: space.lg, marginTop: space.lg }}>
      <BrandMark kind="wordmark" scheme="dark" />
      <View style={{ gap: space.sm }}>
        <ThemedText variant="displaySmall" accessibilityRole="header" style={on}>
          {t('placeLink.foot.title', { name })}
        </ThemedText>
        <ThemedText style={muted}>{t('placeLink.foot.body')}</ThemedText>
      </View>
      <View style={{ gap: space.md }}>
        {gains.map((g) => (
          <View key={g.icon} style={{ flexDirection: 'row', gap: space.md }}>
            <Icon name={g.icon} size="button" color={brandSurface.flamingo} />
            <View style={{ flex: 1 }}>
              <ThemedText variant="headline" style={on}>
                {g.title}
              </ThemedText>
              <ThemedText variant="subhead" style={muted}>
                {g.body}
              </ThemedText>
            </View>
          </View>
        ))}
      </View>
      <View style={{ gap: space.sm, alignItems: 'flex-start' }}>
        {follow}
        <ThemedText variant="caption" style={muted}>
          {t('placeLink.foot.trust')}
        </ThemedText>
      </View>
      <Button variant="plain" color={brandSurface.onInk} accessibilityRole="link" label={t('placeLink.foot.about')} href="/hello" onPress={onAbout} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
    </View>
  );
}
