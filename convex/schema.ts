import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

// See docs/tech/DATA_MODEL.md. Times are epoch ms (UTC); render in the city's timezone.
const setting = v.union(v.literal('indoor'), v.literal('outdoor'), v.literal('mixed'));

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
  }).index('by_city', ['cityId']),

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
  }).index('by_city_status_start', ['cityId', 'status', 'startsAt']),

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
    tiers: v.array(v.object({ minGroupSize: v.number(), perk: v.string() })),
  }).index('by_place_status', ['placeId', 'status']),

  // Group vote (docs/tech/SHARING.md). Options inline: 2–5 events, no plan_option table needed yet.
  plans: defineTable({
    cityId: v.id('cities'),
    shareToken: v.string(),
    eventIds: v.array(v.id('events')),
    status: v.union(v.literal('open'), v.literal('locked')),
  }).index('by_token', ['shareToken']),

  // One vote per guest per plan; the guest can change it. guestToken never leaves the server.
  votes: defineTable({
    planId: v.id('plans'),
    eventId: v.id('events'),
    guestToken: v.string(),
    displayName: v.string(),
  }).index('by_plan_guest', ['planId', 'guestToken']),
});
