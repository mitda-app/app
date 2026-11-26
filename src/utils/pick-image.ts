import { File } from 'expo-file-system';

import type { Id } from '@convex/_generated/dataModel';

// Also checked on the server: convex/manage.ts imageDoc.
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** Convex answers an upload with `{ storageId }`. */
function storageId(status: number, body: string) {
  if (status < 200 || status >= 300) throw new Error('upload failed');
  return (JSON.parse(body) as { storageId: Id<'_storage'> }).storageId;
}

/**
 * One file from the system picker (native) or the browser's file dialog; null when cancelled.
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
  const { result: file } = await File.pickFileAsync({ mimeTypes: ['image/*'] });
  if (!file) return null;
  const type = file.type;
  return {
    uri: file.uri,
    type,
    size: file.size,
    upload: async (url: string) => {
      const res = await file.upload(url, { headers: { 'Content-Type': type } });
      return storageId(res.status, res.body);
    },
  };
}
