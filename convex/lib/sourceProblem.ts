// A source's failed read in words, for the admins' push (finder.ts `readFailed`). The Quellen screen says the same from
// its own strings (src/screens/manage/admin/sources.tsx `problem`). Pure, so node:test loads it.

/** A thrown error as the source's code and its own words: 'maps 500: Timeout …' → { code: 'maps 500', detail: 'Timeout …' }. */
export function errorParts(e: unknown): { code: string; detail?: string } {
  const message = String(e instanceof Error ? e.message : e);
  const at = message.indexOf(': ');
  const [code, detail] = at > 0 ? [message.slice(0, at), message.slice(at + 2).trim()] : [message, ''];
  return { code: code.slice(0, 200), ...(detail && { detail: detail.slice(0, 300) }) };
}

/** Our own stop, not a failure (docs/tech/AI.md): the day's cap is reached, or an admin switched the model or this task off. */
export const isPaused = (e: unknown) => ['ai cap', 'ai off'].includes(errorParts(e).code);

/**
 * Does a source that failed `fails` times in a row need a person? A page that did not answer once mostly does an hour
 * later (owner, 2026-12-24): that counts from the second time on. Everything else at once.
 */
export const isAlarm = (code: string, fails: number) => fails > 1 || (fails === 1 && !/^(unreachable$|http )/.test(code));

const TEXTS: Record<string, string> = {
  unreachable: 'Die Seite ist nicht erreichbar.',
  'no key': 'Der KI-Schlüssel fehlt.',
  'ai cap': 'Das Tageslimit der KI ist erreicht. Morgen geht es weiter.',
  'ai off': 'Die KI ist dafür ausgeschaltet.',
  'no events': 'Die Seite zeigt keine Events mehr. Vielleicht wurde sie umgebaut.',
  'no places': 'OpenStreetMap hat keine Places geliefert.',
  'maps off': 'Der Browser für Google Maps ist nicht eingerichtet (MAPS_URL fehlt).',
  'maps unreachable': 'Der Browser für Google Maps antwortet nicht. Läuft der Container „maps“?',
  'maps blocked': 'Google Maps hält uns für einen Bot.',
  'maps none': 'Google Maps hat keine Places geliefert.',
  // A cinema's feed (convex/cinema.ts).
  'no cinema': 'Das Kino gibt es im Programm von CineStar nicht mehr.',
  'cinema feed changed': 'Das Programm von CineStar hat sich verändert und lässt sich nicht mehr lesen.',
  'no place': 'Für ein Kinoprogramm braucht die Quelle einen Place.',
};

/** "Google Maps hält uns für einen Bot. Suche „Bar“." */
export function problemText(code: string, detail?: string) {
  const [kind, n = ''] = code.split(' ');
  const text =
    TEXTS[code] ??
    (kind === 'http'
      ? `Die Seite antwortet mit Fehler ${n}.`
      : kind === 'ai' || kind === 'gemini' // 'gemini 429': rows from before the move to Claude
        ? n === '429'
          ? 'Die KI ist ausgelastet (429).'
          : /^\d+$/.test(n)
            ? `Die KI antwortet mit Fehler ${n}.`
            : `Die KI konnte die Seite nicht lesen (${n}).` // 'ai refusal', 'ai max_tokens', 'ai unreadable'
        : kind === 'overpass'
          ? `OpenStreetMap antwortet mit Fehler ${n}.`
          : kind === 'maps'
            ? `Der Browser für Google Maps antwortet mit Fehler ${n}.`
            : `Fehler: ${code}`);
  return detail ? `${text} ${detail.replace(/[.\s]*$/, '')}.` : text;
}
