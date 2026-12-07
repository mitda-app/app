/** A JSON text as a download made here in the browser (as calendar.web.ts does for .ics). */
export async function saveJson(name: string, text: string): Promise<'shared' | 'saved'> {
  const href = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = `${name}.json`;
  a.click();
  // After the click has started the download.
  setTimeout(() => URL.revokeObjectURL(href), 1000);
  return 'saved';
}
