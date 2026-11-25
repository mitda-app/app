import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

// See docs/tech/DATA_MODEL.md. Times are epoch ms (UTC); render in the city's timezone.
const setting = v.union(v.literal('indoor'), v.literal('outdoor'), v.literal('mixed'));
// Venue dashboard (docs/tech/MANAGE.md). 'pending' = waits for admin review, 'rejected' = admin said no.
const review = v.optional(v.union(v.literal('pending'), v.literal('rejected')));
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
    organizerId: v.optional(v.id('organizers')), // unset = curated by admins, claimable
    // Name/address edits by venues always wait for an admin (impersonation guard).
    pendingChange: v.optional(v.object({ name: v.string(), address: v.string() })),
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
    review,
    seriesId: v.optional(v.id('eventSeries')),
    occurrence: v.optional(v.string()), // 'YYYY-MM-DD' city-local date within the series; makes materialising idempotent
    detached: v.optional(v.boolean()), // edited on its own: series edits no longer touch it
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
    requiresAge18: v.boolean(),
    status: v.union(v.literal('draft'), v.literal('active'), v.literal('paused')),
    // Venues define tiers freely (PRODUCT §3 P1); inline array instead of a deal_tier table.
    // price / regularPrice: euro cents, optional ("Pitcher 15 € statt 22 €").
    tiers: v.array(
      v.object({
        minGroupSize: v.number(),
        perk: v.string(),
        price: v.optional(v.number()),
        regularPrice: v.optional(v.number()),
      }),
    ),
    review,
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
  }).index('by_token', ['shareToken']),

  // One vote per guest per plan; the guest can change it. guestToken never leaves the server.
  votes: defineTable({
    planId: v.id('plans'),
    eventId: v.id('events'),
    guestToken: v.string(),
    displayName: v.string(),
    userId: v.optional(v.id('users')), // set when the guest signs up (users.claimGuestVotes)
  })
    .index('by_plan_guest', ['planId', 'guestToken'])
    .index('by_guest', ['guestToken']),

  // App users. Identities (email, Apple, Google) live in the auth components; we keep only a display name.
  // isAdmin is set only by `npx convex run users:setAdmin` (docs/tech/MANAGE.md).
  users: defineTable({ name: v.optional(v.string()), isAdmin: v.optional(v.boolean()) }),

  // --- Venue dashboard (docs/tech/MANAGE.md) ---

  // A venue business; owns places, events and deals. Trusted (publishes without review) once approvedCount >= 3.
  organizers: defineTable({
    cityId: v.id('cities'),
    name: v.string(),
    contactName: v.string(),
    contact: v.string(), // phone or email, shown to admins only
    approvedCount: v.number(),
    status: v.union(v.literal('active'), v.literal('suspended')),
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
    ticketUrl: v.optional(v.string()),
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
  }).index('by_organizer', ['organizerId']),

  // Fixed-window counters. key = purpose + salted IP hash (+ plan), never a raw IP.
  rateLimits: defineTable({ key: v.string(), windowStart: v.number(), count: v.number() }).index('by_key', ['key']),
});
