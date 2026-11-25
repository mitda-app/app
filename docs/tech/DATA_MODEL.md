# Data Model (proposal)

Product context: [../PRODUCT.md](../PRODUCT.md). Self-hosted Convex. The schema lives in `convex/schema.ts` (camelCase tables/fields there; names below are indicative). Implemented so far: `cities`, `places`, `events`, `deals` (tiers stored inline as an array instead of a `deal_tier` table). Access rules are enforced in query functions.

## Core entities

| Entity | Key fields | Notes |
|---|---|---|
| `city` | id, name, slug, center (geo), timezone | Only Chemnitz at launch |
| `place` | id, city_id, name, location (geo), address, category[], opening_hours, **setting** (`indoor`/`outdoor`/`mixed`), price_level (1–3), tags[] (e.g. `alcohol_free_friendly`, `student`, `free`), nearest_stop_ids[], verified_at, status | Permanent venues/spots |
| `event` | id, city_id, place_id?, title, starts_at, ends_at, category[], **setting**, price_min/max, is_free, age_min, ticket_url, source, source_url, verified_at, status (`draft`/`published`/`cancelled`/`hidden`) | Date-bound |
| `organizers`, `memberships`, `invites`, `requests`, `event_series`, `audit_log` | see [MANAGE.md](MANAGE.md#data) | Venue dashboard: who owns and may edit what, join/claim requests, repeating events. Schema built |
| `deal` | see below | Group deals |
| `redemption` | id, deal_id, tier_id, user_id, group_size_confirmed, code, redeemed_at, confirmed_by | Single-use code |
| `plan` | id, city_id, share_token, event_ids (2–5, inline), status (`open`/`locked`), creator_id? | Created by the compose flow. Built: `convex/plans.ts`. Deleted after 90 days with its votes. Later: title/date, winner, non-event options (place/deal/text) |
| `vote` | id, plan_id, event_id, guest_token, display_name, user_id? | One per guest token per plan, changeable. Guests vote by device token ([SHARING.md](SHARING.md#guest-voting)); `user_id` is set when the guest signs up |
| `users` | id, name? | App users. Identities (email, Apple, Google) live in the Convex Auth components ([AUTH.md](AUTH.md)) |
| `rate_limits` | key (purpose + salted IP hash + plan), window_start, count | Fixed-window counters for the vote endpoint; stale rows removed daily |
| `weather_forecast` | city_id, hour, temp, precip_probability, condition, fetched_at | Filled by a job ([WEATHER.md](WEATHER.md)) |
| `transit_cache` | from_stop_id, to_stop_id, service_date, last_departure, arrival, legs (json), fetched_at | See [TRANSIT.md](TRANSIT.md) |
| `user_profile` | user_id, display_name, home_stop_id? (optional, coarse), filters (json), age_confirmed | **Never store a precise home address** |

Later: `comment`, `report`, `sponsorship`, `stamp_set` / `stamp` (Chemnitz-Pass), `drop` (Wochenend-Drop issue).

## Deal

Venues define tiers freely (PRODUCT §3 P1). Model it as flexibly as possible and don't hardcode perk types.

```
deal
  id, place_id, title, description
  valid_weekdays int[]          -- e.g. {2,3} for Tue/Wed
  valid_from_time, valid_to_time
  valid_from_date, valid_to_date
  max_redemptions_per_day?      -- venue capacity control
  requires_age_18 bool
  status (draft/active/paused)  -- venue can pause itself
deal_tier
  id, deal_id
  min_group_size int            -- 2, 4, 8, ...
  perk text                     -- free text, written by the venue ("Runde Shots aufs Haus")
```

Redemption flow: the user picks the deal and enters the group size → the app shows the code + headcount → staff confirm with one tap (venue role) or by entering the code. The tier is resolved by the confirmed headcount.

## Visibility rules

Product rule: no ghost-town numbers ([../PRODUCT.md §4](../PRODUCT.md#4-social-proof-without-the-ghost-town-effect)).

- Counts (votes on public items, "going", likes) are returned by the API **only if `count >= PUBLIC_COUNT_THRESHOLD`** (config, default 20). Below that, the API returns `null` and the UI shows qualitative labels or nothing. Enforce this server-side (view or function), not just in the UI.
- Votes **inside a plan** are always visible to the plan's participants. That's a private context, so there's no threshold.
- Labels (`Beliebt`, `Geheimtipp`, `Neu`) are computed or editorial, and stored as tags.
