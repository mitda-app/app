import { Image } from 'expo-image';
import { usePathname, useRouter, useSegments, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { LinkTop, useLinkFrame } from '@/components/link-frame';
import { fadeIn, fadeOut, slide } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, iconSize, MaxContentWidth, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { appStore } from '@/utils/app-store';
import { hasStore, visitorPlatform } from '@/utils/app-links';
import { track } from '@/utils/funnel';
import { publicUrl } from '@/utils/share';

const KEY = 'mitda.appBanner';
const SNOOZE = 14 * DAY;
// Below this window height the strip would take too much of the page (a laptop with a short browser, a phone in landscape).
const SHORT = 560;
// Pages with their own way to the app or no room for one: vote page offer, /get, sign-in, setup, the site, the dashboard, redeeming.
const QUIET = /^\/(v|get|welcome|setup|auth|hello|about|partners|for-places|for-organizers|for-brands|help|press|changelog|claim|waitlist|banned|blocked|terms-due|manage|redeem|legal|nudge|age|confirm)(\/|$)|^\/@/;

// Every scaffold on the stack mounts its own strip (the screens under the top one stay mounted): closing one closes all.
let closed = false;
const listeners = new Set<() => void>();
const keyFor = () => (hasStore(visitorPlatform()) ? KEY : `${KEY}.soon`);
const restStore = {
  subscribe: (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
  // Closed now, or rested earlier on this browser.
  resting: () => closed || Number(appStore.get(keyFor())) > Date.now(),
  // The static page has no storage to ask: the strip comes in on the client.
  onServer: () => true,
};
let counted = false;

/** True under the desk's rail (the guest tabs on a wide window): `AppCard` at the rail's foot stands for the strip there. */
export const AppInRail = createContext(false);

/**
 * Web only: "mitda als App" (docs/tech/CONVERSION.md "App banner"), a strip at the top of the page, in the layout like
 * the browser's own smart banner: it pushes the page down instead of covering any of it. `TitledScreen`, `Page` and
 * `DetailPage` wrap their screen in it; native renders the children alone. `onHeight`: the strip's height (0 when none),
 * for a screen whose transparent header has to sit below it.
 * A phone gets its store in one tap (via /get, which keeps the funnel); a desktop gets the QR code beside the text.
 * Closing or tapping it rests it for 14 days. Until the visitor's store link is set (`hasStore`) it is a "bald"
 * placeholder: same strip, no link, no QR, not counted, rested under its own key, so the real one still shows the day
 * the env vars land. A page opened cold from a friend's link gets `LinkTop` in the strip's place (`useLinkFrame`).
 * @use Around the whole screen in a screen scaffold, so the web's "mitda als App" strip pushes the page down. `TitledScreen`, `Page` and `DetailPage` already mount it.
 * @not Inside a screen built on one of those scaffolds: the strip would be there twice. A "get the app" offer inside a page (the vote page's `NextStep`, `QrCode` on `/get`).
 * @limit Web only: native renders the children alone. Hidden on short windows and on the paths in `QUIET` (site pages, sign-in, the dashboard, the vote page, a Place's link page).
 */
export function WithAppBanner({ children, onHeight }: { children: ReactNode; onHeight?: (height: number) => void }) {
  if (process.env.EXPO_OS !== 'web') return children;
  return <WebBanner onHeight={onHeight}>{children}</WebBanner>;
}

function WebBanner({ children, onHeight }: { children: ReactNode; onHeight?: (height: number) => void }) {
  const path = usePathname();
  const lost = (useSegments() as string[])[0] === '+not-found'; // the 404 has no path of its own to list in QUIET
  const { height } = useWindowDimensions();
  const resting = useSyncExternalStore(restStore.subscribe, restStore.resting, restStore.onServer);
  // A page from a link has its one way to the app in its top.
  const framed = useLinkFrame();
  const inRail = useContext(AppInRail);
  const shown = !framed && !inRail && !resting && !QUIET.test(path) && !lost && height >= SHORT;
  const platform = shown ? visitorPlatform() : null;
  const listed = shown && hasStore(platform);
  useEffect(() => {
    if (!shown && !framed) onHeight?.(0);
    if (!shown || !listed || counted) return;
    counted = true;
    track('appBanner');
  }, [shown, framed, listed, onHeight]);

  return (
    <View style={{ flex: 1 }}>
      {framed ? <LinkTop onLayout={onHeight} /> : shown ? <Strip platform={platform} listed={listed} rest={snooze} onLayout={(h) => onHeight?.(h)} /> : null}
      {/* The page glides down when the strip comes and back up when it goes. */}
      <Animated.View layout={slide} style={{ flex: 1 }}>
        {children}
      </Animated.View>
    </View>
  );
}

/**
 * "mitda aufs Handy" as a card at the foot of the desk's rail: what the strip says, where the strip would take a line
 * off every column. The same words (honest "bald" until the store links are set), the same way to `/get`, the same ×
 * and the same 14 days of rest, shared with the strip: closing one closes both.
 * @use Once, at the foot of the guest rail at the desk (`screens/desk/rail.tsx`), with `AppInRail` set around the tabs so their pages drop the strip.
 * @not Above a page (`WithAppBanner`). An offer inside a page (the vote page's `NextStep`, `QrCode` on `/get`).
 * @limit Web, wide windows. Nothing on a short window or while it rests.
 */
export function AppCard() {
  const { height } = useWindowDimensions();
  const resting = useSyncExternalStore(restStore.subscribe, restStore.resting, restStore.onServer);
  const shown = !resting && height >= SHORT;
  const platform = shown ? visitorPlatform() : null;
  const listed = shown && hasStore(platform);
  useEffect(() => {
    if (!listed || counted) return;
    counted = true;
    track('appBanner');
  }, [listed]);
  if (!shown) return null;
  const words = (
    <>
      {listed && !platform ? <QrCode value={publicUrl('/get')} label={t('get.qr')} size={iconSize.art * 2} /> : null}
      {/* Beside the ×, which sits in the card's corner. */}
      <ThemedText variant="label" style={{ paddingRight: space.xl }}>
        {t(platform ? 'get.banner.title' : listed ? 'get.banner.desktopTitle' : 'get.banner.soon.desktopTitle')}
      </ThemedText>
      <ThemedText variant="caption" tone="secondaryLabel">
        {t(platform ? (listed ? `get.banner.${platform}` : `get.banner.soon.${platform}`) : listed ? 'get.banner.desktopBody' : 'get.banner.soon.desktopBody')}
      </ThemedText>
    </>
  );
  const card = { padding: space.md, gap: space.xs, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: colors.surfaceRaised } as const;
  return (
    <Animated.View entering={fadeIn} exiting={fadeOut} role="region" accessibilityLabel={t('get.banner.title')}>
      {listed ? (
        // A web link navigates by itself (no onPress): it is counted and rested as the press starts, like the strip's.
        <Touchable href={'/get' as Href} accessibilityRole="link" onPressIn={() => (track('appBannerTap'), snooze())} style={card}>
          {words}
        </Touchable>
      ) : (
        <View style={card}>{words}</View>
      )}
      <IconButton icon="close" label={t('common.notNow')} size="sm" variant="plain" onPress={snooze} style={{ position: 'absolute', top: space.xs, right: space.xs }} />
    </Animated.View>
  );
}

function snooze() {
  appStore.set(keyFor(), String(Date.now() + SNOOZE));
  closed = true;
  listeners.forEach((fn) => fn());
}

function Strip({
  platform,
  listed,
  rest,
  onLayout,
}: {
  platform: ReturnType<typeof visitorPlatform>;
  listed: boolean;
  rest: () => void;
  onLayout: (height: number) => void;
}) {
  const router = useRouter();
  const open = () => {
    track('appBannerTap');
    rest();
    router.push('/get' as Href);
  };
  // A placeholder is no link: a plain View, since a disabled Touchable would look dimmed.
  const Card = listed ? Touchable : View;
  const close = <IconButton icon="close" label={t('common.notNow')} size="sm" variant="plain" onPress={rest} />;
  const row = { flexDirection: 'row', alignItems: 'center', gap: space.md } as const;
  const text = (
    <View style={{ flex: 1, gap: space.xxs }}>
      <ThemedText variant="label">{t(platform ? 'get.banner.title' : listed ? 'get.banner.desktopTitle' : 'get.banner.soon.desktopTitle')}</ThemedText>
      <ThemedText variant="caption" tone="secondaryLabel">
        {t(platform ? 'get.banner.body' : listed ? 'get.banner.desktopBody' : 'get.banner.soon.desktopBody')}
      </ThemedText>
      {platform ? (
        <ThemedText variant="captionStrong" tone="secondaryLabel">
          {t(listed ? `get.banner.${platform}` : `get.banner.soon.${platform}`)}
        </ThemedText>
      ) : null}
    </View>
  );

  return (
    <Animated.View
      entering={fadeIn}
      exiting={fadeOut}
      role="region"
      accessibilityLabel={t('get.banner.title')}
      onLayout={(e) => onLayout(Math.ceil(e.nativeEvent.layout.height))}
      style={{ backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }}>
      <View
        style={[
          row,
          { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingVertical: space.sm, paddingLeft: space.lg, paddingRight: space.sm },
        ]}>
        {platform ? (
          <>
            {/* Phone: icon and words are the link to the store (via /get), like the system's own banner. Not yet listed: just the news. */}
            <Card
              // A web link navigates by itself (no onPress): it is counted and rested as the press starts.
              {...(listed ? { href: '/get' as Href, accessibilityRole: 'link', onPressIn: () => (track('appBannerTap'), rest()) } : {})}
              style={[row, { flex: 1 }]}>
              <Image
                source={require('@/assets/images/icon.png')}
                style={{ width: iconSize.art, height: iconSize.art, borderRadius: radius.md, borderWidth: 1, borderColor: colors.separator }}
              />
              {text}
            </Card>
            {listed ? <Button label={t('get.banner.cta')} onPress={open} style={{ paddingHorizontal: space.lg }} /> : null}
          </>
        ) : (
          // Desktop: QR (once listed) · words, low enough to sit over the page without taking it.
          <View style={[row, { flex: 1 }]}>
            {listed ? <QrCode value={publicUrl('/get')} label={t('get.qr')} size={iconSize.art * 2} /> : null}
            {text}
          </View>
        )}
        {close}
      </View>
    </Animated.View>
  );
}
