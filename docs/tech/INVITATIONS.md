# Einladungen: what a person starts themselves

Product context: [../PRODUCT.md §7](../PRODUCT.md). Decided with the owner on 2026-12-14. Mock-ups: [einladungen.html](../design/mockups/einladungen.html) (the idea, the invitation page, where it shows) and [einladungen-2.html](../design/mockups/einladungen-2.html) (the tip, the category search, the sheet built on the plan sheet, reservations).

**The idea.** Places and organizers make events. People make *Einladungen*: a party at home, a birthday in a Place, football in the park. An invitation is a link, like a vote, so guests need no app and no account. In the code it is a `gathering` (the table `invites` is the team's).

## What is built (slice 1, 1.51)

- **Start** from three places, all into the one sheet `/gather`: the + on Pläne (`GatherStart`: a glass + at the top on iOS, a disc on the web, the extended FAB on Android; the system's tip `gather` points at it once), "Hierher einladen" under a Place's deal (`/gather?place=<id>&placeName=<name>`), and "Nichts dabei?" under Entdecken's evening rows.
- **The sheet** (`src/screens/gather/sheet.tsx`) is the plan sheet's parts (`Track`, `NextSteps` from `src/screens/plans/sheet.tsx`). The way (`Track`) stands at the top from the first question on, and its line runs on with every answer (`progress`). Every step after the first has the sheet's back button (`Sheet`'s `onBack`, for any sheet with steps). No small print except who reads a home's address (owner, 2026-12-15). Three questions fill it:
  - *Was hast du vor?* A field over our event categories (`GATHER_CATEGORIES`: ours without the kinds of place). A category is found by its name and by the words people type for it (`gather.words`). What was typed is the invitation's name; without it the category's first word. The category gives picture and colour. Four categories show at once; "Andere zeigen" turns to the next four.
  - *Wann?* A day of the next seven and the platform's time picker. Nothing that has passed: the earliest start is the next five-minute mark (`DateTimeField`'s `min`; Android's clock cannot hide times, an earlier pick becomes the earliest).
  - *Wo?* In a Place (search), outside (words), or at home (an address, with the home picker's address search: `AddressField`). Started on a Place's page, this is answered.
  - Then "Deine Einladung": the way to the evening, the answers as rows that lead back into their question, "Leute einladen", three lines on what happens next (first time only, tip `gatherNext`), "Verwerfen". After "Leute einladen" the same sheet is its sharing: the link, and the way to the page. A host nobody knows a name for is asked "Von wem kommt die Einladung?" there.
- **The page** `/g/<token>` (`src/screens/gather/page.tsx`): an event page's skeleton with the category's brand art (a Place's own photo when it has one). A guest answers in the pinned bar: "Bin dabei" and "Vielleicht", "Kann nicht" as the quiet button; once answered the three are one segmented control. A guest without a name is asked for it once (`/gather-name`), kept on the device as on the vote page. The host's time and place rows open the sheet at that question (`/gather?edit=<token>&step=…`); the name is in the ··· menu.
- **In a Place with a group deal** the page lists the deal's tiers, marks the one the group has ("Das seid ihr": the host and every yes) and says what is missing for the next.
- **Pläne** lists invitations by day with the other dated things: one's own with who is in, a received one with who invites and "Antworten" until answered.
- **Pushes** (accounts only, kind `plans`): the host hears of each guest's first answer; everyone who said yes or maybe hears of a start moved by 30 minutes or more, another place, or a cancellation (by mail where no push reaches). Guests without an account hear nothing, and the sheet says so.

## In Entdecken zeigen (asking to be public)

Owner, 2026-12-15: a host may ask for the invitation to be shown in the app; we look first, and a yes makes it public. Making an invitation asks nothing about it; the request is its own flow, in which the host hands us everything we decide by and how we reach them. No "are you sure": what has a consequence is a switch that states the fact.

- **Entry:** a row on the host's finished page, "In Entdecken zeigen". Less than two days before the start (`PUBLISH_LEAD_MS`, also checked by the server) it says "Zu kurzfristig" instead.
- **The request** (`/gather-publish?token=`, `src/screens/gather/publish.tsx`), three steps in one sheet:
  1. *So steht es in Entdecken:* name, "Worum geht es?" (20 to 200 characters, the invitation's `note`), end, and at a home the part of town (the listing's place).
  2. *Wer kann kommen?:* seats (2 to 60, at a home at most 30; a yes beyond them is refused in `reply`), "Nur ab 18", and at a home the switch "Fremde dürfen meine Adresse lesen", without which the request cannot go on.
  3. *So erreichen wir dich:* first and last name, mail (prefilled from the account), phone if they like, "Ich bin 18 oder älter"; two rows say that only we read it and that the answer takes a day or two and may be a no or a question.
  Then "Ist bei uns". Opened again it starts from what was sent; sending again replaces the request and waits again.
- **State:** `gatherings.publish`: `asked` → `public` or `declined`, with `publishRequest` (district, seats, 18 only, when the home was agreed to, the contact) and `publishReply` (our reason for a no). `checkRequest` and `publishAfter` in `convex/lib/gathering.ts` are tested. A public invitation whose name, text or place is rewritten waits for us again; a moved time does not. "Nicht mehr in Entdecken zeigen" (the page's menu) takes it back at once and deletes the request.
- **Review:** the admin inbox, lane `review`, kind `gathering` (`inbox.list` with `gatherings: true`; card `Gathering` in `inbox/cards.tsx`): what, when, where (a home's address too), seats and age, who, the contact with mail and phone links, the page. "Veröffentlichen", or "Ablehnen" with a reason the host reads on their page (`gatherings.reviewPublish`). A host with an account gets a push either way. With moderation switched on ([AI.md](AI.md#moderation)) the card also marks what should not stand there and says why; then "Ändern lassen" is the filled button: a no whose reason is prefilled with what to change, and the host asks again. Nobody on our side rewrites a person's words.
- **Public:** Entdecken lists the day's public invitations as "Von Leuten" (`gatherings.open`), with "Nur ab 18" as a badge; a home is its part of town there and on the page. The page's rule does not change: a home's address and the names only after a yes.
- **The contact** is read by admins and the host only, is in the data export, and is deleted with the address two days after the start and with the account.
- **Not built:** "we have a question" as a state (we write to the mail by hand), a mail with our answer, the address only after the host confirms each guest (the safer rule for homes, to follow), a meeting point in place of the address, reporting a public invitation, taking one down from the admin side, guest age checks, search and the map.

## Who reads what

One rule, `sees` in `convex/lib/gathering.ts` (pure, tested), applied in `gatherings.view`:

| Viewer | Address of a home | Names, the count |
|---|---|---|
| Host | yes | yes, with "Rausnehmen" per guest |
| Guest who said yes | yes | yes |
| Maybe, no, not answered | no ("Bei Lena · Die Adresse gibt’s nach deiner Zusage") | no |
| Guest the host took out | no | no, and cannot answer again |

- The address is never in a push, never in the link preview, and is deleted two days after the start (`ADDRESS_KEEP_MS`) and at once when the host cancels.
- The link preview (`src/app/g/[token].tsx`) names nothing of the invitation: a chat forwards it to anyone.
- **Known limit:** anyone who has the link can say yes and then read the address. "Rausnehmen" is the host's tool against a link that went too far; it tells nobody.

## Backend

`convex/gatherings.ts`, rules in `convex/lib/gathering.ts`. Tables `gatherings` and `gatheringReplies` (`convex/schema.ts`). All functions are new; nothing was renamed.

| Function | Does |
|---|---|
| `create` | Makes the invitation, returns its share token. The backend needs no account (`guestToken` is the host's device; builds before 1.57.1 let guests make one), but the app asks for the sign-in first since 1.57.1 (`useGatherStart`, owner 2026-12-16). 10 an hour per account or device. |
| `get`, `mine` | One invitation by token; the ones the account hosts or answered plus the tokens the device knows. |
| `reply` | A guest's yes, maybe or no; again changes it. 60 answers at most. The host's own device cannot answer. |
| `leave` | A guest takes their answer back. |
| `update` | The host changes title, category, time, place or their name. |
| `cancel` | "Absagen": the page stays and says so. |
| `kick` | "Rausnehmen". |
| `adminCancel` | Admin inbox, on a report: calls it off as `cancel` does; the guests' push says only that it is off, not who. |
| `cleanup` (daily, 03:02 UTC) | Addresses after two days, invitations with their replies after 90 days. |

Account: signing in makes the device's invitations and answers the account's (`users.claimGuestVotes`); deleting the account keeps hosted invitations for the guests without the account or name, like plans, and deletes the answers; the data export lists both.

## Reports (1.74.0)

"Stimmt was nicht?" is the one entry in a guest's ··· menu on the invitation page, in the app and on the web; the host's menu is unchanged. It opens the same form as events and places (`/report?kind=gathering`) and goes through the same no-account `POST /report` (5 a day per account or IP hash), with the share token as the id, because that is all a guest has. Its reasons are its own (`GATHER_REASONS`: Spam oder Fake, Beleidigend oder belästigend, Wirkt unsicher oder gefährlich, and the DSA notice "Unangemessen oder illegal" with its name, email, good faith and decision mail): what a host wrote is theirs to fix, so none of the "is it right" reasons. The report stores the invitation's id, its host's account (`aboutId`, unset for a host without one) and what it said at that moment (`context`: title, day, host's name, a spot's words, the note; never a home's address), since the host can change or delete it. Admins see it in the inbox's report lane: the snapshot, the page while it lasts, "Einladung absagen" and, for a host with an account, "Sperren". No venue sees these reports, also for an invitation into a Place.

## Not built yet

- **"Meine Crew"** as an audience. (Public: see "In mitda zeigen" above.)
- **Reservations** (mock-up 2, sections 3 and 4): "Tisch anfragen" in the sheet and on the page; the Place chooses in Mein Place how requests arrive (in the app, by a mail we write, its own link or phone, or none). Open: whether a confirmed table is a promise, and answering from the mail without signing in.
- A description ("Ein Satz dazu": the backend takes `note`, the sheet has no field), a seat limit, +1, the host's preset messages ("Bescheid sagen"), the way home and the calendar entry on the page, the story share and the QR code, a share card as the link's preview picture.
- A pin for "Draußen": today it is words, and Route searches the map for them.
- More than seven days ahead in the sheet (the backend takes 90).
- Crew: answering an invitation does not make two people crew, as a vote does.

## Code map

| File | Role |
|---|---|
| `convex/gatherings.ts`, `convex/lib/gathering.ts` | Functions and pure rules |
| `src/screens/gather/sheet.tsx` | `/gather`: create and change |
| `src/screens/gather/page.tsx` | `/g/<token>`, and `/gather-name` |
| `src/screens/gather/start.tsx` | The + on Pläne with its tip |
| `src/i18n/gather.ts` | Wording, DE and EN |
