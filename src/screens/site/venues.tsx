import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';

import { space } from '@/constants/theme';
import { t } from '@/i18n';

import { PhoneStory } from './phone';
import { TileCard, type Tile } from './features';
import { m } from './motion';
import { JoinBar, jumpTo } from './join-bar';
import { Band, Closing, CONTACT, Faq, onInk, P, Pitch, SiteHero, SiteLink, SitePage } from './shell';
import { VenueCost } from './venue-cost';
import { VenueSearch } from './venue-search';
import { DealScreen, LiveScreen, ShopScreen } from './venue-screens';
import { EmptyTuesday } from './week';

// What a Place gets, as the start page's welcome card. Each tile is what the dashboard does today (docs/tech/MANAGE.md).
const PERKS: (Pick<Tile, 'icon' | 'family'> & { key: string })[] = [
  { key: 'free', icon: 'store', family: 'orange' },
  { key: 'deal', icon: 'deal', family: 'yellow' },
  { key: 'staff', icon: 'checked', family: 'green' },
  { key: 'numbers', icon: 'chart', family: 'blue' },
  { key: 'age', icon: 'shield', family: 'violet' },
  { key: 'pause', icon: 'pause', family: 'pink' },
];

// "Gruppen statt leerer Tische.": two chairs pulled up to a table.
const TABLE = [
  { source: require('@/assets/images/illustrations/chair-pink.png'), height: 96, aspect: 294 / 628 },
  { source: require('@/assets/images/illustrations/round-table.png'), height: 104, aspect: 732 / 913 },
  { source: require('@/assets/images/illustrations/chair-purple.png'), height: 96, aspect: 294 / 628 },
];

/**
 * /for-places (docs/tech/SITE.md): the pitch a venue owner reads after a visit, in "Sie", with facts instead of
 * jokes. Every answer is what the dashboard does today (docs/tech/MANAGE.md) or what the partner terms say
 * (/legal/partners). The one action is "Wie heißt Ihr Place?" (venue-search.tsx): in the hero, on the closing poster,
 * and reached from the sticky pill in between; it leads to /for-places/start (venue-start.tsx). The order is what an
 * owner needs to decide: what it is, what they get, what it costs, how an evening goes, the objections. The same brand
 * as the start page, more sober: its hero is the ink of the start page's venue band, with the same picture.
 */
export function Venues() {
  // Every button goes to the search on the closing poster and puts the cursor in it.
  const join = () => jumpTo('join');
  const [empty, groups] = t('site.venues.title').split('\n');
  const focused = useIsFocused();
  return (
    <SitePage
      curtain
      top="ink"
      overlay={<JoinBar top="join-top" bottom="join" text={t('site.venues.bar')} cta={t('site.venues.cta')} onPress={join} />}>
      {/* The ink hero runs up under the app's bar in light and dark: its clock and battery go light. */}
      {process.env.EXPO_OS !== 'web' && focused ? <StatusBar style="light" /> : null}
      {/* week.tsx knows SiteHero's two flex-bases: from the width at which they sit side by side, the picture plays on load. */}
      <SiteHero tone="ink" eyebrow={t('site.venues.eyebrow')} art={<EmptyTuesday hero />}>
        {/* The empty evening pale, the groups in flamingo: the picture beside it in two lines. */}
        <Pitch level={1} enter={0}>
          {/* design-ok: a span of the Pitch headline in its second colour */}
          <Text style={{ color: onInk.muted }}>{empty}</Text>
          {'\n'}
          {groups}
        </Pitch>
        <P lead enter={1} color={onInk.muted}>
          {t('site.venues.lead')}
        </P>
        <View {...m('in', 2)}>
          <VenueSearch tone="ink" id="join-top" />
        </View>
      </SiteHero>

      <TileCard
        eyebrow={t('site.venues.perksEyebrow')}
        title={t('site.venues.perksTitle')}
        tiles={PERKS.map((p) => ({ ...p, t: t(`site.venues.perks.${p.key}.t`), d: t(`site.venues.perks.${p.key}.d`) }))}
        art={TABLE}
      />

      <Band style={{ gap: space.xxl }}>
        <VenueCost onJoin={join} />
      </Band>

      <Band tone="soft">
        <Pitch>{t('site.venues.howTitle')}</Pitch>
        <PhoneStory
          steps={[
            { title: t('site.venues.set'), body: t('site.venues.setBody'), family: 'orange', screen: <DealScreen /> },
            { title: t('site.venues.come'), body: t('site.venues.comeBody'), family: 'pink', screen: <LiveScreen /> },
            { title: t('site.venues.see'), body: t('site.venues.seeBody'), family: 'green', screen: <ShopScreen /> },
          ]}
        />
      </Band>

      <Band style={{ gap: space.xxl }}>
        <Pitch>{t('site.venues.factsTitle')}</Pitch>
        <Faq
          rows={(['bound', 'staff', 'bargain', 'age', 'plain'] as const).map((k) => ({
            q: t(`site.venues.facts.${k}.q`),
            a: t(`site.venues.facts.${k}.a`),
            d: t(`site.venues.facts.${k}.d`),
            ...(k === 'bound' ? { link: { href: '/legal/partners', label: t('site.venues.terms') } } : null),
          }))}
        />
      </Band>

      <Closing title={t('site.venues.closingTitle')} body={t('site.venues.closingBody')} cta={t('site.venues.cta')}>
        <VenueSearch tone="poster" center id="join" />
        <SiteLink href={`mailto:${CONTACT}`} label={t('site.venues.mail')} chevron />
      </Closing>
    </SitePage>
  );
}
