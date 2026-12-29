import { cronJobs, getFunctionName, type FunctionReference } from 'convex/server';

import { internal } from './_generated/api';
import type { JobName } from './lib/jobs';

const crons = cronJobs();

type Kind = 'mutation' | 'action';
type Job<K extends Kind, A extends Record<string, unknown>> = FunctionReference<K, 'internal', A> & (Record<never, never> extends A ? unknown : 'takes no arguments');
/** Every job runs through the watch (convex/jobs.ts), which notes its last success; its name and rhythm are in lib/jobs.ts too. */
const watched = <K extends Kind, A extends Record<string, unknown>>(kind: K, name: JobName, fn: Job<K, A>) => [internal.jobs.run, { name, kind, fn: getFunctionName(fn) }] as const;

// Times are UTC.
const daily = <K extends Kind, A extends Record<string, unknown>>(name: JobName, hourUTC: number, minuteUTC: number, kind: K, fn: Job<K, A>) => crons.daily(name, { hourUTC, minuteUTC }, ...watched(kind, name, fn));
const mondays = <K extends Kind, A extends Record<string, unknown>>(name: JobName, hourUTC: number, minuteUTC: number, kind: K, fn: Job<K, A>) => crons.weekly(name, { dayOfWeek: 'monday', hourUTC, minuteUTC }, ...watched(kind, name, fn));
const hourly = <K extends Kind, A extends Record<string, unknown>>(name: JobName, minuteUTC: number, kind: K, fn: Job<K, A>) => crons.hourly(name, { minuteUTC }, ...watched(kind, name, fn));
const every = <K extends Kind, A extends Record<string, unknown>>(name: JobName, minutes: number, kind: K, fn: Job<K, A>) => crons.interval(name, { minutes }, ...watched(kind, name, fn));

// GDPR minimisation (SHARING.md): plans and guest votes go after 90 days.
daily('delete old plans', 3, 0, 'mutation', internal.plans.cleanup);
// Einladungen: a private address two days after the start, the invitation 90 days after (docs/tech/INVITATIONS.md).
daily('delete old invitations', 3, 2, 'mutation', internal.gatherings.cleanup);
// Verlosungen (docs/tech/GIVEAWAYS.md): draws what is due, moves up who is next; who took part goes 30 days after the event.
every('draw giveaways', 1, 'mutation', internal.giveaways.tick);
daily('delete old giveaways', 3, 3, 'mutation', internal.giveaways.cleanup);
// Rate-limit counters once their window is over; audit log and redemptions after 3 years (convex/retention.ts).
daily('retention', 3, 5, 'mutation', internal.retention.cleanup);
// A venue's month is fixed on the 10th of the next one (MANAGE.md "The frozen month").
daily('fix last month', 4, 20, 'mutation', internal.recap.freezeDue);
// Deal claims that ran out without activation (MANAGE.md "Redemption").
daily('delete expired deal claims', 3, 45, 'mutation', internal.redemptions.cleanupClaims);
// Deals past their last date are switched off once that night is over (06:00 or 07:00 in Chemnitz; MANAGE.md "Deals in time").
daily('end deals past their last date', 5, 10, 'mutation', internal.manage.endDeals);
// After 90 days a redemption keeps no user or device (privacy text § 9).
daily('anonymize old redemptions', 3, 40, 'mutation', internal.redemptions.anonymize);
// Open rounds (SOCIAL.md) go a day after their event.
daily('delete old rounds', 3, 15, 'mutation', internal.rounds.cleanup);
// "Gerne wieder?" answers that made no crew go after 14 days; "Ich bin heute unterwegs" after two (convex/crew.ts).
daily('delete old round mates', 3, 25, 'mutation', internal.crew.cleanup);
// Saved "Überrasch mich" evenings (SURPRISE_ME.md) go a day after their last stop.
daily('delete old evenings', 3, 20, 'mutation', internal.evenings.cleanup);
// Routed walking minutes between nearby places for the evening engine (convex/walks.ts); quiet hours, MOTIS is shared.
daily('refresh walking times', 4, 10, 'action', internal.walks.refreshAll);
// Repeating events (MANAGE.md): keep every series materialised 8 weeks ahead.
daily('materialize event series', 3, 30, 'mutation', internal.series.materializeAll);
// Wochenend-Drop (MANAGE.md): publish scheduled drops that are due and send the push once.
every('publish due drops', 10, 'mutation', internal.drop.publishDue);

// Flags (FLAGS.md §8): flips planned for a time, at most a minute late; a failed run leaves them for the next.
every('apply flag schedules', 1, 'mutation', internal.flags.applyDue);

// Weather-aware feed (WEATHER.md): next 72 h from DWD via Bright Sky.
hourly('weather sync', 5, 'action', internal.weather.sync);

// Social proof (HYPE.md): who is "Beliebt" or "Gerade angesagt" this hour.
hourly('hype', 20, 'mutation', internal.hype.recompute);

// The bin (docs/tech/BIN.md): what was deleted 30 days ago goes for good.
daily('empty the bin', 3, 50, 'mutation', internal.bin.purgeDue);
// "Stimmt was nicht?" (LEGAL.md): closed reports go after 6 months.
daily('delete old reports', 3, 45, 'mutation', internal.reports.cleanup);

// Tips to a Place's people (MANAGE.md "Nudges"): 11:00 in winter, noon in summer, when a bar is awake and nothing is on.
daily('tips to places', 10, 0, 'mutation', internal.nudges.tick);

// Changed Partnerbedingungen (LEGAL.md "Changing a text"): tells who has not heard yet, and reminds a week before the gate.
daily('announce changed partner terms', 9, 15, 'mutation', internal.legal.tell);
daily('announce changed terms of use', 9, 45, 'mutation', internal.legal.tellAccounts);

// "Wie war's?" (VISITS.md): hourly, acts per city at 05:00 and 11:00 local time; visits go after 3 years.
hourly('ask how last night was', 0, 'mutation', internal.visits.morning);
daily('delete old visits', 3, 50, 'mutation', internal.visits.cleanup);

// The launch mail to the waitlist (SITE.md "Waitlist"): nothing until an admin released it, then a day's share at a time.
hourly('send launch mails', 25, 'mutation', internal.waitlist.launchDue);

// Fraud/abuse alerts to admins (SECURITY.md, convex/alerts.ts).
hourly('fraud alerts', 10, 'mutation', internal.alerts.check);
daily('delete old security events', 3, 55, 'mutation', internal.alerts.cleanup);

// Admin area (ADMIN.md "Digest"): venues' journey stages hourly; the admins' digest at 08:00 city time.
hourly('admin digest', 2, 'mutation', internal.digest.tick);

// Finder (FINDS.md): read every source for new, changed and vanished events; OpenStreetMap for places once a day.
hourly('read sources', 35, 'mutation', internal.finder.tick);
// The websites of found places that wait for an admin, so their cards say all they would get (FINDS.md "Places").
hourly('read found websites', 40, 'mutation', internal.finder.readFoundSites);
// Found drafts and "Doppelt?" nobody judged yet: the model was off, or the pair came by hand (convex/judge.ts).
hourly('judge what waits', 5, 'action', internal.judge.run);
// Public texts and pictures nobody looked at yet; also clears the verdicts whose thing is gone (convex/moderation.ts). Off until an admin turns it on.
hourly('moderation', 12, 'action', internal.moderation.run);
hourly('worth', 14, 'action', internal.worth.run);
// What was asked in batches (AI.md "Batches"): answers that are there go to their jobs, late ones are asked directly.
every('collect batches', 5, 'mutation', internal.batch.collect);
daily('delete past cinema showings', 3, 35, 'mutation', internal.cinema.cleanup);

// Numbers (NUMBERS.md): yesterday's counts of what people made, before those rows are deleted; installs go after 90 days unseen.
daily('numbers snapshot', 0, 10, 'mutation', internal.pulse.snapshot);

// The Crew widget shows who is out for 30 minutes after the last push: repeat it while anyone is (convex/crew.ts).
every('crew widget', 15, 'action', internal.crew.widgetBeat);

// The ranking learns (RANKING.md "Learning"): weights, hours and exploration from the outcome rows; descriptions as vectors.
daily('fit the ranking', 4, 30, 'action', internal.learn.fit);
daily('embed place descriptions', 4, 40, 'action', internal.embed.sweep);

// The model learns (AI.md "Rules"): the week's corrections become a few rules.
mondays('learn rules from corrections', 4, 50, 'action', internal.ai.learn);
// Lists put together from our data, a few at a time (GUIDES.md "Suggestions"): after the rules, so it follows the new ones.
mondays('suggest lists', 5, 15, 'action', internal.guideIdeas.suggest);

// Was there a backup last night? It is made on another server (BACKUP.md); this only looks for its note.
hourly('nightly backup', 50, 'mutation', internal.jobs.backup);
// Errors of the backend's functions to GlitchTip (ERRORS.md "The backend").
every('send backend errors', 2, 'action', internal.serverErrors.send);
// Tells the admins about a job that stands still (ERRORS.md "Jobs"). Not watched itself: GET /health answers for it.
crons.interval('watch the jobs', { minutes: 5 }, internal.jobs.check, {});

export default crons;
