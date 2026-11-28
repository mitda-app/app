import { openSettings } from 'expo-linking';
import { View } from 'react-native';

import { metersToRegion } from '@convex/lib/town';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { Appear } from '@/components/motion';
import { Floating } from '@/components/screen-title';
import { ThemedText } from '@/components/themed-text';
import { radius, space } from '@/constants/theme';
import { useCities } from '@/hooks/use-city';
import { useNear, useNearText } from '@/hooks/use-near';
import { t } from '@/i18n';
import { FALLBACK_CENTER } from '@/utils/map-pins';
import { metersBetween, type LatLng } from '@/utils/near';

const web = process.env.EXPO_OS === 'web';
// Soft geofence: further than this from where our pins are, we say we're not there yet (it never blocks anything).
const AREA_M = 25_000;

/** "12 Min. zu Fuß" / "4,5 km" from where the viewer is (or from home) to a place; nothing while neither is known. */
export function Distance({ lat, lng }: { lat?: number; lng?: number }) {
  const text = useNearText({ lat, lng });
  return text ? (
    <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
      {text}
    </ThemedText>
  ) : null;
}

/**
 * Said no to the location question just now: one line saying what it is for, with the way into the system settings.
 * Only in the session of the "no", so it never nags. The browser has no settings page to open.
 * Located far from every pin (another city): one line that we're not there yet.
 */
export function NearHint({ floating }: { floating?: boolean }) {
  const { denied, pos } = useNear();
  const cities = useCities();
  // Far from every region; Chemnitz's centre while they load.
  const away = !denied && !!pos && (cities ? Math.min(...cities.map((c) => metersToRegion(pos, c))) : metersBetween(pos, FALLBACK_CENTER)) > AREA_M;
  if (!denied && !away) return null;
  // Over the map (`floating`) it needs a surface of its own: a glass panel like the controls above it.
  if (floating) {
    return (
      <Floating
        style={{
          borderRadius: radius.xl,
          paddingHorizontal: space.md,
          paddingVertical: space.xs,
        }}>
        <NearHint />
      </Floating>
    );
  }
  // Comes in right after the "no": it fades in rather than popping under the header.
  return (
    <Appear>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} accessibilityLiveRegion="polite">
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ flex: 1 }}>
          {t(denied ? 'near.denied' : 'near.away')}
        </ThemedText>
        {web || !denied ? null : <Button variant="plain" label={t('near.settings')} accessibilityRole="link" onPress={() => openSettings()} />}
      </View>
    </Appear>
  );
}

/**
 * The heading of Entdecken's places. Nobody has been asked for their location yet: one quiet "In der Nähe" next to it,
 * the only place besides the map's button where the question comes up. With a position the places below are sorted by it.
 */
export function PlacesHeader({ title }: { title: string }) {
  const { choice, enable } = useNear();
  return (
    <View style={{ gap: space.sm }}>
      <SectionHeader level="editorial" title={title} accessory={choice === null ? <Button variant="plain" icon="location" label={t('near.nearby')} onPress={enable} /> : undefined} />
      <NearHint />
    </View>
  );
}

/**
 * The map's locate button: asks for the location on the first tap, then hands the position over to centre on.
 * Web: gone once the browser said no (it would do nothing).
 */
export function LocateButton({ onLocated }: { onLocated: (at: LatLng) => void }) {
  const { choice, enable } = useNear();
  if (web && choice === '0') return null;
  return (
    <IconButton
      variant="plain"
      icon="location"
      label={t('near.locate')}
      onPress={async () => {
        const pos = await enable();
        if (pos) onLocated(pos);
      }}
    />
  );
}
