const TYPES = { csv: 'text/csv', json: 'application/json' };

/** A text as a download made here in the browser (as calendar.web.ts does for .ics). */
export async function saveFile(name: string, text: string, kind: keyof typeof TYPES): Promise<void> {
  const href = URL.createObjectURL(new Blob([text], { type: `${TYPES[kind]};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = href;
  a.download = `${name}.${kind}`;
  a.click();
  // After the click has started the download.
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
