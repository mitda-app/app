# Venue & Admin Dashboard ("Mein Place")

Product context: [../PRODUCT.md §3 P1, P5, §6.5, §7](../PRODUCT.md). Decided with the owner on 2026-11-25.

**Problem:** venue managers must keep their places, events and deals current from their phone in under a minute, while we keep quality control.

## Shape

- **One codebase, no separate admin app.** A `/manage` section in the Expo app: opened from a "Mein Place" row in the account sheet (native) or at `mitda.de/manage` (web). Only members and admins see the row.
- **Phone first.** Wider web screens get more columns, not a different panel.
- **Sign-in** is the existing Convex Auth ([AUTH.md](AUTH.md)). Every request and every invite needs an account first.

## Roles

| Who | Stored as | May do |
|---|---|---|
| Admin (us) | `users.isAdmin` | Everything; passes every role check as owner ("act as venue", logged with `asAdmin`) |
| Owner | `memberships.role = 'owner'` | Everything for the organizer, incl. team invites |
| Manager | `'manager'` | Places, events, deals, series |
| Staff | `'staff'` | Reads the redemptions and the sign of the night ("Heute") and may say one is not right ([Objections](#objections-stimmt-nicht-2026-12-27)), nothing else |

Checks live **only on the server**: every manage/admin function starts with `requireRole` / `requireAdmin` from `convex/lib/access.ts`, and every mutation writes an `auditLog` row via `audit` (deleted after 3 years by the daily `plans.cleanup` cron). The UI hides, it never protects.

First admin: `npx convex run users:setAdmin '{"userId":"<id>","isAdmin":true}'`.

## Trust and review

- A venue's **first 3 items** (event, deal or series) are saved as `draft` with `review: 'pending'` and go to the admin queue. Approval publishes the item and raises `organizers.approvedCount`. From 3 on (`isTrusted`), items go live at once.
- **Name and address of a place always go through review** (`places.pendingChange`), also for trusted venues.
- **Opening hours go live at once**, no review, for every venue: a row per weekday with open / closed and time pickers, plus "Besondere Tage" in the place form (`src/screens/manage/hours.tsx`, see "Rework v3"; [DATA_MODEL.md](DATA_MODEL.md#opening-hours)). Admins edit them in the same form ("act as venue") and can import missing ones from OpenStreetMap under Inhalte → Orte.
- Admins can hide anything. Items created by an admin acting as a venue skip review.
- Until a venue is trusted, **editing a live item sends it back to review** (it leaves the feed until approved). An edited series keeps its already approved dates and applies the change on approval.
- A deal hidden by an admin is `paused` + `review: 'rejected'`; the venue's pause switch then resubmits it instead of reactivating it.
- **Pictures** on a place or an event (upload, https link, or "Kein Bild anzeigen") save with the entry and follow its review rule; a place's picture goes live at once. Fields and precedence: [DATA_MODEL.md](DATA_MODEL.md#images).
- Limits per venue: 30 new items per hour, 30 image uploads per hour, 20 running series. An invite stops working when its creator is no longer an owner.

## Flows

1. **Join request ("Join mitda"):** sign in → form (venue, address, contact) → `requests` (kind `join`) → admin approves → organizer + hidden place are created, the requester becomes owner. The admin sets the place's coordinates and publishes it.
   - **Public join form** (`requests.start`, `/for-places`, [Lead flow](#lead-flow-for-places)): the same request without an account, with an `email`. Rate limited per caller and per address, disposable addresses refused, a honeypot field (`website`) answered as if it worked; the requester gets a receipt mail. The queue shows "no account yet" and, when a published place in the city has the same name (`convex/lib/requests.ts` `sameName`), offers **Bestehenden übernehmen**: `approveRequest` with `placeId` then runs the claim path on that place. Approving makes an owner **invite** (`invites`, role `owner`, 14 days, created by the admin) and mails its `/invite/<token>` link; rejecting mails the reason and deletes the request with the conversation about it after 180 days (`requests.forget`). Signed in, the form ties the request to the account as before. `/manage/join` stays for the app.
2. **Claim a listing:** "Das ist mein Place" on a place page → `requests` (kind `claim`) → admin checks by phone or in person → the place and its events get the `organizerId`; the requester becomes owner (or joins the existing organizer if they already own one).
3. **Team invite:** owner creates a link for a role → shares it (WhatsApp/email) → the invitee signs in and joins. Single use, 7 days. Owners can remove members; the last owner can't be removed. Both team sheets are sheet routes (`/team-invite`, `/team-member`, `src/screens/manage/team-sheets.tsx`), not `SheetHost`: the invite shows the new link as a QR code with "Link teilen", like the crew link, and an open invite's "Link teilen" reopens that code; removing a member closes the sheet and asks with `confirm()`, like every other removal (owner, 2026-12-07; today it still asks inside the sheet).
   - **Partnerbedingungen:** whichever way a venue came in, its first owner accepts them on a gate before the tabs show (`TermsGate`, [LEGAL.md](LEGAL.md#accepting-the-terms)); again when they change, 30 days after the mail about it. Staff are never stopped.
4. **Venue home ("Heute"):** tonight's events, a pause switch per deal, "new event" / "new deal".
5. **Duplicate and template:** "Duplizieren" on any event or deal opens the create form prefilled; "Aus früherem Event" picks a past event as the template. No template table: past items are the templates.
6. **Admin:** queue (requests, claims, items in review, place changes), organizer list, act as venue, stale content (`verifiedAt` older than 30 days on places).

## Repeating events

An `eventSeries` row holds the rule (weekly, biweekly, monthly nth weekday) and the event fields. A daily job creates **real `events` rows 8 weeks ahead**, so the feed, votes, plans and share cards keep pointing at real event ids.

- Idempotent: one event per `(seriesId, occurrence)`; `occurrence` is the city-local date.
- Editing: "only this date" sets `detached` on the event; "this and all following" patches the series and its future non-detached events.
- Skipping a date cancels that event (`status: 'cancelled'`) and adds it to `skipDates`, so vote links show "abgesagt".
- Ending a series deletes its future events that are not in any plan, cancels the rest.

## Data

New tables: `organizers`, `memberships`, `invites`, `requests`, `eventSeries`, `auditLog`. New fields: `users.isAdmin`, `places.organizerId` / `pendingChange`, `events.organizerId` / `review` / `seriesId` / `occurrence` / `detached`, `deals.review`, deal tier `price` / `regularPrice` (euro cents). See `convex/schema.ts`.

## Code map

| File | Role |
|---|---|
| `convex/lib/access.ts` | `requireUser`, `requireAdmin`, `requireRole`, `audit`, `needsReview`, `countApproval` |
| `convex/requests.ts` | Join and claim requests: submit, own list, admin approve/reject |
| `convex/admin.ts` | Review queue, organizers, stale content, hide |
| `convex/manage.ts` | Venue-side: my organizers, home, place/event/deal editing |
| `convex/team.ts` | Members and invites |
| `convex/series.ts` | Repeating events and the daily job |
| `convex/scans.ts`, `convex/doorSign.tsx`, `convex/lib/scans.ts` | The printed sign: its code, its picture, its scans |
| `convex/recap.ts`, `convex/lib/recap.ts`, `convex/lib/recapCsv.ts` | The monthly recap and the month as a file |
| `src/app/manage/`, `src/screens/manage/` | Screens |
| `src/app/invite/[token].tsx` | Invite landing page |

## Free now, paid later

[PRODUCT.md §12.1](../PRODUCT.md#121-from-free-to-paid-without-losing-venues-owner-2026-12-02); mock-up `docs/design/mockups/free-to-paid.html`, sections 1 and 2. No price, discount size or date anywhere: nothing in the app knows one.

- **The month on "Heute"** (`src/screens/manage/recap.tsx`, owners and managers, once the venue is running): asked with the page (`api.recap.forOrganizer`, same `now` as the home query), so it is there on the first frame. With groups this month, the plum card: the month, the founding seal, the groups in big, the people, "↑ N mehr als zur gleichen Zeit im <Vormonat>" only when it went up, one dot per guest per group, the Mon–Thu / Fri–Sun bars, and "0 € · Kosten für dich". Without, "Der Tisch ist gedeckt." with the city's planning (only from `DEMAND_MIN_PLANS`) and "Ersten Deal anlegen" while the venue has no deal. Under either, the row to the costs page.
- **How it counts** (`convex/lib/recap.ts`, `summarize`): one group per *activated* redemption (in front of staff, as a fee would count), by the night it belongs to; `prev` is the month before up to the same day of the month; `weeknights` is Mon–Thu. Counted on read (`SCAN` rows, `truncated` past it).
- **"Was kostet mitda?"** (`/manage/[org]/costs`, route in the Place tab like the guide, `src/screens/manage/costs.tsx`; rows on "Heute" and the Place tab): the founding certificate signed by Felix and Leon, four promises, what stays free with real counts (places, followers, upcoming published events), the three stops (now free · announcement 2 months ahead · your yes, or deals pause), and the way into the conversation with us.
- **Founding partners:** a venue's number is its place in the order its city accepted venues (`foundingNumber`). Setting `FEES_ANNOUNCED_AT` (ms, Convex env) ends founding status: venues accepted after it get no number, and the certificate drops the founding sentence.

## The sign (2026-12-07)

Mock-up: [v145-karte-schild.html](../design/mockups/v145-karte-schild.html), section B. A Place prints a sign with a QR code for its door (A4) or its tables (A6); the code leads to the Place's public page ([PRODUCT.md §13](../PRODUCT.md#13-growth)).

- **Where:** Place tab → the group with the public link → "Schild mit QR-Code" (`place.tsx`), which opens `/manage/[org]/sign/[id]` (`door-sign.tsx`, built on `FormScreen` for its pinned button). A Place that is not public shows the row with "Geht, sobald dein Place live ist." and no action. Managers and up (`gateManager`).
- **The paper** is one picture for the preview and the print, drawn by the server (`convex/doorSign.tsx`, `GET /doorsign?c=<code>&bw=1&l=de|en`, the share card's fonts and wordmark, the per-IP picture limit): the headline, one line that starts with the Place's name ("Bar Satir: Programm und Öffnungszeiten. Ohne App.": no article, so no name can make it wrong German; a long name is set a step smaller, one past 80 characters is cut after a word: `signLine`), the code black on white with four modules of quiet zone, the address to type, the wordmark. No deal, no price, no "kostenlos": a deal can pause, paper cannot. "Schwarz-weiß" drops the ground. Door: 1654 × 2339 px (A4 at 200 dpi); table: 1240 × 1748 px (A6 at 300 dpi).
- **Printing:** the web loads the picture into a hidden frame whose page sets the paper size and no margins, and opens the browser's print dialog (`src/utils/print.web.ts`). A phone downloads the picture and hands it to the share sheet (print, save, send).
- **The address is permanent:** `mitda.de/s/<code>` for the door, `mitda.de/s/<code>t` for the table (`convex/lib/scans.ts`: `signPath`, `parseSign`). The code is five characters, made the first time the sign page opens (`scans.ensureCode`), stored on the place (`places.signCode`) and never changed, so paper survives a rename. `src/app/s/[code].tsx` resolves it (`scans.resolve`, public Places only), counts the scan and shows `/p/<id>`; an unknown code is the 404.
- **What is stored about a scan:** one counter per Place, sign (door or table) and UTC day (`signScans`). No account, no device, no IP, no time of day. The count goes through `POST /scan` (`convex/http.ts`): a request without a browser's user agent (link previews, crawlers, scripts: `isBot`) is not counted, one visitor counts once per sign and day (a `rateLimits` row keyed by the day, the Place, the sign and the salted IP hash, deleted with the other rate limits: a reload or going back and forth is one scan), an IP is counted at most 60 times in 10 minutes over all signs (the usual salted-hash `rateLimits` row), and nothing is sent while "Nutzung mitzählen" is off.
- **Where the numbers show:** on the sign page, "Scans · letzte 30 Tage" with Tür and Tisch side by side ("Noch keine Scans. Häng’s auf." before the first); on "Heute" the tile "Schild-Scans in 30 Tagen" among the numbers, only once there are scans (`scans.total`).
- **Limits:** the redirect is the app's page, not a server redirect, so a guest waits for the page to load before the Place shows; Android and iOS open `/s/` in the browser (no app link for it). Guests behind one IP (the bar's Wi-Fi) count as one scan per sign and day, so the numbers are a lower bound. A phone on the web prints through the same hidden frame, which iOS Safari may print as the whole page.

## The frozen month (2026-12-27)

From the 10th (`FREEZE_DAY`, `convex/lib/recap.ts`) a venue's last month is written into `statements`, once (`recap.freezeDue` daily, then `recap.freeze` per venue): venue name, groups, people and every row of the file. By then every objection is in (7 days) and we had two days to answer. Nothing changes or deletes a statement: no purge, no 3-year clean-up. It holds nothing about a guest and no price.

- `recap.months` and `recap.exportMonth` answer from the statement once there is one; the file's row says "steht fest", before that "steht am 10. des Folgemonats fest".
- **A deleted deal no longer takes its groups along:** the bin's purge keeps given redemptions with the deal's name (`dealTitle`) and without the guest ([BIN.md](BIN.md)). Only deleting a Place (admins) still removes rows of a month that is not fixed yet.
- A month too big to read whole is not fixed and the job reports an error, so half a month never passes for a whole one.

## The month as a file (2026-12-07)

Owner decision: a CSV everywhere and a print view on the web, for the Vorstand or the accountant.

- **Where:** the redemptions page (`/manage/[org]/redemptions`), block "Monat als Datei" (`MonthFile` in `recap.tsx`), for each of the last twelve months that has counted groups (`recap.months`); "Dein Monat" on "Heute" has a row that leads there. "Tabelle (CSV)" opens the share sheet on a phone and downloads on the web; "Drucken oder als PDF sichern" is web only (the browser's print dialog saves the PDF).
- **What is in it** (`convex/lib/recapCsv.ts`, pure, tested; data from `recap.exportMonth`): a header block (the Place, the month, groups, people, groups Monday to Thursday, trial runs) and one row per activated redemption: date and time of the activation in the city's time, the night it counts for (a Saturday 00:30 belongs to Friday), the deal, the tier, the group size, the perk, "Probelauf" for the venue's own team and "Stimmt nicht" for a group it objected to (also left out of every sum). Trial rows are listed and left out of every sum, as in the recap. A venue with several Places gets a Place column. No guest name, account or device.
- **Format:** CRLF and a UTF-8 byte order mark (Excel only reads UTF-8 umlauts with the mark; Numbers reads both). A German app writes semicolons (Excel on a German system splits on them, the comma is its decimal mark), German column names and dates (07.12.2026); an English app writes commas (what an English Excel splits on), English names and ISO dates. A cell that begins like a formula gets an apostrophe.
- **Limits:** counted on read like the recap (`SCAN` rows per month and for the list of months). Months older than the last twelve with groups are not offered.

## What we suggest (2026-12-21)

Mock-up, approved by the owner: [ai-place.html](../design/mockups/ai-place.html). Four places where one memory of a Place shows: its page in one go, a deal tip, a text to post, and "So kennen wir dich". Screens: `src/screens/manage/suggest/`, words: `src/i18n/manage/suggest.ts`. The word is "Vorschlag"; what is behind it is never named on the venue side (admins read "KI"). Managers and up of the Place only, every call goes through `gatePlace` / `gateManager`. What is sent to the model and how it is billed, capped and switched off: [AI.md](AI.md).

### The page in one go

`convex/draftPage.ts`, `convex/lib/draftPage.ts` (pure, tested), one draft per Place in `placeDrafts`.

1. **Name it.** "Profil ausfüllen" on "Heute" and "Von deiner Website ausfüllen" on the Place tab (while something it can fill is missing) open one sheet with one field: a website or an Instagram name (`sourceOf`), prefilled from what we know (`places.website`, else the Instagram link of the link page). "Selbst ausfüllen" is the old way, the first missing fact's editor.
2. **It comes in.** `read` fetches the first page and up to three subpages (contact, about, gallery) through `fetchChecked`, and runs side by side what the finder already has: hours, kind, events page and every other fact the site states (`WEBSITE_PROMPT`, checked by `websiteFacts` and `siteSaid`; `MORE_FACTS`: setting, price level, tags, age, booking link, phone, awareness, a cell each only where it says something), a description in our words (`descriptions.draft`'s prompt with the site's text; a copied run is thrown away), up to four pictures (`maps.bestPhotos`), the next events (`readPage`). Each part is stored as it is there; the sheet shows a cell once it and every one before it are settled, so nothing moves twice. Usually 5 to 15 seconds, up to about 40 for a long programme. Closing the sheet stops nothing; "Heute" and the Place tab open the draft where it stands. A read that died ends after 5 minutes.
3. **Look and take.** A cell opens the place's own fact editor over the draft (`/fact?kind=draft`, `draftPage.fix`). "Alles übernehmen" (`take`) saves through `manage.patchPlace`, so its review rules hold: a Place we still review has its description looked at first, and the sheet says so. What nobody opened goes live too and keeps its origin `ai`: outlined, "Vorschlag", for the Place's people only.

- **Opening hours never go live unseen** (owner, 2026-12-21). Hours nobody opened go to `places.hoursDraft`. Guests get none, the profile gap stays, and the cell on the Place tab shows them with "Erst live mit deinem „Stimmt so“". "Stimmt so" or an edit there (`facts.patchPlace`) puts them live. No public query returns `hoursDraft`.
- **What people set stays.** A fact with origin `venue` or `admin` is neither read over nor taken over, also not by a second page ("Instagram dazunehmen" adds only what is still open).
- **Pictures** come from the Place's own website only, one is picked (a Place has one picture), and the line above the button says that taking it lets us show it ([LEGAL.md](LEGAL.md#picture-rights-owner-2026-12-02): the Partnerbedingungen § 5 cover it, the pick is their choice of which). Instagram's pictures are read for the text on them and never offered: not ours to copy.
- **Events** are shown to look at. Taken over, their page becomes the Place's source (`finder.addSource`, the same step as `finder.website`), is read the usual way, and each event waits for our look. "Ohne Events übernehmen" leaves the source out.
- **An Instagram account** is read through Business Discovery: bio, linked website (read too), the posts of 30 days. Business and creator accounts only; without `INSTAGRAM_TOKEN` it says that it could not read the account.
- How the text speaks to guests ("du", "ihr", "Sie"; knapp, herzlich, frech) is learned on the way, see below.
- Limit: 6 reads an hour per account.

### A text to post

`convex/posts.ts`, `convex/lib/post.ts` (pure, tested). On an event's page the row "Text zum Posten" and, in the app, a third line in the platform's share menu, both for the venue's managers only. One sheet with a post, a story sentence and a WhatsApp message, each drawn as what it becomes; a German text whatever the app's language.

- **Only the event's facts go in**, plus what we know about the Place. The price is not among them.
- **`backedText`** lets a text through only when every time and number in it (also "sechs", "zu viert") stands in the event, its weekday and month are the event's, it names no price, no link and no "heute" or "morgen". One that fails is asked once more a tier up, then dropped: a chip whose text does not hold is not offered.
- **Chips.** "Kürzer" and "Lockerer": the first tap has all three combinations written in one ask, so later taps are there at once. "Mit Preis" is code's own sentence (`priceLine`).
- **Kept** per event in `postTexts` until its facts change; 30 asks an hour per account.
- **Changing it** is a step of the same sheet. The Place's text stands from then on. Swapping one name for another ("Kneipenquiz" → "Quizabend", `learnWord`) is learned, said so under the field, and used in the event's other texts (not after an article: "das Quizabend").
- **"Wie klingst du?"** is asked once, before the first text, unless the Place's pages already showed it. The three examples are made by code from the event's own day, time and title.
- **Sharing:** the system's share sheet; WhatsApp gets the event's link. A story goes to Instagram as our sticker with the Place's sentence in place of "Kommt wer mit?" (`/story?…&own=`, [SHARING.md](SHARING.md#story-an-event-or-an-open-round-in-an-instagram-story-2026-12-01)), where Instagram can take one; else as text. A computer copies.

### "So kennen wir dich"

`convex/profile.ts`, `convex/lib/profile.ts` (pure, tested). A block on the Place tab under "Dein Profil": three to five sentences, each with how we know it. Nothing below three (once its people changed a line, whatever is left).

| Line | From |
|---|---|
| how it writes, "du" or "ihr" | "Wie klingst du?", or read off its website or posts |
| "Du magst kurze Texte" | three of its last five texts that went out were "Kürzer" |
| "Mittwochs ist Kneipenquiz" | code: the same title on the same weekday at least four weeks in a row |
| "Dienstags ist es ruhig" | code: `quietDay`, below |
| "Bei dir heißt es „Quizabend“" | a word it swapped in a text |
| "Deals gern ab 6" | it raised or lowered a tip's group size |

A tap opens one sheet: what we think and why, one field, "Vergessen". Learned, corrected and thrown out lines are rows of `aiRules` with task `profile`, the Place's `placeId` and a `key`; they go along with this Place's drafts and posts as quoted data, never as instructions, never with another Place's, and never show among the admins' rules. What a person wrote or threw out is not learned over. Lines code finds need no row until somebody corrects them.

### Deal tip

`convex/dealTip.ts`. No model: code picks the day and the deal.

- **The day** (`quietDay`): the open weekday on which clearly the least comes through mitda over the last eight weeks, at most 60 % of the next quietest. Counted are scans of the sign and views of the link page per day, and redeemed groups only while a deal has run on every day for those eight weeks (a deal on Thursdays alone would make every other day look quiet). Nothing without eight weeks, 40 counts in all, the full opening hours and three open days. Scans and views are counted per UTC day, so what comes after 1 or 2 at night counts for the next day.
- **What it says:** "Dienstags kommt über mitda am wenigsten", with what was counted under it. Never "am wenigsten los": we do not know who came without us.
- **The deal:** the Place's own most redeemed one, else a template of the form, on that day from 19:00 to 22:00 (or the first three open hours).
- **Where:** the one card on "Heute", last in line (setting up, sent back, a brand's offer, a free evening), two to five days before the day, so at most once a week and with time to act; and first in the deal form's quick start for as long as it holds. "Übernehmen" opens the deal form filled in. Too little counted: nothing, and nothing is said about it.
- **"Nicht für mich":** the day (never again a tip for it) or the deal (another one next time), kept in `dealTips` with "Zurück" in the toast. An answer means no card for a week. The size a taken tip was saved with is where the next one starts.

## Tonight is different (2026-12-24)

Block "Öffnungszeiten heute" on "Heute" (`today-hours.tsx`): a row per public Place with tonight's hours; a tap opens one sheet: Wie immer · Heute zu · Andere Zeiten.

- `manage.setToday` writes tonight's date (the 06:00 rule) as an exception of the hours (`withDate`, `convex/lib/hours.ts`, tested). It leaves the week, its origin and its OpenStreetMap credit alone, and works on a Place whose hours nobody knows.
- **Heute zu** lists tonight's events there (absagen) and running deals (pausieren until the morning), all ticked, each can be left on. The button says how many events it cancels. All or nothing in one mutation; people hear of a cancelled event as ever (`convex/changes.ts`, ten minutes later).
- The toast has "Zurück" only when nothing was cancelled or paused with it.

## Publish later (2026-12-24)

The switch "Später veröffentlichen" with a moment, in the event and deal forms, for what is not out yet. Series and "Deal für heute" have none.

- **State:** a `draft` without `review` and with `publishAt`. `manage.publishDue`, set with the scheduler for that moment, makes it live, tells the followers and lets the moderation look. A changed moment leaves the old run with nothing to do. The badge in the lists says "Live ab 3.1.".
- **At trust level Neu** it goes to review as ever. An approval before the moment keeps the moment (`publishOk`; notice `item.scheduled`); an approval after it puts it live at once. An edit after the approval goes back to review.
- **A Place that lost its trust in between:** the item waits for review at its moment, unless an admin approved or saved it.
- The moment lies before the event's start or the deal's last day, and within a year. "Als Entwurf speichern" takes it off.

## Tickets: sold out (2026-12-24)

Above a live event's form, saved with the tap (`manage.setTickets`): "Es gibt noch welche" · "Nur Abendkasse" · "Ausverkauft"; a free event only "Voll". No review: it only ever says less. `formatPrice` puts it in the price's place wherever guests see one, the event page drops the shop's tile, Google gets `SoldOut`, and Überrasch mich leaves a sold-out event out. A series date stays the series'. Why this and not other states: [HYPE.md](HYPE.md#live-signals).

## Not in v1 (and why)

- **Code redemption / staff scanner:** its own P1 piece; the role exists, so no migration later.
- **Venue statistics beyond the counts and the month:** activated redemptions are counted (today, 7 and 30 days, group size), and the monthly recap shows what mitda brought ([Free now, paid later](#free-now-paid-later)). Not built: what it would have cost (no price exists yet), a story card of the month to share, per-group weekdays in the recap's dots.
- **iCal import:** repeating events cover most of it.
- **Menu / drink prices:** needs a new structure; not chosen.
- **Inviting guests or regulars:** a growth feature, not a dashboard feature.

## Assumptions to validate

- Venues update their own data (test with the first 5 partners; until then admins act as venue).
- Checking claims by hand is enough for the first ~50 venues.
- Managers find the dashboard in the account sheet.

> **Admin area:** rebuilt on 2026-11-29, see [ADMIN.md](ADMIN.md) (inbox, three trust levels, conversations with reply by mail, venue pages, digest, search). It wins over the admin parts below.
>
> **Venue side since then:** "Nachrichten" (`/manage/[org]/messages`, a conversation with us; also by answering our mail), a requester's conversation on its request card, and trust levels: at level *Vertraut* a new entry is live at once and we look at it afterwards.

## Guided: anyone behind the bar can do it (1.138.0, 2026-12-29)

Owner: many people in a Place's team are not familiar with tech, and many are a bit older. Mock-up: [mein-place-rework-3.html](../design/mockups/mein-place-rework-3.html); the first try in the admin's shape ([mein-place-rework-2.html](../design/mockups/mein-place-rework-2.html)) was "not intuitive enough". This block wins over older text below. Code: `src/screens/manage/guided/`, rules in `model.ts` (tested), words in `src/i18n/manage/guided.ts`.

**The test for every screen here:** does somebody who has never seen it know what to tap? Plain verbs, buttons with words, one question at a time.

- **Tabs:** Heute, Bar, Programm, Place, Hilfe. At the desk (`useWide`) a sidebar (`VenueSide`) in place of the bar. Staff have the bar's page as their "Heute".
- **Heute** (`home.tsx`): one card, then "Was willst du machen?" (`Tasks`), tonight, the month's groups. The card is the first that applies: setting up, sent back, a brand's offer, an evening to repeat, an empty tonight or tomorrow, a deal tip, "Alles erledigt". An announcement and changed terms stay above it.
- **An evening to repeat** (`freeEvening` in `convex/lib/nudges.ts`, `RepeatCard`): the latest event of four weeks whose weekday is still empty in the next seven days, never a series date. One tap makes the copy "Duplizieren" would make; "Zurück" puts it in the bin.
- **"Nicht jetzt"** rests a tip for a week, the second time for good, for the whole team and as a push too (`nudges.later`, `organizers.nudges.rests`).
- **The crowd** (`Crowd`): one small friend per group of the month. Neutral on purpose (the owner turned down a beer mat: it only fits bars). Its line only says what is true and near (`monthLine`, `convex/lib/nudges.ts`): the best month yet, at most five to go, or more than at the same point of the month before.
- **Bar** (`bar.tsx`): tonight's sign as large as it gets, three looks, "Echt oder nicht?" (`practice.tsx`, three phones around tonight's own sign, nothing sent or counted), "Hier stimmt was nicht", and who is showing a deal right now. `/redemptions` has the month (`Recap`), the numbers and the file, in the stack it was opened from (`(today,bar)`).
- **Programm** has two halves, Events and Deals (`?tab=deals`, `deals.tsx`): the deals with their switches left "Heute".
- **A new event** (`new-event.tsx`) is three questions and a look, **a new deal** (`new-deal.tsx`) one sentence. The long forms open for a copy, a template, a tip, "Deal für heute", editing, and on `?form=1` ("Was anderes", "Mehr einstellen"). Both end on a page (`End`) that says whether it is live or with us.
- **Hilfe** (`help.tsx`): "Zeig's mir" opens "Heute" with `?show=event|deal|hours` and points at the button; chat (`/messages`, pushed) and mail, no phone; the help centre's `/help/partners`; "Größere Schrift" (`TextScale` in `themed-text.tsx`: reading text only, headlines stay; sheets are routes of their own and keep the normal size).
- **No streaks, no guilt, no made-up numbers.** A tip is one at a time.

### Nudges

`convex/nudges.ts`, rules in `convex/lib/nudges.ts` (both tested). Daily at 10:00 UTC at most one per Place, **two in seven days at most**, to owners and managers, each in their language. A push and a row in the activity list, never a mail. Off: "Tipps für deinen Place" in Einstellungen → Mitteilungen (push kind `tips`, shown to a Place's owners and managers only), or for everybody the kill switch `placeTips`.

| Kind | When | How often |
|---|---|---|
| `tip.first` | the first group ever that counts, the moment it is activated | once |
| `tip.morning` | three groups or more last night | every six days at most |
| `tip.near` | five groups or fewer to a new best month; the best month had ten or more | once a month |
| `tip.repeat` | Monday, an evening of the next seven days could be filled again, not rested | Mondays |
| `tip.sign` | a sign was made, the Place is two weeks old, nobody ever scanned it | once |

News comes before a question (the order above). In the mock-up and not built: a tip about a new colleague and the game, and an offer to help somebody who is stuck on a question.

Not built yet: an event from a photo of a flyer, round 2's panel and facts as rows under Programm and Place.

## Rework v4: tabs and fact cells (decided with the owner on 2026-11-30)

Mock-up: [admin-rework-2.html](../design/mockups/admin-rework-2.html), section 5. The rules for cells and saving are ADMIN.md "The fact contract"; they hold for a venue too. This block wins over older text below.

- **Tabs:** Heute, Programm, Nachrichten (unread count), Place (`src/screens/manage/venue/shell.tsx`, routes in groups under `src/app/manage/[org]/`). Staff and `/manage/all/activity` get Heute alone. A tab root has a leading button out (to the venue list, or the account) and the venue switcher as its ··· menu.
- **Heute** (`home.tsx`): setting up = status line, the next step, the profile as fact cells, "Dein Start", what waits with us; running = the sign of the night, the numbers, tonight, deals with their switch, redemptions.
- **Place** (`place.tsx`): the place as a tile whose facts are filled in one at a time (`facts.patchPlace`); name, address, an untrusted venue's description and new awareness claims show as *wartet* until we decide. The long place form is gone. Below: public page and share, Presse & Posts, reports, team, guide.
- Events, deals and series keep their forms and open in the Programm tab.

## Rework v3: a venue always knows where it stands (decided with the owner on 2026-11-29)

Goal: a venue knows at every moment what is going on and what to do next, enters as much as it can, and the dashboard's home feels like the app. Decided: the application stays short and a guided setup follows after acceptance; a missing weekday saves but is flagged; the home page carries the brand, forms stay calm and native but assisted. This block wins over older text above.

### Where a venue stands

`stageOf` (`src/screens/manage/journey.ts`, pure, tested) names the first thing that is still open: `hidden` (its place is not public yet: we set the pin and publish) → `profile` (gaps) → `first` (nothing posted) → `review` (entries wait for us) → `trust` (not everything goes live at once yet) → `live`.

- **Status card** on "Heute" (`StatusCard` in `home.tsx`): a `StoryCard` with the blob crew that says the stage in the brand's voice and offers the one next step, plus "So funktioniert mitda". It cross-fades when the stage changes and is gone at `live`. While it asks for something, it holds the screen's filled button and "Deal für heute" steps back to tonal. A trusted venue with profile gaps gets it too. Not shown to an admin acting as the venue.
- **"Dein Start"** (`Journey`): until the venue is trusted, the steps as ticked rows: accepted (with the date, `home.organizer.since`), profile, place visible (ours to do, not tappable), first event, first deal, over the three-approvals bar.
- **Notices:** `place.published` tells owners and managers when we publish their hidden place (push, mail, activity row); not for the house organizer.
- **Guide** (`/manage/[org]/guide`, `guide.tsx`, copy `i18n/manage/guide.ts`): how guests find the place, events and series, deals, how a guest redeems, review, team. Static copy; it must stay true to this file. Linked from the status card, "Place & Team", and the deal form.

### Profile gaps

`placeGaps` (`convex/lib/placeGaps.ts`, pure, tested): `hours` (none), `hoursDays` (weekdays nobody answered), `picture` (no own picture; a stock photo does not count, "Kein Bild anzeigen" does), `categories`, `tags`, `description` (none live or waiting, [DESCRIPTIONS.md](DESCRIPTIONS.md)). `GAP_TOTAL` = 5. One list, worded by `gapLabel` (`src/screens/manage/gaps.ts`), shown in:

- the venue's home (status card, "Dein Start", the place row);
- the admin place form (a card, and a notice at the status control when a place with gaps goes public; never a block), the admin place list (badge, filter "Profil unvollständig") and the queue (place changes, claims).

### Opening hours editor

`useHours` (`src/screens/manage/hours.tsx`, logic in `hours-model.ts`, tested): a row per weekday that opens its controls in place (open / closed, time pickers per span, up to 4 spans, copy to all other days or to the unanswered ones). "Aus Text übernehmen" (1.75) opens a sheet to paste the hours as text (a website, a sign, a maps listing); the model reads the week (`descriptions.hours`, prompt and check in `convex/lib/describe.ts`, rate-limited like the description draft) and fills the days the text speaks of, the rest keep their answer. Nothing is saved until the form is. The switch "Nur bei Events offen" (1.113.0) on top stands in for the week: no weekdays to fill in, no gap; the pasted text can turn it on too. "Durchgehend offen" (1.120.0) above it does the same for a Place that never closes: it fills every day with 0–24, and switching it off brings the former week back. A weekday is *unanswered*, *closed* or *open*; unanswered days are stored in `hours.unset` ([DATA_MODEL.md](DATA_MODEL.md#opening-hours)), say "Fehlt" in the form and "keine Angabe" to guests, never "zu". "Besondere Tage" replaces the exceptions text field: a date or a span of days (company holidays), closed or other times, stored as one exception per date; past ones are dropped when the form opens. The place form now orders: name and address, kind, hours, picture, awareness, the rest.

### Join

Both join forms take an optional kind of place (`requests.category`: bar, club, beer garden, café; it becomes the new place's first category) and say what happens next in three steps. "Meine Anfragen" says where each request stands; an approved one opens the dashboard. The admin queue shows the kind.

### A request that waits (2026-11-29)

`/manage/join` puts a waiting request first, as a card: where it stands, **Antwort anfordern** from a day after sending and once a day after that (`requests.nudge` sets `nudgedAt`; the admin queue lists asked-about requests first and says so), **Ändern** for a join (`requests.update`; a claim's place is fixed) and **Zurückziehen** (`requests.cancel` deletes the row and the conversation about it, after our confirm sheet). With a request waiting the form is not shown: "Weiteren Place eintragen" first asks whether it is a correction or really a second place. The address field offers addresses while typing (`AddressField`, the home picker's geocoder, only inside the timetable's area; outside it is a plain field) and the contact fields start from the account (`requests.prefill`: its name, and its address for a magic-link account). After sending there is no closing page: the toast, then the card.

### Pictures

"Bild hochladen" opens the phone's own photo picker on iOS and Android (`expo-image-picker`, `src/utils/pick-image.ts`; no permission asked, the app only gets the picked photo, handed over as a JPEG), the file dialog on the web. A new native module: it ships with the next store build, not over the air.

### Deal form

On create: a short explainer with a link to the guide. Example chips fill a tier's perk; condition, total cap and fine print have a one-line hint.

### Known limits (v3)

- From the queue there is no direct way to the place a join approval just made; the admin finds it hidden under Inhalte → Orte (its row shows the gaps).
- The quick "Veröffentlichen" in the place list's ··· sheet shows no gap notice (the row's badge does).
- Address suggestions fill the text only; the position they come with is not kept, so we still set the pin by hand.
- The lead flow behind /for-places has neither address suggestions nor the request card (no account).
- Dates of special days read day.month.year in English too.
- `ExpandRow`'s chevron does not turn when open.

## Rework v2 (decided with the owner on 2026-11-26)

Goal: the dashboard feels like the app (hero titles, real cards, native chrome) and admins can see, add and change everything. Navigation stays the stack. Every feature works on a phone; wide web (>= 1000 px) gets list + detail side by side in the admin area. A venue's own pages stay one column there ("Heute": two; a form: form and preview); their wide layout is not decided yet.

### House organizer

Curated content belongs to one organizer with `isHouse: true` ("mitda Redaktion"), so admins use the venue forms for it. A place of the house organizer **stays claimable**: claim checks treat it as unowned, and an approved claim moves the place with its events, deals and series to the claimant. `adminContent.adoptCurated` moves organizer-less content to the house organizer.

### Review

- A rejection takes a reason (`reviewNote` on events, deals, series, places); the venue sees it on the item with "Anpassen und neu einreichen".
- Admins can open any item in the venue form (act as venue) and fix it before approving in the queue. "Approve all from this venue" exists (`admin.approveAllFrom`).
- Un-cancelling an event goes through the same review gate as publishing, because a cancelled event can be edited.
- `organizers.trust` overrides the 3-approvals rule in both directions.

### Awareness signals

Venues tick signals from a fixed list in the place form and the event form (fields and keys: [DATA_MODEL.md](DATA_MODEL.md#awareness-signals)). Our users are 14 to 27 and a false "safe" claim does real harm, so a claim is checked by an admin before guests see it, also for trusted venues. The rule is one pure function, `claim` in `convex/lib/awareness.ts`:

- **New tick:** waits in `awarenessPending`; the live set stays as it was. It shows in the admin queue ("Awareness-Angaben").
- **Removed tick:** gone at once, no check.
- **Place:** only what is already live on that place needs no check.
- **Event:** no check for signals that are live on its own organizer's place (somebody else's place vouches for nothing), were live on the event (until it moves to somebody else's place), or were approved on an earlier event of the same venue (`organizers.awarenessApproved`).
- **Admin** (also acting as venue): everything ticked is live at once.
- **Decision** (`awareness.review`): approval adds the waiting signals to the live ones; a rejection drops them and keeps the reason in `awarenessNote`, which the form shows until the venue's next save. Both write the audit log (`admin.awareness.approve` / `.reject`) and tell the venue (`awareness.approved` / `awareness.rejected`).

It is separate from item review: an untrusted venue's event can wait in both groups of the queue. Series have no signals of their own (their dates show the place's); an admin sets signals in the venue form, the admin's own place form has no awareness field. Guests report a wrong signal through "Stimmt was nicht?".

### Notifications

On an iPhone a push is silent unless it carries a sound: only what someone on their way has to notice does (`isUrgent` in `convex/lib/notify.ts`). Android's channels sound by themselves.

`convex/lib/notify.ts` `notifyOrganizer` / `notifyUser` write a `notifications` row per owner and manager; `convex/notify.ts` sends the push (`pushTokens`; `lib/send.ts` `pushSend`: a device's own token, `apns:<hex>` or `fcm:<token>`, goes straight to APNs or FCM v1 from `convex/pushNative.ts`, an Expo token from an older build through Expo's push API; payloads keep the relay's shape, `lib/pushWire.ts`) and the email (Resend, same sender as the magic link). Kinds: `item.approved`, `item.rejected`, `item.hidden`, `place.published`, `place.changeApproved`, `place.changeRejected`, `awareness.approved`, `awareness.rejected`, `request.approved`, `request.rejected`. The activity list in the dashboard reads the same rows; they go after 90 days, read or not (`convex/retention.ts`).

### Deals in time (2026-12-07)

One set of rules, `convex/lib/deals.ts` (pure, tested); the app checks with the same function (`src/utils/deal-window.ts`).

- **The night, not the calendar day.** A deal's weekday and dates are those of the night it belongs to (`dealValidAt`): "Di 20:00–02:00" runs Tuesday evening into Wednesday 02:00 and not on Tuesday at 01:00; "Sa 00:30–04:00" runs late in Saturday's night. A missing start or end is 06:00, so a deal without an end time runs to the end of the night; only a window across 06:00 itself ("20:00–08:00") reaches into the next morning. So "Deal für heute" lasts until the bar closes; made after midnight it is for the night still running (`nightDay` in `src/utils/manage-dates.ts`). The first and last date count in full, by the city's calendar.
- **Several deals at one place** (owner brief, Writers' Room): guests get the one that is valid at that moment (`pickDeal`, `dealAt`). When two are, a deal with dates beats a standing one ("Deal für heute" next to the weekly deal), then the newer one. The place page shows the deal valid now, else one whose dates hold tonight (`dealOn`), never one past or before its dates. A card without a time of its own (a place in a list or the Drop) takes a standing deal first (`activeDeal`).
- **What the venue sees** (`manage.home`, each deal's `phase` and `behind`): "Abgelaufen am …" (no switch: the row leads to the form for a new date; switching it on is refused with `deal ended`), "Ab …" before its first date, and "Heute sehen Gäste stattdessen „…“" on a deal that another one beats tonight. "Deal läuft" in the hero counts only deals guests get tonight.
- **Ended deals are switched off** by the daily job `manage.endDeals` (05:10 UTC, after the night's end), so nothing lists them as running. Guests get the dates with the deal (`publicDeal`), so the app never offers what the claim refuses.
- **Pause bis morgen.** The switch pauses at once, as before. Then our confirm sheet offers "Bis morgen pausieren": `setDealStatus` with `untilMorning` sets `deals.resumeAt` to the end of this night (06:00, city time) and schedules `manage.resumeDeal`, which switches the deal back on unless someone touched the switch since. The row and the form say "Pausiert bis 06:00". On "Heute" the toast with its undo follows once the sheet is gone, whatever the answer.
- **"In einer Minute live"** is said only to a venue whose entries go live at once; one we still review reads that we look at its first entries first.
- **Reservieren.** A Place has two more facts, "Reservierungs-Link" and "Telefon" (`places.bookingUrl`, `places.phone`), set by the Place in Mein Place, by an admin, or read off its own website ([FINDS.md](FINDS.md)), live at once (the link only from an admin or a venue past review, `canBook`: a new venue could point guests anywhere and nothing reviews a link, so we set it for them like the website; the phone number is theirs from the start), checked on the server (`checkUrl`, `checkPhone`). A deal with the rule "Nur mit Reservierung" then carries a "Reservieren" button on its page (the link, else the call). Without either the rule reads as before.

The feed (`dealsByPlace` in `convex/feed.ts`: every active deal per place), the search, Überrasch mich and "Fast weg" (`convex/live.ts`, keyed by the deal a card shows) pick the same way. Known limits: `shadowedBy` looks every half hour. An ended deal's venue gets no push.

### Redemption (claim, then activate in front of staff)

Decided with the owner on 2026-11-27. No staff code, no scanning: the guest activates on their own phone, in front of staff, with a hold. Code: `convex/redemptions.ts`, rules `convex/lib/redeem.ts`, anti-fake marks `convex/lib/sign.ts`.

1. **Claim** (anywhere): deal → group size → "Deal sichern". It holds a spot in the limits for 15 min (`CLAIM_MS`). Claiming again while one is open returns it. The guest can give it back ("Freigeben"). Run-out claims hold nothing and are deleted daily. The 15 minutes hold whatever the venue does meanwhile (pause, "Heute zu", an edit in review, the end of the deal's hours); only what we hid, what was deleted and the kill switch end them (`honoured`).
2. **Activate** (at the venue): the claim screen (owner, 2026-12-01) has the native bar with the place as its title, the 15-minute ring, the deal as on its page with the group's tier in plum, and a card that follows the guest's position by the same rule as the server (`nearVenue`): "Noch nicht da" with the distance and a Route button, "Du bist da" (activate now), or why the last hold failed, in the same place. It asks for the location as it opens; the position it follows stays on the phone (`src/screens/redeem/near-card.tsx`). Then hold "Vor dem Personal aktivieren". The phone sends its position once; the server checks it is within 150 m of the place (after the phone's accuracy, which counts up to 100 m; a big site counts out to its radius plus the 150 m, [DATA_MODEL.md](DATA_MODEL.md#big-sites)) and **never stores it**. Activation is rate-limited apart from claims. It never hangs (`src/screens/redeem/fix.ts`): a fresh position gets 8 s, then the phone sends the one the card already follows or its last known one, as long as the server still takes it (under 90 s old; the server refuses a fix older than 2 min); without any, and without a connection (checked before the call, and after 10 s without an answer), the position card says so ("Nicht aktiviert", with what to do).
3. **Live screen** (10 min, `SHOW_MS`): the **sign of the night** fills the time ring on top (a colour + an animal word, an HMAC of the place and the night, 06:00 cut), and the ring runs down the 10 minutes, so it never stands still (a screenshot does); then the perk, group size, the tier's condition and the deal's rules, "Ausweis checken" on alcohol deals, and a foot with the time it was activated, the time left and the **live code** (two digits that change every 30 s, checked against the server clock). Afterwards the ring closes into a check over a receipt. Before it, the claim screen runs the same ring down the 15 minutes (owner, 2026-12-01).
4. **Staff** check at a glance: the sign matches the one in Mein Place → Heute, and if in doubt, the live code and the guest's first two letters on the staff list. A recording from yesterday, a copied page or an old screenshot has the wrong sign or a dead code. Known limit: a guest who activated tonight could pass tonight's sign on; the live code and the list catch that.

**Terms.** Each tier can carry a condition ("bei Kauf von 4 Cocktails"). The deal has fixed rules (`perTable` 1× pro Tisch, `notCombinable`, `reservation`, `dineIn`) and free fine print (≤ 300 chars). All of it shows on the deal ticket, the claim sheet and the live screen.

**Limits.** Per guest: `perGuest` = N per day / week / month / ever (unset = once a night). Total: `cap` = N per day / week / month. Periods are city-local nights; a week starts Monday. Running claims count against both. The deal box shows spots left and, at the limit, when the guest can claim again. The per-guest limit also holds **per device**: the claim carries the phone's install id (`src/utils/device.ts`), stored only as the salted `deviceKey` (`convex/lib/device.ts`), so a second account on the same phone gets "limit reached" too (index `by_deal_device_day`). A banned device can't claim ("device banned"). With `ATTEST_ENFORCE=1` a native phone must have passed App Attest / Play Integrity ("device not verified"); the web is exempt. The deal box doesn't know the device, so it can still show a deal as open that the claim then refuses.

**Blocker** (owner, 2026-12-19, like NeoTaste). After an activation the guest (account and phone) gets a pause: per place `dealBlock` = `{ days, scope }`, unset = 14 nights and only the deal used (`scope` 'deal'); 'place' pauses all of the place's deals; `days` 0 = off, at most 90 (rows lose their guest after 90 days). Counted in nights from the night of the activation: activated on night N, claimable again from night N+days. Only activations block, never running claims or trials. It runs on top of `perGuest`; the deal box's "Wieder ab" shows the later of the two (`blockedUntil` in `convex/lib/redeem.ts`, indexes `by_user_place_day` / `by_device_place_day`). The deal's terms say it ("Danach 14 Tage Pause"). The Place sets it in Mein Place → Place → Deals → "Pause nach dem Einlösen" (`manage.setDealBlock`, manager and up, live at once).

**Location checks** (`locationVerdict` in `convex/lib/redeem.ts`, before the distance check). The client sends expo-location's `mocked` flag and the fix's timestamp along with the position; none of it is stored.
- *Faked for sure*: the OS says `mocked` (Android mock provider, iOS simulated location). Not activated; the guest is told to turn off fake GPS. Logged `location.mocked`.
- *Near-certain fake*: the fix sits within ~10 cm of the venue's stored point (a dropped pin), a phone sends no accuracy (≤ 0 or NaN), or the fix is more than 2 min older or newer than the server clock (replayed). Not activated, with a neutral notice. Logged `location.suspect` with the rule.
- *Weak*: a whole-number accuracy on Android (mock apps set one; iOS rounds itself), or any web activation (browsers can't report spoofing). Activated, but staff see "Standort unsicher" on the live list. Logged `location.weak` / `location.web`, kept on the row as `locationFlag`.
Blocked activations return `{ blocked }` instead of throwing, so the security event is kept (a throw rolls it back). Everything else (too far, run out) still throws.

**Counting.** Only activated redemptions count: the venue's "Heute" and numbers, admin stats, hype, taste and (later) the per-group fee. Rows from before claims count as activated. The venue sees activations live on "Heute" and as counts (today, 7 days, 30 days, average group size); staff may read them. Admins see raw numbers for everything.

#### Objections: "Stimmt nicht" (2026-12-27)

Owner, 2026-12-27: no staff tap per group; the venue can object instead. A tap on a redemption (list on "Heute", and "Letzte 7 Tage" on the redemptions page) opens a sheet with three reasons (`DISPUTE_REASONS`: not there, fewer, listed twice). Anyone in the team may, for 7 days after the activation (`DISPUTE_MS`), never on a trial. Pure rules in `convex/lib/redeem.ts`, tested.

- `redemptions.dispute` sets `dispute` = `{ reason, at, open }`: the group stops counting at once (`counted`), everywhere. The same sheet takes it back while it waits.
- It waits in the admin inbox (lane `report`, kind `dispute`, `inbox/dispute.tsx`) with the group size the guest gave, the location signal and how many of its groups this venue disputed in 30 days. `redemptions.judge`: "Zählt nicht" or "Zählt doch". The venue reads the answer on the row. An answered one can't be disputed again.
- `given` is the round that went out, disputed or not: a deal's total limit, "Fast weg" and the brand-deal delete lock use it, not `counted`.
- An objection nobody answered by the time the month is fixed is settled for the venue.

**Trials.** A claim by a member of the place's organizer, or by an admin, is a trial (`redemptions.trial`, set at the claim): the full flow, marked "Probelauf" on the guest's claim screen and on the staff list, and left out of everything that counts (`counted` in `convex/lib/redeem.ts`): the venue's numbers and per-deal counts, the monthly recap, admin stats, the Numbers page, hype, "Fast weg" and the deal's total limit. The per-guest limit still holds, and a place takes at most 3 trials a night (`TRIAL_MAX`, error `trial limit`).

### Wochenend-Drop

`drops`: title, intro, up to 7 picks (event or place, each with a blurb), `publishAt`, status draft / scheduled / published. Admins edit it in the dashboard; a cron publishes due drops and pushes to the region's users with `dropOptIn` (the push text never names alcohol, AGE.md). The push goes to the people of the drop's region only (`users.cityId`, the region the app shows; an account without one counts for the first region) and is read in pages of 500 opted-in accounts (`drop.fanOut`, index `users.by_drop`), so no transaction grows with the number of accounts. **English (2026-12-07):** title, intro and blurbs are written in German; after every save that changed them the model writes the English (`drop.translate`, stored as `drops.en` with the German it was made from), as for descriptions ([DESCRIPTIONS.md](DESCRIPTIONS.md) decision 4). The editor shows it under "English" and on each pick's sheet, read live (a translation that arrives while the editor is open appears), where an admin can correct it. A save sends only the English fields that were edited and the server lays them over the rest (`mergeDropEn`); edits made before there is a translation wait in `drops.enOwn` and are laid over it when it arrives (a whole English, title and every blurb, stands by itself). Changing a German sentence drops the English edits of that session, and the save translates again. `drop.current` takes the app's `lang` and returns the English while it is that of today's German (a pick or an intro without English keeps its German); the push carries the title in each recipient's language. No model key or a translation that isn't there yet: German shows. The app shows the current drop at the top of the feed and on `/drop`. Before it is out, `/drop` (native) offers "Sag mir Bescheid": it turns `dropOptIn` on through the same `useDropOptIn` hook as the switch in Einstellungen (OS permission first; guests get the sign-in sheet), and once on shows a quiet line instead. The web has no push, so there it only leads to the feed.

### Admin screens

Übersicht (open work + feed coverage for the next 7 days + raw numbers), Queue (real preview cards, reject reasons, map pin instead of lat/lng fields), Inhalte (all places, events, deals, series; search and filters; create), Venues (detail, notes, trust, suspend, create + owner invite link), Nutzer (search, admin flag, ban, delete), Drop, Verlauf (filters, per-item history).

**Bans (Nutzer):** "Sperren" asks for a reason (presets or free text, internal only) and calls `adminContent.banUser`: `users.bannedAt`, a `bans` row for the account (with the reason and the admin), rows for all its device keys and verified emails (salted hashes, reason `user:<id>`), all sessions revoked; audit `admin.user.ban` with the reason. Its Apple/Google accounts are banned at their next sign-in ([AUTH.md](AUTH.md#bans)). Admins can't be banned: take the flag away first. "Entsperren" (`adminContent.unbanUser`, audit `admin.user.unban`) clears `bannedAt` and deletes the account's row plus every row with reason `user:<id>`; a device or email that an earlier, other ban covered stays banned. A banned row shows "Gesperrt" and since when. Code: `convex/lib/bans.ts`.

**Reports ("Stimmt was nicht?", [LEGAL.md](LEGAL.md#reports)):** open reports sit at the top of the Queue: reason, note, a link to the public page and "Erledigt" (audit action `admin.report.resolve`). A report never hides anything. A venue (manager and up) sees the open reports about its own places and events above its activity list, without DSA notices and without who reported; a row opens the item's form. Code: `convex/reports.ts`, `src/screens/manage/reports.tsx`. Limit: reports don't count into the queue badge yet.

**Presse & Posts ([LINKS.md](LINKS.md)):** a "Presse & Posts" section at the end of the event form (existing events only) and the place form (venue's and admin's) takes a pasted link; the server reads title, source and picture. A row opens its settings: own title, "Bild zeigen", "In Entdecken zeigen" (admins only), remove. Admins add links about the city and switch any link of the city into the Discover rail under Admin → "Presse & Posts" (`/manage/admin/links`, not in the wide section nav yet). Code: `src/screens/manage/links.tsx`, `src/screens/manage/admin/links.tsx`.

**Big sites ([DATA_MODEL.md](DATA_MODEL.md#big-sites)):** the admin place form has "Größe des Geländes" under the pin (metres; empty = a normal venue; the pin map draws the area as it is typed) and, once there is a pin, "Eingänge": a second map where a tap adds an entrance as a numbered dot, with a row each to name or remove it (`PinField`, `EntrancesSection` in `manage/pin.tsx`). Limits are checked on save (`bad radius`, `bad entrance`).

#### Programm (event form)

A section "Programm" (`content/lineup.tsx`) holds the event's acts ([DATA_MODEL.md](DATA_MODEL.md#programme)): empty it is one "Act hinzufügen" row; each act is one row (time · stage, name) and only the one being edited shows its fields (name, start, optional end, optional stage; stages already used are one-tap chips). A new act starts with the event, then an hour after the last one (or at its end), on the same stage. Moving the event's start moves the end and every act with it, and "Duplizieren" / "Aus früherem Event" shift the programme with the event. The form checks what `checkProgram` checks before saving (`slotFits` in `utils/manage-dates.ts`), opens the first act that is wrong, and sends the whole list as `program` (`[]` = none). Series have no programme. An event with an end more than 24 hours after its start says under "Das Wichtigste" that it shows in Entdecken on every day it runs ([RANKING.md](RANKING.md#several-days)).

### New code

| File | Role |
|---|---|
| `convex/adminContent.ts` | Admin lists, overview, organizers, users, house organizer |
| `convex/notify.ts`, `convex/lib/notify.ts` | Activity rows, push, email |
| `convex/redemptions.ts` | Redeem, own redemptions, venue list and counts |
| `convex/drop.ts` | Drop editor, publish cron, public query |
| `src/screens/manage/admin/` | Übersicht, queue, content, venues, users, drop, log (`panes.tsx` = list + detail on wide web) |
| `src/components/preview.tsx`, `pin-picker*.tsx` | Pure feed-card previews; map pin picker |
| `src/screens/redeem/`, `src/screens/drop/`, `src/utils/push.ts` | Guest side: redeem sheet and live screen, the Drop, push token and notification taps |

### Known limits (v2)

- The live redemption screen trusts the phone's clock; staff should glance at "Heute", which shows every redemption as it happens.
- No QR code for the venue link (no QR library).
- "Approve all" sends one notice per item.
- Push needs the `expo-notifications` plugin (in `app.json`), a new native build and APNs / FCM credentials in EAS.
- Setup after deploy: `adminContent.ensureHouse`, then `adminContent.adoptCurated` (both are buttons under Admin → Inhalte).

## Lead flow (/for-places)

The flow ([SITE.md](SITE.md#the-lead-flow-for-places--for-placesstart)) uses four functions in `convex/requests.ts`:

- **`requests.lookup({ citySlug, text })`** (query): up to 5 published Places of the city by name (address counts too), a typo only when nothing fits as typed. Each row: name, address, first category, picture, `gaps` (what guests miss: `hours`, `picture`, `description`, from `placeGaps`), `taken` (not claimable). Only what the place page shows anyway. **`requests.listing({ placeId })`**: one such row.
- **`requests.start({ citySlug, email, placeId? | venueName + where, contactName?, phone?, note?, website? })`** (mutation): the lead. With `placeId` a **claim** on that Place without an account (name and address from the listing; refused when it has an owner); else a **join** with the typed name and a town or street (2+ characters). `note` (up to 1500 characters) is what the form asked, as text, and becomes the message. Without them `contactName` is empty and `contact` is the address until `more`. The boundary of every form without an account (`publicSender`): address check, disposable addresses refused, the honeypot `website` answered as if it worked, bans, and rate limits (`apply:<caller>` 5 an hour, 10 signed in; `apply-mail:<address>` 3 a day). Sends the receipt mail. Returns the request's id.
- **`requests.more({ id, email, contactName?, phone?, message? })`** (mutation, now only `/claim`): adds a name, a phone number and a note to that request. Only with the address it was sent with, while it waits, within an hour (`followUpOpen` in `convex/lib/requests.ts`), 10 an hour per caller: the id alone opens nothing. `venueName?` (2 to 80): the name of the group or company, taken only for a request without a Place.
- **`requests.organizer({ citySlug, email, organizer?, event?, contactName?, phone?, note?, website? })`** (mutation, /for-organizers): the lead of an organizer without a Place, below. Same door (`publicSender`), same budget, same return as `start`.

### Organizer without a Place

A collective, a Fachschaft or an agency has events but no Place. Its request is a `join` with `noPlace: true`: no address, `venueName` is what they are called (`organizer`; without it the event's title, then the address before the @), the message starts with "Erstes Event: …" and keeps that line when a note is added.

- **Approval** (`admin.approveRequest`) creates the organizer and its owner (or the mailed invite) and **no place**; the answer has no `placeId`. An admin who picks a listed place (`placeId`) still makes it a claim.
- **Mein Place** with zero places: "Dein Start" shows only the steps that can be done (accepted, first event), deals are not offered (the bar's "+", the guide, "Heute"; the deal form says why), and the Place tab says how to get one.

### Events at another Place

An event or a series may be at the organizer's own places or at **any published Place of its city** (`canHost` in `convex/lib/manage.ts`, `hostPlace` in `convex/manage.ts`). A place taken down later stays allowed for what is there already. Deals and the place itself stay the owner's alone. In the forms this is the row "Anderer Place", a search in a sheet (`manage.searchPlaces`). Review and trust are unchanged: they follow the organizer who posts. The Place's own organizer is not asked and not told; its followers are not pushed ([SOCIAL.md](SOCIAL.md#folgen)). Changing one fact (`facts.patchEvent`) still takes a venue's own places only.

In the queue these are ordinary requests with "no account yet"; approving either kind mails the owner invite (`approveRequest` already handled a claim without an account through `request.email`).
