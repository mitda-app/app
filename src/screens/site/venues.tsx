import { Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, site, space } from '@/constants/theme';
import { t } from '@/i18n';

import { m } from './motion';
import { PhoneStory } from './phone';
import { TileCard, type Tile } from './features';
import { JoinBar, jumpTo } from './join-bar';
import { Band, Closing, CONTACT, Cta, Faq, onInk, P, Pitch, SiteLink, SiteNav, SitePage } from './shell';
import { VenueForm } from './venue-form';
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
 * (/legal/partners); the one action is the join form at the bottom (no account), reached also from the sticky pill once the hero's button is scrolled away. The same brand as the start page, more sober: its hero is the
 * ink of the start page's venue band, with the same picture, so the way from there to here is one surface.
 */
export function Venues() {
  // Every button goes to the form at the bottom: no account, no search (venue-form.tsx).
  const join = () => jumpTo('join');
  const [empty, groups] = t('site.venues.title').split('\n');
  return (
    <SitePage overlay={<JoinBar top="join-top" bottom="join" text={t('site.venues.bar')} cta={t('site.venues.cta')} onPress={join} />}>
      <Band tone="ink" style={{ paddingTop: space.lg, gap: space.xxxl }}>
        <SiteNav />
        {/* week.tsx knows these two flex-bases: from the width at which they sit side by side, the picture plays on load. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xxl }}>
          <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: site.wide, gap: space.lg }}>
            <ThemedText {...m('in')} variant="label" style={[brandBodyBold, { color: onInk.muted }]}>
              {t('site.venues.eyebrow')}
            </ThemedText>
            {/* The empty evening pale, the groups in flamingo: the picture beside it in two lines. */}
            <Pitch level={1} enter={0}>
              <Text style={{ color: onInk.muted }}>{empty}</Text>
              {'\n'}
              {groups}
            </Pitch>
            <P lead enter={1} color={onInk.muted}>
              {t('site.venues.lead')}
            </P>
            <View nativeID="join-top">
              <Cta enter={2} label={t('site.venues.cta')} onPress={join}>
                <SiteLink href={`mailto:${CONTACT}`} label={t('site.venues.mail')} chevron />
              </Cta>
            </View>
          </View>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
            <EmptyTuesday hero />
          </View>
        </View>
      </Band>

      <TileCard
        eyebrow={t('site.venues.perksEyebrow')}
        title={t('site.venues.perksTitle')}
        tiles={PERKS.map((p) => ({ ...p, t: t(`site.venues.perks.${p.key}.t`), d: t(`site.venues.perks.${p.key}.d`) }))}
        art={TABLE}
      />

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
          rows={(['cost', 'bound', 'staff', 'bargain', 'age', 'plain'] as const).map((k) => ({
            q: t(`site.venues.facts.${k}.q`),
            a: t(`site.venues.facts.${k}.a`),
            d: t(`site.venues.facts.${k}.d`),
            ...(k === 'cost' || k === 'bound' ? { link: { href: '/legal/partners', label: t('site.venues.terms') } } : null),
          }))}
        />
      </Band>

      <Closing title={t('site.venues.closingTitle')} body={t('site.venues.closingBody')} cta={t('site.venues.cta')}>
        <VenueForm id="join" />
      </Closing>
    </SitePage>
  );
}
