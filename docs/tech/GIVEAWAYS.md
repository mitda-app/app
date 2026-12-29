# Verlosungen (giveaways)

A Place or organizer gives away a number of things ("10 Tickets") for one event. People enter alone or as a group by link; an entry wins as a whole or not at all. Owner decisions of 2026-12-25; mock-up [../design/mockups/giveaways.html](../design/mockups/giveaways.html). Built in 1.109.0, **off** behind the flag `giveaways` until the points under "Before it goes on" are done.

## Rules (owner)

- **One pot.** A drawn group gets its tickets together, the rest goes to smaller groups and people alone, leftovers move on. Nobody enters with more people than there are tickets. One group may win everything; the form suggests half the pot as the largest group.
- **Everyone needs an account** and has to be old enough: from 14, as far down as our terms allow (owner, 2026-12-25: not 18 and over only), or the highest of the giveaway's, the event's and the Place's limit. An age has to be given. When the texts name alcohol the limit is at least 16 (beer, wine) or 18 (`guessAgeMin`), held by the server. The door checks the ID.
- **Only Places we trust** (owner, 2026-12-25), because we owe people the prize if a Place does not hand it over: level `partner` is live at once, `trusted` waits for our yes, `new` can't offer one.
- **Winners say yes, each for themselves.** A group keeps its prize while two come. Nobody can be added or swapped after the draw.
- **mitda runs the draw, the Place gives the prize** (Apple's guideline 5.3.1 wants the app's developer as the sponsor).
- **Something for everyone else** ("Eintritt für 5 €") is the organizer's choice, and said before anyone enters.
- One entry per person and per phone. The organizer's team and our admins can't enter. More friends, following or buying never improve the odds.

## The draw (`convex/lib/giveaway.ts`, tested)

- **Balanced lots.** With equal lots, leftovers only ever fit small entries: with 10 tickets and 80 people, somebody alone won 17 % of the time, a group of five 9 %. `balance` draws a few thousand times in memory and corrects the weight per entry size until every size wins equally often (12.5 % each in that example), with everything still given out. Where a leftover fits no group at all, small entries still win more.
- **One order for good.** `drawOrder` sorts the entries once with a secure random source; `giveawayDraws` keeps that order and the weights. Nobody can redraw. `fill` walks down it and takes everyone who fits.
- **Waves.** Winners have a day to say yes, or half the time left until the event if that is less (`confirmBy`). What is not confirmed goes to the next entries in the order that fit. The last call is 4 hours before the start (`LAST_CALL`); then the status is `ended`.
- `giveaways.tick` runs every minute and starts a run of `giveaways.step` for each giveaway that is due (`nextAt`), so one that fails holds up no other. One that is still due after 10 minutes is told to the admins.

## Limits

1–200 things, groups up to 10, entries open for 1 to 30 days, the draw at least 24 hours before the event, 3,000 people per giveaway, one running giveaway per event. The number can go up while it is open, never down. The venue can stop it while nobody has entered; after that only an admin can, and everyone in it hears about it.

## Data

| Table | Holds |
|---|---|
| `giveaways` | The pot, its limits and `status`: `review` → `open` → `drawn` → `ended`; `rejected`, `off` |
| `giveawayEntries` | One entry with its link: `in`, `won`, `set` (confirmed), `out` |
| `giveawayMembers` | One person in an entry: device hash, answer, let in at the door |
| `giveawayDraws` | The draw as it was |
| `events.giveaway` | A copy for the cards (prize, count, draw time) while it is open, so lists read nothing more |

People, entries and the draw are deleted 30 days after the event. Account deletion and a ban take the person out at once; "Meine Daten" lists what they took part in. A cancelled event ends its giveaway, one that moves forward pulls the draw with it (`giveawayFollows`), a merge moves it.

## Where it shows

- **Guests:** the flamingo hem on event cards (plum stays the deal), the ticket pin on the map, the block on the event's page, the sheet `/giveaway-enter`, `/giveaway/<token>` for the group's link and every result, a card in Pläne, the rules at `/legal/giveaways`.
- **Venues:** the row "Verlosung" on a published event, the form, the door list (staff too) from there and from "Heute". Venues never see how many take part.
- **Us:** what a `trusted` venue sends waits in the inbox's review lane (kind `giveaway`).

## Before it goes on

1. A lawyer reads the rules (Rechtstexte, "Verlosungen"), the clauses and the questions in [LEGAL.md](LEGAL.md#verlosungen-drafts), all drafts.
2. Four texts are published in the admin (Mehr, Rechtstexte): the rules, and the suggestions for privacy, Nutzungsbedingungen and Partnerbedingungen. The last two run 30 days. Without the rules no Place can offer a giveaway.
3. Check the exact wording of Apple's 5.3 on the live page; so far only a summary was read.
4. Try it with real accounts on both phones: entering, a group by link, the draw, the push, the door. Then a help article for guests and Places.
5. Switch `giveaways` on under Schalter ([FLAGS.md](FLAGS.md)).

Tests: `convex/lib/giveaway.test.ts` (odds, limits, deadlines) and `convex/giveaways.test.ts` (the real functions from entering to the door, on a database in memory).
