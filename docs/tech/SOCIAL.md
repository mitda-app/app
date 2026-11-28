# Social

Product context: [../PRODUCT.md](../PRODUCT.md) §4 (no ghost town), §5 (audience 14–27), §7.2. Decided by the owner on 2026-11-26.

**Goal:** make going out with people easier, also for someone who is alone, without building a social network. Every feature must be useful to one person on day one, and none shows a public number.

## The six features

| Feature | What it is | Needs an account |
|---|---|---|
| **Auch solo** | A badge and an Extras filter for things you can go to alone | no |
| **Offene Runde** | A group at an event takes people in: "Wir sind 3, noch 2 Plätze" | yes, plus name and age |
| **Crew** | The people you plan with, found by themselves from vote links | yes |
| **Friend signals** | "Lena und Max haben’s auf dem Schirm" on cards and pages | yes |
| **Folgen** | Follow a place or an organizer; one push per new event (and per new deal of a place) | yes |
| **Listen** | Save events and places; share a list by link | yes to save, no to open a link |

Left out on purpose: public profiles, followers between people, an activity feed, comments, chat, direct messages.

## Where it lives (grouping)

No new tab. Each feature sits where its context is:

- **Feed:** "Auch solo" badge and one crew line on the card. The filter sheet has a group "Für dich": *Auch solo*, *Folge ich*.
- **Event page:** bookmark next to the plan button; crew line under the facts; one *Folgen* under the facts (see [Folgen](#folgen)); a section "Offene Runden" below the buttons.
- **Place page:** *Folgen* and the bookmark in one row under Route / Teilen; crew line under the facts.
- **Pläne tab** (rebuilt 2026-11-26): everything you are in on, by state. *Als Nächstes* (one hero card: the next fixed plan's winner or a round you host or were accepted into) → *Braucht dich* (join requests, the collected tray with "Wer ist mitda?") → *Läuft* (open votes as cards; the creator closes one with "Festmachen", `plans.lock`, which stores the winner) → *Gemerkt* (a rail from your lists) → *Deal-Codes* → crew, followed places, past plans. Empty groups are hidden. With nothing at all the tab is a starter: three things on tonight and Überrasch mich. Getting home (2026-11-27, [TRANSIT.md](TRANSIT.md)): with a home on the device the hero carries one quiet line, "Letzte Bahn heim 23:35" (only a real last connection; nothing for walking, no data or no home), and a fixed plan's page (`/v/[token]`) shows the full "Wie komm ich heim?" section for the winner until its evening is over (`plans.get` returns `winnerId` and the option's `lat`/`lng`/`endsAt`; `plans.mine` the same per option).
  - Voting v3 (2026-11-27, [SHARING.md](SHARING.md#voting-v3-2026-11-27)): the vote card is the vote itself, live: every option with who would come, a tap picks (several are fine), "Du bist dran" while your own pick is missing. The planner fixes or deletes it from the card, also without an account (the device that made it); everyone else can remove it from their plans. Plans you voted in or opened are here too, not only the ones you made.
- **Share sheet:** "Crew Bescheid sagen" once a crew exists.
- **Account:** identity, settings and "Mein Place" only. Crew, *Folge ich* and *Gemerkt* are reached from the Pläne tab.

## Look

- Native sheets (`formSheet`) for every compose step: open a round, pick a list.
- Grouped rows on one surface, never a card per row. Cards stay for feed items.
- The one new motif is the **avatar stack**: overlapping initials on the brand's flamingo container (`AvatarStack`). It marks people everywhere: crew strip, rounds, signals.
- Plum stays the deal colour: the "Noch 2 bis zur Freirunde" progress is plum, nothing else is.
- One filled button per screen. On the event page that stays the plan (or tickets); social actions are tonal.
- No counts of strangers anywhere. A round shows its own seats ("noch 2 Plätze"), which is a fact about the round, not a popularity number.

## Sign-ups (conversion)

Guests see everything and can open every link. The account is asked for at the moment it buys something, with copy that names that thing:

| Moment | What a guest sees | Ask |
|---|---|---|
| Event has open rounds | "Hier suchen Leute noch Leute." + *Mitkommen* | sign in, then age |
| Tap the bookmark | the nudge sheet "Merk’s dir. Auf jedem Handy." | sign in |
| Tap *Folgen* | the nudge sheet "Verpass nichts von {{place}}." | sign in, then push permission |
| Open a shared list (`/l/<token>`) on the web | the full list, then "Mach deine eigene Liste" | sign in |
| After voting on the web | existing prompt, plus "Sieh, was deine Crew vorhat" | sign in |

`useGate()` (src/hooks/use-nudge.ts) opens the sign-in sheet for an action the person asked for; unlike the passive nudge it is never snoozed.

Retention: crew pushes ("Lena plant was"), follow pushes, round pushes all deep-link into the app.

## Rules

### Offene Runde

- Host and joiner need an account, a name and an age (birth month + year, [AGE.md](AGE.md)).
- **Two age pools that never mix:** under 18 and 18+. A round belongs to its host's pool; the other pool cannot see or join it. Enforced in `convex/rounds.ts`, not in the UI. Guests and people without an age only learn *that* an event has rounds.
- The host answers every request. Names of the others show only once you are in. First names only.
- No chat. The meeting point is fixed: at the entrance, 15 minutes before the start.
- One round per person per event; 1–10 people in the host's group, 1–6 seats; 5 new rounds and 10 requests per person per day.
- *Melden* writes `round.report` to the admin log. Taking someone out of your crew hides you from each other in rounds too.
- Rounds and requests are deleted a day after the event.
- **Known limit:** the age is self-declared and can be changed in the account, so the pools are a barrier, not a proof. Before launch: legal review, and consider locking the age once someone has used a round.

### Crew

- Nobody adds anybody. Your crew = people with an account who voted on your vote links, plus the creator and voters of links you voted on. Computed on read (`crewOf`), nothing stored.
- Plans are deleted after 90 days, so a crew you stop planning with fades.
- *Entfernen* is stored (`users.crewRemoved`) and works in both directions for good.
- "Crew Bescheid sagen": one push per plan to the planner's crew.

### Friend signals

- A crew member has an item "auf dem Schirm" if they saved it to any list or voted for the event in any plan.
- **Been there** ([VISITS.md](VISITS.md)): a member who answered "War super" or "War okay" the morning after shows as "Lena fand's super" / "Lena war schon da": on the place (also when it was an event there), and on an event only when it is a later date of the same series. "Nicht meins" and "War nicht da" show nothing. One line per item, the strongest: super → been → auf dem Schirm (`crew.signals` returns `loved` and `been` beside `events` and `places`; `useSignals` merges them).
- `users.crewVisible` (default on, switch in the account) turns one's own signals off, where they have been included.
- Friend-scoped, so shown at any number (PRODUCT §4).

### Folgen

- You follow a **place** or an **organizer** (owner, 2026-11-27: a Fachschaft, a Studentenclub, a collective that plays in other people's venues). Nothing else: no series, no categories, no people. A `follows` row has exactly one of `placeId` / `organizerId`; up to 200 per person, both kinds together.
- **Which organizers:** active ones, never the house organizer ("mitda Redaktion", what mitda entered itself). Only the id and the name leave the server (`publicOrganizer` in `convex/follows.ts`), never the contact fields. There is no public organizer page.
- **Where it is offered:** on the event page, when the event's organizer is not simply the business behind its own place (no place, or the place belongs to someone else); otherwise following the place covers it. `events.get` returns that as `organizer: { _id, name } | null` (`followableOrganizer`), and the page names it in a fact row.
- **Event page:** one *Folgen* (`EventFollowButton`, `src/screens/crew/follow.tsx`). One thing to follow (the place, or the organizer of an event without a place) toggles at once, as on the place page. A place and an organizer open the sheet `/follow?id=<event>` with a switch each ("Ort: Weltecho", "Veranstalter: FSR Informatik"); the button says "Folge ich" as soon as one is on.
- **Push:** a new event is announced once (`announcedAt`) to the followers of its place and of its organizer, each person once (who follows both hears it under the place's name; the others under the organizer's). An event without a place still goes to its organizer's followers. A new deal goes to the place's followers only. Dates of a series and edits are not announced.
- Nobody known to be under 16 gets these pushes; an alcohol deal only goes to people known to be 18+ (AGE.md rule 8).
- **Ranking and filter:** an event of a followed organizer ranks like one at a followed place (×1.6, reason "Folge ich"; feed rows carry `organizerId`), and "Folge ich" in Extras keeps the events at followed places and by followed organizers. An organizer follow teaches no taste and counts for no place's hype.
- **"Folge ich" list** (`/following`): places open their page; an organizer has none, so its row carries *Entfolgen* (toast with undo).
- **Gone organizers:** nothing deletes an organizer or a place today; a suspended organizer, like a hidden place, drops out of the list, is not offered and is not announced, and the row stays for when it is back. Whoever adds deleting one must delete its `follows` (index `by_organizer`).

### Listen

- The first bookmark creates the list "Gemerkt". Up to 20 lists of 50 items.
- Every list has an unguessable link `/l/<shareToken>`, readable without an account like a vote link. Past and unpublished entries drop out of the page.
- A list title is the only free text in all six features. It is visible only to people with the link.

### Changes to events

- **Triggers:** cancelled, start moved by 30 minutes or more, another place. Nothing else; un-cancelling alone is silent. Never for events that already started or were never public.
- **Who:** signed-in people who saved the event, made a plan with it (open, or fixed on it), voted in such a plan, or host / asked to join a round there. Each once. Not followers. Deal codes are not included: a redemption belongs to a deal, not an event, and exists only once redeemed.
- **How:** every mutation that writes an event calls `eventChanged(ctx, before)` (`convex/changes.ts`): `manage.updateEvent`, `manage.setEventStatus`, series sync / skip / unskip / end, and the admin's approval of a reviewed edit. It stores what people last knew in `events.changeKnown` and schedules `changes.flush` 10 minutes later. The flush compares that with the event as it is then, sends one push (`pushTo`, opens `/e/<id>`) and clears the field; back where it was = no push. While the event is out of sight (in review, hidden) the notice waits.
- **Push copy:** kinds `event.cancelled` (body = the venue's reason), `event.moved`, `event.newPlace` in `convex/lib/notify.ts`. Push only, no activity row (that list is the venue dashboard's).
- **Reason:** `manage.setEventStatus` takes an optional `reason` (`events.cancelReason`, max. 300), shown under "Abgesagt" on the event page.
- **Guests:** the vote page marks an option "Neue Zeit" / "Neuer Ort" when `events.changed.at` is later than the plan (`plans.get` → `moved`); cancelled options already say "Abgesagt".
- Ending or shortening a series deletes a date only when no plan, list or round points at it; otherwise it is cancelled, so people hear.

## Data

| Where | Field | Notes |
|---|---|---|
| `events`, `eventSeries` | `solo?` | "Auch solo"; places use the tag `solo` |
| `events`, `deals` | `announcedAt?` | followers were told |
| `events` | `cancelReason?`, `changeKnown?`, `changed?` | Changes to events |
| `rounds` | eventId, hostId, adult, groupSize, spots, startsAt | |
| `roundMembers` | roundId, userId, status (`pending`/`accepted`) | declined or left = deleted |
| `follows` | userId, placeId?, organizerId? | exactly one of the two; indexes `by_user`, `by_place`, `by_user_organizer`, `by_organizer` |
| `lists` | ownerId, title, shareToken, items[] | |
| `users` | `crewVisible?`, `crewRemoved?` | |
| `plans` | `crewNotifiedAt?` | |
| `votes` | index `by_user` | crew and account deletion |

Account deletion removes rounds, requests, follows, lists and visits (`removeUser`).

## Code

- `convex/lib/social.ts`: pure rules with tests (age pools, round bounds, list items).
- `convex/rounds.ts`, `crew.ts`, `follows.ts`, `lists.ts`.
- Pushes go through `pushTo` (`convex/lib/notify.ts`): push only, no row in the venue dashboard's activity list.
- Client: `src/screens/round`, `src/screens/crew`, `src/screens/list`, `src/components/avatar-stack.tsx`; copy in `src/i18n/social/`.

## Open

- Legal review of open rounds for under-18s and of the DSA duties that come with list titles and reports.
- A report queue for admins instead of the plain log, once reports happen.
- Naming a crew, and more than one crew.
- Following organizers without a place (Fachschaften).
