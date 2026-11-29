import type { Stage } from '../../../../../convex/lib/journey.ts';

/** "hängt seit 5 Tagen" as a key under `manage.venues.stuck` plus its count; null once live (nothing hangs). Pure. */
export function stuckFor(stage: Stage, days: number): { key: 'today' | 'yesterday' | 'days'; count: number } | null {
  if (stage === 'live') return null;
  if (days < 1) return { key: 'today', count: 0 };
  if (days < 2) return { key: 'yesterday', count: 1 };
  return { key: 'days', count: days };
}

/** The list's two groups, in the server's order: not live yet ("Hängt gerade"), then the rest ("Läuft"). */
export function groups<T extends { stage: Stage }>(rows: readonly T[]) {
  return { stuck: rows.filter((r) => r.stage !== 'live'), running: rows.filter((r) => r.stage === 'live') };
}

/** How a contact string can be reached: mail when it has an @, a call when it reads as a phone number. */
export function reachOf(contact: string): { mail?: string; tel?: string } {
  const text = contact.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return { mail: text };
  const digits = text.replace(/[^\d+]/g, '');
  return /^\+?[\d\s/().-]+$/.test(text) && digits.replace('+', '').length >= 7 ? { tel: digits } : {};
}
