# Admin area v3: inbox, venues, conversations

Decided with the owner on 2026-11-29. Venue side: [MANAGE.md](MANAGE.md). This file wins over the admin parts of MANAGE.md "Rework v2".

**Goal:** an admin clears about 50 items a day in no time, on a phone or at a desk, alone or with colleagues; guides a venue through every step (opening, first event, changes, deals); finds anything from one field; and the admin area wears the same brand as the venue home. Breaking the admin API is fine: only admins call it.

## Shape

| Section | Route | What |
|---|---|---|
| **Inbox** | `/manage/admin` | Everything that needs a decision, one stream by urgency. The landing page |
| **Venues** | `/manage/admin/organizers`, `…/organizer/[id]` | Every venue by "stuck longest"; a venue's page is its journey, its waiting items, its conversation, its notes, its trust level |
| **Inhalte** | `/manage/admin/content` (+ finds, drop, links, stale under it) | All places, events, deals, series |
| **Leute** | `/manage/admin/users` | Users, bans |
| **Zahlen** | `/manage/admin/numbers` | People (installs, online, active, returning, what they make and use: [NUMBERS.md](NUMBERS.md)), coverage, raw numbers, redemptions |
| Verlauf | `/manage/admin/log` | Audit log |

A search field that finds venues, places, events, deals and users sits on every admin screen.

## Inbox

One list, `inbox.list`. Every entry has a `lane`, an `urgency` (higher first) and what the card needs to show the item the way a guest will see it.

| Lane | What | Decision |
|---|---|---|
| `report` | Open "Stimmt was nicht?" reports | Erledigt |
| `message` | A conversation where the venue wrote last | Answer |
| `request` | Join and claim requests | Annehmen (join: pin + publish in the same card) / Ablehnen |
| `review` | Events, deals, series of venues at trust level *Neu*; name/address changes; awareness claims | Freigeben / Anpassen & freigeben / Zurückgeben |
| `look` | New or edited items of venues at level *Vertraut*: already live | Gesehen / Rausnehmen |
| `mail` | Inbound mail we could not put into a conversation | Zuordnen / Verwerfen |

**Urgency** (pure, `convex/lib/inbox.ts`, tested): reports first; then messages and nudged requests by how long they wait; an item whose event starts or whose deal becomes valid within 48 hours beats one further out; otherwise oldest first. `look` entries come last and never block "alles erledigt".

**Who has it** (several admins): opening a card claims it (`inbox.claim`), a claim lasts 10 minutes and is renewed while the card is open; other admins see "Lena ist dran" on the row and can take it over. Table `adminClaims`. A decision clears the claim. No assignment, no permanent owner.

**Deciding**
- *Freigeben*: one tap (phone: swipe right; desk: key `A`), the next card slides in. `J` / `K` move, `R` returns, `E` edits, `S` marks seen.
- *Anpassen & freigeben*: the item's own venue form opens (act as venue). An admin's save publishes it; the venue gets `item.approvedEdited` with the changed fields named.
- *Zurückgeben*: a saved reply or free text. It is stored as the item's `reviewNote` and posted as a message in the venue's conversation with the item attached, so the venue can answer.
- "Alle von diesem Venue freigeben" stays, on the card.
- Clearing the last entry (lanes other than `look`) is a brand moment.

**Join in one card:** the request carries the position of the picked address suggestion (`requests.lat/lng`). *Annehmen* shows the pin (pre-set from it, else the city centre, movable) and one switch "gleich veröffentlichen" (on when there is a position). One call creates venue, place and owner, and publishes.

## Trust: three levels

`organizers.trust`, read through `trustOf(organizer)` (`convex/lib/trust.ts`, pure, tested). Replaces the boolean `trusted` (still read for old rows: `true` → trusted, `false` → new).

| Level | A new or edited item | Reached |
|---|---|---|
| `new` | Waits in `review` before it goes live | Start |
| `trusted` | Live at once; flagged `unseen` and shown in the `look` lane until an admin marks it seen | Automatically at `TRUST_AFTER` approvals, or set by hand |
| `partner` | Live at once, no lane | By hand only |

- **Automatic demotion**, one level down: an admin hides one of the venue's items, takes an item out of the `look` lane, or resolves a report about it as upheld. Logged (`admin.trust.demote`), the venue is told in its conversation. A hand-set level is demoted like any other.
- Demoting to `new` does not pull live items back; it only affects what comes next.
- Name/address changes and awareness claims are checked at every level (unchanged).
- The house organizer is `partner`.

## Venues

- The list sorts by **stuck longest**: the time since the venue's journey stage last changed (`stageOf`, moved to `convex/lib/journey.ts` so both sides compute the same stage), with stage, level and "wartet auf uns / wartet auf den Place".
- A venue's page: its journey as the venue sees it (accepted → profile → visible → first event → first deal → trusted) with dates, profile gaps, everything of its that waits (same cards as the inbox), the conversation, internal notes, the trust control, "Als Venue öffnen".

## Conversations

One conversation per venue (`threads`, `messages`). A requester who is not a venue yet has one per request; it moves to the venue on approval.

- **Admin writes** in the venue's page or from an inbox card (the card's item is attached as `about`). The message is stored, shown in the venue's dashboard, pushed, and mailed.
- **The venue answers** in the app (`/manage/[org]/messages`) or by replying to the mail. A venue can also start: "Frag uns" in its dashboard.
- **Mail out:** through the existing sender, with `reply_to: t-<token>@<REPLY_DOMAIN>`; the token (≥ 128 random bits) lives on the thread. Subject "mitda: …", body = the message, then how to answer.
- **Mail in** (Resend "Receiving", research of 2026-11-29): MX of `REPLY_DOMAIN` (`reply.mitda.de`) points at Resend; Resend POSTs `email.received` to `/resend/inbound`. The route checks the Svix signature on the raw body with Web Crypto (HMAC-SHA256 over `id.timestamp.body`, key = base64 part of `RESEND_WEBHOOK_SECRET` after `whsec_`, 5 minutes tolerance, fail closed without a secret), stores the mail id (`inboundMail`, the dedupe key) and answers 2xx at once. A scheduled action fetches the body (`GET /emails/receiving/{id}`), finds the thread by the token in `to` / `received_for`, drops auto-replies and bounces (RFC 3834 headers, `Precedence`, empty return path, subject patterns), cuts the quoted text (German and English client patterns) and posts the rest as a venue message `via: 'mail'`. The full text is kept beside the cut one. A mail that names a venue's conversation but comes from an address that is not one of its members (or fails DMARC) goes to the `mail` lane instead of that thread, for an admin to file: nobody writes into a venue's conversation by guessing. The only automatic answer is a receipt ("Deine Nachricht ist angekommen") to a person's mail to our contact address: at most one per sender a day, not for automated mail or a failed DMARC check (a forged sender would make us mail a stranger), sent with `Auto-Submitted: auto-replied` and the conversation's reply address. Replies into an existing conversation get none.
- **Mail from anyone** (owner, 2026-11-29: "all emails come in, not just from known senders"; the contact address `hallo@mitda.de` is ours too): a mail that does not answer one of our conversations (no reply token) opens or continues a conversation **by sender address** (`threads.email`), with the subject as its first line. It shows in the `message` lane like a venue's message; our answer goes out as a plain mail, and the answer to that comes back into the same conversation. Nobody is filtered by who they are: only auto-replies and bounces are set aside, and more than 30 mails an hour from one address wait in the `mail` lane.
- **Attachments** of a mail are copied into our storage once the mail is in a conversation (`inbound.attachments`: up to 10 files of at most 10 MB each) and shown under the message as links, to us and to the venue. Pictures and PDFs keep their type; anything else is stored as a plain download, so nothing a stranger sends is ever rendered from our storage.
- **Moving:** a contact's conversation can be filed under a venue (`threads.adminMove`, "Verschieben" above the composer). The venue's own conversation takes the messages; the contact's address stays with it (`threads.email`), so later mail from that address lands there and our answers reach it too. The venue's team can read what was moved.
- **In the inbox a conversation stays until it is answered or marked "Ohne Antwort erledigt"**; only a venue's own page marks it read by being open (opening an inbox card used to, so a mail vanished the moment its card opened).
- **Unread:** `threads.adminUnread` / `venueUnread`. The venue wrote last → `message` lane.
- **Saved replies** (`savedReplies`): title + body, kind `return` (for *Zurückgeben*) or `message`. Managed under Inbox → "Antworten". Placeholders `{venue}`, `{title}`.
- A rejection reason is the first message of its exchange: `reviewNote` stays on the item (the form shows it), the same text is in the conversation.

## Digest

Daily at 08:00 city time (`convex/digest.ts`, hourly cron that acts at the local hour): one push and one activity row per admin (`admin.digest`): what waits by lane, who has been stuck longest, which of the next 7 days look thin. Nothing is sent when nothing waits and no day is thin. The inbox shows the same numbers at its top. No mail.

## Data

```
organizers.trust?        'new' | 'trusted' | 'partner'   -- unset = the approvedCount rule
organizers.stageAt?      number                           -- when its journey stage last changed (digest job keeps it)
organizers.stage?        string
requests.lat?, lng?      number                           -- the picked address suggestion's position
events|deals|eventSeries.unseen?  true                    -- live, by a trusted venue, not looked at yet (index by_unseen)
adminClaims              { key, userId, until }           -- "wer hat's gerade"; key = '<lane>:<id>'
threads                  { organizerId?, requestId?, email?, token, lastAt, lastFrom, adminUnread, venueUnread }
messages                 { threadId, from: 'admin'|'venue'|'system', userId?, via: 'app'|'mail', body, raw?, about? }
inboundMail              { emailId, status, from, to, subject?, threadId?, reason?, text? }
savedReplies             { title, body, kind }
```

New notice kinds: `message.new` (venue: a new message from us), `item.approvedEdited`, `trust.changed`, `admin.digest`, `admin.message` (admins: a venue wrote).

## As built (2026-11-29)

Where the build chose inside the spec, or left something out.

- **Phone:** an inbox card opens in place under its row, not as a pushed page: one tap less per item, and the next card opens where the thumb is. Wide web picks the first entry nobody else holds.
- **Keys** (wide web): `J`/`K`, `A`, `R`, `E`, `S`, `?`. `A` never accepts a join request: creating a venue stays a deliberate tap.
- **Zurückgeben** and **Rausnehmen** need a text; declining a request does not. The old preset reasons are gone: saved replies replace them (Eingang → "Antwort speichern …", `/manage/admin/replies`).
- **Awareness entries** have the key `review:<id>:awareness` (a place or event can also wait as a normal item).
- **A demotion is a set level:** a venue that was trusted by the rule and gets demoted stays where it was put until an admin sets it again (`admin.setTrust`, `null` = back to the rule). Otherwise the rule would lift it straight back.
- **`unseen`** is set only by a save of a trusted, non-admin venue that leaves the item live. An admin saving a waiting item through the venue form approves it (`item.approvedEdited` names the changed fields).
- **Notices on a return:** the venue gets the `item.rejected` notice and the message. On *Rausnehmen* only the message (it carries the reason) and `trust.changed`.
- **Mail in:** an auto-reply to one of our conversations, and a mail that is only a quote, are kept as `skipped`. Automated mail to our contact address (sign-in codes, store notices) goes to the `mail` lane uncut, reason `automated`, never answered. No token, an unknown sender, a known sender failing DMARC, or more than 30 mails an hour into one conversation → the `mail` lane. `X-Auto-Response-Suppress` counts as an auto-reply; some Exchange setups add it to normal mail, so a real answer can land in `skipped`.
- **The digest's send guard** is a row in the rate-limit table per local date. Stages are recomputed hourly (`digest.tick`), so "stuck since" can be an hour behind; the venue's own page computes fresh.
- **Search** lists hits by name (events by date), not by best match; users are found by name only.
- **The API check** lets admin-only modules break ([RELEASE.md](RELEASE.md) §5).

### Rework of 2026-11-30 (owner: "edit everything natively, fewer jumps")

- **Funde:** found events are filled in and approved in place, new events added from the same form (FINDS.md "Filling in and adding by hand").
- **Place editor** (`admin/place.tsx`): the address field suggests addresses and a pick sets the pin; the pin field has "Pin auf die Adresse" (also in the join card); opening hours and picture upload are here now (`admin.updatePlace` takes `hours` and `image`, the venue form's picture group), so the profile gaps are filled without the venue form. "Mehr" has *Neues Event hier* (the venue form with the place picked, `event/new?place=`), the venue's admin page, and *Als Venue bearbeiten*.
- **Inhalte:** an event row says what the feed lacks (*Ohne Ort*, *Ohne Kategorie*); the row sheet jumps to the place of an event or deal and starts an event at a place.
- **Templates:** "Was für ein Event?" above the event and series fields, "Vorlage" above the place categories (`src/utils/presets.ts`). A template sets categories (and age, entry, setting, price level, tags where they fit); the chip of the template the categories match shows as picked.

### Known limits

- Nothing here has run against real inbound mail or been looked at on a device yet.
- A requester (no venue yet) cannot mark its conversation read and cannot attach an item to a message.
- The `mail` card files a mail under a venue; it does not offer the conversation the mail claimed.
- A venue member who writes to the contact address gets a conversation by address, not the venue's (no lookup of an account by its address). A moved conversation cannot be moved back, and a venue's conversation remembers one extra address.
- Attachments are kept as long as their message; there is no clean-up job, and files over 10 MB or past the tenth are dropped silently.
- A deal without a venue opens Inhalte from the search, not its place.
- The hourly stage job reads every venue in one transaction: fine for a few hundred.
- Admin search hit for a user without a name only shows when the account is among the newest 50.

## Setup after deploy

1. Resend: add the domain `reply.mitda.de`, turn on receiving, add its MX record, create a webhook for `email.received` to `<convex site>/resend/inbound`. That is the address the backend serves its HTTP routes on (`EXPO_PUBLIC_CONVEX_SITE_URL`, the `site-…` host or `<backend>/http`), **not** the backend's API address: there the path answers 404. To check: a bare `POST` to the right address answers 400 (no signature), or 503 while `RESEND_WEBHOOK_SECRET` is unset.
   - **The contact address** `hallo@mitda.de` has to reach Resend too. Either keep the mailbox where it is and add a server-side forward of `hallo@mitda.de` to `hallo@reply.mitda.de` (a redirect that keeps the original sender, not a "forward as attachment"), or turn on receiving for `mitda.de` itself and point its MX at Resend (then every `@mitda.de` address arrives here and there is no other mailbox).
2. Backend env: `RESEND_WEBHOOK_SECRET`, `REPLY_DOMAIN`.
3. Without both, conversations work in the app and mails go out without a reply address (they say "answer in the app").

## Code map

| File | Role |
|---|---|
| `convex/inbox.ts`, `convex/lib/inbox.ts` | The stream, urgency, claims, seen |
| `convex/lib/trust.ts` | Levels, demotion |
| `convex/lib/journey.ts` | `stageOf` for both sides |
| `convex/threads.ts`, `convex/replies.ts` | Conversations, saved replies |
| `convex/inbound.ts`, `convex/lib/reply.ts` | Mail in: signature, auto-reply filter, quote cutting |
| `convex/digest.ts` | Daily digest |
| `convex/adminSearch.ts` | Search everywhere |
| `src/screens/manage/admin/index.tsx`, `admin/inbox/` | The inbox: rows, one card per kind, decisions, keys, claims |
| `src/screens/manage/admin/organizers.tsx`, `admin/venues/` | Venues list, a venue's page, create |
| `src/screens/manage/admin/thread.tsx`, `admin/replies.tsx`, `src/screens/manage/thread/`, `messages.tsx` | Conversations on both sides, saved replies |
| `src/screens/manage/admin/panes.tsx`, `admin/search/` | The frame: grouped nav, section menu on phones, search everywhere |
| `src/screens/manage/admin/numbers.tsx` | Zahlen |
