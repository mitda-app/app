import { useRouter, type Href } from 'expo-router';
import { Text, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, site, space } from '@/constants/theme';
import { t } from '@/i18n';
import { track } from '@/utils/funnel';

import { m } from './motion';
import { PhoneStory } from './phone';
import { Answers, Band, Closing, CONTACT, Cta, onInk, P, Pitch, SiteLink, SiteNav, SitePage } from './shell';
import { DealScreen, LiveScreen, ShopScreen } from './venue-screens';
import { EmptyTuesday } from './week';

/**
 * /fuer-laeden (docs/tech/SITE.md): the pitch a venue owner reads after a visit, in "Sie", with facts instead of
 * jokes. Every answer is what the dashboard does today (docs/tech/MANAGE.md) or what the partner terms say
 * (/legal/partners); the one action is the join form. The same brand as the start page, more sober: its hero is the
 * ink of the start page's venue band, with the same picture, so the way from there to here is one surface.
 */
export function Venues() {
  const router = useRouter();
  const join = () => {
    track('venueJoin');
    router.push('/manage/join' as Href);
  };
  const [empty, groups] = t('site.venues.title').split('\n');
  return (
    <SitePage>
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
            <Cta enter={2} label={t('site.venues.cta')} onPress={join}>
              <SiteLink href={`mailto:${CONTACT}`} label={t('site.venues.mail')} chevron />
            </Cta>
          </View>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
            <EmptyTuesday hero />
          </View>
        </View>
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
        <Answers
          rows={(['cost', 'bound', 'staff', 'bargain', 'age', 'plain'] as const).map((k) => ({
            q: t(`site.venues.facts.${k}.q`),
            a: t(`site.venues.facts.${k}.a`),
            d: t(`site.venues.facts.${k}.d`),
          }))}
        />
      </Band>

      <Closing title={t('site.venues.closingTitle')} body={t('site.venues.closingBody')} cta={t('site.venues.cta')} onPress={join} />
    </SitePage>
  );
}
