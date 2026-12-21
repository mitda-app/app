# Visits: "Wie war's?"

Product context: [../PRODUCT.md](../PRODUCT.md) §4 (no public numbers), §7.2 (no profiles, comments or chat). Owner decisions: 2026-11-27.

**Goal:** the morning after a night out the app asks one question about the event or place the person probably went to. The answer keeps our data honest ("Fand nicht statt"), teaches the personal ranking and gives the crew a line. It is never a public rating: no stars, no counts, no text.

## The question

One card per thing at the top of the Pläne tab ("Wie war's gestern?"), four answers in one tap: **War super · War okay · Nicht meins · War nicht da**, plus a quiet link **Fand nicht statt**.

**The card** (owner's pick "Memory", 2026-12-09; mock-up `docs/design/mockups/v146-wiewars-detail.html`, option A): on top the night's picture (the event's or place's photo as on its feed card, else the category's brand art), about 150 pt high under an ink fade, with the day and place and the title on it in white. Under it three round answers with their word below, **Super** (heart, the one flamingo circle) · **Okay** (thumb up) · **Nicht meins** (thumb down), and centred under them the two quiet ways out, **War nicht da** and **Fand nicht statt**. A screen reader still hears the long answers with the title. Several cards lie as a stack (owner, 2026-12-08). What follows an answer ("Gerne wieder?", "Noch mal?") swaps in under the picture, which stays.

**Its motion** (owner, 2026-12-09: "when a card gets removed from the stack or they change size, it looks unclean"; `src/screens/plans/visit-card.tsx`): one movement per event, on the theme's springs. Every card of the stack is a bare surface keyed by its visit (`Surface`), the top one's content lies on its own surface. An answered card's content fades up and away (`leaveUp`); the surface under it turns from its lean into the top place and takes the card's colour while its content fades in; the next one leans out behind. The stack's height glides from the old card's to the new one's, and so does a card whose lower half swaps ("Ja", the offer, "Gerne wieder?"): the top card sits in a `Resize`, the surfaces fill the same box, and the tab's blocks below glide along. After the last card the whole section folds away (`Fold`). Reduce Motion: sizes and leans are simply there, cards cross-fade. Why two mechanisms: [MOTION.md](../design/MOTION.md#7-performance-rules).

- A night ends at 06:00 the next morning (`day`, as on redemptions). The card shows from then, until it is answered, at most 7 days.
- At most 3 cards, surest hint first, then the newest night.
- An event that was cancelled, taken down or deleted is not asked about.
- **Sure or not** (owner decision 2026-11-29): only `redeem` and `near` show that someone went. Every other hint is interest, so its card first asks **"Warst du dabei?"** (Ja · Nein, plus "Fand nicht statt"). "Ja" and "Nein" are two round buttons in the answers' shape. "Nein" is "War nicht da"; "Ja" shows the other three answers (and "Noch mal?" after "War super"). `pending` says which with `sure`.
- **Guests see the card too**, so that it is a reason to sign up: a fixed plan this device knows (it made the plan or voted for the winner) whose evening is over. A tap opens the sign-in sheet (`useGate('visit')`); the tap waits on the device for an hour and is saved right after the sign-in.

## Hints

No proof needed: any one of these is enough for the card, except `away`. `visits.hint` keeps the strongest.

| Hint | What it is | Read from |
|---|---|---|
| `redeem` | A deal activated at the place that night → the place | `redemptions` |
| `near` | The phone was within 200 m of the place (plus a big site's radius) from 30 min before the start until the end (no end: start + 6 h), while the event page was open or on any return to the app for tonight's events (below) | the device, see Privacy |
| `away` | **Not a sign of going:** the phone was more than 2 km from the place (its edge, for a big site) between the start and halfway to the end. Outranks every guess below it and **removes the card**; `redeem` and `near` still win over it (someone who was there and left) | the device, see Privacy |
| `round` | Host or accepted member of an Offene Runde there | `rounds`, `roundMembers` |
| `plan` | A fixed plan whose winner was that night; the planner and whoever voted for the winner. A place that won counts by the plan's `at`. Only a plan made before its winner began: a night can't be claimed afterwards | `plans`, `votes` |
| `home` | A Heimweg night reminder for it, on a device the account is signed in on | `homeReminders`, `pushTokens` |
| `calendar` | Tapped "In den Kalender" for it, signed in | the device |
| `saved` | Saved the event to a list. Weakest: **card only, no push.** A saved place names no night and never counts | `lists` |

**The morning job** (`visits.morning`, hourly; acts per city by its own clock, each due city in its own scheduled
`cityMorning`; saved lists are walked in pages by `collectLists`, whose last page sends the push):

- **05:00 and 11:00:** `collect` reads what the night left behind and writes one `visits` row per person and thing. Most of it does not last (rounds go a day after the event, Heimweg reminders from 06:00, plans after 90 days), so the row stands alone. 05:00 is for the reminders, 11:00 catches the rest; running twice is safe.
- **11:00:** one push per person, about the thing we are surest of: "Wie war's gestern?" with its name, opening the Pläne tab. **Only for a sure hint** (`redeem`, `near`): a wrong guess should not wake anyone; the other cards wait in the tab. Not for anyone known to be under 16 ([AGE.md](AGE.md) rule 8); their card still shows. Guests get none (no push token).

`calendar`, `near` and `away` are written by the client the moment they happen (`visits.hint`). The server only takes `near` while the event runs, `away` in its first half and `calendar` until it is over, so a night can't be claimed afterwards.

**Tonight's check** (`useTonightHint`, mounted at the root as `TonightHint`): on every return to the app, signed in and with a position the device already has, `visits.tonight` names the events running now that the person saved, planned (made the plan or voted for its winner), joined a round for, or has a row for (a calendar tap). The device checks each: at the place → `near`, clearly elsewhere → `away`. People open the app a lot on a night out (the vote, the tram, Heimweg), so most nights with a position end up sure either way.

## What an answer does

| Answer | Ranking ([RANKING.md](RANKING.md)) | Hype ([HYPE.md](HYPE.md)) | Crew line ([SOCIAL.md](SOCIAL.md)) |
|---|---|---|---|
| War super | Taste +5 for the item's categories, like a redemption. Lifts the "already seen" penalty for that series or place: it should come up again | Counts 5 for the place | "Lena fand's super" |
| War okay | — | — | "Lena war schon da" |
| Nicht meins | Taste −5 for the categories, never below 0 | — | — |
| War nicht da | — | — | — |
| Fand nicht statt | — (kept as "War nicht da") | — | — |

- **Crew line:** on a place (cards and page), also when the visit was an event there; on an event only when it is a **later date of the same series**. One line per item, the strongest: "fand's super" → "war schon da" → "hat's auf dem Schirm". Only members with `crewVisible` on. Friend-scoped, so shown at any number (PRODUCT §4).
- **Fand nicht statt** files a report with the fixed reason `notHeld` through the normal queue ([LEGAL.md](LEGAL.md#reports)). Nothing is hidden automatically.
- Hype is never a number: a "super" is one more signal in the hourly job.

## Nochmal?

Owner decision, 2026-11-28. Right after **War super** the card turns into an offer to do it again with the same people: one tap starts a new vote ([SHARING.md](SHARING.md)).

**What is offered** is a ladder; the first step that fits leads, the steps below it add one or two:

1. The liked thing was an event of a **series** → its next date, however far off.
2. It was an **event** → another event at the same place in the next 14 days that shares its main category (the first of its categories).
3. It was a **place** → the place itself, on the same weekday next week. A visit to a place only knows the night, so the time is 20:00. Closed then by its known hours (`openAt`): the next evening within a week on which it is open. Unknown hours make no claim.
4. Fill up: events of the same main category in the next 14 days on a similar weekday and time (both on a Friday or Saturday night or both on a weeknight, starting at most 3 h apart; a night runs to 06:00), best first by tier × hype, the earlier one on a tie. Never a "listed" one.

- A plan needs two options, so the offer is the lead plus one or two (never more than three; one date per series). **Fewer than two: no offer**, and the card leaves with the thanks, as after any other answer.
- Never something cancelled, taken down, already begun or outside the person's legal age ([AGE.md](AGE.md); an unknown age fits everything). Checked when the offer shows (`again.offer` is a live query, so an option that is cancelled meanwhile drops out) and again by `plans.create` when the plan is made.
- **The card:** in place of the four answers "Noch mal?", the lead with its date ("Kneipenquiz · Di., 8.12., 20:00"), the others in one quiet line ("Oder: …"), the filled "Wer ist mitda?" and a plain "Heute nicht", which lets the card leave. The button makes the plan through `useSharePlan` (`shareOffer`: these options instead of the tray, which stays as it is; a place's proposed time becomes `plans.at`) and opens the share sheet, where "Crew Bescheid sagen" sends the crew its push and "Wann?" can still move a place's time.
- No numbers anywhere (PRODUCT §4): hype only orders the fill.

## Data

`visits`: `userId`, `eventId?` and/or `placeId?` (an event's row also names its place; a row without an event is about the place itself), `seriesId?`, `day` (the night, `YYYY-MM-DD`), `hint`, `rating?` (`super` / `okay` / `no` / `absent`; unset = not answered). One row per person, thing and night. Indexes `by_user_day`, `by_day`.

Deleted with the account (`removeUserVisits`) and after 3 years (`visits.cleanup`, daily).

## Privacy

- **The position never leaves the device.** The `near` and `away` hints are decided in `src/hooks/use-visit-hint.ts` from a position the device already has ("In der Nähe" is on); it never asks for the permission. What is sent is "was near event X" or "was not at event X".
- A visit says where an account was on which night: personal data. Ratings and the three device hints must be named in the privacy policy ([LEGAL.md](LEGAL.md) to-do). The crew line runs on legitimate interest with the `crewVisible` off switch, as the other crew signals do.
- Nobody but the person and their crew (first name, one line) ever sees a visit. Venues see nothing.

## Code

- `convex/lib/visits.ts`: the pure rules with tests (hints and their order, which give a push, a night's bounds, dedupe, the cap, who a plan speaks for, the location check).
- `convex/visits.ts`: `pending` (the cards; since 1.46 each carries `image`, `noImage`, `credit` and `crop` from `imageFor`, as a feed card does, added for the picture and ignored by older builds), `answer`, `hint`, `tonight` (the device's check), `morning`, `cleanup`, `visitedBy` (crew line), `removeUserVisits`.
- Client: `src/screens/plans/visit-card.tsx` (`VisitCards`, mounted at the top of the Pläne tab; the answers are `RoundChoice`, `src/components/icon-button.tsx`; sizes in the theme's `visitCard`), `src/hooks/use-visit-hint.ts` (`useNearHint` on the event page, `useTonightHint` via `src/components/tonight-hint.tsx` at the root), copy in `src/i18n/visits.ts`.
- `VisitCards` takes `afterSuper(visit, done)`: what a card shows instead of the answers right after "War super" (for the "Noch mal?" offer). The card stays until `done()` is called.
- "Noch mal?": `convex/lib/again.ts` (the ladder, pure, with tests: `again`, `placeAt`, `similar`), `convex/again.ts` (`offer`: loads the candidates, one read of the city's next 14 days plus the series' next dates), `src/screens/plans/again.tsx` (`Again`, passed as `afterSuper` in the Pläne tab), copy in `src/i18n/again.ts`.

## Dein Revier (1.47)

Konto shows where the account has been: `visits.revier` reads the account's `visits` rows (kept three years) and lists the places, the one visited last first, each with the last event the person was at there, the night, and a heart when any night there was "War super". Above the list: how many places, nights out and group deals.

- A row counts when it was answered with anything but "War nicht da", or when its hint was sure (`redeem`, `near`) and nobody answered (`wasThere`, `revierOf` in `convex/lib/visits.ts`). A save or a plan nobody confirmed does not count.
- A group deal is a row with the hint `redeem`. The `redemptions` rows lose their account after 90 days, the visit stays.
- A place that is no longer published is left out. A deleted event leaves its place in the list with the night's date.
- Konto shows three rows, `/turf` all of them (60 at most). The skyline at the foot of Konto lights one window per place of the current region (`places.count` gives the region's total for "5 von 212 Orten").
- Private: only the account sees it, and deleting the account deletes the rows (`removeUserVisits`).

## Open

- `visits.tonight` covers events only: a place that won a plan, a Heimweg reminder (it belongs to a device, not an account) and a place's redemption night are not checked against the position. It reads each source's newest rows (50 lists, 20 plans and votes, 10 rounds).
- The position is read again only when the app comes back, so an app left open all evening checks once.
- `round` and `home` are strong guesses but still ask "Warst du dabei?" and get no push. Move them to `sure` if the answers show they nearly always went.
- The morning push has its own switch since 1.45: "Der Morgen danach" in Konto → Mitteilungen (kind `morning`, on until switched off; [SYSTEM_INTEGRATION.md](../design/SYSTEM_INTEGRATION.md#push-kinds-owner-2026-12-07)). The card shows either way. The push is written in the account's language.
- An answer can't be changed afterwards: the card is gone. `visits.answer` would take it.
- A "super" for an event speaks for its place in the hype job, not for the next dates of its series.
- The morning job reads each source up to 2000 rows per city (plans by `endsAt` from tonight on; lists in pages of 500); `ask` still reads the night's visits of every city, fine while few cities share a push hour.
- "Noch mal?" is asked for after the tap, so the card is briefly just its picture before the offer fades in. It reads at most 500 events of the city's next 14 days and filters in memory; fine for one city. A place's original time (the redemption, the plan's `at`) is not carried on the visit, so a place is always proposed for 20:00. When a closed day moves that proposal a week or more ahead, the share sheet's "Wann?" strip (seven days) marks no day; the time is kept and can still be changed.
