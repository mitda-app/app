/**
 * Which of the three display sizes a long title takes on an event or place page (owner, 2026-12-09: split first, then
 * shrink in steps): the largest at which it fits in two lines without breaking a word. Fixed steps, so pages look
 * alike; a title too long for the smallest wraps on (a page never cuts its own name).
 * shortcut: fits by letter count on a phone-wide column (the display font is wide: about 13, 16 and 19 letters a
 * line), not by measuring; measure the text if titles look too small on wide windows.
 */
export const TITLE_STEPS = [
  { variant: 'display', letters: 13 },
  { variant: 'displayMedium', letters: 16 },
  { variant: 'displaySmall', letters: 19 },
] as const;

/** Lines the words take at `letters` a line; Infinity when one word alone is too wide. */
function lines(title: string, letters: number) {
  let n = 0;
  let room = 0;
  for (const word of title.trim().split(/\s+/)) {
    if (word.length > letters) return Infinity;
    if (word.length > room) {
      n += 1;
      room = letters;
    }
    room -= word.length + 1;
  }
  return n;
}

/** `prefer` 1: a short title steps down until it stands on one line (a sheet's question), before two lines are tried. */
export function titleVariant(title: string, prefer: 1 | 2 = 2) {
  const fits = (max: number) => TITLE_STEPS.find((step) => lines(title, step.letters) <= max);
  return ((prefer === 1 && fits(1)) || fits(2) || TITLE_STEPS[TITLE_STEPS.length - 1]).variant;
}
