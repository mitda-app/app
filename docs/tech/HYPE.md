# Hype: social proof without numbers

Product context: [../PRODUCT.md §4](../PRODUCT.md#4-social-proof-without-the-ghost-town-effect). Owner decisions: 2026-11-26.
Goal: a card can say "Gerade angesagt" or "Beliebt" and it is true, also with a few hundred users, and nobody can buy or fake it cheaply.

## The label

One label per card, never a number. Priority: admin override → `angesagt` → `beliebt` → `neu`.

| Label | When |
|---|---|
| **Gerade angesagt** | Computed: top tenth of the city by *this week's* signals, and this week is at least double the entry's own weekly average of the four weeks before |
| **Beliebt** | Computed: top tenth of the city by score |
| **Geheimtipp** | Editorial only: an admin forces it. It can't be computed honestly while we can't tell "unknown" from "we have few users" |
| **Neu** | Places created in the last 14 days (feed and place page) |

`listed` entries ([RANKING.md](RANKING.md)) never show a computed label; the admin form still shows what was computed.

## How "hyped" is decided

`convex/lib/hype.ts` (pure, tests next to it), run hourly by `convex/hype.ts` `recompute`.

| Signal | Weight | Counts for |
|---|---|---|
| Deal redeemed | 5 | place |
| "War super" the morning after ([VISITS.md](VISITS.md)) | 5 | place (also for an event there) |
| In an Offene Runde (host, accepted members) | 4 | event + its place |
| Put into a plan | 3 | event + its place |
| Won a closed vote | +2 | event + its place |
| Saved to a list | 2 | event or place (undated: never counts for the trend) |
| Follows the place | 2 | place |
| Voted on a vote link | 1 | event + its place |
| Opened the detail page | 0.2 | event or place |

Rules:

- **People, not actions.** One person counts once per signal per entry. A venue's own team never counts for its entries.
- **Floor:** under 5 distinct people there is no label. One friend group is not hype.
- **Relative:** the top tenth of the candidates of one kind in one city (all published places; published events of the next 14 days). At least one slot.
- **Series** (1.45): a date of a repeating event also counts what people did with the series' dates of the last five weeks (plans, votes, wins, saves, opens, "War super"): `heirsOf` in `lib/hype.ts` hands a past date's signals to every candidate date of its series. A person still counts once per signal per date, the floor and the top tenth are the same, and nothing is shown but the label. So a weekly quiz with regulars can be "Beliebt" instead of starting from zero every week. Not counted: rounds of past dates (they are deleted a day after), and the place gets nothing extra from it.
- **Time:** events count everything until they happen. Places halve a signal every 14 days. Nothing older than five weeks is read.
- **Opens are anonymous**, so they can at most double what people did and never count towards the floor. Spamming opens buys nothing.
- **Accounts are people; guests are not.** A plan made, a vote cast or a vote won without an account has its weight, but goes with the opens (`anon` in `lib/hype.ts`): it never counts towards the floor and at most doubles what accounts did. A script can make up plans and guest tokens, not accounts.

## Tracking opens

`hype.seen({ id })`, called by `useSeen` on the event and place pages once per entry per app session. Published entries only; one write to a counter row per entry per UTC day (`opens`), no person stored. Limited to 300 an hour per account, 1000 per IP hash signed out (a limited open is dropped silently). Rows go after five weeks.

## Where it shows

- Feed rows and detail queries return `proof` (`proofOf`). Queries stay viewer-independent.
- Cards: the label takes the reason's line above the title when there is no ranking reason. Detail pages: a badge.
- Ranking: `angesagt` ×1.3, `beliebt` ×1.15 in the context part, and a reason of its own (after an interest, before the editorial tip). The places query uses it on the server too.
- No push. In-app only until the numbers have proven sane.

## Admin

Place form and event form (admins only): **Beliebtheit** = Automatisch / Nie anzeigen / Beliebt / Gerade angesagt / Geheimtipp (`hypeOverride`, audited via `admin.updatePlace` / `admin.rankEvent`). The footer shows what the job computed.

## Live signals

Owner decision, 2026-11-27: the reason to open the app in the evening is "what is going on right now?", and venues will not type a status in. So only signals **the system derives by itself, with zero work for venues**. Every one is true or absent, none is a count of people, all are in the app only (no push). Thresholds are named constants in `convex/lib/live.ts` (pure, tests next to it); the words are `src/i18n/tonight.ts`, the client side is `src/hooks/use-tonight.ts`.

| Signal | Says | Source | Threshold |
|---|---|---|---|
| **Heute was los** | an event or place | Commitments for *tonight* (a night ends at 06:00): a deal activated there tonight (`redemptions.day`), a plan fixed on it for tonight (`plans.winnerId`, or `winnerPlaceId` + `at`), a round at it tonight, a way-home reminder set for it (`homeReminders`). **Accounts only:** a plan made without an account and a reminder on a signed-out device don't count, or anyone could light the label with made-up devices. Not saves or opens: those drive "angesagt" | `TONIGHT_MIN` = 3 separate people or groups |
| **Fast weg** | a deal | The deal's own limit (`cap`) and what is taken of it in its period | Something is taken, and at most `ALMOST_GONE_SHARE` (a quarter) and at most `ALMOST_GONE_MAX` (3) are left |
| **Läuft jetzt** / **Heute ab 21 Uhr** | a deal | The deal's validity window (weekdays, from, to), by the device's clock | Valid now / starts later today. A deal that always runs says nothing: it has no "now" |
| **Schließt um 23** | a place | Its opening hours | Closes within `CLOSING_SOON_MIN` (60 minutes); it replaces "Offen bis 23" |
| **Gleich los** / **Läuft gerade** | an event | Its start and end (no end = 2 hours, `EVENT_MS`, as everywhere). Since 1.45 a running event stays in the day's list, so the label shows ([RANKING.md](RANKING.md#several-days)) | Starts within `STARTING_SOON` (60 minutes) / has started and not ended |
| **Runde sucht noch 2** | an event | Open rounds with free seats (`rounds`, `roundMembers`) | A free seat in a round of the viewer's own age pool |

### Heute was los

Computed by the hourly job (`tonight()` in `convex/hype.ts`, called by `recompute`) and stored as `tonightUntil` on the event or place: **the moment the statement stops being true** (06:00, or the event's end when that is earlier). Feed rows and detail queries return the timestamp and the client compares it with its own clock (`busyLabel`), the way hours are worded. So the label is gone when the night is over even if the job never runs again, the rows stay viewer-independent, and a value from an earlier night needs no write to clear it.

- **Separate** means groups, not actions: a plan's planner and its signed-in voters are one group, so are a round's host and its accepted members (`commitments().join`). Whoever of them also redeems the deal or sets the reminder adds nothing. A reminder belongs to a device; signed in, it is that person, and signed out it does not count.
- What people commit to at an event also speaks for its place. A venue's own team never counts. Same rules as hype.
- Never on `listed` entries and never where an admin set "Nie anzeigen" (`hypeOverride: 'never'`).
- An event counts on the night it starts. A festival's later days get no label of their own (shortcut in the job).
- Hourly means: a commitment shows up to an hour late, and one that is taken back (a plan deleted) stays up to an hour.

### Deals

- The window comes with the card's deal (`dealTeaser`: `validWeekdays`, `validFromTime`, `validToTime`), so "Läuft jetzt" is there on the first frame. On an event's card only when the event is tonight: its deal is the one of its own night.
- "Fast weg" must be certain. On the place and event page the deal box already knows what is left for this viewer (`redemptions.forDeal`). Cards ask one shared query, `live.deals({ night })`: it counts **activations only** (a claim can still run out, an activation can't), so "at most this many left" holds; it returns `'few'` or `'none'` per place and nothing else, never the number. It is its own query, not part of the feed rows, because every claim invalidates it.
- Once all are gone the deal says nothing in front (the ticket's button says "Gerade alle weg").

### Rounds

`live.rounds({ now })` is the only viewer-specific one: a round is visible to its own age pool only (under 18 / 18+), so this never goes through the shared feed rows. Guests and people without an age get nothing, the viewer's own rounds and rounds of people they removed from their crew are left out. It returns the most free seats of one round per event. Every card asks the same question with the hour as `now`, so it is one subscription for the whole list.

### One label per card

One line above the title (posters, cards) or leading the facts line (timeline rows), in this order:

1. **Runde sucht noch 2** (the viewer's own, and something they can act on)
2. **Heute was los**
3. the ranking reason, where the order is by ranking ("Dein Ding: Musik", "Folge ich", "Gerade angesagt", "Tipp der Redaktion", "Mal was anderes")
4. the social proof (`proof`: admin override → `angesagt` → `beliebt` → `neu`)

Live beats lasting: a live label is rare, true for a few hours, and the reason to go tonight. On the event and place page "Heute was los" takes the proof sticker's place (the eyebrow without a picture); rounds have their own section there.

The other signals are not labels, they change the wording of a line that is already there, at most one each: the deal's state leads the deal line ("Fast weg" → "Läuft jetzt" → "Heute ab 21 Uhr") and the ticket's heading on the page; "Schließt um 23" is the hours label; "Gleich los" / "Läuft gerade" stands where the card names the day, and leads the event page's deciding line.

Ranking: not touched. "Heute was los" is a timestamp next to `proof`, not one of its values, so counting it in `rank()` takes a field on `Rankable` and a factor in the context part (two lines, e.g. ×1.2 while `tonightUntil > viewer.now`).

### Deliberately not built

- **A status from the venue, with one exception** (owner, 2026-12-24): an event's tickets ("Ausverkauft", "Nur Abendkasse"), because it belongs to one event and ends with it ([MANAGE.md](MANAGE.md#tickets-sold-out-2026-12-24)). Everything else ("heute voll", "heute Live-Musik"): nobody would keep it current, and a stale status is a false statement.
- **A one-tap push to venues** asking how full it is: work for venues, and an answer we could not check.
- **Crowd-sourced "how full is it"**, and any count of people.
- Push for live signals.

## Not built

- "Heute fast ausgebucht" as a status set by the venue. The derived version is "Fast weg" (see Live signals).
- Push for hyped entries.
- Raw counts above the public threshold of 20 (nothing shows a count yet).
- Tuning: weights, floor and share are first values; revise with usage data.
