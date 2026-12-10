// The "Bild" group of the place and event forms (docs/tech/DATA_MODEL.md#images).
import { useMutation } from 'convex/react';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Field, Section, SwitchRow } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { errorText } from '@/utils/manage-error';
import { imageQuality, type Crop } from '@/utils/photo-fit';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage } from '@/utils/pick-image';

import { DangerButton, Submit } from './page';
import { PhotoCrop } from './photo-crop';

export type ImageState = {
  imageUrl: string;
  imageId: Id<'_storage'> | undefined;
  imageHidden: boolean;
  /** How the picture is framed; null = never framed. A new picture starts unframed. */
  crop: Crop | null;
  /** Where the upload can be shown: the server's URL, or the local file right after picking. */
  preview: string | null;
  uploading: boolean;
};
type Source = { imageUrl: string | null; imageId: Id<'_storage'> | null; imageHidden: boolean; imageCrop?: Crop | null; imagePreview: string | null };

/**
 * Form state from `api.manage.place` / `event`, or the empty form.
 * A duplicate (`copy`) starts without the upload: a stored file belongs to one entry and is deleted with it.
 */
export const imageOf = (s: Source | undefined, copy = false): ImageState => ({
  imageUrl: s?.imageUrl ?? '',
  imageId: copy ? undefined : (s?.imageId ?? undefined),
  imageHidden: s?.imageHidden ?? false,
  // A copy without the upload shows the link: that crop was the upload's.
  crop: copy && s?.imageId ? null : (s?.imageCrop ?? null),
  preview: copy ? null : (s?.imagePreview ?? null),
  uploading: false,
});

/** Mutation args: unset optionals are undefined, which Convex leaves out. */
export const imageArgs = (i: ImageState) => ({ imageUrl: i.imageUrl.trim() || undefined, imageId: i.imageId, imageHidden: i.imageHidden || undefined, imageCrop: i.crop });

/** Rough check for the hint and the preview; the server decides (convex/lib/images.ts). */
export const isImageLink = (link: string) => /^https:\/\/\S+$/.test(link);

export function ImageSection({ org, image, set }: { org: string; image: ImageState; set: (patch: Partial<ImageState>) => void }) {
  const generateUploadUrl = useMutation(api.manage.generateImageUploadUrl);
  const { error, setError, run, fail } = useRun();
  const [lowRes, setLowRes] = useState(false); // the upload is small: taken, with a note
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
    // shortcut: checked here only (a mutation can't read a picture's pixels) and a pasted link is not measured; read the file's header in an action if that ever matters.
    const quality = imageQuality(file.width, file.height);
    if (quality === 'bad') return fail(t('manage.shell.image.tooSmall'));
    setLowRes(quality === 'low');
    set({ uploading: true });
    await run(async () => set({ imageId: await file.upload(await generateUploadUrl({ organizerId: org })), preview: file.uri, crop: null }));
    set({ uploading: false });
  };

  return (
    <Section title={t('manage.shell.image.title')} footer={t('manage.shell.image.inherit')}>
      {shown && !image.imageHidden ? <PhotoCrop uri={shown} crop={image.crop} onChange={(crop) => set({ crop })} /> : null}
      <View style={{ padding: space.lg }}>
        <Submit variant="tonal" icon="image" label={t('manage.shell.image.upload')} busyLabel={t('manage.shell.image.uploading')} onPress={upload} busy={image.uploading} error={error} note={lowRes && image.imageId ? t('manage.shell.image.lowRes') : undefined}>
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('manage.shell.image.uploadHint')}
          </ThemedText>
        </Submit>
      </View>
      <Field
        label={t('manage.shell.image.link')}
        value={image.imageUrl}
        // The link is the picture only without an upload: then a new link starts unframed.
        onChangeText={(imageUrl) => set({ imageUrl, ...(!image.imageId && { crop: null }) })}
        placeholder="https://"
        keyboardType="url"
        autoCapitalize="none"
        maxLength={500}
        error={link && !linkOk ? t('manage.shell.image.linkBad') : undefined}
        hint={t('manage.shell.image.linkHint')}
      />
      {image.imageId || link ? (
        <DangerButton label={t('manage.shell.image.remove')} onPress={() => set({ imageUrl: '', imageId: undefined, preview: null, crop: null })} />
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
