import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * Hands a JSON text to the system's share sheet as a file (save to Files, send on). The copy in the cache goes once
 * the sheet is closed: it can hold personal data. The web downloads it instead (save-json.web.ts).
 */
export async function saveJson(name: string, text: string): Promise<'shared' | 'saved'> {
  const file = new File(Paths.cache, `${name}.json`);
  file.create({ overwrite: true });
  try {
    await file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
  } finally {
    if (file.exists) file.delete();
  }
  return 'shared';
}
