// Fraud and abuse rules for the hourly admin alert (convex/alerts.ts, docs/tech/SECURITY.md). Pure: node --test loads it.
import { ACTIVATIONS_PER_HOUR, CLAIMS_PER_HOUR } from './redeem.ts';
import { HOUR, MIN } from './time.ts';

/** A place's activations in the last hour count as a spike above max(SPIKE_MIN, SPIKE_FACTOR × its usual). */
export const SPIKE_MIN = 8;
export const SPIKE_FACTOR = 3;
/** "Its usual": the same weekday-hour in each of the last SPIKE_WEEKS weeks. */
export const SPIKE_WEEKS = 4;
/** One account activating at HOP_PLACES different places within HOP_MS can't be one person on one night out. */
export const HOP_PLACES = 3;
export const HOP_MS = 30 * MIN;
/** A device key used by DEVICE_USERS distinct accounts seen within DEVICE_MS. */
export const DEVICE_USERS = 3;
export const DEVICE_MS = 30 * 24 * HOUR;
/** Location: any mocked fix, or SUSPECT_PER_USER suspect fixes by one user within LOCATION_MS. */
export const SUSPECT_PER_USER = 2;
export const LOCATION_MS = 24 * HOUR;
/** Venue-level: VENUE_BAD suspect/weak fixes at one place within VENUE_MS ("tonight"). */
export const VENUE_BAD = 3;
export const VENUE_MS = 12 * HOUR;
/** attest.failed: ATTEST_PER_KEY by one device/account, or ATTEST_TOTAL overall, within ATTEST_MS. */
export const ATTEST_PER_KEY = 3;
export const ATTEST_TOTAL = 10;
export const ATTEST_MS = HOUR;
/** Deal rate limits (convex/redemptions.ts): key prefix → limit per hour. */
export const LIMITS: Record<string, number> = { 'redeem:': CLAIMS_PER_HOUR, 'activate:': ACTIVATIONS_PER_HOUR };
/** One push per alert key per DEDUPE_MS. */
export const DEDUPE_MS = 6 * HOUR;

export type Alert = { key: string; title: string; body: string; url: string };
export type Activation = { userId: string; placeId: string; at: number };
export type SecurityEvent = { _id: string; kind: string; userId?: string; deviceKey?: string; placeId?: string; at: number };

const placeUrl = (placeId: string) => `/manage/admin/place/${placeId}`;
const USERS_URL = '/manage/admin/users';

/** A spike, or null. `past` = activation counts of the same hour in earlier weeks (missing weeks count as 0). */
export function spike(placeId: string, placeName: string, lastHour: number, past: number[]): Alert | null {
  const usual = past.reduce((a, b) => a + b, 0) / Math.max(past.length, 1);
  if (lastHour <= Math.max(SPIKE_MIN, SPIKE_FACTOR * usual)) return null;
  return { key: `spike:${placeId}`, title: `Auffällig: ${lastHour} Einlösungen in 1 Std.`, body: `${placeName} · sonst etwa ${Math.round(usual)}`, url: placeUrl(placeId) };
}

/** Accounts that activated at HOP_PLACES distinct places within any HOP_MS window. */
export function hoppers(rows: Activation[]): Alert[] {
  const byUser = new Map<string, Activation[]>();
  for (const r of rows) (byUser.get(r.userId) ?? byUser.set(r.userId, []).get(r.userId)!).push(r);
  const out: Alert[] = [];
  for (const [userId, list] of byUser) {
    list.sort((a, b) => a.at - b.at);
    const hit = list.some((r, i) => new Set(list.slice(i).filter((x) => x.at - r.at <= HOP_MS).map((x) => x.placeId)).size >= HOP_PLACES);
    if (hit) out.push({ key: `hop:${userId}`, title: `Auffällig: 1 Konto, ${HOP_PLACES}+ Places in ${HOP_MS / MIN} Min.`, body: 'Deal-Aktivierungen an mehreren Places fast gleichzeitig.', url: USERS_URL });
  }
  return out;
}

/** A device key shared by too many accounts. `users` = distinct accounts seen within DEVICE_MS. */
export function sharedDevice(deviceKey: string, users: number): Alert | null {
  if (users < DEVICE_USERS) return null;
  return { key: `device:${deviceKey}`, title: `Auffällig: ${users} Konten auf einem Gerät`, body: 'In den letzten 30 Tagen. Mehrfachkonten?', url: USERS_URL };
}

const count = <T>(items: T[], keyOf: (t: T) => string | undefined) => {
  const m = new Map<string, number>();
  for (const t of items) {
    const k = keyOf(t);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
};

/**
 * Alerts from securityEvents. `events` must cover at least the last LOCATION_MS; `names` = place id → name.
 * Each window is applied here, so a longer list is fine.
 */
export function eventAlerts(events: SecurityEvent[], now: number, names: Record<string, string>): Alert[] {
  const within = (ms: number, ...kinds: string[]) => events.filter((e) => kinds.includes(e.kind) && now - e.at <= ms);
  const out: Alert[] = [];
  for (const userId of count(within(LOCATION_MS, 'location.mocked'), (e) => e.userId).keys())
    out.push({ key: `mocked:${userId}`, title: 'Auffällig: Fake-GPS erkannt', body: 'Ein Konto hat einen simulierten Standort gesendet.', url: USERS_URL });
  for (const [userId, n] of count(within(LOCATION_MS, 'location.suspect'), (e) => e.userId))
    if (n >= SUSPECT_PER_USER) out.push({ key: `suspect:${userId}`, title: `Auffällig: ${n} verdächtige Standorte`, body: 'Ein Konto in den letzten 24 Std.', url: USERS_URL });
  for (const [placeId, n] of count(within(VENUE_MS, 'location.suspect', 'location.weak'), (e) => e.placeId))
    if (n >= VENUE_BAD) out.push({ key: `venue:${placeId}`, title: `Auffällig: ${n} unsichere Standorte`, body: `${names[placeId] ?? 'Ein Place'} · heute Nacht`, url: placeUrl(placeId) });
  const attest = within(ATTEST_MS, 'attest.failed');
  for (const [k, n] of count(attest, (e) => e.deviceKey ?? e.userId))
    if (n >= ATTEST_PER_KEY) out.push({ key: `attest:${k}`, title: `Auffällig: ${n}× Geräteprüfung fehlgeschlagen`, body: 'Ein Gerät in der letzten Stunde.', url: USERS_URL });
  if (attest.length >= ATTEST_TOTAL)
    out.push({ key: 'attest:all', title: `Auffällig: ${attest.length}× Geräteprüfung fehlgeschlagen`, body: 'In der letzten Stunde, alle Geräte. Angriff oder Konfiguration?', url: USERS_URL });
  for (const e of within(LOCATION_MS, 'ban.evaded'))
    out.push({ key: `evaded:${e._id}`, title: 'Auffällig: Sperre umgangen', body: 'Ein gesperrtes Gerät oder Konto ist wieder da.', url: USERS_URL });
  return out;
}

/** rateLimits rows of the deal prefixes that sit at their limit in a window that is still open. */
export function atLimit(rows: { key: string; count: number; windowStart: number }[], now: number): Alert[] {
  return rows.flatMap((r) => {
    const prefix = Object.keys(LIMITS).find((p) => r.key.startsWith(p));
    if (!prefix || r.count < LIMITS[prefix] || now - r.windowStart >= HOUR) return [];
    const what = prefix === 'redeem:' ? 'Deals geholt' : 'Deals aktiviert';
    return [{ key: `limit:${r.key}`, title: `Auffällig: Konto am Limit (${what})`, body: `${r.count} in 1 Std. Skript oder Weiterverkauf?`, url: USERS_URL }];
  });
}

/** The day's mails (`mailOut:<date>`, lib/send.ts) past the share that keeps sign-in codes going: a script on a public form, or a real rush. */
export function mailBudget(sent: number, share: number, day: number): Alert[] {
  if (sent < share) return [];
  return [{ key: 'mail:day', title: `Auffällig: ${sent} von ${day} Mails heute raus und rein`, body: 'Ab jetzt gehen nur noch Anmeldecodes und Antworten raus. Skript auf einem Formular?', url: '/manage/admin/mails' }];
}

/** Mails of the last hour that did not arrive and need a look (convex/mails.ts `open`). */
export function mailTrouble(count: number): Alert[] {
  if (count === 0) return [];
  return [{ key: 'mail:trouble', title: count === 1 ? 'Auffällig: 1 Mail kam nicht an' : `Auffällig: ${count} Mails kamen nicht an`, body: 'Unter Mails steht, an wen und woran es liegt.', url: '/manage/admin/mails' }];
}

/** One push for a whole run: the alert itself, or a count with the first few titles. */
export function bundle(alerts: Alert[]): { title: string; body: string; url: string } | null {
  if (alerts.length === 0) return null;
  if (alerts.length === 1) return alerts[0];
  const body = alerts.map((a) => a.title.replace(/^Auffällig: /, '')).join(' · ');
  return { title: `Auffällig: ${alerts.length} Hinweise`, body: body.length > 160 ? body.slice(0, 159) + '…' : body, url: '/manage/admin' };
}
