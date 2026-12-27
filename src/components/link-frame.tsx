// The frame of a page somebody opened from a friend's link in a browser (owner, 2026-12-17; mock-up
// docs/design/mockups/guest-rework-2.html §4): one top, one way on, one foot. Web only.
import { usePathname, useRoute, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { useHydrated } from '@/components/motion';
import { Touchable } from '@/components/touchable';
import { HelloWordmark } from '@/components/waving-wordmark';
import { colors, MaxContentWidth, space } from '@/constants/theme';
import { t } from '@/i18n';
import { SiteFooter } from '@/screens/site/shell';
import { launched } from '@/utils/app-links';
import { track } from '@/utils/funnel';
import { coldAt } from '@/utils/start';

// The pages a link is handed out for: event, place, vote, list, evening, invitation, crew link, round, team invite, giveaway group.
// The screen's own route (`e/[id]`), not the path: the tabs mounted under a link page share its path.
const LINK = /^(e|p|f|v|l|a|g|c|r|invite|giveaway)\/\[/;

/**
 * Is this page framed as a page from a link? On the web, on one of the link routes, and only while it is the page the
 * browser load began on: the visitor came in cold by a link. Once anything else has been opened inside the app, new pages
 * wear the normal bar with its back button. Asked once per screen, so a page does not change its frame while it is open.
 */
export function useLinkFrame() {
  const path = usePathname();
  const now = process.env.EXPO_OS === 'web' && coldAt(path);
  const [cold] = useState(now);
  return LINK.test(useRoute().name) && cold;
}

/**
 * The top of a page from a link: the wordmark (home) and the one way to the app; on a wide window also the way to tonight.
 * Until the app is in a store the button says so and leads to the same page, which then takes an address for the one mail.
 * @use Nowhere by hand: `WithAppBanner` puts it in the place of its strip when `useLinkFrame()` says so, so every scaffold has it.
 * @not Inside the app or on a page reached from a tab (the native bar). The public site's pages (`SiteNav`). A second "get the app" offer on the same page.
 * @limit Web only. Its button is one of the page's filled controls.
 */
export function LinkTop({ onLayout }: { onLayout?: (height: number) => void }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  // After hydration: the server knows no window, and React throws its HTML away when the first client render differs.
  const wide = useHydrated() && width > MaxContentWidth;
  return (
    <View
      role="banner"
      onLayout={(e) => onLayout?.(Math.ceil(e.nativeEvent.layout.height))}
      style={{ backgroundColor: colors.background, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingVertical: space.sm, paddingHorizontal: space.lg }}>
        <Touchable accessibilityRole="link" accessibilityLabel="mitda" href="/">
          <HelloWordmark />
        </Touchable>
        <View style={{ flex: 1 }} />
        {wide ? <Button variant="plain" tone="secondaryLabel" accessibilityRole="link" label={t('common.toFeed')} href="/" /> : null}
        <Button
          accessibilityRole="link"
          label={t(launched ? 'site.nav.app' : 'get.soonCta')}
          onPress={() => {
            if (launched) track('appBannerTap');
            router.push('/get' as Href);
          }}
        />
      </View>
    </View>
  );
}

/**
 * The end of a page from a link: the way on to tonight where the page has no pinned action (`next`), then the public
 * site's footer. Renders nothing unless `useLinkFrame()`.
 * @use Last in the scroller of a scaffold that link pages are built on (`Page`, `DetailPage`, the whole-screen states). `padded` where nothing around it gives it side room.
 * @not In a screen built on one of those scaffolds: it would be there twice. The public site's pages (`SitePage` ends in the same footer).
 * @limit Web only, and only on a page opened cold from a link. `next` not beside a pinned action bar or a message with its own button.
 */
export function LinkFoot({ next, padded }: { /** The page has no pinned action: "Was geht heute?" is its way on. */ next?: boolean; padded?: boolean }) {
  if (!useLinkFrame()) return null;
  return (
    <View style={{ width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
      {next ? <Button variant="tonal" accessibilityRole="link" label={t('common.toFeed')} href="/" style={{ alignSelf: 'center' }} /> : null}
      <SiteFooter style={{ paddingHorizontal: padded ? space.lg : 0 }} />
    </View>
  );
}
