// The "Bild" group of the place and event forms (docs/tech/DATA_MODEL.md#images).
import { useMutation } from 'convex/react';
import { Image } from 'expo-image';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { Field, Section, SwitchRow } from '@/components/form';
import { slide } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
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

/** Rough check for the hint and the preview; the server decides (convex/lib/images.ts). */
export const isImageLink = (link: string) => /^https:\/\/\S+$/.test(link);

export function ImageSection({ org, image, set }: { org: string; image: ImageState; set: (patch: Partial<ImageState>) => void }) {
  const generateUploadUrl = useMutation(api.manage.generateImageUploadUrl);
  const { error, setError, run, fail } = useRun();
  const link = image.imageUrl.trim();
  const linkOk = isImageLink(link);
  const shown = image.preview ?? (linkOk ? link : null);

  const upload = async () => {
    setError(undefined);
    // Picked outside `run`: closing the picker is not a success.
    const file = await pickImage().catch((e) => void fail(errorText(e)));
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return fail(t('manage.shell.image.badType'));
    if (file.size > MAX_IMAGE_BYTES) return fail(t('manage.shell.image.tooBig'));
    set({ uploading: true });
    await run(async () => set({ imageId: await file.upload(await generateUploadUrl({ organizerId: org })), preview: file.uri }));
    set({ uploading: false });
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
      <View style={{ padding: space.lg, gap: space.xs }}>
        <StatusLine text={error} error />
        {/* An error line makes room above: the button and its hint glide down instead of jumping. */}
        <Animated.View layout={slide} style={{ gap: space.xs }}>
          <Button variant="tonal" icon="image" label={t(image.uploading ? 'manage.shell.image.uploading' : 'manage.shell.image.upload')} onPress={upload} busy={image.uploading} />
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('manage.shell.image.uploadHint')}
          </ThemedText>
        </Animated.View>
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
        <View style={{ padding: space.sm, alignItems: 'flex-start' }}>
          <Button variant="plain" tone="destructive" icon="trash" label={t('manage.shell.image.remove')} onPress={() => set({ imageUrl: '', imageId: undefined, preview: null })} />
        </View>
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
