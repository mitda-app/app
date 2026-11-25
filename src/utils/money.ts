/** "12,50" | "12.5" | "12" → 1250 | 1250 | 1200 euro cents. Empty, negative or not a price → undefined. */
export function parseEuro(text: string): number | undefined {
  const m = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  return m ? Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0')) : undefined;
}

/** 1250 → "12,50" (the form the input shows; no currency sign). */
export function formatEuro(cents: number): string {
  return `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;
}
