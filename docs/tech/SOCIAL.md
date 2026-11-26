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
| **Folgen** | Follow a place; one push per new event and deal there | yes |
| **Listen** | Save events and places; share a list by link | yes to save, no to open a link |

Left out on purpose: public profiles, followers between people, an activity feed, comments, chat, direct messages.

## Where it lives (grouping)

No new tab. Each feature sits where its context is:

- **Feed:** "Auch solo" badge and one crew line on the card. The filter sheet has a group "Für dich": *Auch solo*, *Folge ich*.
- **Event page:** bookmark next to the plan button; crew line under the facts; a section "Offene Runden" below the buttons.
- **Place page:** *Folgen* and the bookmark in one row under Route / Teilen; crew line under the facts.
- **Pläne tab** (rebuilt 2026-11-26): everything you are in on, by state. *Als Nächstes* (one hero card: the next fixed plan's winner or a round you host or were accepted into) → *Braucht dich* (join requests, the collected tray with "Wer ist mitda?") → *Läuft* (open votes as cards; the creator closes one with "Festmachen", `plans.lock`, which stores the winner) → *Gemerkt* (a rail from your lists) → *Deal-Codes* → crew, followed places, past plans. Empty groups are hidden. With nothing at all the tab is a starter: three things on tonight and Überrasch mich.
  - Known gap: a plan made signed out has no `creatorId`, so it can't be fixed.
- **Share sheet:** "Crew Bescheid sagen" once a crew exists.
- **Account:** identity, settings and "Mein Laden" only. Crew, *Folge ich* and *Gemerkt* are reached from the Pläne tab.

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
- `users.crewVisible` (default on, switch in the account) turns one's own signals off.
- Friend-scoped, so shown at any number (PRODUCT §4).

### Folgen

- You follow a **place**. A new event or deal there is announced once (`announcedAt`); dates of a series and edits are not.
- Nobody known to be under 16 gets these pushes; an alcohol deal only goes to people known to be 18+ (AGE.md rule 8).
- "Folge ich" in Extras filters the feed to followed places.

### Listen

- The first bookmark creates the list "Gemerkt". Up to 20 lists of 50 items.
- Every list has an unguessable link `/l/<shareToken>`, readable without an account like a vote link. Past and unpublished entries drop out of the page.
- A list title is the only free text in all six features. It is visible only to people with the link.

## Data

| Where | Field | Notes |
|---|---|---|
| `events`, `eventSeries` | `solo?` | "Auch solo"; places use the tag `solo` |
| `events`, `deals` | `announcedAt?` | followers were told |
| `rounds` | eventId, hostId, adult, groupSize, spots, startsAt | |
| `roundMembers` | roundId, userId, status (`pending`/`accepted`) | declined or left = deleted |
| `follows` | userId, placeId | |
| `lists` | ownerId, title, shareToken, items[] | |
| `users` | `crewVisible?`, `crewRemoved?` | |
| `plans` | `crewNotifiedAt?` | |
| `votes` | index `by_user` | crew and account deletion |

Account deletion removes rounds, requests, follows and lists (`removeUser`).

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
