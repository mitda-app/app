import { cronJobs } from 'convex/server';

import { internal } from './_generated/api';

const crons = cronJobs();

// GDPR minimisation (SHARING.md): plans and guest votes go after 90 days.
crons.daily('delete old plans', { hourUTC: 3, minuteUTC: 0 }, internal.plans.cleanup, {});
// Repeating events (MANAGE.md): keep every series materialised 8 weeks ahead.
crons.daily('materialize event series', { hourUTC: 3, minuteUTC: 30 }, internal.series.materializeAll, {});

export default crons;
