import { cronJobs } from 'convex/server';

import { internal } from './_generated/api';

const crons = cronJobs();

// GDPR minimisation (SHARING.md): plans and guest votes go after 90 days; audit log and redemptions after 3 years.
crons.daily('delete old plans', { hourUTC: 3, minuteUTC: 0 }, internal.plans.cleanup, {});
// Open rounds (SOCIAL.md) go a day after their event.
crons.daily('delete old rounds', { hourUTC: 3, minuteUTC: 15 }, internal.rounds.cleanup, {});
// Repeating events (MANAGE.md): keep every series materialised 8 weeks ahead.
crons.daily('materialize event series', { hourUTC: 3, minuteUTC: 30 }, internal.series.materializeAll, {});
// Wochenend-Drop (MANAGE.md): publish scheduled drops that are due and send the push once.
crons.interval('publish due drops', { minutes: 10 }, internal.drop.publishDue, {});

// Weather-aware feed (WEATHER.md): next 72 h from DWD via Bright Sky.
crons.hourly('weather sync', { minuteUTC: 5 }, internal.weather.sync, {});

// Social proof (HYPE.md): who is "Beliebt" or "Gerade angesagt" this hour.
crons.hourly('hype', { minuteUTC: 20 }, internal.hype.recompute, {});

export default crons;
