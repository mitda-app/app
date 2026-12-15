# Einladungen: what a person starts themselves

Product context: [../PRODUCT.md §7](../PRODUCT.md). Decided with the owner on 2026-12-14. Mock-ups: [einladungen.html](../design/mockups/einladungen.html) (the idea, the invitation page, where it shows) and [einladungen-2.html](../design/mockups/einladungen-2.html) (the tip, the category search, the sheet built on the plan sheet, reservations).

**The idea.** Places and organizers make events. People make *Einladungen*: a party at home, a birthday in a Place, football in the park. An invitation is a link, like a vote, so guests need no app and no account. In the code it is a `gathering` (the table `invites` is the team's).

## What is built (slice 1, 1.51)

- **Start** from three places, all into the one sheet `/gather`: the + on Pläne (`GatherStart`: a glass + at the top on iOS, a disc on the web, the extended FAB on Android; the system's tip `gather` points at it once), "Hierher einladen" under a Place's deal (`/gather?place=<id>&placeName=<name>`), and "Nichts dabei?" under Entdecken's evening rows.
- **The sheet** (`src/screens/gather/sheet.tsx`) is the plan sheet's parts (`Track`, `NextSteps` from `src/screens/plans/sheet.tsx`). The way (`Track`) stands at the top from the first question on, and its line runs on with every answer (`progress`). Three questions fill it:
  - *Was hast du vor?* A field over our event categories (`GATHER_CATEGORIES`: ours without the kinds of place). A category is found by its name and by the words people type for it (`gather.words`). What was typed is the invitation's name; without it the category's first word. The category gives picture and colour. Four categories show at once; "Andere zeigen" turns to the next four.
  - *Wann?* A day of the next seven and the platform's time picker. Nothing that has passed: the earliest start is the next five-minute mark (`DateTimeField`'s `min`; Android's clock cannot hide times, an earlier pick becomes the earliest).
  - *Wo?* In a Place (search), outside (words), or at home (an address, with the home picker's address search: `AddressField`). Started on a Place's page, this is answered.
  - Then "Deine Einladung": the way to the evening, the answers as rows that lead back into their question, "Leute einladen", three lines on what happens next (first time only, tip `gatherNext`), "Verwerfen". After "Leute einladen" the same sheet is its sharing: the link, and the way to the page. A host nobody knows a name for is asked "Von wem kommt die Einladung?" there.
- **The page** `/g/<token>` (`src/screens/gather/page.tsx`): an event page's skeleton with the category's brand art (a Place's own photo when it has one). A guest answers in the pinned bar: "Bin dabei" and "Vielleicht", "Kann nicht" as the quiet button; once answered the three are one segmented control. A guest without a name is asked for it once (`/gather-name`), kept on the device as on the vote page. The host's time and place rows open the sheet at that question (`/gather?edit=<token>&step=…`); the name is in the ··· menu.
- **In a Place with a group deal** the page lists the deal's tiers, marks the one the group has ("Das seid ihr": the host and every yes) and says what is missing for the next.
- **Pläne** lists invitations by day with the other dated things: one's own with who is in, a received one with who invites and "Antworten" until answered.
- **Pushes** (accounts only, kind `plans`): the host hears of each guest's first answer; everyone who said yes or maybe hears of a start moved by 30 minutes or more, another place, or a cancellation.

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
| `create` | Makes the invitation, returns its share token. No account needed: `guestToken` is the host's device. 10 an hour per account or device. |
| `get`, `mine` | One invitation by token; the ones the account hosts or answered plus the tokens the device knows. |
| `reply` | A guest's yes, maybe or no; again changes it. 60 answers at most. The host's own device cannot answer. |
| `leave` | A guest takes their answer back. |
| `update` | The host changes title, category, time, place or their name. |
| `cancel` | "Absagen": the page stays and says so. |
| `kick` | "Rausnehmen". |
| `cleanup` (daily, 03:02 UTC) | Addresses after two days, invitations with their replies after 90 days. |

Account: signing in makes the device's invitations and answers the account's (`users.claimGuestVotes`); deleting the account keeps hosted invitations for the guests without the account or name, like plans, and deletes the answers; the data export lists both.

## Not built yet

- **"Meine Crew" and "Offen für alle"** as audiences (owner: undecided for v1). Open invitations would stand in Entdecken's timeline, only at a Place or a public spot, reviewed by us first, with the round's age rules.
- **Reservations** (mock-up 2, sections 3 and 4): "Tisch anfragen" in the sheet and on the page; the Place chooses in Mein Place how requests arrive (in the app, by a mail we write, its own link or phone, or none). Open: whether a confirmed table is a promise, and answering from the mail without signing in.
- **"Stimmt was nicht?" on an invitation.** Reports know events, places and rounds only (`convex/reports.ts`). Needed before release: this is content a person wrote.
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
