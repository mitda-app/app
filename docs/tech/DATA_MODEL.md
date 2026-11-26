# Data Model (proposal)

Product context: [../PRODUCT.md](../PRODUCT.md). Self-hosted Convex. The schema lives in `convex/schema.ts` (camelCase tables/fields there; names below are indicative). Implemented so far: `cities`, `places`, `events`, `deals` (tiers stored inline as an array instead of a `deal_tier` table). Access rules are enforced in query functions.

## Core entities

| Entity | Key fields | Notes |
|---|---|---|
| `city` | id, name, slug, center (geo), timezone | Only Chemnitz at launch |
| `place` | id, city_id, name, location (geo), address, category[], opening_hours, **setting** (`indoor`/`outdoor`/`mixed`), price_level (1–3), tags[] (e.g. `alcohol_free_friendly`, `student`, `free`), nearest_stop_ids[], verified_at, status | Permanent venues/spots |
| `event` | id, city_id, place_id?, title, starts_at, ends_at, category[], **setting**, price_min/max, is_free, age_min, age_max, ticket_url, source, source_url, verified_at, status (`draft`/`published`/`cancelled`/`hidden`) | Date-bound |
| `organizers`, `memberships`, `invites`, `requests`, `event_series`, `audit_log` | see [MANAGE.md](MANAGE.md#data) | Venue dashboard: who owns and may edit what, join/claim requests, repeating events. Schema built |
| `deal` | see below | Group deals |
| `redemption` | id, deal_id, tier_id, user_id, group_size_confirmed, code, redeemed_at, confirmed_by | Single-use code |
| `plan` | id, city_id, share_token, event_ids (2–5, inline), status (`open`/`locked`), creator_id? | Created by the compose flow. Built: `convex/plans.ts`. Deleted after 90 days with its votes. Later: title/date, winner, non-event options (place/deal/text) |
| `vote` | id, plan_id, event_id, guest_token, display_name, user_id? | One per guest token per plan, changeable. Guests vote by device token ([SHARING.md](SHARING.md#guest-voting)); `user_id` is set when the guest signs up |
| `users` | id, name? | App users. Identities (email, Apple, Google) live in the Convex Auth components ([AUTH.md](AUTH.md)) |
| `rate_limits` | key (purpose + salted IP hash + plan), window_start, count | Fixed-window counters for the vote endpoint; stale rows removed daily |
| `weatherForecast` | cityId, hour, temp, precipProbability, gust, condition, alert, fetchedAt | Filled by a job ([WEATHER.md](WEATHER.md)) |
| `transit_cache` | from_stop_id, to_stop_id, service_date, feed_version, last_departure, arrival, legs (json), realtime (bool), fetched_at | See [TRANSIT.md](TRANSIT.md) |
| `user_profile` | user_id, display_name, home_stop_id? (optional, coarse; only set while the night reminder is on, otherwise on the device), filters (json), birth_year, birth_month ([AGE.md](AGE.md)) | **Never store a precise home address** |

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
  age_min? (16/18)              -- alcohol: 16 beer/wine, 18 spirits; unset = none (AGE.md)
  title_alcohol_free?           -- set = has an alcohol-free variant
  status (draft/active/paused)  -- venue can pause itself
deal_tier
  id, deal_id
  min_group_size int            -- 2, 4, 8, ...
  perk text                     -- free text, written by the venue ("Runde Shots aufs Haus")
  perk_alcohol_free?            -- this tier in the alcohol-free variant
```

Redemption flow: the user picks the deal and enters the group size → the app shows the code + headcount → staff confirm with one tap (venue role) or by entering the code. The tier is resolved by the confirmed headcount.

## Images

A `place` and an `event` each carry three optional fields (`imageFields` in `convex/schema.ts`):

| Field | Meaning |
|---|---|
| `imageId` | An uploaded file in Convex storage (`_storage`). JPG, PNG or WebP, 5 MB at most; checked in `convex/manage.ts` when the entry is saved |
| `imageUrl` | A pasted link. Must be `https`, 500 characters at most (`cleanImageUrl` in `convex/lib/images.ts`) |
| `imageHidden` | The owner switched pictures off for this entry |
| `stockImage` | A free photo found for an entry without its own picture (below). Link plus credit: title, author, licence, links |

What clients get (`imageFor` in `convex/lib/images.ts`), in this order:

1. `imageHidden` wins: no picture and no media area at all, also no inherited one.
2. The entry's own picture: the upload, else the link.
3. An event without its own picture shows its place's (unless the place hides its picture).
4. Otherwise the stock photo (the event's, else its place's), returned with `credit`.
5. Otherwise nothing: the client draws the brand fallback.

### Stock photos

Nothing is generated. `convex/stock.ts` searches [Wikimedia Commons](https://commons.wikimedia.org) (no key) **once, when a place or event is created**, if it has no picture of its own and pictures aren't switched off. An event whose place has its own picture is skipped. The query is an English term for the first known category (`termFor` in `convex/lib/stock.ts`); one photo of the top 20 wide ones is picked per entry, stable by id, so cards of one category differ. Every date of a series shares one photo: new dates copy it from the latest date.

- Licences: only CC0, public domain and CC BY (they allow cropping and commercial use). No share-alike, no no-derivatives. Filtered in the search (structured data) and checked again on the file's metadata.
- Size: Commons' 1024 px thumbnail, hotlinked, not copied.
- Not Openverse: its Cloudflare bot-challenges requests from the Convex server's hosting IP.
- Credit (CC BY requires it): a small "Foto: author · licence" tag on the photo (`Media`), and the full credit with links to the photo page and the licence on the detail page (`PhotoCredit` in `src/components/media.tsx`).
- A failed search is not retried. Backfill existing entries with `npx convex run stock:fill` (the seed does this itself).
- No new search when categories change. An entry created with its own picture gets no stock photo; if the venue removes the picture later, the brand fallback shows until the next backfill.

Venues set all three in the dashboard ([MANAGE.md](MANAGE.md)). A stored file belongs to one entry: it is deleted when the entry gets another upload, loses its upload or is deleted. Series dates have no picture of their own; they inherit the place's.

## Visibility rules

Product rule: no ghost-town numbers ([../PRODUCT.md §4](../PRODUCT.md#4-social-proof-without-the-ghost-town-effect)).

- Counts (votes on public items, "going", likes) are returned by the API **only if `count >= PUBLIC_COUNT_THRESHOLD`** (config, default 20). Below that, the API returns `null` and the UI shows qualitative labels or nothing. Enforce this server-side (view or function), not just in the UI.
- Votes **inside a plan** are always visible to the plan's participants. That's a private context, so there's no threshold.
- Labels (`Beliebt`, `Geheimtipp`, `Neu`) are computed or editorial, and stored as tags.
