// The background jobs of convex/crons.ts as the watch knows them (convex/jobs.ts, docs/tech/ERRORS.md "Jobs"): how
// often each has to succeed and what admins read when it does not. Pure; jobs.test.ts holds the list against crons.ts.
import { DAY, HOUR, MIN } from './time.ts';

/** Name (as in crons.ts) → how often it runs, and what stands still without it, in the admins' words. */
export const JOBS = {
  'delete old plans': { every: DAY, label: 'Alte Abstimmungen löschen' },
  'delete old invitations': { every: DAY, label: 'Alte Einladungen löschen' },
  'draw giveaways': { every: MIN, label: 'Verlosungen ziehen' },
  'delete old giveaways': { every: DAY, label: 'Alte Verlosungen löschen' },
  retention: { every: DAY, label: 'Löschfristen einhalten' },
  'fix last month': { every: DAY, label: 'Monate der Places festschreiben' },
  'delete expired deal claims': { every: DAY, label: 'Abgelaufene Deal-Codes löschen' },
  'end deals past their last date': { every: DAY, label: 'Abgelaufene Deals beenden' },
  'anonymize old redemptions': { every: DAY, label: 'Einlösungen anonymisieren' },
  'delete old rounds': { every: DAY, label: 'Alte Runden löschen' },
  'delete old round mates': { every: DAY, label: 'Alte Crew-Antworten löschen' },
  'delete old evenings': { every: DAY, label: 'Alte Abende löschen' },
  'refresh walking times': { every: DAY, label: 'Fußwege berechnen' },
  'materialize event series': { every: DAY, label: 'Termine der Serien anlegen' },
  'publish due drops': { every: 10 * MIN, label: 'Wochenend-Drop veröffentlichen' },
  'apply flag schedules': { every: MIN, label: 'Geplante Schalter umlegen' },
  'weather sync': { every: HOUR, label: 'Wetter holen' },
  hype: { every: HOUR, label: '„Beliebt“ berechnen' },
  'delete old reports': { every: DAY, label: 'Alte Meldungen löschen' },
  'empty the bin': { every: DAY, label: 'Papierkorb leeren' },
  'tips to places': { every: DAY, label: 'Tipps an Places schicken' },
  'announce changed partner terms': { every: DAY, label: 'Neue Partnerbedingungen ankündigen' },
  'announce changed terms of use': { every: DAY, label: 'Neue Nutzungsbedingungen ankündigen' },
  'ask how last night was': { every: HOUR, label: '„Wie war’s?“ fragen' },
  'delete old visits': { every: DAY, label: 'Alte Besuche löschen' },
  'send launch mails': { every: HOUR, label: 'Launch-Mail an die Warteliste' },
  'fraud alerts': { every: HOUR, label: 'Missbrauch erkennen' },
  'delete old security events': { every: DAY, label: 'Alte Sicherheitsmeldungen löschen' },
  'admin digest': { every: HOUR, label: 'Tagesüberblick für uns' },
  'read sources': { every: HOUR, label: 'Quellen lesen' },
  'read found websites': { every: HOUR, label: 'Websites neuer Places lesen' },
  'judge what waits': { every: HOUR, label: 'Funde einschätzen' },
  moderation: { every: HOUR, label: 'Texte und Bilder prüfen' },
  worth: { every: HOUR, label: 'Einsendungen einschätzen' },
  'collect batches': { every: 5 * MIN, label: 'KI-Antworten abholen' },
  'delete past cinema showings': { every: DAY, label: 'Alte Kinozeiten löschen' },
  'numbers snapshot': { every: DAY, label: 'Zahlen des Tages sichern' },
  'crew widget': { every: 15 * MIN, label: 'Crew-Widget auffrischen' },
  'fit the ranking': { every: DAY, label: '„Für dich“ lernen lassen' },
  'embed place descriptions': { every: DAY, label: 'Ähnliche Places finden' },
  'learn rules from corrections': { every: 7 * DAY, label: 'Aus Korrekturen lernen' },
  'suggest lists': { every: 7 * DAY, label: 'Listen vorschlagen' },
  'nightly backup': { every: HOUR, label: 'Nächtliche Sicherung' },
  'send backend errors': { every: 2 * MIN, label: 'Serverfehler melden' },
} as const satisfies Record<string, { every: number; label: string }>;
export type JobName = keyof typeof JOBS;
export const JOB_NAMES = Object.keys(JOBS) as JobName[];
export const isJob = (name: string): name is JobName => Object.hasOwn(JOBS, name);

/** What is stored per job. `okAt`: its last success (or when the watch first saw it). `error`: of its last run, if that failed. */
export type JobRun = { okAt: number; error?: string };

/** How long after its turn a job may still come: as long again as its rhythm, 10 minutes at least, two hours at most. */
const grace = (every: number) => Math.min(Math.max(every, 10 * MIN), 2 * HOUR);
export const isLate = (name: JobName, run: JobRun, now: number) => now - run.okAt > JOBS[name].every + grace(JOBS[name].every);
/** Worth telling: overdue, or a daily one that failed (its next try is a day away). A frequent one gets its next turn first. */
export const isBroken = (name: JobName, run: JobRun, now: number) => isLate(name, run, now) || (!!run.error && JOBS[name].every >= DAY);

/** The push about jobs that broke, or run again; null for none. */
export function jobsPush(names: readonly JobName[], broken: boolean) {
  if (!names.length) return null;
  const first = JOBS[names[0]].label;
  if (names.length === 1) return { title: broken ? 'Ein Ablauf hängt' : 'Läuft wieder', body: first };
  return { title: broken ? `${names.length} Abläufe hängen` : `${names.length} Abläufe laufen wieder`, body: `${first} und ${names.length - 1} weitere` };
}
