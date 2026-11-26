# Venue & Admin Dashboard ("Mein Laden")

Product context: [../PRODUCT.md §3 P1, P5, §6.5, §7](../PRODUCT.md). Decided with the owner on 2026-11-25.

**Problem:** venue managers must keep their places, events and deals current from their phone in under a minute, while we keep quality control.

## Shape

- **One codebase, no separate admin app.** A `/manage` section in the Expo app: opened from a "Mein Laden" row in the account sheet (native) or at `mitda.de/manage` (web). Only members and admins see the row.
- **Phone first.** Wider web screens get more columns, not a different panel.
- **Sign-in** is the existing Convex Auth ([AUTH.md](AUTH.md)). Every request and every invite needs an account first.

## Roles

| Who | Stored as | May do |
|---|---|---|
| Admin (us) | `users.isAdmin` | Everything; passes every role check as owner ("act as venue", logged with `asAdmin`) |
| Owner | `memberships.role = 'owner'` | Everything for the organizer, incl. team invites |
| Manager | `'manager'` | Places, events, deals, series |
| Staff | `'staff'` | Nothing yet; reserved for code redemption (P1) |

Checks live **only on the server**: every manage/admin function starts with `requireRole` / `requireAdmin` from `convex/lib/access.ts`, and every mutation writes an `auditLog` row via `audit` (deleted after 3 years by the daily `plans.cleanup` cron). The UI hides, it never protects.

First admin: `npx convex run users:setAdmin '{"userId":"<id>","isAdmin":true}'`.

## Trust and review

- A venue's **first 3 items** (event, deal or series) are saved as `draft` with `review: 'pending'` and go to the admin queue. Approval publishes the item and raises `organizers.approvedCount`. From 3 on (`isTrusted`), items go live at once.
- **Name and address of a place always go through review** (`places.pendingChange`), also for trusted venues.
- Admins can hide anything. Items created by an admin acting as a venue skip review.
- Until a venue is trusted, **editing a live item sends it back to review** (it leaves the feed until approved). An edited series keeps its already approved dates and applies the change on approval.
- A deal hidden by an admin is `paused` + `review: 'rejected'`; the venue's pause switch then resubmits it instead of reactivating it.
- **Pictures** on a place or an event (upload, https link, or "Kein Bild anzeigen") save with the entry and follow its review rule; a place's picture goes live at once. Fields and precedence: [DATA_MODEL.md](DATA_MODEL.md#images).
- Limits per venue: 30 new items per hour, 30 image uploads per hour, 20 running series. An invite stops working when its creator is no longer an owner.

## Flows

1. **Join request ("Join mitda"):** sign in → form (venue, address, contact) → `requests` (kind `join`) → admin approves → organizer + hidden place are created, the requester becomes owner. The admin sets the place's coordinates and publishes it.
2. **Claim a listing:** "Das ist mein Laden" on a place page → `requests` (kind `claim`) → admin checks by phone or in person → the place and its events get the `organizerId`; the requester becomes owner (or joins the existing organizer if they already own one).
3. **Team invite:** owner creates a link for a role → shares it (WhatsApp/email) → the invitee signs in and joins. Single use, 7 days. Owners can remove members; the last owner can't be removed.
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
| `src/app/manage/`, `src/screens/manage/` | Screens |
| `src/app/invite/[token].tsx` | Invite landing page |

## Not in v1 (and why)

- **Code redemption / staff scanner:** its own P1 piece; the role exists, so no migration later.
- **Venue statistics:** no redemption data yet.
- **iCal import:** repeating events cover most of it.
- **Menu / drink prices:** needs a new structure; not chosen.
- **Inviting guests or regulars:** a growth feature, not a dashboard feature.

## Assumptions to validate

- Venues update their own data (test with the first 5 partners; until then admins act as venue).
- Checking claims by hand is enough for the first ~50 venues.
- Managers find the dashboard in the account sheet.

## Rework v2 (decided with the owner on 2026-11-26)

Goal: the dashboard feels like the app (hero titles, real cards, native chrome) and admins can see, add and change everything. Navigation stays the stack. Every feature works on a phone; wide web (>= 1000 px) gets list + detail side by side.

### House organizer

Curated content belongs to one organizer with `isHouse: true` ("mitda Redaktion"), so admins use the venue forms for it. A place of the house organizer **stays claimable**: claim checks treat it as unowned, and an approved claim moves the place with its events, deals and series to the claimant. `adminContent.adoptCurated` moves organizer-less content to the house organizer.

### Review

- A rejection takes a reason (`reviewNote` on events, deals, series, places); the venue sees it on the item with "Anpassen und neu einreichen".
- Admins can open any item in the venue form (act as venue) and fix it before approving in the queue. "Approve all from this venue" exists (`admin.approveAllFrom`).
- Un-cancelling an event goes through the same review gate as publishing, because a cancelled event can be edited.
- `organizers.trusted` overrides the 3-approvals rule in both directions.

### Notifications

`convex/lib/notify.ts` `notifyOrganizer` / `notifyUser` write a `notifications` row per owner and manager; `convex/notify.ts` sends the push (Expo push API, `pushTokens`) and the email (Resend, same sender as the magic link). Kinds: `item.approved`, `item.rejected`, `item.hidden`, `place.changeApproved`, `place.changeRejected`, `request.approved`, `request.rejected`. The activity list in the dashboard reads the same rows.

### Redemption (Too Good To Go style)

The guest redeems on their own phone in front of staff: deal -> group size -> "Jetzt einlösen" (confirm: only in front of staff) -> a live screen (moving clock, perk, group size, "Ausweis checken" on alcohol deals) that staff just look at, shown for 10 minutes (`showUntil`). No scanning, no code typing. Rules: signed in, deal valid now, group size reaches a tier, one redemption per user, deal and day, `maxRedemptionsPerDay` enforced. The venue sees redemptions live on "Heute" and as counts (today, 7 days, 30 days, average group size); staff may read them. Admins see raw numbers for everything.

### Wochenend-Drop

`drops`: title, intro, up to 7 picks (event or place, each with a blurb), `publishAt`, status draft / scheduled / published. Admins edit it in the dashboard; a cron publishes due drops and pushes to users with `dropOptIn` (the push text never names alcohol, AGE.md). The app shows the current drop at the top of the feed and on `/drop`.

### Admin screens

Übersicht (open work + feed coverage for the next 7 days + raw numbers), Queue (real preview cards, reject reasons, map pin instead of lat/lng fields), Inhalte (all places, events, deals, series; search and filters; create), Venues (detail, notes, trust, suspend, create + owner invite link), Nutzer (search, admin flag, delete), Drop, Verlauf (filters, per-item history).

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
- "Pause bis morgen" is a plain pause (no timed resume yet). No QR code for the venue link (no QR library).
- Notification emails reach magic-link accounts only; Apple and Google sign-ins get the push and the activity list.
- "Approve all" sends one notice per item.
- Push needs the `expo-notifications` plugin (in `app.json`), a new native build and APNs / FCM credentials in EAS.
- Setup after deploy: `adminContent.ensureHouse`, then `adminContent.adoptCurated` (both are buttons under Admin → Inhalte).
