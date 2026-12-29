import { openSettings } from 'expo-linking';
import * as Location from 'expo-location';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, View, type ColorValue } from 'react-native';

import { nearVenue } from '@convex/lib/redeem';
import { Button } from '@/components/button';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { colors, useBrand, type icons } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDistance } from '@/utils/format';
import { metersTo, type Site } from '@/utils/near';
import { useRoute } from '@/utils/place-route';

type Venue = Site & { name: string; address: string };
type Kind = 'locating' | 'ask' | 'denied' | 'coarse' | 'far' | 'near';
type Row = { key: string; icon: keyof typeof icons; color: ColorValue; title: string; subtitle?: string; trailing?: ReactNode };

/** "Approximate" on Android, "Precise Location" off on an iPhone. */
export const isCoarse = (perm: Location.LocationPermissionResponse | null | undefined) => perm?.android?.accuracy === 'coarse' || perm?.ios?.accuracy === 'reduced';

/**
 * Where the guest is against the venue while a claim waits (owner, 2026-12-01): the claimed screen asks for the position
 * as it opens (the guest just claimed, so the question has its reason) and follows it, by the same rule the server
 * activates by (`nearVenue`). The position stays on the phone; activating sends one fix of its own.
 */
export function useVenueNear(venue: Venue | null) {
  const [perm, request, get] = Location.useForegroundPermissions({ request: true });
  const [fix, setFix] = useState<Location.LocationObject>();
  const granted = !!perm?.granted;
  // An approximate position is kilometres off: it would say "far" at the bar.
  const coarse = isCoarse(perm);
  // Back from the settings: the answer may have changed there.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void get());
    return () => sub.remove();
  }, [get]);
  useEffect(() => {
    if (!granted || coarse) return;
    let on = true;
    let sub: Location.LocationSubscription | undefined;
    Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 10, timeInterval: 5000 }, setFix).then(
      (s) => (on ? (sub = s) : s.remove()),
      () => {},
    );
    return () => {
      on = false;
      sub?.remove();
    };
  }, [granted, coarse]);

  const at = fix && { lat: fix.coords.latitude, lng: fix.coords.longitude };
  // Apart, not inside the ternary below: the compiler skips a hook with a `??` in a ternary's test.
  const isNear = !!fix && !!at && !!venue && nearVenue({ ...venue, radiusM: venue.radiusM ?? undefined }, at, fix.coords.accuracy ?? 0);
  const kind: Kind = !perm
    ? 'locating'
    : !granted
      ? perm.canAskAgain
        ? 'ask'
        : 'denied'
      : coarse
        ? 'coarse'
        : !at || !venue
          ? 'locating'
          : isNear
            ? 'near'
            : 'far';
  return {
    kind,
    meters: at && venue ? metersTo(at, venue) : null,
    // The last position the card saw: activating falls back to it when a fresh one takes too long (./fix.ts).
    fix,
    // Asked again while the OS still asks; after a hard no only the settings can change it.
    allow: () => void (perm?.canAskAgain ? request() : openSettings()),
  };
}

/**
 * The claimed screen's one status card, under the deal: whether the guest is at the venue yet (with the way there), the
 * moment they are ("Du bist da", activate now), and a failed hold's error in the same place, so the screen never holds
 * an instruction and an error at once. `error`: the last hold's, shown until the next one or until the guest arrives.
 */
export function NearCard({ venue, near, error }: { venue: Venue | null; near: ReturnType<typeof useVenueNear>; error?: string }) {
  const brand = useBrand();
  const route = useRoute(venue);
  const { kind, meters, allow } = near;
  // The caller drops "too far" once the guest is there; any other error (no connection, no position) shows here too.
  const failed = !!error;
  const routeButton = <Button variant="tonal" label={t('action.route')} onPress={route.open} />;
  const row: Row = failed
    ? { key: `error:${error}`, icon: 'warning', color: colors.destructive, title: t('redeem.claimed.near.failed'), subtitle: error, trailing: kind === 'far' ? routeButton : undefined }
    : kind === 'near'
      ? { key: kind, icon: 'checked', color: brand.dealText, title: t('redeem.claimed.near.here'), subtitle: t('redeem.claimed.near.hereBody') }
      : kind === 'far'
        ? {
            key: kind,
            icon: 'where',
            color: colors.secondaryLabel,
            title: t('redeem.claimed.near.far'),
            subtitle: meters != null && venue ? t('redeem.claimed.near.farBody', { distance: formatDistance(meters), place: venue.name }) : venue?.address,
            trailing: routeButton,
          }
        : kind === 'locating'
          ? { key: kind, icon: 'location', color: colors.secondaryLabel, title: t('redeem.claimed.near.locating'), subtitle: t('redeem.claimed.near.private') }
          : {
              key: kind,
              icon: 'location',
              color: colors.secondaryLabel,
              title: t(`redeem.claimed.near.${kind}`),
              subtitle: t(`redeem.claimed.near.${kind}Body`),
              // The web can't open its settings: there the text says where.
              trailing: kind === 'ask' || process.env.EXPO_OS !== 'web' ? <Button variant="tonal" label={t(kind === 'ask' ? 'redeem.claimed.near.allow' : 'redeem.claimed.near.settings')} onPress={allow} /> : undefined,
            };
  return (
    <Section>
      {/* One row that cross-fades from state to state; TalkBack reads each new one. */}
      <Swap id={row.key}>
        <View accessibilityLiveRegion="polite">
          <ListRow leading={<Icon name={row.icon} size="button" color={row.color} />} title={row.title} subtitle={row.subtitle} trailing={row.trailing} accessory={null} />
        </View>
      </Swap>
    </Section>
  );
}
