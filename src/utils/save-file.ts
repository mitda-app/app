import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const KINDS = {
  csv: { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' },
  json: { mimeType: 'application/json', UTI: 'public.json' },
};

/**
 * Hands a text to the system's share sheet as a file (save to Files, send on). The copy in the cache goes once the
 * sheet is closed: it can hold personal data. The web downloads it instead (save-file.web.ts).
 */
export async function saveFile(name: string, text: string, kind: keyof typeof KINDS): Promise<void> {
  const file = new File(Paths.cache, `${name}.${kind}`);
  file.create({ overwrite: true });
  try {
    await file.write(text);
    await Sharing.shareAsync(file.uri, KINDS[kind]);
  } finally {
    if (file.exists) file.delete();
  }
}
