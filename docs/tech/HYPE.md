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
| In an Offene Runde (host, accepted members) | 4 | event + its place |
| Put into a plan | 3 | event + its place |
| Won a closed vote | +2 | event + its place |
| Saved to a list | 2 | event or place (undated: never counts for the trend) |
| Follows the place | 2 | place |
| Voted on a vote link (guests too) | 1 | event + its place |
| Opened the detail page | 0.2 | event or place |

Rules:

- **People, not actions.** One person counts once per signal per entry. A venue's own team never counts for its entries.
- **Floor:** under 5 distinct people there is no label. One friend group is not hype.
- **Relative:** the top tenth of the candidates of one kind in one city (all published places; published events of the next 14 days). At least one slot.
- **Time:** events count everything until they happen. Places halve a signal every 14 days. Nothing older than five weeks is read.
- **Opens are anonymous**, so they can at most double what people did and never count towards the floor. Spamming opens buys nothing.

## Tracking opens

`hype.seen({ id })`, called by `useSeen` on the event and place pages once per entry per app session. One indexed read and one write to a counter row per entry per UTC day (`opens`); no auth lookup, no person stored. Rows go after five weeks.

## Where it shows

- Feed rows and detail queries return `proof` (`proofOf`). Queries stay viewer-independent.
- Cards: the label takes the reason's line above the title when there is no ranking reason. Detail pages: a badge.
- Ranking: `angesagt` ×1.3, `beliebt` ×1.15 in the context part, and a reason of its own (after an interest, before the editorial tip). The places query uses it on the server too.
- No push. In-app only until the numbers have proven sane.

## Admin

Place form and event form (admins only): **Beliebtheit** = Automatisch / Nie anzeigen / Beliebt / Gerade angesagt / Geheimtipp (`hypeOverride`, audited via `admin.updatePlace` / `admin.rankEvent`). The footer shows what the job computed.

## Not built

- "Heute fast ausgebucht" (venue-set).
- Push for hyped entries.
- Raw counts above the public threshold of 20 (nothing shows a count yet).
- Tuning: weights, floor and share are first values; revise with usage data.
