import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { brandSurface, control, siteStory, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { t } from '@/i18n';
import { launched } from '@/utils/app-links';
import { queryClock } from '@/utils/clock';
import { track } from '@/utils/funnel';

import { Board } from './board';
import { ListsBand } from './guides';
import { Hero } from './hero';
import { Picks } from './picks';
import { Band, Faq, onInk, Pitch, SiteHero, SiteLink, SitePage } from './shell';
import { JoinBar } from './join-bar';
import { HelloEnd, HelloStory } from './story/hello';
import { EmptyTuesday } from './week';

// The marketing site is Chemnitz's.
const CITY = DEFAULT_CITY;
// The way into the feed: after launch, and always in the app, whose visitor has it already (no waitlist, no "soon").
const web = process.env.EXPO_OS === 'web';
const open = launched || !web;

/**
 * The start page (/hello, docs/tech/SITE.md): what a browser that has never been in the feed gets at mitda.de/.
 * One job: answer "what is this?" and get the visitor into the feed. Its proof is the feed itself: every objection in
 * the hero, every row of the board and every card is a real event, because there are no user numbers to show and we
 * never invent any. One query (the week from now, in time order) feeds the board and the picks.
 * Before launch (no store link yet) it shows no live data and never links into the app: no query, no board, no picks,
 * and the action is the waitlist. What stands between (story/hello.web.tsx) names no real event and stays the same.
 */
export function Start() {
  const router = useRouter();
  const { age } = useAge();
  const [now] = useState(() => queryClock());
  const week = useQuery(api.feed.list, launched ? { citySlug: CITY, range: 'week', now } : 'skip');
  // The curated lists' band: live data too, so only once launched. It is left out while there is no list.
  const lists = useQuery(api.guides.list, launched ? { citySlug: CITY, now } : 'skip');
  useEffect(() => track('start'), []);
  const go = () => {
    track('startGo');
    router.replace('/');
  };
  const venueTitle = t('site.venueBand.title').split('\n');

  return (
    <SitePage curtain top="canvas" foot={web ? { tone: 'paper', ground: brandSurface.flamingo } : undefined} overlay={open ? null : <JoinBar top="join-top" bottom="join" />}>
      <Hero onGo={open ? go : undefined} />
      {launched ? (
        <>
          <Board week={week} now={now} />
          <ListsBand lists={lists} />
          <Picks week={week} age={age} />
        </>
      ) : null}
      <HelloStory />

      <Band>
        <Pitch>{t('site.but.title')}</Pitch>
        <Faq
          rows={[
            ...(open ? [] : (['when'] as const)),
            // The money and the data are among the reasons on the web (story/hello.web.tsx).
            ...(web ? (['app', 'account', 'city'] as const) : (['sub', 'app', 'account', 'data', 'city'] as const)),
            'venue' as const,
          ].map((k) => ({
            q: t(`site.but.${k}.q`),
            a: t(`site.but.${k}.a`),
            d: t(`site.but.${k}.d`),
            ...(k === 'venue' ? { link: { href: '/for-places', label: t('site.but.venue.link') } } : null),
          }))}
        />
      </Band>

      {/* A sheet over the questions, like the story's (story/css.ts). */}
      <View style={web ? { marginTop: -siteStory.sheet, borderTopLeftRadius: siteStory.sheet, borderTopRightRadius: siteStory.sheet, overflow: 'hidden', paddingBottom: siteStory.sheet, backgroundColor: brandSurface.ink } : null}>
      <SiteHero tone="ink" hero={false} eyebrow={t('site.venueBand.eyebrow')} art={<EmptyTuesday />}>
        {/* The empty evening pale, the groups in flamingo, as on /for-places. */}
        <Pitch color={onInk.fg}>
          {/* design-ok: a span of the Pitch headline in its second colour */}
          <Text style={{ color: onInk.muted }}>{venueTitle[0]}</Text>
          {'\n'}
          {venueTitle[1]}
        </Pitch>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xl, rowGap: space.sm }}>
          <Button accessibilityRole="link" label={t('site.venueBand.cta')} onPress={() => router.push('/for-places')} style={{ minHeight: control.lg, backgroundColor: brandSurface.onInk }} color={brandSurface.ink} />
          <SiteLink href="/for-places" label={t('site.venueBand.link')} color={onInk.fg} chevron />
        </View>
      </SiteHero>
      </View>

      <HelloEnd onGo={open ? go : undefined} />
    </SitePage>
  );
}
