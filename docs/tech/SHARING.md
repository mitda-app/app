# Sharing & Voting

Product context: [../PRODUCT.md §3 P2](../PRODUCT.md#p2--sharing-link-first-whatsapp-native-as-fallback).

## Share sheet: two options, clear hierarchy

```
┌──────────────────────────────────────────┐
│  ★ Abstimmungs-Link teilen  (empfohlen)  │  ← Option A: primary button, full color, large
│    Freunde stimmen ohne App ab           │
├──────────────────────────────────────────┤
│  Als Bild & Text teilen                  │  ← Option B: secondary, muted/grey, smaller
│  für eine WhatsApp-Umfrage               │
└──────────────────────────────────────────┘
```

- A is pre-selected/visually dominant. B stays available, but less prominent. Never hide B.
- Both use the OS share sheet (WhatsApp, Signal, Telegram, …), so there is no WhatsApp API dependency.

## Option A — vote link

> **1.45 (2026-12-07):** a yes/no on one built evening, the planner's own link, a page that knows when its evening is past, honest refusals, plans kept until 90 days after their evening, and the plan in the server's first HTML. See [1.45](#145-2026-12-07) below; where older text on this page differs, that section wins.

> **"Noch mal?" (decided 2026-11-28):** a plan can also start from the morning-after card: right after "War super" it offers a vote on doing it again, made through the same `useSharePlan` and share sheet. See [VISITS.md](VISITS.md#nochmal).

> **Places in a plan (decided 2026-11-27):** an option is an event or a place (a bar, a bouldering hall), mixed freely. See [Places in a plan](#places-in-a-plan-2026-11-27) below; where older text says "event", read "option".

> **Voting v4 (decided 2026-11-27):** the vote page asks less and says more: who asks, tap first and name second, "Ich kann diesmal nicht", details before voting, deal progress, one main action. See [Voting v4](#voting-v4-2026-11-27) below; where v3 or older text differs, v4 wins.

> **Voting v3 (decided 2026-11-27):** several picks, a planner without an account, pushes, deleting. See [Voting](#voting-v3-2026-11-27) below; where the older text on this page differs, that section wins.

> **Plan tray (v3, 2026-11-26):** no compose mode any more. Every feed card (and the event page, and the iOS long-press menu) has a + that puts the event in an app-wide tray (`src/utils/plan-tray.ts`). A floating bar above the tab bar shows the count and, from 2 picks, the one blue action "Wer ist mitda?" → share sheet. Created tokens are kept on the device, so the **Pläne** tab (`plans.mine`) shows your plans as cards (options, votes, who voted) even without an account; signed-in users also see plans by `creatorId`.

> **Built (v2, 2026-11-25):** compose mode in the feed → share sheet with A (vote link, primary) and B (image & text, muted). `/v/<token>` vote page: pink brand look on web (native screen in the app), name + one tap per option, votes visible to everyone with the link, soft sign-up prompt after voting ([AUTH.md](AUTH.md)). Link preview via `generateMetadata` (server-rendered OG tags) with the share card from `GET <convex-site>/card?t=<token>` (Convex node action: satori + resvg, fonts embedded by `scripts/embed-card-fonts.mjs`). Votes go through `POST <convex-site>/vote` with a per-IP+plan limit (20 / 10 min, salted IP hash). Guest token persists in the keychain/keystore on native. Plans and votes are deleted after 90 days (daily cron). Universal links / App Links for `mitda.de` (`/v`, `/e`, `/p`, `/auth`): see "Deep links" below.

- URL: `https://<domain>/v/<share_token>`. The token is random, unguessable and non-sequential.
- The link preview (OpenGraph image + title) is the **share card of B in its wide size** (1200×630), so it looks good in WhatsApp even before anyone clicks.
- The web vote page must be **fast and work without an account or install**: static shell + one API call, with a target of under ~1 s on mobile. Since 1.45 the plan is in the server's HTML ([Server-rendered](#server-rendered)).
- Flow: open → enter a display name (remembered on the device) → tap an option → see the current results (votes within a plan are always visible, see [DATA_MODEL.md](DATA_MODEL.md#visibility-rules)).
- **After voting**, show a soft registration prompt with concrete benefits: get notified about the result, a reminder before the event, deals for this group. Never a hard wall.
- If the app is installed, universal links (iOS) and App Links (Android) open the same URL in the app.

### Guest voting

- A guest gets a random `guest_token` stored on the device (cookie/localStorage), plus a display name.
- One set of picks per token per plan (the guest can change it). Rate-limit per IP + plan.
- Manipulation is acceptable for friend plans (low stakes). Guest votes **never** feed public rankings of venues.
- On registration, link the existing guest votes to the new account.
- Delete guest data with the plan, or 90 days after the plan's evening at the latest (GDPR minimisation; [Kept until after the evening](#kept-until-after-the-evening)).

## Voting (v3, 2026-11-27)

Owner decisions: several picks per person; a planner needs no account to fix or delete; push is what an account adds.

- **Several picks.** You tap every option you would come to (like a WhatsApp poll), and the option most people can make wins; a tie goes to the earlier start (`leading`), or to the coin (see [Fixing a plan](#fixing-a-plan-146-2026-12-09)). One `votes` row per person and option. `POST /vote` takes the whole set (`eventIds`) and replaces the old one; an empty set takes the vote back.
- **One component, two places.** `useVote` + `VoteOptions` (`src/screens/vote/options.tsx`) are the vote page's options and the card in the Pläne tab: picture, when and where, price and deal, a bar (how many of the voters would come; only the option in front wears the accent), and the names. A tap shows at once and is sent after; on a failure it goes back and the error line says why. Everything is a live Convex query, so other people's votes appear by themselves.
- **Name.** Signed in: the account's first name, no field. Guests: the name field; picks made before a name is typed wait for it and go out when the field is done. The tab's card has no field: without a name it opens the vote page.
- **Planner without an account.** `plans.creatorGuest` is the guest token of the device that made the plan. `owns` (account or device) decides who may fix (`plans.lock`) and delete (`plans.remove`). On sign-in `users.claimGuestVotes` hands such plans to the account.
- **Deleting.** The planner deletes the plan for everyone: the link stops working, the votes go. Anyone else "removes it from my plans": their votes are taken back and the device forgets the link. Both ask first.
- **The Pläne tab knows every plan you touched:** the ones you made, the ones you voted in while signed in (`votes.by_user`), and the ones this device opened (the vote page remembers the token).
- **Pushes** (signed-in people with notifications on; `pushTo`, deep link `/v/<token>`):
  - the planner, once per person who votes for the first time: "Lena hat abgestimmt" / "Vorn: Kneipenquiz". Changes are silent, so is taking the vote back and voting again (one push per person and plan a day), the planner's own vote too.
  - everyone who voted, and the planner, when it is fixed: "Steht fest: Kneipenquiz" / "Fr., 20:00 · Bar X". Not to who fixed it.
  - A signed-in planner is asked for the OS permission in the share sheet ("Sag mir, wenn jemand abstimmt"); a guest planner gets the sign-in sheet with that promise when the share sheet closes.
- **Fixed.** The vote page's title becomes "Es steht fest.", the winner is marked, and a tap on an option opens its event.
- Known limits: a person who takes their vote back and votes again counts as new for the planner's push (bounded by the vote rate limit). Web has no push.

## Voting v4 (2026-11-27)

The page is opened by friends from a WhatsApp link, mostly on mobile web, without an account and without knowing mitda. v3 asked for a name before it showed why, and said little about who asks and what happens next. v4 changes the page, not the model: still several picks, still one live component in two places. What comes after the vote (account, app, result) is [CONVERSION.md](CONVERSION.md).

- **Who asks, and when.** The title is "Lena fragt: Wer ist am Freitag mitda?": the planner's name (`plans.creatorName`; not shown to the planner) and the evening, when every option is on the same one ("heute" for tonight; a night runs to 06:00, as `isTonight`). Without either it stays "Wer ist mitda?". Why: a link from a friend is answered, a link from an app is not.
- **Who answered.** "3 haben schon geantwortet" with the initials of everyone who answered (`answered`: picks or "can't come"), only above zero. These are your friends, so the number is shown (PRODUCT §4).
- **Tap first, name second.** No name field on top any more. A guest just taps; the pick shows at once. Only when an answer waits for a name does `NameBar` (`src/screens/vote/name-bar.tsx`) appear, pinned to the bottom above the keyboard: "Wie heißt du?", one field, "Fertig". Done sends the waiting answer and the bar goes. It is a question, never an error. A saved name or an account never sees it. Why: the name was the first thing on the page and the reason people left before doing anything.
- **A pick looks like a vote.** Your own name and initial join the option's line in the same frame, before the server answers (`withMe`: never twice once the server has it), and the whole card wears the pick, not only the check.
- **"Ich kann diesmal nicht."** A quiet row under the options: it clears the picks and sends `out: true` with no `eventIds` (`POST /vote`); tapping an option clears it again; no picks and no `out` takes everything back. Who can't come is named under it (`out`, `myOut`). Why: without it the planner can't tell "no" from "hasn't looked".
- **Details before voting.** Each option has a "Details" link under it that opens `/e/<id>` without picking. It is a sibling of the row's checkbox, not inside it, so screen readers get a checkbox and a link. The Pläne tab's card (`flat`) has neither this nor the "can't come" row; its header opens the vote page.
- **What you answered.** After voting, and on every return, the top says "Du bist dabei: Kneipenquiz, Bowling" or "Du kannst diesmal nicht.", with "Tipp nochmal, um’s zu ändern." It replaces the "Deine Stimme ist drin" toast, which was gone before it was read.
- **Deal progress** (v2, owner 2026-12-01: "the ladder"). An option with a group deal says how far it is while the vote runs, through all of the deal's tiers, not only the first: "Noch 2, dann: Runde Shots", then "Drin: Runde Shots. Noch 4, dann: Tisch + Pitcher", and at the top tier "Ihr seid genug: …". The line counts your own tap at once and cross-fades (`Swap`); a pick that takes the group onto a tier gives the success haptic instead of the selection one. Who picked it gets "Leute dazuholen" under it while a tier is still ahead; it shares the link with that goal as the message ("Kneipenquiz: noch 2, dann gibt's Runde Shots. Bist du mitda?"), because the person in the chat never sees our page before they tap. Fixed, the winner's badge says what its voters got ("Drin: Runde Shots"), else the first tier as before. The planner's push for a new voter says the deal when that vote moved it ("Ihr seid 4 bei Kneipenquiz. Drin: Runde Shots", or "…: noch 1, dann …"), else who is in front as before; nobody gets more pushes than before. Backend: a plan option's `deal` keeps its first tier at the top (older builds read that) and adds `tiers` (also on its alcohol-free variant); `ladder` and `dealNews` in `convex/lib/plan.ts`, tested. Why: the deal is the one reason to bring more people, so it is said where the people are counted, and the pull must not stop at the first tier, where the group has the most momentum. Not built, on purpose: "+1" counting (each friend voting for themselves is the loop; staff count at the door), live numbers in the link preview (chat apps cache it), pushes to voters. Known limit: the rounds' "Noch 1, dann: …" still shows the first tier only (`missingFor`).
- **One main action per state.** Planner with votes: "Festmachen". Planner without votes: share. A voter: none among the buttons (the next step is the card from CONVERSION.md); share and "Aus meinen Plänen entfernen" are plain. Deleting and leaving work as in v3.
- **The planner's name at the source.** `useSharePlan` sends `name` with `plans.create` (account first name, else the name saved on the device). When there is none, the share sheet asks once, "Von wem kommt die Einladung?" (`plans.setName`, and the name is saved on the device). The backend also takes the name the planner first votes with.
- **Counting.** The page counts its funnel anonymously (`track`, `src/utils/funnel.ts`; all steps in [CONVERSION.md](CONVERSION.md#funnel)): `open` (not the planner), `tap` (first of a visit), `name`, `voted` (first of a visit), `out`, `details`, `share`. `useVote` counts `tap` / `voted` / `out` from the Pläne tab's card as well.
- Known limits: on web the bar relies on the browser bringing a focused field above its keyboard (no `visualViewport` handling). Two people with the same name read as one in the "answered" initials. The weekday is not qualified, so a plan more than a week ahead still reads "am Freitag"; each option under it says its date from six days ahead (`formatShort`).

## Places in a plan (2026-11-27)

Owner decision: a plan can also hold places, mixed freely with events (the pub quiz, or just the bar?). Nothing else about voting changes: several picks, one live component, the same link.

- **Model.** `plans.placeIds` beside `eventIds`: together they are the 1–5 options, events first. A place has no time of its own, so a plan with a place carries the evening: `plans.at`. A vote row has `eventId`, `placeId` or neither ("can't come"), never both. When a place wins, `plans.winnerPlaceId` is set instead of `winnerId`. Plans of events only store none of this and behave as before; so does every plan from before places.
- **By option id.** Everything goes by the option's id, whichever kind: `optionOf` (`convex/lib/plan.ts`), `tally`, `leading`, `planState`. `plans.get` / `plans.mine` return one option shape with `kind: 'event' | 'place'`; `winnerId` and `myVotes` there are option ids of either kind. `POST /vote` still calls the picks `eventIds` (the wire name from before places); they are option ids.
- **A place as an option** has the place's name as its title, `startsAt = plan.at`, its categories, `priceLevel` ("€€" instead of a price), its picture, `lat` / `lng`, its deal when that is valid at `at`, and `closed`: its known opening hours say it is closed at `at` (`openAt`; unknown hours make no claim). `placeName` is empty, the name is the title. Creating the plan is never blocked by this: the option wears "Dann geschlossen" and the planner decides.
- **Taken down.** A place that is no longer published counts as cancelled, like an event taken down: it stays in the list struck through ("Nicht mehr verfügbar"), shows no picture, deal or position any more, and never leads or wins.
- **Compose.** The + is on every place card and row and on the place page (`PlanToggle` / `addToPlan(id, 'place')`); the tray is still one list of ids and knows beside it which are places (`src/utils/plan-tray.ts`).
- **"Wann?"** Only with a place in the plan. There is no step before the link exists: `useSharePlan` creates the plan with a default (`defaultAt`: today 20:00, or the next full hour once that has passed), and the share sheet lists what the plan holds (events with their time, places without) and shows "Wann?" above its buttons. When the plan's time is still tonight but its first event is on a later day, the sheet moves "Wann?" to that event's start once (`plans.setAt`): the next seven days (`DayStrip`) and the time (the platform's time picker). A pick moves the plan (`plans.setAt`) and shows at once; a place that is closed then is named under it. Only the planner sees it, and only until the first answer: a vote is a yes to that time. Why not a step of its own: the default is right for most plans made tonight, and one more sheet between "Wer ist mitda?" and the link costs plans.
- **Everything after.** The vote page, the share card and text, the Pläne tab's cards, "Steht fest" (a place that won: just the time, the title is the place), "Als Nächstes", the way home (from the place's position) and the calendar entry (it links to `/p/<id>`) take a place as an option or as the winner.
- **What a place vote means elsewhere:** a crew signal for the place (`crew.signals`), a taste signal for its categories (`taste.mine`), and it counts for the place in hype the way an event vote counts for an event (`hype.recompute`).
- Known limits: all places of a plan share one time. "Überrasch mich" evenings are saved and shared on their own link, `/a/<token>`, not as a plan (2026-11-28, [SURPRISE_ME.md](SURPRISE_ME.md#v2-2026-11-28)); before that it had no "Das machen wir": its evenings are a sequence of stops at different times, a plan is a choice between options at one ([SURPRISE_ME.md](SURPRISE_ME.md)); its place stops can go into the tray one by one with their +. The time can't be changed once someone has answered (delete the plan and make a new one). The day strip offers seven days; `plans.create` itself takes any time up to 90 days ahead.

## 1.45 (2026-12-07)

### One evening, yes or no

"Das machen wir" in Überrasch mich asks the group about one built evening ([SURPRISE_ME.md](SURPRISE_ME.md)). Mock-up: [../design/mockups/v145-plaene-ueberrasch.html](../design/mockups/v145-plaene-ueberrasch.html), section B.

- **Entry point.** `plans.createEvening({ citySlug, stops, age?, guestToken?, name? })` → share token. `stops` are exactly what `evenings.create` takes (1–4 published stops of one city in order, `checkStops`); an event stop's `at` must lie within the event itself (its start to its end, `duringEvent`), else `bad time`: voters read that time. Then `rememberPlan(token)` and open `/share/<token>`, as `useSharePlan` does after `plans.create`. `plans.create` takes 1–5 options since 1.47 ([One thing, and the plan tray](#one-thing-and-the-plan-tray-147-2026-12-13)).
- **Model.** The plan stores the stops (`plans.stops`, the shape of `evenings.stops`) and its **first stop is its one option** (in `eventIds`, or `placeIds` with `at`). So "Bin dabei" is a vote for that option and "Ich kann diesmal nicht" is `out`, both through the unchanged `POST /vote`; `tally`, `leading`, `plans.lock` (needs one yes), `plans.remove`, the pushes, `users.claimGuestVotes`, visits and the vote signals (crew, taste, hype: a yes counts for the first stop) work without knowing the kind.
- **What the queries return.** `plans.get` / `plans.mine` add `evening: { stops } | null`. A stop has `_id`, `kind`, `at`, `end`, `title`, `placeName`, the price fields, `categories`, its picture, its `deal` (as an option's) and `gone` (taken down since: it keeps its place, `title` is null). The one option then stands for the whole evening: its `title` is the stops joined ("Aaltra → Lienau’s Pub → Indie Disko"), its `deal` the first deal on the way, `lat` / `lng` the last stop's (the way home starts there), `endsAt` the last stop's end; `startsAt` stays the first stop's. An older build shows it as a vote with one option of that title, which still reads right.
- **Over** counts from the last stop (`planState` takes the plan's `evening`), on the server too.
- **Vote page** (`src/screens/vote/evening.tsx`): the headline is the vote's ("Samstag. Wer ist mitda?"), under it "Lena fragt."; one card with the stops in order ("Stopp 2 · ab 20:30", name, "ab 4 Personen: …", price; a tap opens the stop's page); then "Bin dabei" with who is in and the evening's deal, and "Ich kann diesmal nicht". While fewer say yes than the first tier needs: "Für 4+ fehlt noch einer." (`shortOf`, tested); after that the ladder's own lines. Fixed or past: the same without the checks. The page stays the light flamingo poster in dark mode, as every vote page.
- **Share sheet** (`ShareSheet`): headed "Frag deine Leute." with the day and the stops, the link as the filled action and "Als Bild & Text teilen" as the one quiet alternative (no "Zur Abstimmung", crew push or push permission there). Its text for picture & text is the stops and the link, without the poll tip.
- **In the Pläne tab** (Writers' Room 2026-12-07: the vote card's frame, the vote page's own stop rows, no new tile). Open: the card's header counts everyone who answered, then the day, the stops in order (`StopRow`, shared with the vote page: "Stopp 2 · ab 20:30", name, deal line, price), then "Bin dabei" (who is in, how far the deal is) and "Ich kann diesmal nicht" as two rows that answer in place (`src/screens/plans/evening-rows.tsx`). Fixed, under "Als Nächstes": the hero lists the stops with their times instead of one title, opens and shares the plan (`/v/<token>`), and "Route" goes to the first stop. "Festmachen" confirms with the joined title; `planState(plan, now)` gets the whole plan; "Wann?" never applies (`plans.setAt` refuses). The share card picture (`convex/card.tsx`) has its own layout for it in both sizes ([Option B](#option-b--image--text)).
- Known limits: the first stop carries the vote, so when it is taken down nobody can answer any more (the page lists the stops and says the vote is closed).

### Braucht dich

Mock-up: [../design/mockups/v145-plaene-ueberrasch.html](../design/mockups/v145-plaene-ueberrasch.html), section A. The group holds everything that waits on me and sits after "Als Nächstes" and the crew, before the tray and "Läuft". An open vote lives in exactly one of the two groups; "Läuft" keeps the votes I have answered.

- **Three kinds, in this order:** my own vote that is ready to fix (the live vote card, badge "Bereit", with "Festmachen"); round requests (rows, accounts only); someone else's vote that waits for my answer (the live card itself, "Du bist dran", answered in place). A vote of my own never waits for my answer: until it is ready it sits in "Läuft".
- **Ready to fix** (owner decision): it is mine, it can be fixed (a yes is in), someone other than me has answered (`answered` minus my own answer; review 2026-12-07: my own yes alone is not "votes are in"), and the earliest option still on starts within 48 hours, the day itself included. `needOf` in `src/utils/plans-tab.ts` (tested) says per vote `fix`, `answer` or `none`. "Festmachen" stays on every vote of mine with a yes, as before; "Bereit" only says it is time. The confirm is the app's own sheet (`confirm()`).
- **Nothing moves under the thumb.** While the tab is in front a vote keeps the group it was first seen in (`holdNeeds`): answered, the card stays and only its badge changes; a vote that turns ready while I look stays in "Läuft" with "Bereit". It is sorted again as soon as the tab leaves the front (another tab, or a page or sheet over it), so it is in order on return.
- No count on the header, no tab badge, no "Alles erledigt": with nothing waiting the group does not exist. Guests get their device's votes here; round requests need an account.

### Calendar

"In den Kalender" for something fixed is built in one place, `planEntry` (`src/screens/plans/calendar.ts`), for the Pläne hero, the vote page in the app (new: a button under the plan's actions once it is fixed) and the web's `NextStep`.

- **Location:** the Place and its address. `plans.get` / `plans.mine` return `address` per option and per stop for that (additive, null when there is none); against a backend from before, the entry falls back to the Place's name and the city.
- **Notes:** the link back to the plan (`/v/<token>`); a round's entry links its event. An evening plan is **one entry** from its first stop to its last stop's end, at the first stop, with one line per stop ("20:30 Lienau’s Pub") above the link; its UID is the plan's token, a single winner keeps the event's id.
- **Reminder** (Writers' Room, no setting): one, two hours before the start (`ALARM_MIN`, `src/utils/ics.ts`): a `VALARM` in the .ics file and an alarm in the iOS editor. Android's insert intent carries none; the calendar app applies the person's own default there.

### Manage link

A planner without an account is only known by their device's guest token, and on the web that is one localStorage entry: cleared storage or another in-app browser, and "Festmachen" and delete are gone. Writers' Room outcome: it is called **"Dein eigener Link."**, it is offered on the plan itself (the web vote page, to a planner who is not signed in, right under the plan's actions, from the first time they see their plan), and it says plainly what it is for and "Gib ihn nicht weiter." No word that promises safety.

- `plans.manageKey({ token, guestToken })` (planner only, 10 an hour per plan) returns a fresh 128-bit key; the plan keeps only its salted hash (`plans.manageHashes`). **A new link ends the old one** and throws out every device that came in by an earlier link (`newManageLink`; the device that asks stays): that is how a leaked link is taken back, and the card says so. The link is `/v/<token>#k=<key>`: behind the `#`, so it reaches no server and no log.
- Opening it calls `plans.claim({ token, key, guestToken })`: the device joins `plans.managers` (newest 5), which `owns` accepts beside the creator. **A key works once** (`spendManageKey` drops its hash), so a link pasted into the group chat makes one more planner at most. A claim never sets `creatorId`: only the creating device's own sign-in does (`users.claimGuestVotes`), so nobody gets the voters' pushes by opening a link. A wrong or used key returns false instead of throwing, so the attempt stays counted: 20 an hour per caller and 60 per plan. The page takes the key out of the address bar at once and says "Das ist wieder dein Plan." or that the link no longer works.
- The card (`src/screens/vote/manage-link.tsx`) needs two taps (get, then share or copy): a browser only shares or copies right inside a tap.
- Review 2026-12-07: keys were reusable, a claim could make an account the plan's, and nothing could be taken back; all three fixed as above, the pure parts tested (`convex/lib/plan.test.ts`).
- Not built: the same for saved evenings (`/a/<token>`), offering it in the share sheet.

### Past, and refused

- The vote page knows three states: open, fixed, and **over** (`planState`, the rule the Pläne tab uses). Over and still open: "Schon vorbei." / "Das war am Sa., 14.11. Abstimmen geht nicht mehr.", no checks, no share button, no offer. Over and fixed: the winner's headline with "Das war am …". `plans.vote` refuses with `plan over`.
- Every refusal has its own line (`refusal` in `options.tsx`; `postVote` passes the server's reason through): too many votes in a short time, closed, over, full (50 answered, said as that: trying again can't work), an empty name or one over 30 characters (one line for both), a name the names rule refuses, no network. Only an unknown failure still says "try again".

### Kept until after the evening

`plans.endsAt` is the plan's evening (its last start; an evening plan: its last stop's end; never before the plan was made), set by `plans.create`, `createEvening` and `setAt`. The daily cleanup deletes a plan with its votes **90 days after `endsAt`** (index `by_ends`), not 90 days after it was made, so a vote on a festival four months ahead is still there when it happens. Plans from before the field get it in the same cron, 50 a run. An event moved later after the plan was made does not move `endsAt`; 90 days cover that.

### Server-rendered

Expo Router 58 has data loaders and server rendering without a flag for `web.output: "server"` (checked against the installed package: the `unstable_` options are deprecated no-ops). `src/app/v/[token].tsx` exports `loader`, which reads `plans.get` without a device or account (1.5 s at most, shared with `generateMetadata`, so one query per request). The server's HTML holds the whole page: who asks, the options or stops, who answered.

- `VotePage` starts from that plan (`initial`) and switches to its live query as soon as it answers; what belongs to the viewer (their picks, "Dein Plan", the planner's buttons) fades in over a page that is already there. A slow or failed loader gives the skeleton as before.
- Only the server's HTML uses the loader. Opened inside the running app (web navigation, native), the page takes the live query alone, since asking the web server first would add a round trip (`VoteRoute`).
- The server knows no window width: its HTML is the one-column page, and a desktop moves to two columns once it has hydrated. English visitors render fresh, as on every page (`+html.tsx`).
- Not measured yet: the ~1 s target on a real phone. The loader response is `no-store`.

## Fixing a plan (1.46, 2026-12-09)

- **A tie of two is tossed for.** Festmachen with exactly two options sharing the most votes (`tied` in `convex/lib/plan.ts`) opens the coin sheet (`/coin`, `src/screens/plans/coin.tsx`) instead of the plain confirm. The coin's faces are the two options' pictures (their brand art without one). "Münze werfen" tosses it; where it lands wins, the sheet says so ("Entschieden.") and its button turns into Festmachen for that one. A tap on the coin tosses again; swiping down leaves the vote open.
- **The server takes the coin's pick:** `plans.lock` has an optional `winnerId`. It counts only when it is one of the tied options; otherwise, and for builds before 1.46 that send none, `leading` decides as before (the earlier start).
- A tie of three or more keeps the plain confirm (the earliest start wins): a coin has two sides.

## One thing, and the plan tray (1.47, 2026-12-13)

A tester did not know what the bar above the tab bar was, nor that a vote needs two things. Owner decisions: the rule goes, the bar shows what it holds. Mock-up: [../design/mockups/plan-tray-crew.html](../design/mockups/plan-tray-crew.html).

- **One thing is enough.** `plans.create` takes 1–5 options. A plan with one option is an ordinary vote with one option and "Ich kann diesmal nicht": nothing else on the server knows the difference, and an older build shows it as it always showed a vote. Older builds never send fewer than two. The error code keeps its name (`2–5 options`). The action reads "Wer ist mitda?" whatever the count (owner, 2026-12-13: a second label for one thing, "Wer kommt mit?", only raised the question why it changes).
- **The plan bar** (`src/screens/feed/plan-bar.tsx`) shows the picks as pictures, a quiet free place with a plus beside a single one (a filled tile; the dashed outline was dropped), and the action. No X. **The pictures and the action open the same sheet** (owner, 2026-12-13: never two sheets for one thing). Words ("Dein Plan", "2 zur Wahl") only for one or two picks on a screen with the room; from four picks the pictures move closer. A sixth pick is refused with a toast.
- **A pick brings its look** (`PlanFace`, `faceOf`): the card it was picked on hands its picture, name, time and deal to the tray, so the bar and the sheet draw it without a query. Picks made elsewhere (an event page) are asked for (`usePlanItems`).
- **The plan sheet** (`/plan`, `src/screens/plans/sheet.tsx`): the way to the evening as three points (collected, ask your people, it's on; the last one is the deal when a pick has one), the picks with remove and undo, one or two more things from the day Entdecken shows ("Noch was zur Wahl?"), the action, "Plan leeren" with undo. Until the first plan has gone out (tip `ask`), three lines under the action say what happens next. Its action makes the plan and **the same sheet turns into its sharing** ("Dein Plan steht.", `useShareBody`: the content of `/share/<token>` as the props of one `Sheet`); no second sheet opens. `/share/<token>` stays for a plan that already exists (an open vote on Pläne, "Noch mal?"). It closes itself when the last pick is taken out.
- **Why the track looks as it does** (owner asked for the psychology): the first point is already done and the line already runs towards the second (a task under way gets finished more often than one at "step 1 of 3"); only the next step is bold; the end names the reward, not the admin.
- **The first tip** (`vote`) now points at the bar on the first pick ("Das ist dein Plan"), not at the action on the second.
- **The share sheet shows the same rows** (owner, 2026-12-13): each option with its picture, name, time and place (`PlanThumb`, `ListRow`), where it used to list them as lines of text; one evening shows its stops with their times under the day word.
- **A sheet taller than the screen scrolls** (`Sheet`): on iOS a fit-to-content sheet has no scroller, so a plan with five options, "Wann?" and the name field ran off the screen with no way to reach the rest. Past the screen's height the sheet now takes that height, scrolls what is above its actions and keeps the actions pinned.
- Not built: the same track on the open vote's card in Pläne (drawn in the mock-up).

## Option B — image & text

- **Share card image (1.45, mock-up [../design/mockups/v145-karte-schild.html](../design/mockups/v145-karte-schild.html) §A):** `GET /card?t=<token>&f=p`, 1080×1350, only for "Als Bild & Text teilen". The link preview stays `GET /card?t=<token>`, 1200×630: a 4:5 preview would be cropped. It is the "Wer ist mitda?" poster set taller (`convex/card.tsx` `ChatCard`, words and fitting in `convex/lib/card.ts`, tested):
  - **Headline:** the day over the question, "Fr., 11.12." / "Wer ist mitda?". The day only when every option is on one night (the 06:00 rule); otherwise each line says its weekday. No planner name: the chat shows the sender, and a forwarded picture must not carry a name. No votes, no counts.
  - **Options** as numbered lines in the plan's order, so the numbers are those of the pasted text: the title in the display font, under it "20:00 · Weltecho · Kostenlos"; a place has its kind and price level there ("20:00 · Bar · €€€"); the deal as the plum mark of the feed's cards ("4+ Runde aufs Haus"), in the wording `plans.get` already gives for the planner's age (under 18: alcohol-free). An option taken down says "Nicht mehr verfügbar".
  - **How many:** up to four, as many as fit, the rest "+ 1 weitere im Link". Up to three use the bigger size; the lines share the height between headline and foot evenly. A title too long for two lines goes one size down, then is cut at the end of a word or hyphenated part, with nothing but letters before the ellipsis. The type never shrinks further.
  - **Foot:** the picture cannot be tapped, so the address is on it to type, with the plan's [short code](#short-code): "Abstimmen: mitda.de/v/k3x9wq2m" / "Geht ohne App.", on one line at 52 units (48 or 44 for a code of wide letters). Only when no code can be had does it fall back to "Abstimmen ohne App:" over the long link on a line of its own. Both are two lines, so the address costs no option.
  - **Readable in the bubble:** the picture is about 260 pt wide there, so nothing is set under 44 of 1080 units or under 0.85 opacity.
  - **One evening** (yes/no) has its own layout in both sizes: the day and the question, then the stops in order under their times (an ink pill in place of the number), with place, price and deal mark in portrait; the wide card has the times and titles and the first deal's mark, no foot (the preview is the link).
  - **How it is fitted:** the renderer cannot say how a text broke, so the card measures with it: a title's lines by rendering the title alone and reading the height, the number of options by rendering the card without a fixed height. Each text is measured once per size and width in a render (the counts and sizes tried ask for the same titles), a title that must be cut is halved towards its longest fitting cut instead of tried word by word, and the lines that were measured are the ones drawn.
  - Known limits: a perk too long for one line ends in the renderer's own ellipsis.
- **Text** (copied to the clipboard / passed to the share sheet), e.g.:

  ```
  Was machen wir Freitag? 🗳️
  1) Kneipenquiz @ Bar X – 20:00, kostenlos
  2) Konzert @ Atomino – 21:00, 12 €
  3) Bowling – 4er-Deal: Runde aufs Haus
  (Tipp: als WhatsApp-Umfrage einfügen)
  ```
- WhatsApp's share intent **cannot pre-fill native polls**. The user creates the poll and pastes the option lines. Keep the option lines short so they fit poll options.
- Optionally add the link (A) at the end of the text, which gives people one more chance to land on the web.

### Short code

The long link cannot be typed off a picture: 22 characters, with l/I and 0/O side by side. So every plan also has a short code (1.45, review 2026-12-07).

- **Shape:** 8 characters from `abcdefghjkmnpqrstuvwxyz23456789`: lowercase letters and digits without 0, o, 1, l and i (31 characters; `CODE_ALPHABET`, `isPlanCode`, `newPlanCode` in `convex/lib/plan.ts`, tested). A share token is 22 characters, so the two shapes never overlap.
- **Where it comes from:** `plans.code` (optional, index `by_code`), drawn with the plan (`insertPlan`) and checked against the index, so it is unique among the plans that exist. A plan from before gets its one the first time its chat card is drawn (`plans.ensureCode`, internal).
- **What it opens:** `/v/<code>` is the same page as `/v/<token>`. The backend's lookup by token takes a code as well (`byToken` in `convex/plans.ts`), so `plans.get`, the server-rendered route, the link preview and `/card` answer to it. The route (`src/app/v/[token].tsx`, `ByCode`) then runs the page on the plan's link (`plans.get` returns `token`, and `code`): the device remembers the link, votes and shares with it, so the Pläne tab and everything that goes by the token stay as they are. An unknown code is the page's "not found".
- **What it grants:** what the link grants (see and vote), nothing more: fixing and deleting still need the planner's device, account or own link. 31^8 is about 850 billion codes; with plans in the thousands a guess hits one in hundreds of millions, and the vote route's limits apply as for the link.
- **How long:** as long as the plan (deleted by the planner, or 90 days after its evening). It never changes and is never handed to another plan while the plan exists. Known limit: no record of codes of deleted plans is kept, so a later plan could in theory draw the same code (one in 850 billion per draw).
- The pasted text and the link share keep the full link: they are tapped, not typed.

## Story: an event or an open round in an Instagram story (2026-12-01)

Owner decision 2026-12-01, mock-ups: [../design/mockups/story-and-home.html](../design/mockups/story-and-home.html) §1–3.

- **Where.** "Teilen" on an event page (`ShareButton` with `story`) and the new "Teilen" in an open round's action bar (inside, before the night, seats left, not a crew round). When Instagram can take a story, the button opens the platform's own menu (`ShareMenu`: SwiftUI menu on iOS, the Compose menu on Android) with **Link senden** (the system share sheet, as before) and **In deine Story** ("Link wird kopiert"). Otherwise the button shares the link straight away, as before; the web never offers a story. An event page whose bar holds a deal moves "Teilen" into its ··· menu; "In deine Story" sits next to it there (`useStoryShare`). It is a menu, not a share UI of our own: the system share sheet stays the way to send a link.
- **What Instagram gets.** Two PNGs drawn by the server (`GET /story?k=e|r&id=…&p=bg|sticker`, `convex/card.tsx` `story`, copy in `convex/lib/story.ts`, tested): a 720×1280 **background** (9:16; 1080×1920 until 2026-12-09, halved in time and bytes, Instagram scales it) (the event's own photo, darkened at top and bottom where Instagram's buttons sit; the flamingo → plum gradient without a photo or with `noImage`) and a **sticker** the person can move, turn and resize (flamingo card: the photo band in the feed's 2:1 with the owner's focus point and whole/fill, date · time · place, the title in Unbounded, "Kommt wer mit?", the plum hem with the first deal tier "4+ …", the wordmark and mitda.de). A round's sticker shows the seats as filled and dashed dots, "Offene Runde: wir sind 3, noch 2 Plätze.", the meeting spot when it is at the event (a pre-drink place is left out), and the hem "Noch 1, dann: …" only when the people who join can reach it; under-18 rounds use the alcohol-free perk or none. **No person's name, ever**: a story is semi-public. Crew rounds, cancelled events and unknown ids are 404. Fixed German copy, like the share card. Same IP limit as `/card` and `/og`, cached 5 minutes. A framed photo sits in the band as in the feed's card: the focus point, whole/fill, and since 1.45 the zoom (`placement` from `src/utils/photo-fit.ts`, with the photo's shape read from its own header, `imageSize`). The background keeps the focus point only.
- **The Place's own sentence** (2026-12-21). From "Text zum Posten" ([MANAGE.md](MANAGE.md#a-text-to-post)) the sticker carries the Place's sentence in place of "Kommt wer mit?": `posts.used` stores it, the picture is asked for with `&own=<hash of the sentence>`, and the server reads the sentence from the event's `postTexts`. A request still cannot put words on it.
- **Waiting.** The server draws both pictures on the first tap, a few seconds: a toast says "Story wird vorbereitet …" at once. The pictures are kept for five minutes, so a second tap hands over at once. They are not fetched ahead of the tap: pictures are limited per IP and a campus shares one. The sticker's photo is the band's CSS background, placed in pixels: as an `<img>` satori clipped it with an upright box on the tilted card, which showed as ink wedges at the corners.
- **Hand-over.** `shareStory` (`src/utils/share.ts`) downloads both PNGs to the cache and calls the local module `modules/story-share`. iOS: the two pictures go to the pasteboard (`com.instagram.sharedSticker.backgroundImage` / `stickerImage`) in one item that also holds the link as plain text, expiring after 10 minutes, then `instagram-stories://share?source_application=<id>` opens the composer (`LSApplicationQueriesSchemes: instagram-stories` in `app.json`). Android: the intent `com.instagram.share.ADD_TO_STORY` to `com.instagram.android` with the background as data, the sticker as `interactive_asset_uri`, both through the module's own `FileProvider` (cache only) with a read grant; the link goes to the clipboard. Instagram can't fill in the link sticker, so the person pastes it there ("Link wird kopiert" says so up front). A failure (offline, Instagram refused) is a toast.
- **Meta app id (set 2026-12-01).** Instagram asks every app that sends stories for its Facebook/Meta app id: `EXPO_PUBLIC_META_APP_ID` (public, ships in the app), set in the EAS environments development, preview and production and in `.env.local`. **Empty = the story is hidden everywhere** and "Teilen" behaves as before. Needs a new dev build (the module, the iOS query scheme, the Android `<queries>`).
- **Tracking.** The link in a story carries `?src=story`. The event and round routes count an open with it as `use_storyOpen`, the hand-over as `use_shareStory` (once per app session each, [NUMBERS.md](NUMBERS.md#what-people-use)), both on the Numbers page.
- **Not built, on purpose:** votes and places as stories, Snapchat (needs its own SDK), TikTok and WhatsApp Status (no sticker API), the sharer's name on the sticker.

## Measuring

Track A vs. B usage and conversions (vote page opens → votes → registrations) with privacy-friendly analytics. Revisit the hierarchy with data.

Built in 1.45: two anonymous day counts through `POST /funnel` (`SHARE_STEPS` in `convex/lib/pulse.ts`), read on the admins' Zahlen page next to the vote page's funnel ([NUMBERS.md](NUMBERS.md#the-page), [CONVERSION.md](CONVERSION.md#funnel)).

- `planLink`: a plan's link went out. From the share sheet's "Link zur Abstimmung teilen" and from the vote page (its share button and "Leute dazuholen"); `shareLink(path, title, 'planLink')`. Such a share no longer counts as the generic `shareItem`, so nothing is counted twice; the vote page's own `share` step stays the tap.
- `planImage`: the picture and text went out ("Als Bild & Text teilen").
- **Only when it went out, as far as the app can know.** iOS and the web say when the share was dismissed: not counted. Android never says, so an opened sheet counts. The picture's share on iOS and Android does not say either (shortcut in `src/screens/share/index.tsx`), so a closed sheet counts there too: `planImage` reads a little high against `planLink` on iOS. A desktop browser has no system share (the link is copied, the picture opens in a tab): neither is counted.
- Every send counts, not once per session, so the week's sum is PRODUCT §11's "share cards sent per week". The off switch holds: both go through `track` ([NUMBERS.md](NUMBERS.md#the-off-switch)).

## Deep links (mitda.de)

- App config (`app.json`): bundle id / package `de.mitda.app`, iOS `associatedDomains: applinks:mitda.de`, Android `intentFilters` with `autoVerify` for `/v/ /a/ /e/ /p/ /auth/ /invite/`.
- Verification files: `APPLE_TEAM_ID=… ANDROID_CERT_SHA256=… node scripts/well-known.mjs` writes `public/.well-known/apple-app-site-association` and `assetlinks.json` before `expo export`. The `Dockerfile` runs it: set both as **build variables** in Coolify, or the site serves 404 there and every link opens the browser, the app installed or not. `scripts/web-server.mjs` serves the Apple file as `application/json`. Check: `curl -i https://mitda.de/.well-known/apple-app-site-association`.
- They only work once `https://mitda.de` serves the web app over HTTPS and a build with these entitlements is installed. Until then links open in the browser, which is the intended fallback.
- `EXPO_PUBLIC_WEB_URL=https://mitda.de` makes shared links use the domain.

## Rate limit caveat

Two places read the client IP, and both trust the reverse proxy in front of Convex:

- **HTTP actions** (`/vote`, `/funnel`, `/report`): `clientIp` in `convex/lib/rateLimit.ts` takes the **rightmost** `X-Forwarded-For` entry, the hop the proxy appended (anything left of it came from the client), else `X-Real-IP`.
- **Public functions** (`plans.create`, `hype.seen`, `transit.*`, `homeReminders.start`, and Convex Auth's own per-IP limits on sign-in): `ctx.meta.getRequestMetadata().ip`, which the backend takes from the **first** `X-Forwarded-For` entry, else the socket peer (`caller` in `rateLimit.ts`).

So the proxy must **overwrite** `X-Forwarded-For` with the peer address, not append to it (nginx: `proxy_set_header X-Forwarded-For $remote_addr;` and `X-Real-IP $remote_addr`; Caddy's `reverse_proxy` does this by default for clients outside `trusted_proxies`; Traefik needs `forwardedHeaders.insecure` off and no trusted IPs for the entrypoint). Then first and last are the same, real address. Without any forwarding header every caller would be the proxy's own IP, and all signed-out limits would be shared. The backend ports 3210/3211 are bound to `127.0.0.1` (`docker-compose.yml`), so nobody reaches the backend around the proxy.

Signed in, limits count per account; signed out, per IP hash, with a bigger allowance because a group on one café Wi-Fi shares an IP. `plans.create`: 20 an hour per account, 60 per IP.
