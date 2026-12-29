# Social

Product context: [../PRODUCT.md](../PRODUCT.md) §4 (no ghost town), §5 (audience 14–27), §7.2. Decided by the owner on 2026-11-26.

**Goal:** make going out with people easier, also for someone who is alone, without building a social network. Every feature must be useful to one person on day one, and none shows a public number.

## The six features

| Feature | What it is | Needs an account |
|---|---|---|
| **Auch solo** | A badge and an Extras filter for things you can go to alone | no |
| **Offene Runde** | A group at an event takes people in: "Wir sind 3, noch 2 Plätze" | yes, plus name and age |
| **Crew** | The people you plan with, asked after voting together, both said "Gerne wieder" after a round, or brought in with the crew link / QR code; "Heute unterwegs", crew plans, crew-only rounds | yes |
| **Friend signals** | "Lena und Max haben’s auf dem Schirm" on cards and pages | yes |
| **Folgen** | Follow a place or an organizer; one push for what is new there (events, series, a place's deals), bundled over ten minutes | yes |
| **Listen** | Save events and places; share a list by link | yes to save, no to open a link |

Left out on purpose: public profiles, followers between people, an activity feed, comments, chat, direct messages. (A round's quick messages are presets, never free text: no chat.)

## Where it lives (grouping)

No new tab. Each feature sits where its context is:

- **Feed:** "Auch solo" badge and one crew line on the card. The filter sheet has a group "Für dich": *Auch solo*, *Folge ich*.
- **Event page:** bookmark next to the plan button; crew line under the facts; one *Folgen* under the facts (see [Folgen](#folgen)); a section "Offene Runden" below the buttons (compact rows; each opens the round page `/r/<id>`); with no round yet no header, just the row "Runde aufmachen" ("Allein da? Finde Leute, die mitkommen.").
- **Round page** (`/r/<id>`, round v2, 2026-11-29): the event's own skeleton (`DetailPage`: picture, title block, deciding line), so it reads as part of its event. For people in it: *Treffpunkt* (spot with Route, time, sign), *Wer kommt* (one row per person with their latest quick message), on the night the pinned bar with the filled *Bin da* and the other messages in a sheet. The host edits spot, time, sign and tags in small `ask` sheets (`/round/edit`), answers requests, opens a crew round for all, calls it off. *Melden* per person sits in the ··· menu. Outsiders see host, tags, seats and *Mitkommen*; signed out, a sign-in message.
- **Place page:** *Folgen* and the bookmark in one row under Route / Teilen; crew line under the facts.
- **Pläne tab** (rework A, 1.47, 2026-12-10; the order below it is the history): one chapter per question, in the order someone asks them, each with the event page's chapter title. The hero (the next thing that stands; Route filled on the day, else the calendar) with the crew's tonight under it when it is tonight → *Braucht dich* → the tray → *Läuft* → *Demnächst*: every other dated thing in one list by night with a date tile (my other plans and rounds, rounds waiting for the host, the crew's plans of the week, the rounds in town with a seat left; `crew.upcoming` and `rounds.around` carry `categories` for the tile's colour), folding after three days → *Eure Abende* → *Deins*: tiles for Gemerkt, Deal-Codes, Crew and Folge ich → *Vorbei* → the small print. Before (rebuilt 2026-11-26): everything you are in on, by state. *Als Nächstes* (one hero card: the next fixed plan's winner or a round you host or were accepted into) → *Braucht dich* (join requests; since 1.45 also your own vote that is ready to fix and votes that wait for your answer, [SHARING.md](SHARING.md) "Braucht dich") → the collected tray with "Wer ist mitda?" → *Läuft* (open votes you have answered, as cards; the creator closes one with "Festmachen", `plans.lock`, which stores the winner) → *Offene Runden* (since 2026-11-30: rounds in town with a seat left, `rounds.around`; only when there is at least one) → *Gemerkt* (a rail from your lists) → *Deal-Codes* → crew, followed places, past plans. Since 2026-11-29 a **Crew** group sits right after *Als Nächstes* for anyone with a crew: the switch "Ich bin heute unterwegs", crew members out tonight with *Bin dabei*, and the crew's plans of the next week (`src/screens/crew/tonight.tsx`, also on top of `/crew`). Rounds in the tab open their round page. Empty groups are hidden. With nothing at all the tab is a starter: three things on tonight and Überrasch mich. Getting home (2026-11-27, [TRANSIT.md](TRANSIT.md)): with a home on the device the hero carries one quiet line, "Letzte Bahn heim 23:35" (only a real last connection; nothing for walking, no data or no home), and a fixed plan's page (`/v/[token]`) shows the full "Wie komm ich heim?" section for the winner until its evening is over (`plans.get` returns `winnerId` and the option's `lat`/`lng`/`endsAt`; `plans.mine` the same per option).
  - Voting v3 (2026-11-27, [SHARING.md](SHARING.md#voting-v3-2026-11-27)): the vote card is the vote itself, live: every option with who would come, a tap picks (several are fine), "Du bist dran" while your own pick is missing. The planner fixes or deletes it from the card, also without an account (the device that made it); everyone else can remove it from their plans. Plans you voted in or opened are here too, not only the ones you made.
- **Share sheet:** "Crew Bescheid sagen" once a crew exists.
- **Crew page** (`/crew`): the row "Jemanden dazuholen" opens the `ask` sheet `/crew-link` with the crew link as a QR code and *Link teilen*. The link opens `/c/<token>`: "Lena will dich in der Crew", one filled *Bin dabei*; signed out, the sign-in, which leads back to the page.
- **Account:** identity, settings and "Mein Place" only. Crew, *Folge ich* and *Gemerkt* are reached from the Pläne tab.

## Look

- Native sheets (`formSheet`) for every compose step: open a round, pick a list.
- Grouped rows on one surface, never a card per row. Cards stay for feed items.
- The one new motif is the **avatar stack**: overlapping bubbles on the brand's flamingo container (`AvatarStack`), each with a Kitbitz "Pointed Happy Bush" picked from the person's name (six colours, `assets/images/avatars/`). It marks people everywhere: crew strip, rounds, signals.
- Plum stays the deal colour: the "Noch 2 bis zur Freirunde" progress is plum, nothing else is.
- One filled button per screen. On the event page that stays the plan (or tickets); social actions are tonal.
- No counts of strangers anywhere. A round shows its own seats ("noch 2 Plätze"), which is a fact about the round, not a popularity number.

## Sign-ups (conversion)

Guests see everything and can open every link. The account is asked for at the moment it buys something, with copy that names that thing:

| Moment | What a guest sees | Ask |
|---|---|---|
| Event has open rounds | "Hier suchen Leute noch Leute." + *Mitkommen* | sign in, then age |
| Tap the bookmark | the sheet with the event on it, "Noch ein Tap, dann bleibt’s." | sign in; the bookmark is then set by itself |
| Tap *Folgen* | the nudge sheet "Verpass nichts von {{place}}." | sign in, then push permission |
| Open a shared list (`/l/<token>`) on the web | the full list, then "Mach deine eigene Liste" | sign in |
| After voting on the web | existing prompt, plus "Sieh, was deine Crew vorhat" | sign in |
| Open a crew link (`/c/<token>`) | "Lena will dich in der Crew." | sign in |
| Pläne has open rounds | the row "Leute suchen noch Leute zum Mitgehen." | sign in, then age |

`useGate()` (src/hooks/use-nudge.ts) opens the sign-in sheet for an action the person asked for; unlike the passive nudge it is never snoozed. The sheet shows what was tapped, and the action runs by itself after sign-in ([AUTH.md](AUTH.md#nudge)). How often each ask opens and ends in an account is counted ([AUTH.md](AUTH.md#counting-the-ask)).

Retention: crew pushes ("Lena plant was"), follow pushes, round pushes all deep-link into the app.

## Rules

### Offene Runde

- Host and joiner need an account, a name and an age (birth month + year, [AGE.md](AGE.md)) of 14 or more (owner, 2026-12-07; AGE.md rule 11). Asking to join respects the event's own age limit, as opening a round does (`fitsAge` in `rounds.open` and `rounds.join`; `rounds.around` and the event page offer no round at an event the viewer is too young or too old for).
- **Signed in without an age** on a round link: the page asks for the age ("Erst kurz dein Alter.") in place of "Die Runde gibt's nicht mehr"; `rounds.get` stays null until the account has one.
- **Two age pools that never mix:** under 18 and 18+. A round belongs to its host's pool; the other pool cannot see or join it. Enforced in `convex/rounds.ts`, not in the UI. Guests and people without an age only learn *that* an event has rounds.
- The host answers every request. Names of the others show only once you are in. First names only.
- **Rausnehmen** (2026-12-07, `rounds.kick`): the host can take out someone who is already in, from that person's row through the confirm sheet. The seat is free again and the person gets one push without a reason ("Du bist nicht mehr in der Runde"). It blocks nobody: that is *Entfernen* in the crew, or *Melden*.
- No chat. **Who:** up to three preset tags (`ROUND_TAGS`: Studis, Zum ersten Mal hier, Wir tanzen …). **Where:** the host picks the spot (`MEET_SPOTS`: Eingang, drinnen, a bar nearby to pre-drink from `rounds.meetPlaces`, bars and beer gardens only), the time (`MEET_LEADS`, minutes before the start; default 15) and a sign ("Wir tragen was Gelbes", `SIGNS`). A moved meeting point tells everyone in it. Meeting point, sign and people show only to people in the round. **Nothing about pre-drinking in the under-18 pool** (2026-12-07): no tag "Erst vorglühen" (`tagsFor`) and no bar nearby as a meeting point there, in the forms and on the server (`checkTags`, `checkMeet`, `rounds.meetPlaces`).
- **Quick messages** on the night (`rounds.say`, `SAYS`: Bin unterwegs · Bin da · 10 Min später · Wo seid ihr? · Schaff's nicht · Bin daheim): one row per person (`roundSays`, the latest replaces the last), a push to the others, from 6 h before to 6 h after the meeting time. Presets only.
- **"Bin daheim"** (2026-12-01, owner: positive only): the round's last message of the night, open from the meeting time to 14 h after it (`sayOpen(…, 'home')`). From `homeFrom` (the event's end, at the latest 3 h after its start; `rounds.get` → `homeFirst`) it is the filled button in the round page's bar, and the say sheet shrinks to Bin daheim · Bin da · Wo seid ihr?; once the other messages are over it stays alone. Others see "Daheim · 1:38" under the name; nobody is ever shown as not home yet. After saying it the bar offers *Auch per WhatsApp sagen* (the text "Bin gut daheim 🏠" straight into WhatsApp, else the share sheet). New builds send it through `home.say`, which also tells the crew (below), with one push per person for both; `rounds.say` takes it too. Older builds show nothing for a `home` message (their status and live-surface lookups ignore unknown keys), and their `canSay` is unchanged.
- **Crew-only rounds** (`crewOnly`): only the host's crew (same age pool) sees and joins it and hears of it by push; the host can open it for all (never back). They light no "Runde sucht noch 2" label.
- **Live surface:** from 3 h before the meeting time, people in a round get the iOS Live Activity "Runde" / the Android ongoing notification (countdown to the meeting, spot, "2 von 4 da", newest message), started on the device by `RoundLiveSync` (`src/live/round-live-sync.tsx`) when notifications are allowed. The device registers with `rounds.live`; every change (`say`, accept, leave, meeting point) goes out by APNs (iOS) or an Expo data message `{type:'round'}` (Android) via `rounds.sendLive`. It goes 3 h after the meeting. Android needs the store build with the `slots` native module (notification id 7032, beside Heimweg's).
- One round per person per event; 1–10 people in the host's group, 1–6 seats; 5 new rounds and 10 requests per person per day.
- **Pushes open the round** through its event, `/e/<event>?round=<id>`: new builds push the round page on top, builds from before v2 (no `/r` route) just show the event. Switch them to `/r/<id>` once `MIN_API_LEVEL` leaves those builds behind.
- Removing someone from the crew also hides the two from each other inside a round they are both in (people, names), and neither can join a round the other is in. *Entfernen* itself parts the two in every round they share (`partRounds`, rule `parting` in `convex/lib/social.ts`): in the remover's own round the other goes, with the neutral line of *Rausnehmen*; the other's open request there gets the usual no; a round the other hosts, or a third person's round the other is in, the remover leaves (removing someone must not be a way to throw them out of any round). The host only sees requests a yes would work for (`requestsOf`), and a yes to one person declines whoever else asked and can't be in a round with them. A yes that still reaches a request that no longer fits throws `unknown request`, the line every build has ("Die Anfrage gibt's nicht mehr"), and never says why. Quick-message pushes and the live surface's names ("who's here", the newest message) are filtered per person as well (`tell`, `pushLive`: one send per distinct state).
- **Hilfe** (2026-12-07, mock-up `docs/design/mockups/v145-heimweg-mitteilungen-hilfe.html`): for people in a round, one row after *Wer kommt* opens the sheet "Wenn was ist." (`/round/help`, `src/screens/round/help.tsx`): the event's awareness signals as its page shows them, with the source line (none: "Sprich das Personal an."); Notruf 112, Polizei 110, the Heimwegtelefon and, in a round of under-18s, the Nummer gegen Kummer, each a `tel:` row that only fills the dialler (a desktop browser shows the number as text to select); "Jemanden aus der Runde melden". Outside a line's hours its row does nothing and says "Gerade nicht besetzt" with the hours. Numbers and hours are one constant with its sources and the date they were checked (`src/utils/help-lines.ts`, tests beside it). The footer says what the app can't do: "mitda sieht nicht, wo du bist, und kann niemanden schicken."
- **A ban** takes the person out of every round and closes the rounds they host; the others hear "Die Runde fällt aus" without a name or a reason ([SECURITY.md](SECURITY.md#bans)).
- *Melden* is about one person (the host or a member), with a reason (`ROUND_REASONS`) and an optional note. It lands in the admin report queue as kind `round` with what the round was (`context`), so it outlives the round, and in the admin log; the queue offers *Runde schließen* (`rounds.adminClose`) and *Sperren*. Taking someone out of your crew hides you from each other in rounds too.
- **In Pläne** (`rounds.around`, 2026-11-30): the group "Offene Runden" lists up to 5 rounds of the next 7 days in the viewer's city that they could ask to join: a seat left, their age pool, not theirs already, nobody in it they removed, crew-only ones only for the crew; the crew's rounds first. Guests and people without an age get one row that says there are some (never a crew-only one), which opens the sign-in or the age question. No round that fits: no group.
- Rounds and requests are deleted a day after the event ends (`rounds.cleanup` checks the event's own end, so a festival's later days and a postponed event keep theirs; it also re-copies a moved start into `rounds.startsAt`). A round takes at most 50 open requests.
- **Known limit:** the age is self-declared and can be changed in the account, so the pools are a barrier, not a proof. Before launch: legal review, and consider locking the age once someone has used a round.

### Crew

- **Crew needs a yes from both** (owner, 2026-12-25). Your crew = the pairs in `crewLinks` (the crew link, an answered ask) and both yeses of "Gerne wieder?"; `crewOf` reads them. Until then people became crew by voting on the same plan, so anyone with a forwarded vote link saw who was out tonight.
- **Asking after a vote** (`src/screens/crew/asks.tsx`, mock-up [crew-yes.html](../design/mockups/crew-yes.html)): /crew lists the accounts of shared plans under *Mitgestimmt* (`crew.planned`, at most 12 not asked yet) with *Fragen*, which turns into "Gefragt", and a cross that hides the person. The other one gets the push "Max will dich in der Crew" (kind `plans`), a row under "Braucht dich" in Pläne and the request on top of /crew, one at a time: *Bin dabei* or *Nein danke* (undo in the toast). Yes: both are crew and the asker hears it. **A no is never told:** the asker goes on seeing "Gefragt". One ask per pair, 20 a day per person, at most one ask push a day to anyone. Rows (`crewAsks`) go after a year.
- **Under 18 and everyone else are not offered to each other** there (`mayAsk`; owner, 2026-12-25). An unknown age counts as 18+, and an age taken out again still counts, so leaving it out is no way around. The crew link, handed over in person, works across.
- From 14 (AGE.md rule 11): someone who says they are younger has no crew and is in none; a banned account is in none either.
- **"Neu in deiner Crew"** (2026-12-07): the other one's yes comes at any time, so each person is told once about everyone who is new. `users.crewSeen` holds whom a person was told about; `crew.out` returns the names not in it (`fresh`), and Pläne's crew group shows one row "Lena ist neu in deiner Crew" that opens `/crew`. There the new people lead the list with the mark "Neu", next to *Entfernen*, and opening the page stores them as known (`crew.seen`). In-app; the yes itself has its own push. Guests are in no crew and are told nothing.
- **Crew link** (owner, 2026-11-30: "a group link/QR is fine"): every account has one link `/c/<token>` (`users.crewToken`, made on first use by `crew.inviteLink`), shown as a QR code for the person next to you. Whoever opens it sees the owner's first name and says *Bin dabei* (`crew.acceptInvite`): the two are crew (`crewLinks`, one row per direction), and the owner gets one push. It links the opener with the owner only, not with the owner's other people. Up to 200 per person, 20 accepts a day. *Entfernen* deletes the link and stays stronger: for a removed pair the link "doesn't exist". **Known limit:** the link doesn't expire and can't be reset yet; a forwarded link lets a stranger in until the owner removes them.
- Plans are deleted after 90 days: until then their people are offered. A crew stays until someone removes the other.
- *Entfernen* is stored (`users.crewRemoved`) and works in both directions for good.
- "Crew Bescheid sagen": one push per plan to the planner's crew.
- **"Gerne wieder?"** (2026-11-29): the morning job keeps who was in a round together (`roundMates`, one row per person and other person). After answering the "Wie war's?" card, the card asks "Gerne wieder mit Lena und Max?"; only a yes is sent (`crew.again`). Both yes = crew, and the one who said yes first gets a push. A no or a one-sided yes is never shown. Unanswered rows go after 14 days, a yes stays. Removing stays stronger.
- **"Ich bin heute unterwegs"** (`crewOut`, one row per person and night): the switch pushes the crew once a night, optionally with tonight's event; crew members answer *Bin dabei* (`crew.joinOut`, a push back). Rows go after two days. Since 2026-11-30 every change also goes to the crew's iPhones as a silent push, repeated every 15 minutes while anyone is out, for the Crew widget ([SYSTEM_INTEGRATION.md](../design/SYSTEM_INTEGRATION.md#home-screen-widgets)).
- **"Bin daheim"** (2026-12-01, `home.say`, `crewHome`): late in the night (from the event's `homeFrom` when my night out or the one I joined has an event, else from 23:00; `crew.out` → `homeLeads`), anyone who is out or said *Bin dabei* to someone sees a row "Du bist unterwegs · Mit Tom und Ana" with *Bin daheim* in place of the switch. Saying it stores the time (one `crewHome` row per person and night, only the time, gone after two days) and pushes once to the people I was out with (`crewWith`: who joined my night out, and whose I joined), together with my rounds. The row turns to "Du bist daheim · 1:45 · Tom und Ana wissen Bescheid" with *Auch per WhatsApp sagen* below. Those people see "Tom ist daheim · 1:20" in place of his row; for the rest of the crew he is simply no longer out (also in the widget). A home said after 06:00 still counts for the night until 10:00. Copy never suggests that anyone watches out for you.
- **Crew plans** (`crew.upcoming`): fixed plans a member made or voted for the winner of, and rounds they host or are in, in the next 7 days, one row per event. Only members with `crewVisible` on, like the signals.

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
- **Crew beside the button:** "Maya folgt", "Maya und Lena folgen", from three on "3 Freunde folgen" (one line, ellipsized), with their avatars (`follows.crew`: first names of crew members following the place or the organizer, only with `crewVisible` on, like the friend signals). Shown to signed-in people only; it fades in beside the button, the line does not grow.
- **Push:** a new event is announced once (`announcedAt`) to the followers of its place and of its organizer, each person once (who follows both hears it under the place's name; the others under the organizer's). A place's followers hear of an event only when it is by the place's own organizer or entered by us: an organizer who is a guest at somebody else's Place (or at one without an owner) reaches its own followers, never the Place's (`placeHears` in `convex/lib/manage.ts`; series too). An event without a place still goes to its organizer's followers. A new deal goes to the place's followers only. Edits are not announced.
- **Bundled (2026-12-07):** `announce` only notes the item for its place and its organizer (`followNews`, one row per source); the first item schedules `follows.flush` ten minutes later (`bundleAt`, the window of event changes), which sends each follower **one** push for everything published since: the name as the title, "Neu: Quiznacht" for one item (its wording as before), "3 neue Events: A, B, C" or "2 neue Events und 1 neuer Deal: …" for several (`follow.news`, `newsArgs`). Ten events added at once are one push. No "im/in der": the name stands alone, because German can't guess the preposition. Something taken down within the window is left out. From 23:00 the push waits until 08:00 (city time) and carries what came until then. An event (or a series' next date) that starts before its bundle would go out is not held: the bundle goes at once, in the night too (`bundleAt` `startsAt`, `followNews.at`). Kind `places`. The flush reads the source's followers (up to 2000) and each one's account; for an organizer's bundle with items at a Place also each follower's own follows (`by_user`), to leave out who hears it under the Place's name.
- **Series:** a new series is told once ("Neue Reihe: Kneipenquiz", `eventSeries.announcedAt`, `announceSeries` after its dates were written), not per date; the push opens the next date. A series older than 14 days when this first runs is marked without a push (it was live before).
- Nobody known to be under 16 gets these pushes; an alcohol deal only goes to people known to be 18+ (AGE.md rule 8).
- **Ranking and filter:** an event of a followed organizer ranks like one at a followed place (×1.6, reason "Folge ich"; feed rows carry `organizerId`), and "Folge ich" in Extras keeps the events at followed places and by followed organizers. An organizer follow teaches no taste and counts for no place's hype.
- **"Folge ich" list** (`/following`): places open their page; an organizer has none, so its row carries *Entfolgen* (toast with undo).
- **Gone organizers:** nothing deletes an organizer or a place today; a suspended organizer, like a hidden place, drops out of the list, is not offered and is not announced, and the row stays for when it is back. Whoever adds deleting one must delete its `follows` (index `by_organizer`).

### Listen

- The first bookmark creates the list "Gemerkt". Up to 20 lists of 50 items. The 50 count what the list still shows: every new save first drops events that are over (6 h after their start, or at their end when that is later: an exhibition that is still running stays; `overAt` in `convex/lib/plan.ts`, the list page and the Pläne rail use the same rule) and things that are gone (`lists.toggle`, `currentItems` in `convex/lib/social.ts`), so a list never reads "full" while it looks empty. Something taken down for now stays in the list.
- Every list has an unguessable link `/l/<shareToken>`, readable without an account like a vote link. Past and unpublished entries drop out of the page.
- A list title is the only free text in all six features. It is visible only to people with the link. It goes through the name check ([SECURITY.md](SECURITY.md#names)), like display names and the names on a plan.

### Changes to events

- **Triggers:** cancelled, deleted (into the bin, also with its series or Place) or hidden by an admin (both read as cancelled, since 1.136), start moved by 30 minutes or more, another place. Nothing else; un-cancelling alone is silent. Never for events that already started or were never public.
- **Who:** signed-in people who saved the event, made a plan with it (open, or fixed on it), voted in such a plan, or host / asked to join a round there. Each once. Not followers. Deal codes are not included: a redemption belongs to a deal, not an event, and exists only once redeemed.
- **How:** every mutation that writes an event calls `eventChanged(ctx, before)` (`convex/changes.ts`): `manage.updateEvent`, `manage.setEventStatus`, series sync / skip / unskip / end, and the admin's approval of a reviewed edit. It stores what people last knew in `events.changeKnown` and schedules `changes.flush` 10 minutes later. The flush compares that with the event as it is then, sends one push (`pushTo`, opens `/e/<id>`) and clears the field; back where it was = no push. While the event is back in review the notice waits. A deleted event that is restored within the 10 minutes: nobody hears.
- **Push copy:** kinds `event.cancelled` (body = the venue's reason), `event.moved`, `event.newPlace` in `convex/lib/notify.ts`, in each person's language. No activity row (that list is the venue dashboard's). Who planned, voted or has a round there gets it as "Pläne und Runden", who only saved the event as "Places und Events" (the switches in Einstellungen). An account no push reaches (the web) gets the same as one mail ([MAIL.md](MAIL.md#where-push-cannot-reach-2026-12-07)).
- **Reason:** `manage.setEventStatus` takes an optional `reason` (`events.cancelReason`, max. 300), shown under "Abgesagt" on the event page.
- **Guests:** the vote page marks an option "Neue Zeit" / "Neuer Place" when `events.changed.at` is later than the plan (`plans.get` → `moved`); cancelled options already say "Abgesagt".
- Ending or shortening a series deletes a date only when no plan, list or round points at it; otherwise it is cancelled, so people hear.

## Data

| Where | Field | Notes |
|---|---|---|
| `events`, `eventSeries` | `solo?` | "Auch solo"; places use the tag `solo` |
| `events`, `deals`, `eventSeries` | `announcedAt?` | followers were told |
| `followNews` | source, items | what a place or organizer published and its followers have not heard yet; index `by_source`; deleted when the push goes out |
| `events` | `cancelReason?`, `changeKnown?`, `changed?` | Changes to events |
| `rounds` | eventId, hostId, adult, groupSize, spots, startsAt, tags?, crewOnly?, meet?, meetPlaceId?, meetLead?, sign? | v2 fields optional: older rounds read as the defaults |
| `roundSays` | roundId, userId, say, at | latest quick message per person; deleted with the round |
| `roundLive` | roundId, userId, platform, pushToken, activityToken? | devices showing the live surface; deleted with the round or on APNs 'gone' |
| `roundMates` | userId, mateId, eventId, day, wanted? | "Gerne wieder?"; yes rows are crew links |
| `crewOut` | userId, day, eventId?, joined[] | "Ich bin heute unterwegs" |
| `crewHome` | userId, day, at | "Bin daheim": the time only, never a place; gone after two days |
| `reports` | kind `round`, aboutId?, context? | round reports ([LEGAL.md](LEGAL.md#reports)) |
| `roundMembers` | roundId, userId, status (`pending`/`accepted`) | declined or left = deleted |
| `follows` | userId, placeId?, organizerId? | exactly one of the two; indexes `by_user`, `by_place`, `by_user_organizer`, `by_organizer` |
| `lists` | ownerId, title, shareToken, items[] | |
| `users` | `crewVisible?`, `crewRemoved?`, `crewToken?`, `crewSeen?` | index `by_crew_token`; `crewSeen`: crew members the person was told about |
| `crewLinks` | userId, mateId | crew by link or by an answered ask, one row per direction; index `by_user` |
| `crewAsks` | userId, mateId, planId, state (`asked` / `no` / `hidden`) | "Fragen" after a shared plan, one row per direction; indexes `by_user`, `by_mate` |
| `plans` | `crewNotifiedAt?` | |
| `votes` | index `by_user` | crew and account deletion |

Account deletion tells everyone in a round the person hosted that it is off (`round.off`, no name) and removes rounds, requests, quick messages, live registrations, round mates, crew links, nights out and "Bin daheim" times, follows, lists and visits (`removeUser`).

## Without reception

The phone keeps three things (native only, `src/utils/kept-night.ts`, storage in `kept-night-store.ts`), so a cold start in a cellar bar is not empty:

- **What is fixed next:** the first three fixed plans and rounds. Written by the Pläne tab whenever they change, and by `WidgetSync` when the app comes to the front or leaves, so it needs no visit to the tab. Open votes and invitations are not kept.
- **The running deal:** the redeem screen's own answer, while it is claimed or live. The redeem screen opens from it. Activating still needs a connection, and the code that changes every 30 s stays empty ("··") without one. An answer from the future (the phone's clock was turned back) is ignored. A guest has none: signing out forgets it.
- **The last ride home** per spot and night, from any "Wie komm ich heim?" that was answered.

After 2 s without a connection (8 s when nothing is kept) Pläne shows it under "Gerade nicht live. Stand 22:14." (`src/screens/plans/kept.tsx`), and Entdecken's offline message leads there. The tab comes back by itself with the connection.

## Code

- `convex/lib/social.ts`: pure rules with tests (age pools, the minimum age, round bounds, list items). `convex/lib/names.ts`: the name check.
- `convex/rounds.ts`, `crew.ts`, `home.ts` ("Bin daheim" for rounds and crew at once: `who`, `say`), `follows.ts`, `lists.ts`.
- Pushes go through `pushTo(ctx, userIds, key, args, url)` (`convex/lib/notify.ts`): the text is an entry in `TEXT`, written per recipient in German or English, with its kind (the switch it obeys and its Android channel, [SYSTEM_INTEGRATION.md](../design/SYSTEM_INTEGRATION.md#push-kinds-owner-2026-12-07)). No row in the venue dashboard's activity list.
- `convex/lib/roundLive.ts`: the live state and its APNs payload (tests).
- Client: `src/screens/round` (event section, round page, sheets), `src/live/round-*` (live surface), `src/screens/crew` (incl. `tonight.tsx`, `link.tsx`), `src/screens/plans/mates.tsx` ("Gerne wieder?"), `src/hooks/use-say-home.ts` + `src/live/home-nudge.tsx` ("Bin daheim", [TRANSIT.md](TRANSIT.md#arrival-nudge-gut-heimgekommen)), `src/screens/list`, `src/components/avatar-stack.tsx`; copy in `src/i18n/social/`.

## Open

- Legal review of open rounds for under-18s and of the DSA duties that come with list titles and reports.
- Naming a crew, and more than one crew.
- Resetting or expiring a crew link.
- `/c/` opens the app on Android only from the next store build (intent filter in `app.json`); older builds get the web page, which works the same.
- Following organizers without a place (Fachschaften).
