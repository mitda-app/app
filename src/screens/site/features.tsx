// What you get, told like the app's welcome card (src/screens/feed/welcome-card.tsx): the blob crew floating over the
// poster, the card's title, and what mitda does as tiles. `TileCard` is the same card for the other site pages. Every line is something the app does today (site.ts header).
import { Image } from 'expo-image';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { BlobCrew, type BlobName } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, categoryColors, control, icons, onPoster, radius, site, siteShell, siteType, space, type CategoryFamily } from '@/constants/theme';
import { t } from '@/i18n';

import { m } from './motion';
import { Band } from './shell';

export type Tile = { icon: keyof typeof icons; family: CategoryFamily; t: string; d: string };
/** A card's own illustration instead of the crew (the blobs belong to the start page): glossy Kitbitz objects, side by side. */
export type Art = { source: number; height: number; aspect: number; /** Pulled under its neighbour, in px. */ overlap?: number }[];

// The app's welcome card crew (src/screens/feed/welcome-card.tsx): three fit a phone's card at their own size.
const CREW: readonly BlobName[] = ['smiling', 'cheering', 'calm'];

const FEATURES: { key: string; icon: keyof typeof icons; family: CategoryFamily }[] = [
  { key: 'find', icon: 'search', family: 'blue' },
  { key: 'vote', icon: 'vote', family: 'violet' },
  { key: 'deal', icon: 'deal', family: 'yellow' },
  { key: 'home', icon: 'transit', family: 'green' },
  { key: 'drop', icon: 'drop', family: 'orange' },
  { key: 'solo', icon: 'solo', family: 'pink' },
];

/** The start page's "Rausgehen. Mit deinen Leuten.": one poster card, the crew on top, six tiles. */
export function Features() {
  // Native: on a soft band, so the hero poster, a canvas stripe and the poster card do not stack up as three slabs.
  return <TileCard tone={process.env.EXPO_OS === 'web' ? undefined : 'soft'} eyebrow={t('site.features.eyebrow')} title={t('site.features.title')} tiles={FEATURES.map((f) => ({ ...f, t: t(`site.features.${f.key}.t`), d: t(`site.features.${f.key}.d`) }))} />;
}

/** The welcome card as a band: the crew floating over the poster, an eyebrow, the title, and tiles with an icon each. `tone`: the band's. */
export function TileCard({ eyebrow, title, tiles, art, tone }: { eyebrow: string; title: string; tiles: readonly Tile[]; art?: Art; tone?: 'soft' }) {
  return (
    <Band tone={tone}>
      <View
        style={{
          gap: space.xxl,
          padding: siteShell.band.tight,
          paddingTop: space.xl,
          paddingHorizontal: space.lg,
          borderRadius: site.cardRadius,
          borderCurve: 'continuous',
          backgroundColor: onPoster.bg,
          backgroundImage: onPoster.glow,
        } as object}>
        <View style={{ alignItems: 'center', gap: space.md }}>
          <View {...m('reveal')}>
            {/* Drifts a little slower than the card as the page scrolls (motion.tsx `para`). */}
            <View {...m('para', 1)}>
              {art ? (
                <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
                  {art.map((a, i) => (
                    <View key={i} {...m('float', i)} style={{ marginLeft: i ? -(a.overlap ?? 0) : 0, zIndex: a.overlap ? 0 : 1 }}>
                      <View>
                        <Image source={a.source} contentFit="contain" style={{ height: a.height, width: a.height * a.aspect }} />
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <BlobCrew crew={CREW} />
              )}
            </View>
          </View>
          <ThemedText {...m('reveal', 1)} variant="label" style={[brandBodyBold, { color: onPoster.secondaryLabel, textAlign: 'center' }]}>
            {eyebrow}
          </ThemedText>
          <ThemedText {...m('reveal', 1)} variant="display" accessibilityRole="header" aria-level={2} style={[siteType.pitch, { color: onPoster.label, textAlign: 'center' }]}>
            {title}
          </ThemedText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
          {tiles.map((f, i) => (
            <View key={f.t} {...m('reveal', i % 3)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
              <View {...m('lift')} style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: onPoster.card }}>
                <View style={{ width: control.md, height: control.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: categoryColors[f.family].soft }}>
                  <Icon name={f.icon} size="body" color={categoryColors.on} />
                </View>
                <View style={{ flex: 1, gap: space.xxs }}>
                  <ThemedText variant="headline" accessibilityRole="header" aria-level={3} style={[brandBodyBold, { color: onPoster.label }]}>
                    {f.t}
                  </ThemedText>
                  <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }]}>
                    {f.d}
                  </ThemedText>
                </View>
              </View>
            </View>
          ))}
        </View>
      </View>
    </Band>
  );
}
