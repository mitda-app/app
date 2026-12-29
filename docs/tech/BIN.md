# The bin

"Löschen" on anything an admin or a Place's team made puts it in the bin. It goes off every surface at once, stays
30 days, and "Wiederherstellen" brings it back under the same id, so links, plans, follows and lists keep working.
After 30 days, or at "Endgültig löschen", it is deleted for good with everything that hangs off it.

Code: `convex/bin.ts` (public API and the daily job), `convex/lib/bin.ts` (the engine), `convex/lib/binKinds/` (one
kind per table), `convex/purge.ts` and `convex/lib/purge.ts` (deleting for good).

## How it works

- Every binnable table has `binnedAt`. Binning sets it and patches the kind's `out` fields (a status guests never see,
  and the fields that put a thing in an inbox lane). The old values of those fields go into the `bin` row's `save`.
- `children` go in with it and come back with it: they are listed in the row and restored with it.
- Who hears of it: a published event still to come sends the notice of a cancellation to everyone who planned or saved it
  with an account (`binned` → `eventChanged`, [SOCIAL.md](SOCIAL.md#changes-to-events)), 10 minutes on, so "Rückgängig"
  in time is silent. Its series and Place take their dates along the same way. "Endgültig löschen" waits until it is out.
- Restoring puts `save` back, unsets `binnedAt`, deletes the row, and runs the kind's `restored`.
- The daily job (`bin.purgeDue`) purges what is due, one row per mutation (`bin.purgeOne`). For Places, events,
  series and deals the kind's `purge` only schedules `purge.item`, which deletes in batches and runs again until
  nothing is left, so a Place with years of events never has to fit in one mutation. Its children go with it there.
- What hangs off a thing by index is deleted by `purge.item`. Ids in arrays and in fields without an index are taken
  out by the sweep (below).

## Who may do what

| Kind | Bins and restores | Notes |
|---|---|---|
| place | admins | `bin.put({ kind: 'place' })` |
| event | admins, the organizer's managers | also `manage.deleteEvent` (any status now) |
| series | admins, the organizer's managers | `bin.put({ kind: 'series' })` |
| deal | admins, the Place's managers | also `manage.deleteDeal` (no "pause it first" any more) |
| content kinds | admins (a link also its team) | `convex/lib/binKinds/content.ts` |

Nothing in the bin can be edited: `manage.ts` and `series.ts` find nothing binned for a change (their single-item
queries still read it, so its page can say it is in the bin), `admin.updatePlace` refuses it, merges refuse it, and
`manage.publishDue` and `manage.resumeDeal` leave it alone (`restored` wakes them again).

## The four kinds

| Kind | `out` | `children` | `check` | `restored` |
|---|---|---|---|---|
| place | `hidden`; unsets `unseen`, `pageUnseen`, `pendingChange`, `awarenessPending` | every event at it (up to 1000, newest first), its series and deals | no deal of it with rounds given on a brand's campaign | none |
| event | `hidden`; unsets `review`, `unseen`, `awarenessPending` | none | none | a held draft (`publishAt`) is woken again |
| series | `ended`; unsets `review`, `unseen` | its dates still to come | none | none |
| deal | `paused`; unsets `review`, `unseen` | none | no rounds given on a brand's campaign (they are the brand's report) | `publishAt` and `resumeAt` are woken again |

Guests never see `hidden` Places and events, `ended` series or `paused` deals, by link included (`events.get`,
`places.get`, `placePage.get`, plans, follows, `/claim`, `/s`). Admin and team lists, counts and searches skip
`binnedAt` rows (`manage`, `series`, `adminContent`, `adminSearch`, `relations`, `recap`, `scans`, `program`, the
inbox through the unset lane fields, `moderation.flagged`, waiting giveaways).

## What a purge deletes

**Event** (`purgeEvent`): its links (and their picture copies), rounds with members, says and live rows,
giveaways with entries, members and draws, reminders to get home (`/e/<id>`), texts to post, the model's verdicts,
worth and corrections, open counts, admin claims, its pictures (unless another date of its group shows the same
file). A cinema showing keeps its row without the event. A series date still to come goes into the series'
`skipDates`, so the daily job does not make it again. Its finds stay (below).

**Series** (`purgeSeries`): all its dates, as events above, 10 per run; then its verdicts and counts.

**Deal** (`purgeDeal`): its trials and unused claims, 500 per run; then its verdicts and counts. Groups that were there stay
in the venue's numbers: the row keeps the deal's name (`dealTitle`) and loses the guest and the phone.

**Place** (`purgePlace`): its events (10 per run), series and deals as above; redemptions, showings, follows, sign
scans, page hits, corrections, the outreach row (its claim code stops working), links, place vectors, walks, page
drafts, texts to post, deal tips, the model's rules, follow news, reminders (`/p/<id>`), verdicts, counts, claims, its
picture, copy and logo (unless a find's photo). A venue's own calendar (`sources.placeId`) loses the Place and stops.
The audit log is kept: it is history, and `target` is only a string.

**Finds** stay as memory: a source's find loses the id and is `quiet`, so the source never brings the thing back
(`finds.takeFact`, `finds.takeSpot`, `maps.planLookups`). A hand-made "Doppelt?" pair is deleted. A "Doppelt?" that
named the gone thing as the other entry is answered.

## The sweep

Every purge writes a `purged` row (kind, id, name; a Place also its city and pin). The first one after a sweep
schedules `purge.sweep` five minutes on; it pages through every table in `SWEEP` (`convex/lib/purge.ts`), 200 rows per
run, with all ids gone since, and `stripped` decides per row:

- `places.like` / `also`, `lists`, `guides`, `drops`, `guideIdeas` items, `walks.near`, `users.less`: the id is taken out.
- `plans`: options and stops lose it; a plan whose winner went, or with no option left, is deleted, with its votes.
  Votes for a gone option go.
- `evenings` lose the stop; none left: deleted. `followNews` loses the item; none left: deleted.
- `gatherings` at a gone Place keep its name as a spot. `rounds` meeting at it meet at the entrance again.
- `crewOut.eventId`, `securityEvents.placeId`: unset. `roundMates`, `visits`, `notifications` about it: deleted.
- `requests` claiming a gone Place lose it; a pending one is rejected ("Place gelöscht").

Then the rows go, except a Place's: it stays as a **tombstone**. Google Maps (`maps.ingest`, `maps.took`) and
OpenStreetMap (`finder.ingestSpots`) keep a spot with its name close by (`wasPurged`) as a quiet find instead of
asking about it as a new Place or taking it in.

Left as they are: `events.changeKnown.placeId` (a notice due soon), `messages.about` (history with the title),
`outcomes.item` (gone after 90 days).
