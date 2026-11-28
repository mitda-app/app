import { Image } from 'expo-image';
import { usePathname, useRouter, useSegments, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { fadeOut, rise } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { appBanner, colors, iconSize, radius, shadow, space } from '@/constants/theme';
import { t } from '@/i18n';
import { appStore } from '@/utils/app-store';
import { hasStore, visitorPlatform } from '@/utils/app-links';
import { track } from '@/utils/funnel';
import { publicUrl } from '@/utils/share';

const KEY = 'mitda.appBanner';
const SNOOZE = 14 * 86_400_000;
const DELAY = 4000;
// Pages with their own way to the app or no room for one: vote page offer, /get, sign-in, setup, the site, the dashboard, redeeming.
const QUIET = /^\/(v|get|welcome|setup|auth|hallo|about|for-places|manage|redeem|legal|nudge|age|confirm)(\/|$)/;

/**
 * Web only: "mitda als App", a floating card above the bottom chrome (docs/tech/CONVERSION.md "App banner").
 * Centred above the tab bar like the toast. A phone gets its store in one tap (via /get, which keeps the funnel); a
 * desktop gets the QR code beside the text.
 * Shows once the visitor has looked around for a moment; closing or tapping it rests it for 14 days.
 * Until the visitor's store link is set (`hasStore`) it is a "bald" placeholder: same card, no link, no QR, not counted,
 * and rested under its own key, so the real card still shows the day the env vars land.
 */
export function AppBanner() {
  const path = usePathname();
  const lost = (useSegments() as string[])[0] === '+not-found'; // the 404 has no path of its own to list in QUIET
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  const allowed = !QUIET.test(path) && !lost;
  const platform = visitorPlatform();
  const listed = hasStore(platform);
  const key = listed ? KEY : `${KEY}.soon`;
  useEffect(() => {
    if (!allowed || ready || Number(appStore.get(key)) > Date.now()) return;
    const timer = setTimeout(() => {
      setReady(true);
      if (listed) track('appBanner');
    }, DELAY);
    return () => clearTimeout(timer);
  }, [allowed, ready, key, listed]);
  if (!ready || gone || !allowed) return null;

  const rest = () => {
    appStore.set(key, String(Date.now() + SNOOZE));
    setGone(true);
  };
  const open = () => {
    track('appBannerTap');
    rest();
    router.push('/get' as Href);
  };
  // A placeholder is no link: a plain View, since a disabled Touchable would look dimmed.
  const Card = listed ? Touchable : View;
  const row = { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingRight: space.sm } as const;
  const close = <IconButton icon="close" label={t('get.banner.close')} size="sm" onPress={rest} />;

  return (
    <Animated.View
      entering={rise}
      exiting={fadeOut}
      role="region"
      accessibilityLabel={t('get.banner.title')}
      style={{ width: '100%', maxWidth: appBanner, marginBottom: space.sm, borderRadius: radius.xl, backgroundColor: colors.surfaceRaised, boxShadow: shadow.floating, borderWidth: 1, borderColor: colors.separator }}>
      {platform ? (
        // Phone: the whole card is the way to the store, like the system's own banner. Not yet listed: just the news.
        <Card {...(listed ? { onPress: open, accessibilityRole: 'link', accessibilityLabel: `${t('get.banner.title')}. ${t('get.banner.body')}` } : {})} style={row}>
          <Image source={require('@/assets/images/icon.png')} style={{ width: iconSize.art + space.xs, height: iconSize.art + space.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.separator }} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="label">{t('get.banner.title')}</ThemedText>
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('get.banner.body')}
            </ThemedText>
            <ThemedText variant="captionStrong" tone="secondaryLabel">
              {t(listed ? `get.banner.${platform}` : `get.banner.soon.${platform}`)}
            </ThemedText>
          </View>
          {listed ? <Button label={t('get.banner.cta')} onPress={open} style={{ paddingHorizontal: space.lg }} /> : null}
          {close}
        </Card>
      ) : (
        // Desktop: one row, QR (once listed) · text · close, so the centred card stays low over the feed.
        <View style={{ ...row, alignItems: 'flex-start', padding: space.lg }}>
          {listed ? <QrCode value={publicUrl('/get')} label={t('get.qr')} size={iconSize.illustration * 0.8} /> : null}
          <View style={{ flex: 1, gap: space.xxs, alignSelf: 'center' }}>
            <ThemedText variant="headline">{t(listed ? 'get.banner.desktopTitle' : 'get.banner.soon.desktopTitle')}</ThemedText>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {t(listed ? 'get.banner.desktopBody' : 'get.banner.soon.desktopBody')}
            </ThemedText>
          </View>
          {close}
        </View>
      )}
    </Animated.View>
  );
}
