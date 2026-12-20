import { useAction } from 'convex/react';
import { useState } from 'react';
import { View } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Field, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Appear } from '@/components/motion';
import { PinPicker, type LatLng } from '@/components/pin-picker';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, manageLayout, radius, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { guestToken } from '@/utils/guest';
import { haptic } from '@/utils/haptics';

const mapStyle = { height: manageLayout.map, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' } as const;

/** "50,83" or "50.83" → number; anything else → undefined. */
const parse = (text: string) => {
  const n = Number(text.trim().replace(',', '.'));
  return text.trim() && Number.isFinite(n) ? n : undefined;
};

function Typed({ value, onChange }: { value: LatLng | null; onChange: (value: LatLng) => void }) {
  const [lat, setLat] = useState(value ? String(value.lat) : '');
  const [lng, setLng] = useState(value ? String(value.lng) : '');
  // A map tap moves the pin: the fields follow, unless they already say the same number ("50,80" stays as typed).
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (value && parse(lat) !== value.lat) setLat(String(value.lat));
    if (value && parse(lng) !== value.lng) setLng(String(value.lng));
  }
  const set = (nextLat: string, nextLng: string) => {
    setLat(nextLat);
    setLng(nextLng);
    const at = { lat: parse(nextLat), lng: parse(nextLng) };
    if (at.lat !== undefined && at.lng !== undefined) onChange({ lat: at.lat, lng: at.lng });
  };
  return (
    <>
      <Field label={t('manage.admin.lat')} value={lat} onChangeText={(v) => set(v, lng)} keyboardType="numbers-and-punctuation" maxLength={12} />
      <Field label={t('manage.admin.lng')} value={lng} onChangeText={(v) => set(lat, v)} keyboardType="numbers-and-punctuation" maxLength={12} />
    </>
  );
}

/** The position of the first address the search finds for `address` (the address field's search), or null. */
/** The address's pin, as the route planner finds it (`locate` only for an address long enough); `find(text)` for any other. */
export function useLocate(address: string | undefined) {
  const search = useAction(api.transit.search);
  const { city } = useCity();
  const [busy, setBusy] = useState(false);
  const q = address?.trim() ?? '';
  const locate = async (text = q) => {
    setBusy(true);
    const spots = await search({ text: text.slice(0, 80), near: city ? { lat: city.lat, lng: city.lng } : undefined, guestToken: guestToken() }).catch(() => []);
    setBusy(false);
    const hit = spots.find((s) => s.kind === 'address');
    return hit ? { lat: hit.lat, lng: hit.lng } : null;
  };
  return { locate: q.length >= 5 ? locate : undefined, find: locate, busy };
}

/**
 * Form row to set a place's pin: the map, the coordinates as text, and typed coordinates behind a disclosure in case the map doesn't load.
 * `radiusM`: the size of a big site, drawn around the pin as it is typed. `address`: offers "Pin auf die Adresse".
 */
export function PinField({ value, onChange, radiusM, address }: { value: LatLng | null; onChange: (value: LatLng) => void; radiusM?: number; address?: string }) {
  const [typed, setTyped] = useState(false);
  const toast = useToast();
  const { locate, busy } = useLocate(address);
  const toAddress = async () => {
    const at = await locate?.();
    if (!at) return toast.show(t('manage.admin.pinNoAddress'));
    haptic.select();
    onChange(at);
  };
  return (
    <View>
      <View style={{ padding: space.lg, gap: space.sm }}>
        <PinPicker
          value={value}
          radiusM={radiusM}
          onChange={(at) => {
            haptic.select();
            onChange(at);
          }}
          style={mapStyle}
        />
        <ThemedText variant="caption" tone="secondaryLabel" accessibilityLiveRegion="polite" style={{ fontVariant: ['tabular-nums'] }}>
          {value ? t('manage.admin.pinAt', { lat: value.lat.toFixed(5), lng: value.lng.toFixed(5) }) : t('manage.admin.pinHint')}
        </ThemedText>
        {locate ? <Button variant="tonal" icon="place" label={t('manage.admin.pinToAddress')} busy={busy} onPress={toAddress} style={{ alignSelf: 'flex-start' }} /> : null}
        <Button
          variant="plain"
          tone="secondaryLabel"
          icon="chevronDown"
          label={t(typed ? 'manage.admin.pinTypedHide' : 'manage.admin.pinTyped')}
          accessibilityState={{ expanded: typed }}
          onPress={() => setTyped(!typed)}
          style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }}
        />
      </View>
      {typed ? (
        <Appear>
          <Typed value={value} onChange={onChange} />
        </Appear>
      ) : null}
    </View>
  );
}

/** A way into a big site. `key`: its row's identity in the form, so a row that goes fades out while the others slide. */
export type Entrance = LatLng & { key: number; name: string };

/**
 * A big site's ways in, once the place has a pin: a second map (the pin and its area for orientation) where a tap adds an
 * entrance as a numbered dot, and a row per entrance to name it or take it away. The block comes with the pin.
 */
export function EntrancesSection({ pin, radiusM, value, onChange }: { pin: LatLng | null; radiusM?: number; value: Entrance[]; onChange: (value: Entrance[]) => void }) {
  return (
    <LayoutAnimationConfig skipEntering>
      {pin ? (
        <Appear>
          <Section title={t('manage.admin.entrances')} footer={t('manage.admin.entrancesHint')}>
            <View style={{ padding: space.lg, gap: space.sm }}>
              <PinPicker
                value={pin}
                radiusM={radiusM}
                marks={value}
                onChange={(at) => {
                  haptic.select();
                  onChange([...value, { ...at, key: (value.at(-1)?.key ?? 0) + 1, name: '' }]);
                }}
                style={mapStyle}
              />
              <ThemedText variant="caption" tone="secondaryLabel">
                {t('manage.admin.entrancesTap')}
              </ThemedText>
            </View>
            {value.map((entrance, i) => (
              // The button stands next to the input: the field's own bottom padding goes under it.
              <View key={entrance.key} style={{ flexDirection: 'row', alignItems: 'flex-end', paddingRight: space.sm }}>
                <View style={{ flex: 1 }}>
                  <Field
                    label={t('manage.admin.entrance', { n: i + 1 })}
                    value={entrance.name}
                    onChangeText={(name) => onChange(value.map((e) => (e === entrance ? { ...e, name } : e)))}
                    placeholder={t('manage.admin.entranceName')}
                    maxLength={40}
                  />
                </View>
                <IconButton
                  variant="plain"
                  icon="trash"
                  color={colors.destructive}
                  label={t('manage.admin.entranceRemove', { n: i + 1 })}
                  onPress={() => onChange(value.filter((e) => e !== entrance))}
                  style={{ marginBottom: space.md }}
                />
              </View>
            ))}
          </Section>
        </Appear>
      ) : null}
    </LayoutAnimationConfig>
  );
}
