/** A CSV text as a download made here in the browser (as save-json.web.ts does for JSON). */
export async function saveCsv(name: string, text: string): Promise<void> {
  const href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = `${name}.csv`;
  a.click();
  // After the click has started the download.
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
