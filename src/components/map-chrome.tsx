import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, duration, liveStyle, radius, shadow, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';

// OpenFreeMap's required credit (its tiles, the OpenMapTiles schema, OpenStreetMap's data). Names, not translated.
const CREDITS = [
  { label: 'OpenFreeMap', href: 'https://openfreemap.org' },
  { label: '© OpenMapTiles', href: 'https://www.openmaptiles.org/' },
  { label: '© OpenStreetMap', href: 'https://www.openstreetmap.org/copyright' },
] as const;

/** The raised surface of a control over the map: M3's map FAB (surface container high with the FAB's shadow, Android too: the map is no surface to step up from). */
const raised: ViewStyle = liveStyle({
  get backgroundColor() {
    return colors.surfaceRaised; // read on use, not at load: Android's value follows the scheme (A3)
  },
  borderRadius: radius.full,
  borderCurve: 'continuous',
  boxShadow: shadow.fab,
  // On the dark map the surface is nearly the ground's tone and the shadow shows nothing: a hairline ring makes it read.
  borderWidth: StyleSheet.hairlineWidth,
  get borderColor() {
    return colors.tertiaryLabel;
  },
});

/**
 * A round control over a MapLibre map (the locate button, zoom), on the raised surface.
 * @use The raised round surface under a button that floats over a MapLibre map (Android, web): locate, zoom. A `plain` `IconButton` goes inside.
 * @not iOS: the locate button sits in the pinned row there (`Floating`), and Apple Maps brings its own controls. A floating button over anything but a map.
 */
export function MapControl({ children }: { children: ReactNode }) {
  return <View style={raised}>{children}</View>;
}

/**
 * Our own chrome over the MapLibre maps (Android, web) in place of MapLibre's (an unthemed blue (i) with a Material 2
 * dialog on Android, a white pill on web): the map credit bottom left, `controls` stacked bottom right. `bottom`: room
 * under it (web's floating tab bar). Apple Maps brings its own.
 * @use Inside a MapLibre map component (Android, web): the map credit bottom left, the `controls` stacked bottom right.
 * @not In a screen: the map components mount it, and a screen hands its buttons to `EventMap`'s `controls`. Over Apple Maps: it brings its own.
 * @limit One per map. `bottom` is the room for what floats under it (web's tab bar).
 */
export function MapChrome({ bottom = 0, controls }: { bottom?: number; controls?: ReactNode }) {
  return (
    <View
      pointerEvents="box-none"
      // `bottom` changes while a preview is docked under it (web): the chrome glides up instead of jumping.
      style={{ position: 'absolute', left: space.sm, right: space.sm, bottom: bottom + space.sm, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.sm, transitionProperty: 'bottom', transitionDuration: duration.enter }}>
      <Credits />
      {controls ? (
        <View pointerEvents="box-none" style={{ gap: space.sm }}>
          {controls}
        </View>
      ) : null}
    </View>
  );
}

/** Collapsed to a small (i) on a full touch target; open, the credits sit in a pill beside it, each a link. */
function Credits() {
  const [open, setOpen] = useState(false);
  return (
    <View pointerEvents="box-none" style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={t('map.credits')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full }}>
        <View style={[raised, { width: control.sm - space.sm, height: control.sm - space.sm, alignItems: 'center', justifyContent: 'center' }]}>
          <Icon name="info" size="inline" color={colors.secondaryLabel} />
        </View>
      </Touchable>
      {open ? (
        <Appear style={{ flexShrink: 1 }}>
          <View style={[raised, { borderRadius: radius.xl, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, paddingHorizontal: space.md }]}>
            {CREDITS.map((c) => (
              <Touchable key={c.href} accessibilityRole="link" href={c.href} style={{ minHeight: touchTarget, justifyContent: 'center' }}>
                <ThemedText variant="caption" tone="secondaryLabel">
                  {c.label}
                </ThemedText>
              </Touchable>
            ))}
          </View>
        </Appear>
      ) : null}
    </View>
  );
}
