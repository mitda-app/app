import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Field } from '@/components/form';
import { Appear } from '@/components/motion';
import { PinPicker, type LatLng } from '@/components/pin-picker';
import { ThemedText } from '@/components/themed-text';
import { radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

const MAP_HEIGHT = 260;

/** "50,83" or "50.83" → number; anything else → undefined. */
const parse = (text: string) => {
  const n = Number(text.trim().replace(',', '.'));
  return text.trim() && Number.isFinite(n) ? n : undefined;
};

function Typed({ value, onChange }: { value: LatLng | null; onChange: (value: LatLng) => void }) {
  const [lat, setLat] = useState(value ? String(value.lat) : '');
  const [lng, setLng] = useState(value ? String(value.lng) : '');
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

/** Form row to set a place's pin: the map, the coordinates as text, and typed coordinates behind a disclosure in case the map doesn't load. */
export function PinField({ value, onChange }: { value: LatLng | null; onChange: (value: LatLng) => void }) {
  const [typed, setTyped] = useState(false);
  return (
    <View>
      <View style={{ padding: space.lg, gap: space.sm }}>
        <PinPicker
          value={value}
          onChange={(at) => {
            haptic.select();
            onChange(at);
          }}
          style={{ height: MAP_HEIGHT, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}
        />
        <ThemedText variant="caption" tone="secondaryLabel" accessibilityLiveRegion="polite" style={{ fontVariant: ['tabular-nums'] }}>
          {value ? t('manage.admin.pinAt', { lat: value.lat.toFixed(5), lng: value.lng.toFixed(5) }) : t('manage.admin.pinHint')}
        </ThemedText>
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
