import { cronJobs, makeFunctionReference } from 'convex/server';

import { internal } from './_generated/api';

const crons = cronJobs();

// GDPR minimisation (SHARING.md): plans and guest votes go after 90 days; audit log and redemptions after 3 years.
crons.daily('delete old plans', { hourUTC: 3, minuteUTC: 0 }, internal.plans.cleanup, {});
// Open rounds (SOCIAL.md) go a day after their event.
// Deal claims that ran out without activation (MANAGE.md "Redemption").
crons.daily('delete expired deal claims', { hourUTC: 3, minuteUTC: 45 }, internal.redemptions.cleanupClaims, {});
// After 90 days a redemption keeps no user or device (privacy text § 9).
crons.daily('anonymize old redemptions', { hourUTC: 3, minuteUTC: 40 }, internal.redemptions.anonymize, {});
crons.daily('delete old rounds', { hourUTC: 3, minuteUTC: 15 }, internal.rounds.cleanup, {});
// Saved "Überrasch mich" evenings (SURPRISE_ME.md) go a day after their last stop.
crons.daily('delete old evenings', { hourUTC: 3, minuteUTC: 20 }, internal.evenings.cleanup, {});
// Routed walking minutes between nearby places for the evening engine (convex/walks.ts); quiet hours, MOTIS is shared.
crons.daily('refresh walking times', { hourUTC: 4, minuteUTC: 10 }, internal.walks.refreshAll, {});
// Repeating events (MANAGE.md): keep every series materialised 8 weeks ahead.
crons.daily('materialize event series', { hourUTC: 3, minuteUTC: 30 }, internal.series.materializeAll, {});
// Wochenend-Drop (MANAGE.md): publish scheduled drops that are due and send the push once.
crons.interval('publish due drops', { minutes: 10 }, internal.drop.publishDue, {});

// Weather-aware feed (WEATHER.md): next 72 h from DWD via Bright Sky.
crons.hourly('weather sync', { minuteUTC: 5 }, internal.weather.sync, {});

// Social proof (HYPE.md): who is "Beliebt" or "Gerade angesagt" this hour.
crons.hourly('hype', { minuteUTC: 20 }, internal.hype.recompute, {});

// "Stimmt was nicht?" (LEGAL.md): closed reports go after 6 months.
crons.daily('delete old reports', { hourUTC: 3, minuteUTC: 45 }, internal.reports.cleanup, {});

// "Wie war's?" (VISITS.md): hourly, acts per city at 05:00 and 11:00 local time; visits go after 3 years.
crons.hourly('ask how last night was', { minuteUTC: 0 }, internal.visits.morning, {});
crons.daily('delete old visits', { hourUTC: 3, minuteUTC: 50 }, internal.visits.cleanup, {});

// Fraud/abuse alerts to admins (SECURITY.md, convex/alerts.ts); by name until the next codegen lists alerts.ts.
crons.hourly('fraud alerts', { minuteUTC: 10 }, makeFunctionReference<'mutation'>('alerts:check'), {});
crons.daily('delete old security events', { hourUTC: 3, minuteUTC: 55 }, makeFunctionReference<'mutation'>('alerts:cleanup'), {});

export default crons;
