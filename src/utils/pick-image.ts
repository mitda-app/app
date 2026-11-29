import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import type { Id } from '@convex/_generated/dataModel';

// The server's own rules (convex/manage.ts imageDoc checks them again).
export { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@convex/lib/images';

/** Convex answers an upload with `{ storageId }`. */
function storageId(status: number, body: string) {
  if (status < 200 || status >= 300) throw new Error('upload failed');
  return (JSON.parse(body) as { storageId: Id<'_storage'> }).storageId;
}

/**
 * One picture from the phone's photo picker (native; it needs no permission and shows only what is picked) or the
 * browser's file dialog; null when cancelled.
 * `uri` shows it at once, `upload` POSTs it to a URL from `api.manage.generateImageUploadUrl`.
 */
export async function pickImage() {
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
    return {
      uri: URL.createObjectURL(file), // never revoked: one small handle per pick, gone with the page
      type: file.type,
      size: file.size,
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
    upload: async (url: string) => {
      const res = await file.upload(url, { headers: { 'Content-Type': type } });
      return storageId(res.status, res.body);
    },
  };
}
