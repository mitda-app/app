import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import type { Id } from '@convex/_generated/dataModel';

// The server's own rules (convex/manage.ts imageDoc checks them again).
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@convex/lib/images';
import { t } from '@/i18n';

import { errorText } from './manage-error';

/** Convex answers an upload with `{ storageId }`. */
function storageId(status: number, body: string) {
  if (status < 200 || status >= 300) throw new Error('upload failed');
  return (JSON.parse(body) as { storageId: Id<'_storage'> }).storageId;
}

/**
 * POSTs a picked file through the app's own networking. Not `File.upload` (expo-file-system): its native upload task
 * crashed the app on iOS when a chat photo was sent (GlitchTip MITDA-APP, EXC_BREAKPOINT in ExpoFileSystem, 2026-12-02).
 */
async function uploadUri(url: string, uri: string, type: string) {
  const blob = await (await fetch(uri)).blob();
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': type }, body: blob });
  return storageId(res.status, await res.text());
}

/**
 * One picture from the phone's photo picker (native; it needs no permission and shows only what is picked) or the
 * browser's file dialog; null when cancelled.
 * `uri` shows it at once, `upload` POSTs it to a URL from `api.manage.generateImageUploadUrl`.
 */
async function pickImage() {
  if (process.env.EXPO_OS === 'web') {
    const file = await new Promise<globalThis.File | undefined>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = () => resolve(input.files?.[0]);
      input.oncancel = () => resolve(undefined);
      input.click();
    });
    if (!file) return null;
    // A file the browser can't decode has no size: the type check turns it away.
    const px = await createImageBitmap(file).catch(() => ({ width: 0, height: 0 }));
    return {
      uri: URL.createObjectURL(file), // never revoked: one small handle per pick, gone with the page
      type: file.type,
      size: file.size,
      width: px.width,
      height: px.height,
      upload: async (url: string) => {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
        return storageId(res.status, await res.text());
      },
    };
  }
  // Below full quality the picker hands over a JPEG: no HEIC the server would refuse, and a phone photo stays under the limit.
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  const asset = picked.canceled ? undefined : picked.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  const type = asset.mimeType ?? file.type;
  return {
    uri: asset.uri,
    type,
    size: asset.fileSize ?? file.size,
    width: asset.width,
    height: asset.height,
    upload: (url: string) => uploadUri(url, asset.uri, type),
  };
}

/** One picture the server will take: its type and size are checked here. Null when cancelled or refused; `fail` (a form's own) has then said why. */
export async function pickChecked(fail: (message: string) => void) {
  const file = await pickImage().catch((e) => fail(errorText(e)));
  if (!file) return null;
  const bad = !IMAGE_TYPES.includes(file.type) ? 'badType' : file.size > MAX_IMAGE_BYTES ? 'tooBig' : null;
  if (!bad) return file;
  fail(t(`manage.shell.badImage.${bad}`));
  return null;
}

/**
 * Up to `max` pictures at once (a chat's photos), in the order picked; [] when cancelled. Each as `pickImage` gives it.
 * Only the types the server takes come back: a HEIC or a GIF is left out rather than failing the whole send.
 */
export async function pickImages(max: number) {
  if (process.env.EXPO_OS === 'web') {
    const files = await new Promise<globalThis.File[]>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = IMAGE_TYPES.join(',');
      input.multiple = true;
      input.onchange = () => resolve([...(input.files ?? [])]);
      input.oncancel = () => resolve([]);
      input.click();
    });
    return files
      .filter((f) => IMAGE_TYPES.includes(f.type))
      .slice(0, max)
      .map((file) => ({
        uri: URL.createObjectURL(file),
        type: file.type,
        size: file.size,
        upload: async (url: string) => {
          const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
          return storageId(res.status, await res.text());
        },
      }));
  }
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true, selectionLimit: max });
  if (picked.canceled) return [];
  return picked.assets
    .map((asset) => {
      const file = new File(asset.uri);
      const type = asset.mimeType ?? file.type;
      return {
        uri: asset.uri,
        type,
        size: asset.fileSize ?? file.size,
          upload: (url: string) => uploadUri(url, asset.uri, type),
      };
    })
    .filter((p) => IMAGE_TYPES.includes(p.type))
    .slice(0, max);
}
