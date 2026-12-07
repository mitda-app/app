// Prices as the server writes them (cards, structured data, push): German, no ",00" on whole euros. Pure.

/** 650 → "6,50 €", 600 → "6 €". */
export function euroText(cents: number) {
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest ? `${euros},${String(rest).padStart(2, '0')} €` : `${euros} €`;
}

/** An event's price as a line says it: "kostenlos", "ab 6,50 €", or null when unknown. */
export const priceText = (e: { isFree: boolean; priceMin?: number | null }) => (e.isFree ? 'kostenlos' : e.priceMin != null ? `ab ${euroText(e.priceMin)}` : null);

/** A place's price level, "€" or "€€€"; null for the usual one (2, also what a place has before anyone sets it: lib/facts.ts), which says nothing. */
export const formatPriceLevel = (level?: number | null) => (level && level !== 2 ? '€'.repeat(level) : null);
