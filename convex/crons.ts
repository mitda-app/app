import { cronJobs, getFunctionName, type FunctionReference } from 'convex/server';

import { internal } from './_generated/api';
import type { JobName } from './lib/jobs';

const crons = cronJobs();

/** Every job runs through the watch (convex/jobs.ts), which notes its last success; its name and rhythm are in lib/jobs.ts too. */
const watched = <K extends 'mutation' | 'action', A extends Record<string, unknown>>(kind: K, name: JobName, fn: FunctionReference<K, 'internal', A> & (Record<never, never> extends A ? unknown : 'takes no arguments')) => [internal.jobs.run, { name, kind, fn: getFunctionName(fn) }] as const;

// GDPR minimisation (SHARING.md): plans and guest votes go after 90 days.
crons.daily('delete old plans', { hourUTC: 3, minuteUTC: 0 }, ...watched('mutation', 'delete old plans', internal.plans.cleanup));
// Einladungen: a private address two days after the start, the invitation 90 days after (docs/tech/INVITATIONS.md).
crons.daily('delete old invitations', { hourUTC: 3, minuteUTC: 2 }, ...watched('mutation', 'delete old invitations', internal.gatherings.cleanup));
// Verlosungen (docs/tech/GIVEAWAYS.md): draws what is due, moves up who is next; who took part goes 30 days after the event.
crons.interval('draw giveaways', { minutes: 1 }, ...watched('mutation', 'draw giveaways', internal.giveaways.tick));
crons.daily('delete old giveaways', { hourUTC: 3, minuteUTC: 3 }, ...watched('mutation', 'delete old giveaways', internal.giveaways.cleanup));
// Rate-limit windows after a day; audit log and redemptions after 3 years (convex/retention.ts).
crons.daily('retention', { hourUTC: 3, minuteUTC: 5 }, ...watched('mutation', 'retention', internal.retention.cleanup));
// A venue's month is fixed on the 10th of the next one (MANAGE.md "The frozen month").
crons.daily('fix last month', { hourUTC: 4, minuteUTC: 20 }, ...watched('mutation', 'fix last month', internal.recap.freezeDue));
// Deal claims that ran out without activation (MANAGE.md "Redemption").
crons.daily('delete expired deal claims', { hourUTC: 3, minuteUTC: 45 }, ...watched('mutation', 'delete expired deal claims', internal.redemptions.cleanupClaims));
// Deals past their last date are switched off once that night is over (06:00 or 07:00 in Chemnitz; MANAGE.md "Deals in time").
crons.daily('end deals past their last date', { hourUTC: 5, minuteUTC: 10 }, ...watched('mutation', 'end deals past their last date', internal.manage.endDeals));
// After 90 days a redemption keeps no user or device (privacy text § 9).
crons.daily('anonymize old redemptions', { hourUTC: 3, minuteUTC: 40 }, ...watched('mutation', 'anonymize old redemptions', internal.redemptions.anonymize));
// Open rounds (SOCIAL.md) go a day after their event.
crons.daily('delete old rounds', { hourUTC: 3, minuteUTC: 15 }, ...watched('mutation', 'delete old rounds', internal.rounds.cleanup));
// "Gerne wieder?" answers that made no crew go after 14 days; "Ich bin heute unterwegs" after two (convex/crew.ts).
crons.daily('delete old round mates', { hourUTC: 3, minuteUTC: 25 }, ...watched('mutation', 'delete old round mates', internal.crew.cleanup));
// Saved "Überrasch mich" evenings (SURPRISE_ME.md) go a day after their last stop.
crons.daily('delete old evenings', { hourUTC: 3, minuteUTC: 20 }, ...watched('mutation', 'delete old evenings', internal.evenings.cleanup));
// Routed walking minutes between nearby places for the evening engine (convex/walks.ts); quiet hours, MOTIS is shared.
crons.daily('refresh walking times', { hourUTC: 4, minuteUTC: 10 }, ...watched('action', 'refresh walking times', internal.walks.refreshAll));
// Repeating events (MANAGE.md): keep every series materialised 8 weeks ahead.
crons.daily('materialize event series', { hourUTC: 3, minuteUTC: 30 }, ...watched('mutation', 'materialize event series', internal.series.materializeAll));
// Wochenend-Drop (MANAGE.md): publish scheduled drops that are due and send the push once.
crons.interval('publish due drops', { minutes: 10 }, ...watched('mutation', 'publish due drops', internal.drop.publishDue));

// Flags (FLAGS.md §8): flips planned for a time, at most a minute late; a failed run leaves them for the next.
crons.interval('apply flag schedules', { minutes: 1 }, ...watched('mutation', 'apply flag schedules', internal.flags.applyDue));

// Weather-aware feed (WEATHER.md): next 72 h from DWD via Bright Sky.
crons.hourly('weather sync', { minuteUTC: 5 }, ...watched('action', 'weather sync', internal.weather.sync));

// Social proof (HYPE.md): who is "Beliebt" or "Gerade angesagt" this hour.
crons.hourly('hype', { minuteUTC: 20 }, ...watched('mutation', 'hype', internal.hype.recompute));

// "Stimmt was nicht?" (LEGAL.md): closed reports go after 6 months.
// The bin (docs/tech/BIN.md): what was deleted 30 days ago goes for good.
crons.daily('empty the bin', { hourUTC: 3, minuteUTC: 50 }, ...watched('mutation', 'empty the bin', internal.bin.purgeDue));
crons.daily('delete old reports', { hourUTC: 3, minuteUTC: 45 }, ...watched('mutation', 'delete old reports', internal.reports.cleanup));

// Changed Partnerbedingungen (LEGAL.md "Changing a text"): tells who has not heard yet, and reminds a week before the gate.
crons.daily('announce changed partner terms', { hourUTC: 9, minuteUTC: 15 }, ...watched('mutation', 'announce changed partner terms', internal.legal.tell));
crons.daily('announce changed terms of use', { hourUTC: 9, minuteUTC: 45 }, ...watched('mutation', 'announce changed terms of use', internal.legal.tellAccounts));

// "Wie war's?" (VISITS.md): hourly, acts per city at 05:00 and 11:00 local time; visits go after 3 years.
crons.hourly('ask how last night was', { minuteUTC: 0 }, ...watched('mutation', 'ask how last night was', internal.visits.morning));
crons.daily('delete old visits', { hourUTC: 3, minuteUTC: 50 }, ...watched('mutation', 'delete old visits', internal.visits.cleanup));

// The launch mail to the waitlist (SITE.md "Waitlist"): nothing until an admin released it, then a day's share at a time.
crons.hourly('send launch mails', { minuteUTC: 25 }, ...watched('mutation', 'send launch mails', internal.waitlist.launchDue));

// Fraud/abuse alerts to admins (SECURITY.md, convex/alerts.ts).
crons.hourly('fraud alerts', { minuteUTC: 10 }, ...watched('mutation', 'fraud alerts', internal.alerts.check));
crons.daily('delete old security events', { hourUTC: 3, minuteUTC: 55 }, ...watched('mutation', 'delete old security events', internal.alerts.cleanup));

// Admin area (ADMIN.md "Digest"): venues' journey stages hourly; the admins' digest at 08:00 city time.
crons.hourly('admin digest', { minuteUTC: 2 }, ...watched('mutation', 'admin digest', internal.digest.tick));

// Finder (FINDS.md): read every source for new, changed and vanished events; OpenStreetMap for places once a day.
crons.hourly('read sources', { minuteUTC: 35 }, ...watched('mutation', 'read sources', internal.finder.tick));
// Found drafts and "Doppelt?" nobody judged yet: the model was off, or the pair came by hand (convex/judge.ts).
crons.hourly('judge what waits', { minuteUTC: 5 }, ...watched('action', 'judge what waits', internal.judge.run));
// Public texts and pictures nobody looked at yet; also clears the verdicts whose thing is gone (convex/moderation.ts). Off until an admin turns it on.
crons.hourly('moderation', { minuteUTC: 12 }, ...watched('action', 'moderation', internal.moderation.run));
crons.hourly('worth', { minuteUTC: 14 }, ...watched('action', 'worth', internal.worth.run));
// What was asked in batches (AI.md "Batches"): answers that are there go to their jobs, late ones are asked directly.
crons.interval('collect batches', { minutes: 5 }, ...watched('mutation', 'collect batches', internal.batch.collect));
crons.daily('delete past cinema showings', { hourUTC: 3, minuteUTC: 35 }, ...watched('mutation', 'delete past cinema showings', internal.cinema.cleanup));

// Numbers (NUMBERS.md): yesterday's counts of what people made, before those rows are deleted; installs go after 90 days unseen.
crons.daily('numbers snapshot', { hourUTC: 0, minuteUTC: 10 }, ...watched('mutation', 'numbers snapshot', internal.pulse.snapshot));

// The Crew widget shows who is out for 30 minutes after the last push: repeat it while anyone is (convex/crew.ts).
crons.interval('crew widget', { minutes: 15 }, ...watched('action', 'crew widget', internal.crew.widgetBeat));

// The ranking learns (RANKING.md "Learning"): weights, hours and exploration from the outcome rows; descriptions as vectors.
crons.daily('fit the ranking', { hourUTC: 4, minuteUTC: 30 }, ...watched('action', 'fit the ranking', internal.learn.fit));
crons.daily('embed place descriptions', { hourUTC: 4, minuteUTC: 40 }, ...watched('action', 'embed place descriptions', internal.embed.sweep));

// The model learns (AI.md "Rules"): the week's corrections become a few rules.
crons.weekly('learn rules from corrections', { dayOfWeek: 'monday', hourUTC: 4, minuteUTC: 50 }, ...watched('action', 'learn rules from corrections', internal.ai.learn));
// Lists put together from our data, a few at a time (GUIDES.md "Suggestions"): after the rules, so it follows the new ones.
crons.weekly('suggest lists', { dayOfWeek: 'monday', hourUTC: 5, minuteUTC: 15 }, ...watched('action', 'suggest lists', internal.guideIdeas.suggest));

// Was there a backup last night? It is made on another server (BACKUP.md); this only looks for its note.
crons.hourly('nightly backup', { minuteUTC: 50 }, ...watched('mutation', 'nightly backup', internal.jobs.backup));
// Errors of the backend's functions to GlitchTip (ERRORS.md "The backend").
crons.interval('send backend errors', { minutes: 2 }, ...watched('action', 'send backend errors', internal.serverErrors.send));
// Tells the admins about a job that stands still (ERRORS.md "Jobs"). Not watched itself: GET /health answers for it.
crons.interval('watch the jobs', { minutes: 5 }, internal.jobs.check, {});

export default crons;
