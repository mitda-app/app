import { CITY_TZ, wallClock } from '../../convex/lib/time.ts';

/**
 * The numbers of "Hilfe" on a round page (src/screens/round/help.tsx). Bundled, so they are there offline.
 * Checked on 2026-12-07; check again before a release that is months later, the hours have changed over the years:
 * - Heimwegtelefon: https://heimwegtelefon.net ("Tel.: 030 12074182 (deutschlandweit)", "Sonntag – Donnerstag:
 *   21 – 24 Uhr, Freitag & Samstag 21 – 03 Uhr")
 * - Nummer gegen Kummer, Kinder- und Jugendtelefon: https://www.nummergegenkummer.de/kinder-und-jugendberatung/kinder-und-jugendtelefon/
 *   ("116 111", "Mo-Sa von 14-20 Uhr")
 * `tel`: what the dialler gets. `shown`: as people read it. `open`: weekday 1 (Mon.) to 7 (Sun.) and hour, German time.
 * shortcut: public holidays count as their weekday; add them once a line publishes other hours for them.
 */
export const HELP_LINES = {
  emergency: { tel: '112', shown: '112' },
  police: { tel: '110', shown: '110' },
  // Sun.–Thu. 21:00–24:00; Fri. and Sat. 21:00–3:00, which reaches into Saturday and Sunday morning.
  heimweg: { tel: '03012074182', shown: '030 12074182', open: (day: number, h: number) => h >= 21 || (h < 3 && (day === 6 || day === 7)) },
  kummer: { tel: '116111', shown: '116 111', open: (day: number, h: number) => day <= 6 && h >= 14 && h < 20 },
} as const;

export type HelpLine = keyof typeof HELP_LINES;

/** Whether someone answers there now. The two emergency numbers always. */
export function lineOpen(line: HelpLine, now: number) {
  const l = HELP_LINES[line];
  if (!('open' in l)) return true;
  const { weekday, h } = wallClock(now, CITY_TZ);
  return l.open(weekday, h);
}
