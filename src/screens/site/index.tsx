import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, brandSurface, control, site, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { t } from '@/i18n';
import { launched } from '@/utils/app-links';
import { queryClock } from '@/utils/clock';
import { track } from '@/utils/funnel';

import { Board } from './board';
import { CityPhoto } from './city';
import { Features } from './features';
import { Hero } from './hero';
import { PhoneStory } from './phone';
import { Picks } from './picks';
import { FindScreen, GoScreen, VoteScreen } from './screens';
import { Band, Closing, Faq, onInk, P, Pitch, SiteLink, SitePage } from './shell';
import { JoinBar } from './join-bar';
import { Waitlist } from './waitlist';
import { EmptyTuesday } from './week';

// The marketing site is Chemnitz's.
const CITY = DEFAULT_CITY;

/**
 * The start page (/hallo, docs/tech/SITE.md): what a browser that has never been in the feed gets at mitda.de/.
 * One job: answer "what is this?" and get the visitor into the feed. Its proof is the feed itself: every objection in
 * the hero, every row of the board and every card is a real event, because there are no user numbers to show and we
 * never invent any. One query (the week from now, in time order) feeds all of it.
 * Before launch (no store link yet) it shows no live data and never links into the app: no query, no board, no picks,
 * the phone shows category stand-ins, and the action is the waitlist.
 */
export function Start() {
  const router = useRouter();
  const { age } = useAge();
  const [now] = useState(() => queryClock());
  const week = useQuery(api.feed.list, launched ? { citySlug: CITY, range: 'week', now } : 'skip');
  useEffect(() => track('start'), []);
  const go = () => {
    track('startGo');
    router.replace('/');
  };
  const items = week ?? [];

  return (
    <SitePage overlay={launched ? null : <JoinBar top="join-top" bottom="join" />}>
      <Hero week={launched ? week : []} now={now} onGo={launched ? go : undefined} />
      {launched ? (
        <>
          <Board week={week} now={now} />
          <Picks week={week} age={age} />
        </>
      ) : (
        <Features />
      )}

      <Band tone="soft">
        <Pitch>{t('site.how.title')}</Pitch>
        <PhoneStory
          steps={[
            { title: t('site.how.find'), body: t('site.how.findBody'), family: 'blue', screen: <FindScreen items={items} /> },
            { title: t('site.how.vote'), body: t('site.how.voteBody'), family: 'yellow', screen: <VoteScreen items={items} /> },
            { title: t('site.how.go'), body: t('site.how.goBody'), family: 'green', screen: <GoScreen items={items} /> },
          ]}
        />
      </Band>

      <Band>
        <Pitch>{t('site.but.title')}</Pitch>
        <Faq
          rows={[
            ...(launched ? [] : (['when'] as const)),
            ...(['sub', 'app', 'account', 'data', 'city'] as const),
            'venue' as const,
          ].map((k) => ({
            q: t(`site.but.${k}.q`),
            a: t(`site.but.${k}.a`),
            d: t(`site.but.${k}.d`),
            ...(k === 'venue' ? { link: { href: '/for-places', label: t('site.but.venue.link') } } : null),
          }))}
        />
      </Band>

      <Band tone="ink">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xxl }}>
          <View style={{ gap: space.lg, flexGrow: 2, flexShrink: 1, flexBasis: site.wide }}>
            <ThemedText variant="label" style={[brandBodyBold, { color: onInk.muted }]}>
              {t('site.venueBand.eyebrow')}
            </ThemedText>
            <Pitch color={onInk.fg}>{t('site.venueBand.title')}</Pitch>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xl, rowGap: space.sm }}>
              <Button accessibilityRole="link" label={t('site.venueBand.cta')} onPress={() => router.push('/for-places')} style={{ minHeight: control.lg, backgroundColor: brandSurface.onInk }} color={brandSurface.ink} />
              <SiteLink href="/for-places" label={t('site.venueBand.link')} color={onInk.fg} chevron />
            </View>
          </View>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
            <EmptyTuesday />
          </View>
        </View>
      </Band>

      <Band tone="soft">
        <CityPhoto>
          <Pitch color={onInk.fg}>{t('site.why.title')}</Pitch>
        </CityPhoto>
        <P lead>{t('site.why.body')}</P>
        <SiteLink href="/about" label={t('site.why.link')} chevron />
      </Band>

      <Closing hand title={t('site.closing.title')} body={launched ? undefined : t('site.wait.soon')} cta={t('site.closing.cta')} onPress={launched ? go : undefined}>
        <Waitlist center id="join" />
      </Closing>
    </SitePage>
  );
}
