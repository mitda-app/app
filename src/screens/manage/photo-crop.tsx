// Framing a picture in the place and event forms: the focus point, zoom and fit, with the frames the app shows it in.
import { Image } from 'expo-image';
import { useState } from 'react';
import { View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';

import { MAX_ZOOM } from '@convex/lib/images';
import { Button } from '@/components/button';
import { ListRow } from '@/components/form';
import { Photo } from '@/components/media';
import { Segmented } from '@/components/segmented';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { brandArt, colors, detailHero, photoCrop, radius, shadow, space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import type { Crop } from '@/utils/photo-fit';

const CENTRE: Crop = { x: 0.5, y: 0.5, zoom: 1 };
// The frames an entry's picture appears in: feed card, detail page, square tiles (votes, Pläne thumbnails).
const FRAMES = [
  { key: 'feed', aspect: 2 },
  { key: 'page', aspect: detailHero },
  { key: 'tile', aspect: 1 },
] as const;
type Fit = 'auto' | 'fill' | 'whole';
const FITS: readonly Fit[] = ['auto', 'fill', 'whole'];
const ZOOM_STEPS = 4; // the stepper zooms in quarters
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Rows of the picture `Section`. `crop` null = never framed (centred, zoom 1, fit decided per frame). */
export function PhotoCrop({ uri, crop, onChange }: { uri: string; crop: Crop | null; onChange: (crop: Crop | null) => void }) {
  // A drag moves the point here and hands it to the form once, on release: not the whole form on every move.
  const [drag, setDrag] = useState<Pick<Crop, 'x' | 'y'> | null>(null);
  const c = { ...(crop ?? CENTRE), ...drag };
  const set = (patch: Partial<Crop>) => onChange({ ...c, ...patch });
  const [shape, setShape] = useState(4 / 3); // until the photo has loaded
  const [width, setWidth] = useState(0);
  // The whole photo, as large as the row allows, never taller than maxHeight.
  const w = Math.min(width, photoCrop.maxHeight * shape);
  const h = w / shape;

  const move = (e: GestureResponderEvent) => w > 0 && setDrag({ x: clamp(e.nativeEvent.locationX / w), y: clamp(e.nativeEvent.locationY / h) });
  const drop = () => {
    if (drag) set(drag);
    setDrag(null);
  };
  const nudge = ({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
    const d = photoCrop.step;
    const [dx, dy] = actionName === 'left' ? [-d, 0] : actionName === 'right' ? [d, 0] : actionName === 'up' ? [0, -d] : [0, d];
    set({ x: clamp(c.x + dx), y: clamp(c.y + dy) });
  };

  return (
    <>
      <View style={{ padding: space.lg, gap: space.md }}>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t('manage.shell.image.crop.hint')}
        </ThemedText>
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
          <View
            accessible
            accessibilityLabel={t('manage.shell.image.crop.focus')}
            accessibilityValue={{ text: `${Math.round(c.x * 100)} %, ${Math.round(c.y * 100)} %` }}
            accessibilityActions={(['left', 'right', 'up', 'down'] as const).map((name) => ({ name, label: t(`manage.shell.image.crop.${name}`) }))}
            onAccessibilityAction={nudge}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            // Keep the drag while it moves: the form's scroll may not take it over.
            onResponderTerminationRequest={() => false}
            onResponderGrant={(e) => (haptic.select(), move(e))}
            onResponderMove={move}
            onResponderRelease={drop}
            onResponderTerminate={drop}
            style={{ width: w, height: h, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill }}>
            <Image
              source={uri}
              pointerEvents="none"
              accessible={false}
              contentFit="contain"
              style={{ flex: 1 }}
              onLoad={({ source }) => source.width && source.height && setShape(source.width / source.height)}
            />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: `${c.x * 100}%`,
                top: `${c.y * 100}%`,
                width: photoCrop.ring,
                height: photoCrop.ring,
                marginLeft: -photoCrop.ring / 2,
                marginTop: -photoCrop.ring / 2,
                borderRadius: radius.full,
                borderWidth: 3,
                borderColor: brandArt.sticker.edge, // the stickers' white edge: holds on any photo
                boxShadow: shadow.sticker,
              }}
            />
          </View>
        </View>
      </View>
      <View style={{ padding: space.lg, gap: space.sm }}>
        <Segmented
          options={FITS.map((value) => ({ value, label: t(`manage.shell.image.crop.fit.${value}`) }))}
          value={c.fit ?? 'auto'}
          onChange={(fit) => set({ fit: fit === 'auto' ? undefined : fit })}
        />
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('manage.shell.image.crop.fitHint')}
        </ThemedText>
      </View>
      {c.fit !== 'whole' ? (
        <ListRow
          title={t('manage.shell.image.crop.zoom')}
          trailing={
            <Stepper
              value={Math.round(c.zoom * ZOOM_STEPS)}
              min={ZOOM_STEPS}
              max={MAX_ZOOM * ZOOM_STEPS}
              onChange={(n) => set({ zoom: n / ZOOM_STEPS })}
              text={t('manage.shell.image.crop.zoomText', { n: Math.round(c.zoom * 100) })}
              label={t('manage.shell.image.crop.zoom')}
              fewer={t('manage.shell.image.crop.zoomOut')}
              more={t('manage.shell.image.crop.zoomIn')}
            />
          }
        />
      ) : null}
      {/* The frames side by side at one height: each takes room by its width / height. */}
      <View style={{ flexDirection: 'row', gap: space.sm, padding: space.lg }}>
        {FRAMES.map(({ key, aspect }) => (
          <View key={key} style={{ flex: aspect, gap: space.xs }}>
            <View style={{ aspectRatio: aspect, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill }}>
              <Photo uri={uri} frame={aspect} crop={c} />
            </View>
            <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
              {t(`manage.shell.image.crop.${key}`)}
            </ThemedText>
          </View>
        ))}
      </View>
      {crop ? (
        <View style={{ padding: space.sm, alignItems: 'flex-start' }}>
          <Button variant="plain" icon="history" label={t('manage.shell.image.crop.reset')} onPress={() => onChange(null)} />
        </View>
      ) : null}
    </>
  );
}
