import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

// See docs/tech/DATA_MODEL.md. Times are epoch ms (UTC); render in the city's timezone.
const setting = v.union(v.literal('indoor'), v.literal('outdoor'), v.literal('mixed'));
// Editorial quality (docs/tech/RANKING.md). Unset = 'normal' on places, "like its place" on events. Admins only.
export const tier = v.optional(v.union(v.literal('highlight'), v.literal('normal'), v.literal('listed')));
// Venue dashboard (docs/tech/MANAGE.md). 'pending' = waits for admin review, 'rejected' = admin said no.
const review = v.optional(v.union(v.literal('pending'), v.literal('rejected')));
// Optional picture of a place or event (docs/tech/DATA_MODEL.md#images). imageId (upload) wins over imageUrl (pasted link).
// imageHidden = show no picture at all, not even the place's or the brand fallback.
// Clients only ever get storage URLs: links and stock photos are copied into storage by convex/mirror.ts (privacy).
export const imageFields = {
  imageUrl: v.optional(v.string()),
  imageCopyId: v.optional(v.id('_storage')), // our copy of imageUrl; cleared when the link changes
  imageId: v.optional(v.id('_storage')),
  imageHidden: v.optional(v.boolean()),
  // Free Wikimedia Commons photo found once at creation by convex/stock.ts when there is no own picture; shown with its credit.
  // storageId = our copy of `url` (may be shared by several entries, so never deleted with one of them).
  stockImage: v.optional(
    v.object({
      url: v.string(),
      storageId: v.optional(v.id('_storage')),
      title: v.string(),
      creator: v.string(),
      license: v.string(),
      licenseUrl: v.string(),
      pageUrl: v.string(),
    }),
  ),
};
// Social proof (docs/tech/HYPE.md). `hype` is written by the hourly job (convex/hype.ts), `hypeOverride` by admins only.
export const hypeOverride = v.union(v.literal('never'), v.literal('beliebt'), v.literal('angesagt'), v.literal('geheimtipp'));
const hypeFields = {
  hype: v.optional(v.union(v.literal('beliebt'), v.literal('angesagt'))),
  hypeOverride: v.optional(hypeOverride),
};
export const role = v.union(v.literal('owner'), v.literal('manager'), v.literal('staff'));

export default defineSchema({
  cities: defineTable({
    name: v.string(),
    slug: v.string(),
    timezone: v.string(),
    lat: v.number(),
    lng: v.number(),
  }).index('by_slug', ['slug']),

  places: defineTable({
    cityId: v.id('cities'),
    name: v.string(),
    lat: v.number(),
    lng: v.number(),
    address: v.string(),
    categories: v.array(v.string()),
    setting,
    priceLevel: v.number(), // 1–3
    tags: v.array(v.string()), // e.g. alcohol_free_friendly, student, free
    verifiedAt: v.number(),
    status: v.union(v.literal('published'), v.literal('hidden')),
    tier,
    ...hypeFields,
    ...imageFields,
    organizerId: v.optional(v.id('organizers')), // unset = curated by admins, claimable
    // Name/address edits by venues always wait for an admin (impersonation guard).
    pendingChange: v.optional(v.object({ name: v.string(), address: v.string() })),
    reviewNote: v.optional(v.string()), // why the last name/address change was rejected
  })
    .index('by_city', ['cityId'])
    .index('by_organizer', ['organizerId']),

  events: defineTable({
    cityId: v.id('cities'),
    placeId: v.optional(v.id('places')),
    title: v.string(),
    startsAt: v.number(),
    endsAt: v.optional(v.number()),
    categories: v.array(v.string()),
    setting,
    priceMin: v.optional(v.number()), // euro cents
    priceMax: v.optional(v.number()),
    isFree: v.boolean(),
    ageMin: v.optional(v.number()),
    ageMax: v.optional(v.number()),
    tier,
    ...hypeFields,
    fitAgeMin: v.optional(v.number()), // soft: the ages it suits best, ranking only (docs/tech/RANKING.md)
    fitAgeMax: v.optional(v.number()),
    ticketUrl: v.optional(v.string()),
    source: v.string(), // 'sample' | 'manual' | 'organizer' | feed name
    sourceUrl: v.optional(v.string()),
    verifiedAt: v.number(),
    status: v.union(
      v.literal('draft'),
      v.literal('published'),
      v.literal('cancelled'),
      v.literal('hidden'),
    ),
    organizerId: v.optional(v.id('organizers')),
    ...imageFields,
    review,
    reviewNote: v.optional(v.string()), // admin's reason for a rejection, shown to the venue
    seriesId: v.optional(v.id('eventSeries')),
    occurrence: v.optional(v.string()), // 'YYYY-MM-DD' city-local date within the series; makes materialising idempotent
    detached: v.optional(v.boolean()), // edited on its own: series edits no longer touch it
    solo: v.optional(v.boolean()), // "Auch solo": good to go to alone (docs/tech/SOCIAL.md); places use the tag 'solo'
    announcedAt: v.optional(v.number()), // followers of the place were told once (convex/follows.ts)
  })
    .index('by_city_status_start', ['cityId', 'status', 'startsAt'])
    .index('by_organizer_start', ['organizerId', 'startsAt'])
    .index('by_series_occurrence', ['seriesId', 'occurrence'])
    .index('by_review', ['review']),

  deals: defineTable({
    placeId: v.id('places'),
    title: v.string(),
    description: v.optional(v.string()),
    validWeekdays: v.array(v.number()), // 1 = Mon … 7 = Sun
    validFromTime: v.optional(v.string()), // "18:00", city local time
    validToTime: v.optional(v.string()),
    validFromDate: v.optional(v.number()),
    validToDate: v.optional(v.number()),
    maxRedemptionsPerDay: v.optional(v.number()),
    ageMin: v.optional(v.number()), // 16 = beer, wine, sparkling wine; 18 = spirits; unset = no alcohol (docs/tech/AGE.md)
    requiresAge18: v.optional(v.boolean()), // shortcut: old rows only, read via dealAgeMin; drop the field once no row has it
    titleAlcoholFree: v.optional(v.string()), // set = the deal has an alcohol-free variant
    status: v.union(v.literal('draft'), v.literal('active'), v.literal('paused')),
    // Venues define tiers freely (PRODUCT §3 P1); inline array instead of a deal_tier table.
    // price / regularPrice: euro cents, optional ("Pitcher 15 € statt 22 €").
    tiers: v.array(
      v.object({
        minGroupSize: v.number(),
        perk: v.string(),
        perkAlcoholFree: v.optional(v.string()), // tiers without it are left out of the variant
        price: v.optional(v.number()),
        regularPrice: v.optional(v.number()),
      }),
    ),
    review,
    reviewNote: v.optional(v.string()), // admin's reason for a rejection, shown to the venue
    announcedAt: v.optional(v.number()), // followers of the place were told once (convex/follows.ts)
  })
    .index('by_place_status', ['placeId', 'status'])
    .index('by_review', ['review']),

  // Group vote (docs/tech/SHARING.md). Options inline: 2–5 events, no plan_option table needed yet.
  // Deleted with their votes after 90 days (convex/crons.ts, GDPR minimisation).
  plans: defineTable({
    cityId: v.id('cities'),
    shareToken: v.string(),
    eventIds: v.array(v.id('events')),
    status: v.union(v.literal('open'), v.literal('locked')),
    creatorId: v.optional(v.id('users')),
    dealAge: v.optional(v.number()), // the planner's age, only when under 18: the plan shows deals the way they may see them
    crewNotifiedAt: v.optional(v.number()), // the planner's crew got its one push (convex/crew.ts)
    winnerId: v.optional(v.id('events')), // set when the planner fixes the plan (plans.lock): it never changes afterwards
  })
    .index('by_token', ['shareToken'])
    .index('by_creator', ['creatorId']),

  // One vote per guest per plan; the guest can change it. guestToken never leaves the server.
  votes: defineTable({
    planId: v.id('plans'),
    eventId: v.id('events'),
    guestToken: v.string(),
    displayName: v.string(),
    userId: v.optional(v.id('users')), // set when the guest signs up (users.claimGuestVotes)
  })
    .index('by_plan_guest', ['planId', 'guestToken'])
    .index('by_guest', ['guestToken'])
    .index('by_user', ['userId']),

  // App users. Identities (email, Apple, Google) live in the auth components; we keep a display name and the setup
  // answers (docs/tech/AUTH.md "Setup"). isAdmin is set only by `npx convex run users:setAdmin` (docs/tech/MANAGE.md).
  users: defineTable({
    name: v.optional(v.string()),
    isAdmin: v.optional(v.boolean()),
    interests: v.optional(v.array(v.string())), // category keys
    allInterests: v.optional(v.boolean()), // "Mich holt alles raus": every category, also ones added later (interests is then empty)
    dropOptIn: v.optional(v.boolean()), // wants the Wochenend-Drop push
    setupDoneAt: v.optional(v.number()),
    birthYear: v.optional(v.number()), // month + year only (docs/tech/AGE.md)
    birthMonth: v.optional(v.number()), // 1–12
    crewVisible: v.optional(v.boolean()), // false = my crew doesn't see what I save or vote for; unset = visible
    crewRemoved: v.optional(v.array(v.id('users'))), // people I took out of my crew: hidden from each other for good
  }),

  // --- Social (docs/tech/SOCIAL.md) ---

  // "Offene Runde": a group at an event that takes people in. `adult` is the host's age pool; only the same pool sees it.
  // Deleted a day after the event (convex/rounds.ts cleanup).
  rounds: defineTable({
    eventId: v.id('events'),
    hostId: v.id('users'),
    adult: v.boolean(),
    groupSize: v.number(), // people the host brings, host included
    spots: v.number(), // free seats offered
    startsAt: v.number(), // the event's start, copied for the cleanup index
  })
    .index('by_event', ['eventId'])
    .index('by_host', ['hostId'])
    .index('by_start', ['startsAt']),

  // A request to join a round. Declined or left = row deleted.
  roundMembers: defineTable({
    roundId: v.id('rounds'),
    userId: v.id('users'),
    status: v.union(v.literal('pending'), v.literal('accepted')),
  })
    .index('by_round', ['roundId'])
    .index('by_user', ['userId']),

  follows: defineTable({ userId: v.id('users'), placeId: v.id('places') })
    .index('by_user', ['userId', 'placeId'])
    .index('by_place', ['placeId']),

  // Saved events and places. Everyone's first list is "Gemerkt"; any list can be shared by its link (/l/<shareToken>).
  lists: defineTable({
    ownerId: v.id('users'),
    title: v.string(),
    shareToken: v.string(),
    items: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string() })),
  })
    .index('by_owner', ['ownerId'])
    .index('by_token', ['shareToken']),

  // --- Venue dashboard (docs/tech/MANAGE.md) ---

  // A venue business; owns places, events and deals. Trusted (publishes without review) once approvedCount >= 3.
  organizers: defineTable({
    cityId: v.id('cities'),
    name: v.string(),
    contactName: v.string(),
    contact: v.string(), // phone or email, shown to admins only
    approvedCount: v.number(),
    status: v.union(v.literal('active'), v.literal('suspended')),
    isHouse: v.optional(v.boolean()), // "mitda Redaktion": owns curated content; its places stay claimable
    trusted: v.optional(v.boolean()), // admin override of the approvedCount rule (true or false)
    note: v.optional(v.string()), // admins only
  }).index('by_city', ['cityId']),

  memberships: defineTable({ userId: v.id('users'), organizerId: v.id('organizers'), role })
    .index('by_user', ['userId'])
    .index('by_organizer', ['organizerId']),

  // Single-use team invite link, valid 7 days.
  invites: defineTable({
    token: v.string(),
    organizerId: v.id('organizers'),
    role,
    createdBy: v.id('users'),
    expiresAt: v.number(),
    usedBy: v.optional(v.id('users')),
  })
    .index('by_token', ['token'])
    .index('by_organizer', ['organizerId']),

  // "Join mitda" (new venue) and "Das ist mein Laden" (claim an existing place). Reviewed by admins.
  requests: defineTable({
    kind: v.union(v.literal('join'), v.literal('claim')),
    userId: v.id('users'),
    cityId: v.id('cities'),
    placeId: v.optional(v.id('places')), // claim only
    venueName: v.string(),
    address: v.string(),
    contactName: v.string(),
    contact: v.string(),
    message: v.optional(v.string()),
    status: v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected')),
    reviewedBy: v.optional(v.id('users')),
    reviewedAt: v.optional(v.number()),
    rejectReason: v.optional(v.string()),
  })
    .index('by_status', ['status'])
    .index('by_user', ['userId']),

  // Repeating event. Real `events` rows are created 8 weeks ahead by a daily job (convex/series.ts).
  eventSeries: defineTable({
    organizerId: v.id('organizers'),
    cityId: v.id('cities'),
    placeId: v.optional(v.id('places')),
    title: v.string(),
    categories: v.array(v.string()),
    setting,
    priceMin: v.optional(v.number()),
    priceMax: v.optional(v.number()),
    isFree: v.boolean(),
    ageMin: v.optional(v.number()),
    ageMax: v.optional(v.number()),
    ticketUrl: v.optional(v.string()),
    solo: v.optional(v.boolean()),
    startTime: v.string(), // "19:30", city local time
    durationMin: v.optional(v.number()),
    freq: v.union(v.literal('weekly'), v.literal('biweekly'), v.literal('monthly')),
    weekday: v.number(), // 1 = Mon … 7 = Sun
    nth: v.optional(v.number()), // monthly: 1–4 = nth weekday of the month, -1 = last
    startsOn: v.string(), // 'YYYY-MM-DD', first possible date
    endsOn: v.optional(v.string()),
    skipDates: v.array(v.string()),
    status: v.union(v.literal('active'), v.literal('ended')),
    review,
    reviewNote: v.optional(v.string()), // admin's reason for a rejection, shown to the venue
  })
    .index('by_organizer', ['organizerId'])
    .index('by_status', ['status']),

  // Who changed what. Written by every manage/admin mutation (convex/lib/access.ts `audit`).
  auditLog: defineTable({
    actorId: v.id('users'),
    asAdmin: v.boolean(), // true when an admin acted for the venue
    organizerId: v.optional(v.id('organizers')),
    action: v.string(), // e.g. 'event.create'
    target: v.optional(v.string()), // document id
    detail: v.optional(v.string()),
  })
    .index('by_organizer', ['organizerId'])
    .index('by_target', ['target']),

  // Expo push tokens, one row per device (convex/notify.ts).
  pushTokens: defineTable({ userId: v.id('users'), token: v.string(), platform: v.string() })
    .index('by_user', ['userId'])
    .index('by_token', ['token']),

  // In-app activity ("Dein Event ist live"). Copy is built on the client from kind + detail.
  notifications: defineTable({
    userId: v.id('users'),
    organizerId: v.optional(v.id('organizers')),
    kind: v.string(), // see convex/lib/notify.ts
    target: v.optional(v.string()), // document id
    targetKind: v.optional(v.string()), // 'event' | 'deal' | 'series' | 'place' | 'request': which form opens it
    title: v.optional(v.string()), // name of the item it is about
    detail: v.optional(v.string()), // e.g. the rejection reason
    readAt: v.optional(v.number()),
  }).index('by_user', ['userId']),

  // A redeemed group deal (docs/tech/MANAGE.md "Redemption"). The guest redeems on their own phone in front of staff.
  redemptions: defineTable({
    dealId: v.id('deals'),
    placeId: v.id('places'),
    organizerId: v.optional(v.id('organizers')),
    userId: v.id('users'),
    groupSize: v.number(),
    perk: v.string(), // snapshot of the tier's perk as shown to the guest
    alcoholFree: v.boolean(),
    day: v.string(), // city-local 'YYYY-MM-DD', for maxRedemptionsPerDay and one-per-user-per-day
    showUntil: v.number(), // the live "show this to staff" screen runs until then
  })
    .index('by_deal_day', ['dealId', 'day'])
    .index('by_organizer', ['organizerId'])
    .index('by_user', ['userId']),

  // Wochenend-Drop: a weekly curated list (PRODUCT.md P4). Published by a cron at publishAt.
  drops: defineTable({
    cityId: v.id('cities'),
    title: v.string(),
    intro: v.optional(v.string()),
    items: v.array(v.object({ kind: v.union(v.literal('event'), v.literal('place')), id: v.string(), blurb: v.string() })),
    publishAt: v.number(),
    status: v.union(v.literal('draft'), v.literal('scheduled'), v.literal('published')),
  }).index('by_city_status', ['cityId', 'status', 'publishAt']),

  // Hourly forecast per city from Bright Sky / DWD (convex/weather.ts, docs/tech/WEATHER.md). Replaced whole every hour.
  weatherForecast: defineTable({
    cityId: v.id('cities'),
    hour: v.number(), // start of the hour, epoch ms
    temp: v.number(), // °C
    precipProbability: v.union(v.number(), v.null()), // %
    gust: v.union(v.number(), v.null()), // km/h
    condition: v.union(v.string(), v.null()),
    alert: v.boolean(), // a DWD warning (moderate or worse) is active in this hour
    fetchedAt: v.number(),
  }).index('by_city_hour', ['cityId', 'hour']),

  // Opens of a detail page per item per UTC day (docs/tech/HYPE.md): a counter, no person. Deleted after five weeks.
  opens: defineTable({ item: v.string(), day: v.number(), count: v.number() })
    .index('by_item_day', ['item', 'day'])
    .index('by_day', ['day']),

  // Fixed-window counters. key = purpose + salted IP hash (+ plan), never a raw IP.
  rateLimits: defineTable({ key: v.string(), windowStart: v.number(), count: v.number() }).index('by_key', ['key']),
});
