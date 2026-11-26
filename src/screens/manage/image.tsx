// The "Bild" group of the place and event forms (docs/tech/DATA_MODEL.md#images).
import { useMutation } from 'convex/react';
import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Field, ListRow, Section, SwitchRow } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage } from '@/utils/pick-image';

export type ImageState = {
  imageUrl: string;
  imageId: Id<'_storage'> | undefined;
  imageHidden: boolean;
  /** Where the upload can be shown: the server's URL, or the local file right after picking. */
  preview: string | null;
  uploading: boolean;
};
type Source = { imageUrl: string | null; imageId: Id<'_storage'> | null; imageHidden: boolean; imagePreview: string | null };

/**
 * Form state from `api.manage.place` / `event`, or the empty form.
 * A duplicate (`copy`) starts without the upload: a stored file belongs to one entry and is deleted with it.
 */
export const imageOf = (s: Source | undefined, copy = false): ImageState => ({
  imageUrl: s?.imageUrl ?? '',
  imageId: copy ? undefined : (s?.imageId ?? undefined),
  imageHidden: s?.imageHidden ?? false,
  preview: copy ? null : (s?.imagePreview ?? null),
  uploading: false,
});

/** Mutation args: unset optionals are undefined, which Convex leaves out. */
export const imageArgs = (i: ImageState) => ({ imageUrl: i.imageUrl.trim() || undefined, imageId: i.imageId, imageHidden: i.imageHidden || undefined });

export function ImageSection({ org, image, set }: { org: string; image: ImageState; set: (patch: Partial<ImageState>) => void }) {
  const generateUploadUrl = useMutation(api.manage.generateImageUploadUrl);
  const [error, setError] = useState<string>();
  const link = image.imageUrl.trim();
  // Rough check for the hint and the preview; the server decides (convex/lib/images.ts).
  const linkOk = /^https:\/\/\S+$/.test(link);
  const shown = image.preview ?? (linkOk ? link : null);

  const upload = async () => {
    if (image.uploading) return;
    setError(undefined);
    try {
      const file = await pickImage();
      if (!file) return;
      if (!IMAGE_TYPES.includes(file.type)) return setError(t('manage.shell.image.badType'));
      if (file.size > MAX_IMAGE_BYTES) return setError(t('manage.shell.image.tooBig'));
      set({ uploading: true });
      const imageId = await file.upload(await generateUploadUrl({ organizerId: org }));
      haptic.success();
      set({ imageId, preview: file.uri });
    } catch (e) {
      haptic.error();
      setError(errorText(e));
    } finally {
      set({ uploading: false });
    }
  };

  return (
    <Section title={t('manage.shell.image.title')} footer={t('manage.shell.image.inherit')}>
      {shown ? (
        <View style={{ padding: space.lg }}>
          <Image
            source={shown}
            contentFit="cover"
            accessibilityLabel={t('manage.shell.image.current')}
            style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill }}
          />
        </View>
      ) : null}
      <View style={{ padding: space.lg, gap: space.xs }} aria-busy={image.uploading}>
        <Button variant="tonal" icon="image" label={t(image.uploading ? 'manage.shell.image.uploading' : 'manage.shell.image.upload')} onPress={upload} />
        <ThemedText variant="caption" tone={error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion={error ? 'polite' : 'none'}>
          {error ?? t('manage.shell.image.uploadHint')}
        </ThemedText>
      </View>
      <Field
        label={t('manage.shell.image.link')}
        value={image.imageUrl}
        onChangeText={(imageUrl) => set({ imageUrl })}
        placeholder="https://"
        keyboardType="url"
        autoCapitalize="none"
        maxLength={500}
        error={link && !linkOk ? t('manage.shell.image.linkBad') : undefined}
        hint={t('manage.shell.image.linkHint')}
      />
      {image.imageId || link ? (
        <ListRow icon="trash" title={t('manage.shell.image.remove')} onPress={() => set({ imageUrl: '', imageId: undefined, preview: null })} />
      ) : null}
      <SwitchRow
        label={t('manage.shell.image.hidden')}
        hint={t('manage.shell.image.hiddenHint')}
        value={image.imageHidden}
        onValueChange={(imageHidden) => set({ imageHidden })}
      />
    </Section>
  );
}
