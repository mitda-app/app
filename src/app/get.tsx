import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';

import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { Page, pageContent } from '@/components/page';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { t } from '@/i18n';
import { planToken, storeUrlFor, storeUrls, visitorPlatform, type StorePlatform } from '@/utils/app-links';
import { track } from '@/utils/funnel';
import { publicUrl } from '@/utils/share';

export function generateMetadata() {
  return { title: t('get.title'), description: t('get.body') };
}

/**
 * The one link to hand out for the app (docs/tech/CONVERSION.md): a phone goes straight on to its store, everyone else
 * gets a QR code for their phone and the stores to pick from, or "bald" and the web app while there is no listing.
 * `?t=<share token>`: the plan the visitor came from; Play carries it into the install (`storeUrlFor`).
 * shortcut: the redirect runs in the browser, since a page shadows an API route on the same path (expo-server matches
 * pages first); move it to a +middleware if the flash of this page on phones ever matters.
 */
export default function GetRoute() {
  const router = useRouter();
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
    <Page title={t('get.title')} eyebrow={<BrandMark kind="wordmark" />} subtitle={listed.length ? t('get.body') : t('get.soon')}>
      {/* Known only after hydration: the code fades in instead of popping. */}
      {desktop && listed.length ? (
        <Appear style={{ gap: pageContent.gap }}>
          <QrCode value={publicUrl(token ? `/get?t=${token}` : '/get')} label={t('get.qr')} />
          <ThemedText tone="secondaryLabel" style={{ textAlign: 'center' }}>
            {t('get.scan')}
          </ThemedText>
        </Appear>
      ) : null}
      {listed.map((p) => (
        <Button key={p} variant="tonal" accessibilityRole="link" icon="external" label={t(`get.${p}`)} onPress={() => open(p)} />
      ))}
      {listed.length ? null : <ThemedText tone="secondaryLabel">{t('get.soonBody')}</ThemedText>}
      <Button variant={listed.length ? 'plain' : 'tonal'} accessibilityRole="link" label={t('get.toWeb')} onPress={() => router.replace('/')} />
    </Page>
  );
}
