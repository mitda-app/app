import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/**
 * Hands a CSV text to the system's share sheet as a file (save to Files, mail it on), as save-json.ts does for JSON.
 * The copy in the cache goes once the sheet is closed. The web downloads it instead (save-csv.web.ts).
 */
export async function saveCsv(name: string, text: string): Promise<void> {
  const file = new File(Paths.cache, `${name}.csv`);
  file.create({ overwrite: true });
  try {
    await file.write(text);
    await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text' });
  } finally {
    if (file.exists) file.delete();
  }
}
