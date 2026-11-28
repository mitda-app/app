// The site's own error pages (docs/tech/SITE.md "Error pages"): a link that leads nowhere (+not-found) and a crash
// (the root ErrorBoundary). One poster band, one street-sign illustration, one way on. Needs no backend: the root
// boundary renders it when the layout itself has failed.
import { Image } from 'expo-image';
import { useRouter, type Href } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, control, onPoster, site, siteShell, space } from '@/constants/theme';
import { t } from '@/i18n';
import { START_PATH } from '@/utils/start';

import { m } from './motion';
import { Band, P, SiteLink, SiteNav, SitePage } from './shell';

// Cropped to their visible pixels (BRAND: big and alone); `aspect` = width / height of the file.
const ART = {
  missing: { source: require('@/assets/images/illustrations/one-way-sign.png'), aspect: 280 / 684 },
  broken: { source: require('@/assets/images/illustrations/traffic-cone.png'), aspect: 272 / 354 },
};

/** `missing`: the 404. `broken`: something threw; `retry` re-renders the route. */
export function Lost({ kind, retry }: { kind: keyof typeof ART; retry?: () => void }) {
  const router = useRouter();
  const art = ART[kind];
  const height = kind === 'missing' ? siteShell.lost.sign : siteShell.lost.cone;
  return (
    <SitePage>
      <Band tone="poster" size="loose" style={{ paddingTop: space.lg, gap: space.xxl }}>
        <SiteNav />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap-reverse', alignItems: 'center', justifyContent: 'center', gap: space.xxxl }}>
          <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: site.wide, gap: space.lg }}>
            <ThemedText {...m('in')} variant="label" style={[brandBodyBold, { color: onPoster.secondaryLabel }]}>
              {t(`site.lost.${kind}.eyebrow`)}
            </ThemedText>
            <ThemedText {...m('in', 1)} variant="display" accessibilityRole="header" aria-level={1} style={[siteShell.type.statement, { color: onPoster.label }]}>
              {t(`site.lost.${kind}.title`)}
            </ThemedText>
            <P lead enter={2}>
              {t(`site.lost.${kind}.body`)}
            </P>
            <View {...m('in', 3)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xl, rowGap: space.sm }}>
              {retry ? (
                <Button label={t('site.lost.retry')} onPress={retry} style={{ minHeight: control.lg }} />
              ) : (
                <Button accessibilityRole="link" label={t('site.lost.home')} onPress={() => router.replace(START_PATH as Href)} style={{ minHeight: control.lg }} />
              )}
              {retry ? <SiteLink href={START_PATH} label={t('site.lost.home')} chevron /> : <SiteLink href="/for-places" label={t('site.lost.venues')} chevron />}
            </View>
          </View>
          {/* Decorative: the headline says it. Floats like the start page's blobs. */}
          <View {...m('in', 2)} style={{ flexShrink: 0 }}>
            <View {...m('float', 1)}>
              <Image source={art.source} contentFit="contain" accessible={false} style={{ height, width: height * art.aspect }} />
            </View>
          </View>
        </View>
      </Band>
    </SitePage>
  );
}
