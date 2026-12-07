import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, control, onPoster, radius, shadow, site, siteShell, space } from '@/constants/theme';
import { t } from '@/i18n';
import { launched, planToken, storeUrlFor, storeUrls, visitorPlatform, type StorePlatform } from '@/utils/app-links';
import { DEFAULT_CITY_NAME } from '@/utils/entry';
import { track } from '@/utils/funnel';
import { publicUrl } from '@/utils/share';

import { Shot } from './hero';
import { m } from './motion';
import { P, SiteHero, SiteLink, SitePage } from './shell';
import { Waitlist } from './waitlist';

/**
 * /get, the one link to hand out for the app (docs/tech/CONVERSION.md), as a site page: a phone goes straight on to its
 * store, a desktop gets a QR code and the stores. Before launch it is the start page's offer: the app in a phone and
 * the one mail when it is out. `?t=<share token>`: the plan the visitor came from; Play carries it into the install.
 * shortcut: the redirect runs in the browser, since a page shadows an API route on the same path (expo-server matches
 * pages first); move it to a +middleware if the flash of this page on phones ever matters.
 */
export function Get() {
  const token = planToken(useLocalSearchParams<{ t?: string }>().t);
  // The server doesn't know the visitor (false there and while hydrating): a phone is redirected, a desktop gets the code.
  const desktop = useSyncExternalStore(
    () => () => {},
    () => !visitorPlatform(),
    () => false,
  );
  useEffect(() => {
    const platform = visitorPlatform();
    const url = platform && storeUrlFor(platform, token);
    if (!url) return;
    track('store');
    if (process.env.EXPO_OS === 'web') window.location.replace(url);
    else Linking.openURL(url);
  }, [token]);

  const listed = (['ios', 'android'] as const).filter((p) => storeUrls[p]);
  const open = (p: StorePlatform) => {
    track('store');
    Linking.openURL(storeUrlFor(p, token)!);
  };
  return (
    <SitePage>
      <SiteHero tone="poster" size="loose" eyebrow={t('get.eyebrow', { city: DEFAULT_CITY_NAME })} art={<Shot />}>
        <ThemedText {...m('in', 1)} variant="display" accessibilityRole="header" aria-level={1} style={[siteShell.type.statement, { color: onPoster.label }]}>
          {t('get.title')}
        </ThemedText>
        <P lead enter={2}>
          {t(listed.length ? 'get.body' : 'get.soonLead', { city: DEFAULT_CITY_NAME })}
        </P>
        {listed.length ? (
          <View {...m('in', 3)} style={{ gap: space.md }}>
            {/* Known only after hydration: the code fades in instead of popping. */}
            {desktop ? (
              <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, alignSelf: 'flex-start', padding: space.lg, borderRadius: radius.xxl, backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
                <QrCode value={publicUrl(token ? `/get?t=${token}` : '/get')} label={t('get.qr')} />
                <ThemedText style={[brandBodyBold, { color: onPoster.label, maxWidth: site.rail }]}>{t('get.scan')}</ThemedText>
              </Appear>
            ) : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {listed.map((p) => (
                <Button key={p} accessibilityRole="link" icon="external" label={t(`get.${p}`)} onPress={() => open(p)} style={{ minHeight: control.lg }} />
              ))}
            </View>
            {/* This tab stays open behind the store. iOS hands the plan to no install (CONVERSION.md "Link einfügen"). */}
            {token ? <P enter={4}>{t('planTab.getTip')}</P> : null}
          </View>
        ) : (
          <View {...m('in', 3)}>
            <Waitlist />
          </View>
        )}
        {launched ? <SiteLink href="/" label={t('get.toWeb')} chevron /> : null}
      </SiteHero>
    </SitePage>
  );
}
