import { cronJobs } from 'convex/server';

import { internal } from './_generated/api';

const crons = cronJobs();

// GDPR minimisation (SHARING.md): plans and guest votes go after 90 days.
crons.daily('delete old plans', { hourUTC: 3, minuteUTC: 0 }, internal.plans.cleanup, {});
// Einladungen: a private address two days after the start, the invitation 90 days after (docs/tech/INVITATIONS.md).
crons.daily('delete old invitations', { hourUTC: 3, minuteUTC: 2 }, internal.gatherings.cleanup, {});
// Rate-limit windows after a day; audit log and redemptions after 3 years (convex/retention.ts).
crons.daily('retention', { hourUTC: 3, minuteUTC: 5 }, internal.retention.cleanup, {});
// Deal claims that ran out without activation (MANAGE.md "Redemption").
crons.daily('delete expired deal claims', { hourUTC: 3, minuteUTC: 45 }, internal.redemptions.cleanupClaims, {});
// Deals past their last date are switched off once that night is over (06:00 or 07:00 in Chemnitz; MANAGE.md "Deals in time").
crons.daily('end deals past their last date', { hourUTC: 5, minuteUTC: 10 }, internal.manage.endDeals, {});
// After 90 days a redemption keeps no user or device (privacy text § 9).
crons.daily('anonymize old redemptions', { hourUTC: 3, minuteUTC: 40 }, internal.redemptions.anonymize, {});
// Open rounds (SOCIAL.md) go a day after their event.
crons.daily('delete old rounds', { hourUTC: 3, minuteUTC: 15 }, internal.rounds.cleanup, {});
// "Gerne wieder?" answers that made no crew go after 14 days; "Ich bin heute unterwegs" after two (convex/crew.ts).
crons.daily('delete old round mates', { hourUTC: 3, minuteUTC: 25 }, internal.crew.cleanup, {});
// Saved "Überrasch mich" evenings (SURPRISE_ME.md) go a day after their last stop.
crons.daily('delete old evenings', { hourUTC: 3, minuteUTC: 20 }, internal.evenings.cleanup, {});
// Routed walking minutes between nearby places for the evening engine (convex/walks.ts); quiet hours, MOTIS is shared.
crons.daily('refresh walking times', { hourUTC: 4, minuteUTC: 10 }, internal.walks.refreshAll, {});
// Repeating events (MANAGE.md): keep every series materialised 8 weeks ahead.
crons.daily('materialize event series', { hourUTC: 3, minuteUTC: 30 }, internal.series.materializeAll, {});
// Wochenend-Drop (MANAGE.md): publish scheduled drops that are due and send the push once.
crons.interval('publish due drops', { minutes: 10 }, internal.drop.publishDue, {});

// Flags (FLAGS.md §8): flips planned for a time, at most a minute late; a failed run leaves them for the next.
crons.interval('apply flag schedules', { minutes: 1 }, internal.flags.applyDue, {});

// Weather-aware feed (WEATHER.md): next 72 h from DWD via Bright Sky.
crons.hourly('weather sync', { minuteUTC: 5 }, internal.weather.sync, {});

// Social proof (HYPE.md): who is "Beliebt" or "Gerade angesagt" this hour.
crons.hourly('hype', { minuteUTC: 20 }, internal.hype.recompute, {});

// "Stimmt was nicht?" (LEGAL.md): closed reports go after 6 months.
crons.daily('delete old reports', { hourUTC: 3, minuteUTC: 45 }, internal.reports.cleanup, {});

// Changed Partnerbedingungen (LEGAL.md "Changing a text"): tells who has not heard yet, and reminds a week before the gate.
crons.daily('announce changed partner terms', { hourUTC: 9, minuteUTC: 15 }, internal.legal.tell, {});
crons.daily('announce changed terms of use', { hourUTC: 9, minuteUTC: 45 }, internal.legal.tellAccounts, {});

// "Wie war's?" (VISITS.md): hourly, acts per city at 05:00 and 11:00 local time; visits go after 3 years.
crons.hourly('ask how last night was', { minuteUTC: 0 }, internal.visits.morning, {});
crons.daily('delete old visits', { hourUTC: 3, minuteUTC: 50 }, internal.visits.cleanup, {});

// Fraud/abuse alerts to admins (SECURITY.md, convex/alerts.ts).
crons.hourly('fraud alerts', { minuteUTC: 10 }, internal.alerts.check, {});
crons.daily('delete old security events', { hourUTC: 3, minuteUTC: 55 }, internal.alerts.cleanup, {});

// Admin area (ADMIN.md "Digest"): venues' journey stages hourly; the admins' digest at 08:00 city time.
crons.hourly('admin digest', { minuteUTC: 2 }, internal.digest.tick, {});

// Finder (FINDS.md): read every source for new, changed and vanished events; OpenStreetMap for places once a day.
crons.hourly('read sources', { minuteUTC: 35 }, internal.finder.tick, {});
// Found drafts and "Doppelt?" nobody judged yet: the model was off, or the pair came by hand (convex/judge.ts).
crons.hourly('judge what waits', { minuteUTC: 5 }, internal.judge.run, {});
// Public texts and pictures nobody looked at yet; also clears the verdicts whose thing is gone (convex/moderation.ts). Off until an admin turns it on.
crons.hourly('moderation', { minuteUTC: 12 }, internal.moderation.run, {});
// What was asked in batches (AI.md "Batches"): answers that are there go to their jobs, late ones are asked directly.
crons.interval('collect batches', { minutes: 5 }, internal.batch.collect, {});
crons.daily('delete past cinema showings', { hourUTC: 3, minuteUTC: 35 }, internal.cinema.cleanup, {});

// Numbers (NUMBERS.md): yesterday's counts of what people made, before those rows are deleted; installs go after 90 days unseen.
crons.daily('numbers snapshot', { hourUTC: 0, minuteUTC: 10 }, internal.pulse.snapshot, {});

// The Crew widget shows who is out for 30 minutes after the last push: repeat it while anyone is (convex/crew.ts).
crons.interval('crew widget', { minutes: 15 }, internal.crew.widgetBeat, {});

// The ranking learns (RANKING.md "Learning"): weights, hours and exploration from the outcome rows; descriptions as vectors.
crons.daily('fit the ranking', { hourUTC: 4, minuteUTC: 30 }, internal.learn.fit, {});
crons.daily('embed place descriptions', { hourUTC: 4, minuteUTC: 40 }, internal.embed.sweep, {});

// The model learns (AI.md "Rules"): the week's corrections become a few rules.
crons.weekly('learn rules from corrections', { dayOfWeek: 'monday', hourUTC: 4, minuteUTC: 50 }, internal.ai.learn, {});
// Lists put together from our data, a few at a time (GUIDES.md "Suggestions"): after the rules, so it follows the new ones.
crons.weekly('suggest lists', { dayOfWeek: 'monday', hourUTC: 5, minuteUTC: 15 }, internal.guideIdeas.suggest, {});

export default crons;
