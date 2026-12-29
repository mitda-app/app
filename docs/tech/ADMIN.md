# Admin area v3: inbox, venues, conversations

Decided with the owner on 2026-11-29. Venue side: [MANAGE.md](MANAGE.md). This file wins over the admin parts of MANAGE.md "Rework v2". The frame, the lists and every opened thing are described in [Rework v6](#rework-v6-every-page-one-shape-everything-connected-2026-12-24), the start page and the sidebar in [Rework v5](#rework-v5-heute-every-page-in-reach-one-list-2026-12-24); the later one wins over the text before it.

**Goal:** an admin clears about 50 items a day in no time, on a phone or at a desk, alone or with colleagues; guides a venue through every step (opening, first event, changes, deals); finds anything from one field; and the admin area wears the same brand as the venue home. Breaking the admin API is fine: only admins call it.

## Shape

| Section | Route | What |
|---|---|---|
| **Heute** | `/manage/admin` | What broke, what waits, thin days, what is due. The landing page (Rework v5) |
| **Inbox** | `/manage/admin/inbox` | Everything that needs a decision, one stream by urgency |
| **Place-Konten** (in code: organizers, `venues/`) | `/manage/admin/organizers`, `…/organizer/[id]` | Every venue by "stuck longest"; a venue's page is its journey, its waiting items, its conversation, its notes, its trust level |
| **Inhalte** | `/manage/admin/content` (+ finds, drop, links, stale under it) | All places, events, deals, series |
| **Leute** | `/manage/admin/users` | Users, bans |
| **Zahlen** | `/manage/admin/numbers` | People (installs, online, active, returning, what they make and use: [NUMBERS.md](NUMBERS.md)), coverage, raw numbers, redemptions |
| Verlauf | `/manage/admin/log` | Audit log |

A search field that finds venues, places, events, deals and users sits on every admin screen (every screen that passes `section` to `AdminScreen`; only the search page itself has none).

## Inbox

One list, `inbox.list`. Every entry has a `lane`, an `urgency` (higher first) and what the card needs to show the item the way a guest will see it.

| Lane | What | Decision |
|---|---|---|
| `report` | Open "Stimmt was nicht?" reports, and groups a Place says were not there (kind `dispute`, [MANAGE.md](MANAGE.md#objections-stimmt-nicht-2026-12-27)) | Erledigt |
| `message` | A conversation where the venue wrote last. Not a lane of the app's inbox since 2026-12-02: these wait on the desk "Gespräche" (its row carries the count) | Answer |
| `request` | Join and claim requests | Annehmen (join: pin + publish in the same card; an organizer without a Place: neither, [MANAGE.md](MANAGE.md#organizer-without-a-place)) / Ablehnen |
| `review` | Events, deals, series of venues at trust level *Neu*; name/address changes; awareness claims | Freigeben / Anpassen & freigeben / Zurückgeben |
| `look` | New or edited items of venues at level *Vertraut*: already live | Gesehen / Rausnehmen |
| `look`, kind `page` | A Place's link page with a new link, sentence or logo, of a venue at any level: already live ([PLACE_LINK.md](PLACE_LINK.md#our-look-at-a-page)) | Gesehen / the bin on one row. No demotion |
| `mail` | Inbound mail we could not put into a conversation; a brand's enquiry from /for-brands | Zuordnen / Verwerfen; an enquiry: Antworten |

**A brand's enquiry** (`enquiries.brand`, `convex/enquiries.ts`) carries what the form asked (goal, number of rounds, when, product, name, phone) and is a row in `inboundMail` with the reason `brand enquiry` and an `emailId` starting `form:` (nothing of it is at Resend, so no attachments are fetched). The sender gets a receipt. "Antworten" moves it into the sender's own conversation (`inbound.attach` `toSender`) and opens that; from there it is a mail contact like any other.

**Urgency** (pure, `convex/lib/inbox.ts`, tested): reports first; then messages and nudged requests by how long they wait; an item whose event starts or whose deal becomes valid within 48 hours beats one further out; otherwise oldest first. `look` entries come last and never block "alles erledigt".

**Where it comes from** (owner, 2026-12-21): every open card says it in one line under who and since when (`originOf` in `inbox/logic.ts`, tested): "vom Place selbst eingetragen", "von uns von Hand angelegt", "Anfrage über unser Formular", "automatisch aus Google Maps gelesen", "automatisch aus OpenStreetMap gelesen", "automatisch gelesen bei <Quelle>", "zwei Einträge von uns". A report, a mail and a conversation have none: their kind says it.

**Who has it** (several admins): opening a card claims it (`inbox.claim`), a claim lasts 10 minutes and is renewed while the card is open; other admins see "Lena ist dran" on the row and can take it over. Table `adminClaims`. A decision clears the claim. No assignment, no permanent owner.

**Deciding**
- *Freigeben*: one tap (phone: swipe right; desk: key `A`), the next card slides in. `J` / `K` move, `R` returns, `E` edits, `S` marks seen.
- *Anpassen & freigeben*: the item's own venue form opens (act as venue). An admin's save publishes it; the venue gets `item.approvedEdited` with the changed fields named.
- *Zurückgeben*: a saved reply or free text. It is stored as the item's `reviewNote` and posted as a message in the venue's conversation with the item attached, so the venue can answer.
- "Alle von diesem Venue freigeben" stays, on the card.
- *Mehrere freigeben* (2026-12-24): ticks on the rows and one button. Only what a swipe would approve (`bulkable` in `inbox/logic.ts`: no gap, no doubt, no flag, one date) and only rows on screen; a Place's new name or address never. The decisions go out one after the other, so one that fails leaves the rest alone and stays in the list.
- Clearing the last entry (lanes other than `look`) is a brand moment.

**Join in one card:** the request carries the position of the picked address suggestion (`requests.lat/lng`). *Annehmen* shows the pin (pre-set from it, else the city centre, movable) and one switch "gleich veröffentlichen" (on when there is a position). One call creates venue, place and owner, and publishes.

**What the KI thinks** (owner, 2026-12-21; mock-up `docs/design/mockups/ai-admin.html` §2; `inbox/verdict.tsx`, `inbox/judged.tsx`): no new lane and no new decision. A card with a word of it has the one `Verdict` block: what it says, how sure in a word, why, and the editors' rule it went by (a tap opens the rule's sheet). All in the Funde lane but "Moderation":

| Card | What | Decision |
|---|---|---|
| Found event | "Warum sie fragt" when the gate doubts it (its row says "Fraglich" and what about; "Unsicher" is only ever how sure the KI is), else "Was sie meint" | Freigeben / Verwerfen (A, R). A doubted one is never approved by a swipe |
| "Doppelt?" | Its answer over the two entries, "So bleibt es" under them. The filled button is what it advises | A: the same, R: not. It never merges by itself |
| "Kategorie" (`category`) | A live event whose category it was not sure of, two guesses as big choices | 1, 2, or E for another. One tap, no pinned bar, "Zurück" in the toast |
| "Moderation" (`moderation`, lane `review`, `inbox/flagged.tsx`) | A Place's live text or picture that was flagged ([AI.md](AI.md#moderation)): the passage marked, why. An invitation and a Place's waiting item have the same on their own card | E Ändern, A Freigeben, R Rausnehmen (with a word to the Place). The filled button is what it advises. Never by a swipe or "Alle freigeben" |
| "Quelle repariert?" (`repair`) | A broken source's new page, with real events from it ([FINDS.md](FINDS.md#repair)) | Übernehmen / Verwerfen (A, R) |

The badge and the digest count the last three (`digest.lanesOf`); they still do not count the sources' other questions.

## Trust: three levels

`organizers.trust`, read through `trustOf(organizer)` (`convex/lib/trust.ts`, pure, tested).

| Level | A new or edited item | Reached |
|---|---|---|
| `new` | Waits in `review` before it goes live | Start |
| `trusted` | Live at once; flagged `unseen` and shown in the `look` lane until an admin marks it seen | Automatically at `TRUST_AFTER` approvals, or set by hand |
| `partner` | Live at once, no lane | By hand only |

- **Automatic demotion**, one level down: an admin hides one of the venue's items, takes an item out of the `look` lane, or resolves a report about it as upheld. Only for the venue's own entries: an event a source or one of us put in (`events.source` is not `organizer`) costs it nothing, and hiding it sends the venue no word (`admin.hideItem`, `reports.resolve`). Logged (`admin.trust.demote`), the venue is told in its conversation. A hand-set level is demoted like any other.
- Demoting to `new` does not pull live items back; it only affects what comes next.
- Name/address changes and awareness claims are checked at every level (unchanged).
- The house organizer is `partner`.

## Venues

- The list sorts by **stuck longest**: the time since the venue's journey stage last changed (`stageOf`, moved to `convex/lib/journey.ts` so both sides compute the same stage), with stage, level and "wartet auf uns / wartet auf den Place".
- A venue's page: its journey as the venue sees it (accepted → profile → visible → first event → first deal → trusted) with dates, profile gaps, everything of its that waits (same cards as the inbox), the conversation, internal notes, the trust control, "Als Venue öffnen".

## Conversations

One conversation per venue (`threads`, `messages`). A requester who is not a venue yet has one per request; it moves to the venue on approval.

- **Admin writes** in the chat (the desk "Gespräche", the chat page an inbox card or a venue's page opens; an inbox card's item is attached as `about`). The message is stored, shown in the venue's dashboard, pushed, and mailed to every owner and manager, at the address of their sign-in link or the one Apple or Google proved (`mailOf`, `convex/lib/address.ts`).
- **The venue answers** in the app (`/manage/[org]/messages`) or by replying to the mail. A venue can also start: "Frag uns" in its dashboard.
- **Mail out:** through the existing sender, with `reply_to: t-<token>@<REPLY_DOMAIN>`; the token (≥ 128 random bits) lives on the thread. Subject "mitda: …", body = the message, then how to answer.
- **Mail in** (Resend "Receiving", research of 2026-11-29): MX of `REPLY_DOMAIN` (`reply.mitda.de`) points at Resend; Resend POSTs `email.received` to `/resend/inbound`. The route checks the Svix signature on the raw body with Web Crypto (HMAC-SHA256 over `id.timestamp.body`, key = base64 part of `RESEND_WEBHOOK_SECRET` after `whsec_`, 5 minutes tolerance, fail closed without a secret), stores the mail id (`inboundMail`, the dedupe key) and answers 2xx at once. A scheduled action fetches the body (`GET /emails/receiving/{id}`; one a restart cut off is started again hourly, three times, then the mail waits in the `mail` lane: `inbound.retryStuck`), finds the thread by the token in `to` / `received_for`, drops auto-replies and bounces (RFC 3834 headers, `Precedence`, empty return path, subject patterns), cuts the quoted text (German and English client patterns) and posts the rest as a venue message `via: 'mail'`. The full text is kept beside the cut one. A mail that names a venue's conversation but comes from an address that is not one of its members' (the sign-in link's, or one Apple or Google proved that accounts may be linked on, [AUTH.md](AUTH.md)) or fails DMARC goes to the `mail` lane instead of that thread, for an admin to file: nobody writes into a venue's conversation by guessing. The only automatic answer is a receipt ("Deine Nachricht ist angekommen") to a person's mail to our contact address: at most one per sender a day, not for automated mail or a failed DMARC check (a forged sender would make us mail a stranger), sent with `Auto-Submitted: auto-replied` and the conversation's reply address. Replies into an existing conversation get none.
- **`apps@mitda.de`** (owner, 2026-12-26) is for signing up to other services: every mail to it is treated as automated (`forSignUps` in `convex/lib/reply.ts`), so it is kept uncut in its sender's conversation, without receipt, push or a mark as open. Every other `@mitda.de` address works too (the domain's MX is a catch-all) and behaves like hallo@.
- **Mail from anyone** (owner, 2026-11-29: "all emails come in, not just from known senders"; the contact address `hallo@mitda.de` is ours too): a mail that does not answer one of our conversations (no reply token) opens or continues a conversation **by sender address** (`threads.email`), with the subject as its first line. It shows in the `message` lane like a venue's message; our answer goes out as a plain mail, and the answer to that comes back into the same conversation. Nobody is filtered by who they are: only auto-replies and bounces are set aside, and more than 30 mails an hour from one address wait in the `mail` lane.
- **We write first** (owner, 2026-12-07: "write to a business"): "Neue Mail" on the desk "Gespräche" opens `/manage/admin/mail`: one letter (address, subject, the text with its marks, [MAIL.md](MAIL.md#formatting-2026-12-21)) and the mail as it arrives, beside it at the desk and behind "Vorschau" on a phone, with the look to pick ("Schlicht", the default, or "Gestaltet"). Akquise's sheet writes the same way to a Place ([OUTREACH.md](OUTREACH.md)); a conversation whose address belongs to a Place's case links to it (`adminGet` `outreach`). `threads.adminStart` opens a mail contact's conversation for that address (or continues the one it has) and sends with our own subject (`messages.subject` on our message); the reply comes back into it like any contact's. Our own addresses are refused, 30 an hour per admin.
- **Plain or styled:** our mail goes out as the branded poster or, with "Als schlichte Mail" in the bar's "+" menu (`plain`), as a plain letter with the writer's signature (docs/tech/MAIL.md "The plain letter"). A contact gets the plain one by default.
- **Attachments** of a mail are copied into our storage once the mail is in a conversation (`inbound.attachments`: up to 10 files of at most 10 MB each) and shown under the message as links, to us and to the venue. Pictures and PDFs keep their type; anything else is stored as a plain download, so nothing a stranger sends is ever rendered from our storage.
- **Moving:** a contact's conversation can be filed under a venue (`threads.adminMove`, "Verschieben" above the composer). The venue's own conversation takes the messages; the contact's address stays with it (`threads.email`), so later mail from that address lands there and our answers reach it too. The venue's team can read what was moved.
- **A chat on both sides** (owner, 2026-12-02, mock-ups `docs/design/mockups/chat-rework.html`): it opens at the newest message and the bar (`MessageBar`) is pinned above the keyboard (`ChatFrame` in `screens/manage/thread/view.tsx`). On iOS 26 the bar floats on Liquid Glass with the conversation scrolling under it, exactly as wide as the tab bar (`TabBarGuide` reads the tab bar's frame from the system; older builds, older iOS, Android and the web keep a 12 pt margin). One person's messages in a row are one run with one name, picture and time (`runs` in `thread/model.ts`). Our words are always on flamingo, on both sides. A venue sees us as Felix and Leon: our bush pictures beside the bar's close button (iOS; elsewhere in front of the title), a first message over the conversation ("Wir haben mitda gebaut …"), and each of our messages with its writer's first name (`page` returns `author` as the first name; older builds still show "mitda").
- **Mail reads as a letter**: who sent it (admins see the address, `messages.sender`), the subject (`messages.subject`, kept since 2026-12-02) as its title, the text, the whole mail on demand, its pictures and files. Its formatting comes along (`messages.rich`, from 2026-12-02): `convex/lib/mailHtml.ts` reads the mail's HTML into blocks (headings, paragraphs, lists, quotes; bold, italic and web or mail links) without its quoted history, and the app draws them itself. Nothing else of the HTML reaches a screen. When the blocks say far more than the cut plain text (an unrecognised quote), the plain text is shown, its links tappable.
- **Photos**: a venue and we send up to 10 per message (`send` / `adminSend` `photos`: fresh uploads from `manage.generateImageUploadUrl`, JPEG/PNG/WebP up to 5 MB, checked like any image). The body may then be empty; notices and mails say "Ein Foto" / "n Fotos". Only in a venue's conversation (a requester or a mail contact has no upload).
- **Answer buttons**: our message can carry up to 4 tap answers (`adminSend` `choices`, ticked in a list in the sheet route `/chat-sheet` from presets or typed; the saved replies are a list to pick from there too, with the way to manage them leaving the sheet first). Our bar has one "+" menu (`ButtonMenu`: photos, a saved reply, answer buttons) instead of loose buttons; what goes with a message (the attached item, the answer buttons, photos) sits inside the field, and who it reaches is in the field's placeholder ("exit Sachsen · App und Mail", as Messages names its channel), in full at the start of the conversation. While it is the last message the venue sees them as chips over its bar; a tap sends that text.
- **Read**: `page` returns `thread.seen`, the other side's counter is 0; the viewer's last run then says "Gelesen".
- **The desk "Gespräche"** (`/manage/admin/talk`, from the Eingang): all conversations, filtered Offen / Alle / Mail (`threads.adminList` `filter`). Wide web: list, chat and the place (team, how each is reached, the way to its page) side by side; a phone: the list, a row opens the chat page (`/manage/admin/thread`), a swipe marks it done or unread (`adminRead` `unread`). A venue's page shows the end of its conversation and the way to the chat (`ThreadPeek`).
- **A conversation stays open until it is answered or "Erledigt"** (inbox tile, the chat's title row, a swipe); opening it reads nothing, on any page (until 2026-12-02 a venue's page marked it read by being open; opening an inbox card did once too, so a mail vanished the moment its card opened).
- **Unread:** `threads.adminUnread` / `venueUnread`. The venue wrote last → open on the desk. An `admin.message` notice opens the venue's chat (`/manage/admin/thread`), a requester's or contact's the desk.
- **Saved replies** (`savedReplies`): title + body, kind `return` (for *Zurückgeben*) or `message`. Managed under Inbox → "Antworten". Placeholders `{venue}`, `{title}`. Deleting one puts it in the [bin](BIN.md) for 30 days.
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
inboundMail              { emailId, status, from, to, subject?, threadId?, reason?, text?, tries? }   -- gone after 30 days, unmatched after 180 (retention.ts)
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
- **Mail in:** an auto-reply to one of our conversations, and a mail that is only a quote, are kept as `skipped`. Automated mail to our contact address (sign-in codes, store notices) goes into its sender's conversation uncut, quietly (owner, 2026-12-07): no push, not open, no receipt; reason `automated`. Until then it waited in the `mail` lane. No token, an unknown sender, a known sender failing DMARC, or more than 30 mails an hour into one conversation → the `mail` lane. `X-Auto-Response-Suppress` counts as an auto-reply; some Exchange setups add it to normal mail, so a real answer can land in `skipped`.
- **The digest's send guard** is a row in the rate-limit table per local date. Stages are recomputed hourly (`digest.tick`), so "stuck since" can be an hour behind; the venue's own page computes fresh.
- **Search** lists hits by name (events by date), not by best match; users are found by name only.
- **The API check** lets admin-only modules break ([RELEASE.md](RELEASE.md) §5).

### Rework of 2026-11-30 (owner: "edit everything natively, fewer jumps")

- **Funde:** found events are filled in and approved in place, new events added from a short form (FINDS.md "Filling in and adding by hand").
- **Place editor** (`admin/place.tsx`): the address field suggests addresses and a pick sets the pin; the pin field has "Pin auf die Adresse" (also in the join card); opening hours and picture upload are here now (`admin.updatePlace` takes `hours` and `image`, the venue form's picture group), so the profile gaps are filled without the venue form. "Mehr" has *Neues Event hier* (the venue form with the place picked, `event/new?place=`), the venue's admin page, and *Als Venue bearbeiten*.
- **Inhalte:** an event row says what the feed lacks (*Ohne Ort*, *Ohne Kategorie*); the row sheet jumps to the place of an event or deal and starts an event at a place.
- **Templates:** "Was für ein Event?" above the event and series fields, "Vorlage" above the place categories (`src/utils/presets.ts`). A template sets categories (and age, entry, setting, price level, tags where they fit); the chip of the template the categories match shows as picked.

### Rework v4: tiles, four destinations, one page per thing (decided with the owner on 2026-11-30)

Why again: v2 and v3 were written as prose and built unseen, and came out as settings lists that follow the tables. This one was agreed on mock-ups first: [admin-rework.html](../design/mockups/admin-rework.html) (tile, Eingang, Programm, desk) and [admin-rework-2.html](../design/mockups/admin-rework-2.html) (venues, the venue's own dashboard). Where they differ from the text above, the mock-ups win. Admins work on the phone and at the desk; each gets its own layout.

- **The tile** (`src/screens/manage/tile.tsx`: `Tile`, `Facts`, `Fact`, `Diff`): a thing with its facts as cells. A cell is *there* (check), *missing* (plus, dashed) or a *guess* nobody checked (question mark); a tap edits that one fact in the tile. A change is a before / after, not a line of text. No tile is a block of joined text lines.
- **Four destinations:** Eingang, Programm, Place-Konten (the tab's label; this doc and the code call it Venues), Zahlen: tabs on the phone, a sidebar at the desk. Users, log, saved replies, sources and setup tools go under "Mehr" and into search.
- **Funde dissolves:** what the sources ask is a lane of the Eingang, found events also sit on their day in Programm, sources live under "Mehr".
- **Programm:** the week as days in rows, thin days flagged, finds as dashed suggestions; events, deals and places are a switch on the same page.
- **Venue and place are one page** (a switch at the top for several places): next step first with its button, the profile as fact cells, programme, conversation; trust, notes, team and suspend under "Intern". The list sorts by whose move it is and carries the next action on the tile.
- **The venue's own dashboard** uses the same blocks, with tabs Heute, Programm, Nachrichten, Place.
- **Desk:** the picked thing opens beside the list and the selection is in the address.

Build order, each step looked at on a device before the next: 1 tile kit, 2 Eingang with the Funde lane, 3 the shell (tabs, desk layout), 4 Programm, 5 the venue page, 6 the venue's dashboard.

#### The fact contract (owner, 2026-11-30: "quick edit, and I must be able to press save safely")

The owner's questions, and the rule that answers each. Every tile and page in the dashboard follows these; the code is `convex/facts.ts`, `convex/lib/facts.ts`, `src/screens/manage/facts/` and `src/screens/manage/tile.tsx`.

1. **Quick edit, on its own surface.** A tap on a cell opens the editor of that one fact at `/fact` (a modal page in the app, a dialog on the web: `src/app/fact.tsx`, `facts/editor.tsx`), with the fact's label as the title, a line that says what is stored now and where it came from, and its control ready. Never inside the tile (see "Two rules for every screen" below). No long form, no search for the field.
2. **A save sends one fact.** `facts.patchPlace` / `facts.patchEvent` change only what is sent, so a save can never overwrite another fact. A single choice (inside / outside, price level) saves on the tap; text, hours, a picture and several chips have "Speichern" in the editor.
3. **You cannot overwrite what you have not seen.** The editor sends what it showed (`expect`, `expectOf`); if the stored value is no longer that, the server refuses ('changed') and the editor shows the new value with "Trotzdem speichern".
4. **After a save the tile stays.** The editor closes, the cell shows the new value and its mark, a toast says "Gespeichert" with undo (the old value is patched back). A tile leaves a list only on a decision (Freigeben, Passt, Verwerfen), never on a save.
5. **Tiles are live.** They read `facts.place` / `facts.event`, so there is no old data on a card: someone else's change appears in the cell while you look at it.
6. **A decision is about what you see.** Editing happens on another surface, so a tile under your finger never holds an unsaved draft; leaving an editor with one asks first.
7. **Everything a guest will see is a cell, always, in a fixed order** (`PLACE_FACTS`, `EVENT_FACTS`): a tile never leaves a fact out because it is empty. Description and tags are wide cells with their text.
8. **Each cell says where its value came from** (`Origin`: Venue, Wir, Quelle, KI, Symbolbild, Standard) and its state: *there* (a person set or confirmed it), *ungeprüft* (a source, the model, stock or a rule set it and nobody confirmed), *fehlt*, or *wartet* (a venue's change waits for review; the proposed value shows in the editor). A missing fact says why when we know (`Why`: not read yet, the source had none, the model wrote none). "Stimmt so" in an editor confirms a guess without changing it (`confirm`).
9. **Approving with gaps asks first** and names them.
10. **Where to show what.** A thing you decide about or work on is a full tile (every cell). A thing in a long list you browse (the week, the venue list) is a summary row with its count of gaps; opening it shows the full tile beside the list (desk) or as its page (phone).

Origins are stored per fact (`places.origins`, `events.origins`) from now on and inferred for older rows from what the data has (`hours.source`, `imageCredit`, `stockImage`, `events.source`, the source's `fact`, `finds.edits`); where nothing tells, a value on a row no source brought counts as a person's.

#### Two rules for every screen (owner, 2026-12-01, after using the first build)

"Instead of appending a card, and a new card … use sheets or new pages. You can't differentiate what is information and what is a field." and "It is very slow to open something … so many entries that need to get loaded or rerendered."

1. **An editor never grows the thing it belongs to.** A tile, a row and a page show information; input lives on its own surface: a sheet for something short (a reason, one choice, one or two fields: `Sheet` in `SheetHost`, `confirm()`), a page for anything longer (the fact editor, the quick event form at `/manage/admin/event/new`, a request's pin at `/manage/admin/accept`, an answer at `/manage/admin/thread`, a place's size and entrances at `…/place-site/[id]`, an event's ranking at `…/event-rank/[id]`). No `Field`, input chips or expander with fields between information. A switch that is a row's action (a deal on / off) stays in the row. A cell that can be changed carries the row chevron; a read-only one does not.
2. **A long list mounts only what is needed, and opening one thing does not re-render the rest.** Lists that can pass 30 rows mount the first 30 (`useShown`, `MoreRow`, `LIST_STEP` in `manage/rows.tsx`; render `MoreRow` only while rows wait). A thing never opens between its neighbours: on a phone it is a pushed page (an inbox entry: `/manage/admin/item?entry=`), at the desk the pane. Rows are summary rows; the full tile with its actions belongs to the opened thing. No live query per row, no animated wrapper per row past `stagger.max`. List queries return what a row shows (`adminContent.places` / `events` / `deals` / `series` are slim; the single-row queries keep everything), and the inbox's claims are their own query (`inbox.claims`), so opening an entry no longer resends the list.

#### Routes and who owns what (the parallel build of 2026-11-30)

| Destination | Route | Screen (file) |
|---|---|---|
| Heute | `/manage/admin` | `AdminToday` (`admin/today.tsx`, `admin/signals.ts`) |
| Eingang | `/manage/admin/inbox` (`?venue=`, `?lane=`; the old address with one of them leads here) | `AdminInbox` (`admin/index.tsx`, `admin/inbox/`); the Funde lane holds what the sources ask, found places and found events |
| Programm | `/manage/admin/program` (`?view=events\|deals\|places`), `/manage/admin/event/[id]` | `AdminProgram`, `AdminEvent`, `EventPane` (`admin/program/`), queries in `convex/program.ts` |
| Place-Konten | `/manage/admin/organizers`, `…/organizer/[id]`, `/manage/admin/place/[id]` | `AdminOrganizers` (`admin/organizers.tsx`, `admin/venues/`), `AdminPlace`, `PlacePane` (`admin/place.tsx`) |
| Zahlen | `/manage/admin/numbers` | `AdminNumbers` |
| Mehr | `/manage/admin/more`, then `users`, `drop`, `links`, `replies`, `log`, `sources`, `source/[id]`, `guides`, `guides/[id]` ([GUIDES.md](GUIDES.md#suggestions)), `ai`, `ai/[task]` ([AI.md](AI.md#the-page)), `audience` ([RANKING.md](RANKING.md#test-audience)), `flags` ([FLAGS.md](FLAGS.md) §6) | `AdminMore` (`admin/more.tsx`: the hub and the setup tools), `AdminSources` (`admin/sources.tsx`, list and pane), `AdminAi` (`admin/ai/`), the rest as before |
| Venue | `/manage/[org]` with tabs Heute, Programm, Nachrichten, Place | `src/screens/manage/*.tsx`, routes `src/app/manage/[org]/` |

Old addresses redirect: `content` → `program`, `finds` → `/manage/admin?lane=find`, `stale` → `program?view=places`.

#### As built (2026-11-30, all six steps; nothing of it has been looked at in the app yet)

- **Facts.** `facts.place` / `facts.event` return the card; `facts.patchPlace` / `facts.patchEvent` change single facts. The pure rules (state, origin, why) are `placeFacts` / `eventFacts` in `convex/lib/facts.ts` (tested). `origins` on places and events holds who set a fact, or `none:source` / `none:ai` for one that was looked for and not found ([DATA_MODEL.md](DATA_MODEL.md#origins)). The finder, the forms and every patch write it through `noteOrigins`. The cells and editors are `src/screens/manage/facts/` (`kit.tsx`: the one editor frame and `useFactEdit`; `place.tsx`, `event.tsx`: one spec per fact).
  - An optional fact that is empty (a place's website and awareness; an event's end, age, ticket link, programme, awareness) is *there* without an origin, not *fehlt*: an approval does not nag about it. A stock picture is always *ungeprüft*.
  - A venue's patch of a draft leaves it a draft; only a live event of a venue at level *Neu* goes back to review. An admin's patch of a waiting event does not approve it.
  - Moving an event's start without its end moves the end and the programme along. An admin who changes a place's website has it read again.
  - A template in the kind editor sets only the categories (a save is one fact). The programme opens the venue's event form (the one jump left for an event). The picture is saved without the overwrite check and without undo.
- **Frame** (`admin/panes.tsx`, routes `src/app/manage/admin/`): five tabs on phones (`_layout.tsx`, one route group and stack per tab), the sidebar on wide web, the selection in the address (`?id=` on a list route, the segment on `…/[id]`; a pick replaces the address). `AdminMore` (`admin/more.tsx`) is the hub with the setup tools. A page opened from another tab gets a leading button to that tab's first screen.
- **Eingang** (`admin/index.tsx`, `admin/inbox/`): every kind is a tile (`cards.tsx`, shared `kit.tsx`); deals and series show read-only cells and open their form. The Funde lane is put together on the client: found events are the inbox's own waiting events from a source, the sources' questions come from `finds.queue` (duplicates side by side with the differing cells marked), found places from `finds.foundPlaces`. The chips say what an entry is about (`TOPICS`, `topicOf` in `inbox/logic.ts`; owner, 2026-12-27, 1.131.0): Events, Places, Deals, Place-Konten, Meldungen, Einladungen, Verlosungen, Quellen, Mails, each only while it has something; `?lane=` names them too. The lanes stay for urgency and the decision and still open by a link (`?lane=review` from Heute, `?lane=find` from Quellen); such a lane's chip is there until it is taken off. The filter "Vollständige Places" (`?lane=complete`) lists the new places with nothing missing: a "Neuer Place" with address, hours, picture and category (`foundComplete`), a place that is live already without `placeGaps`; the server looks for them behind the questions it holds back too. The tab's badge still counts the digest only. Quellen: `admin/sources.tsx`, since 1.90 a list with its pane: who needs a person first (stuck, or a repair waiting in the inbox), then who runs, then who is paused; the pane has the health cells, what was repaired and learned there, and the settings, each saved at once in its own sheet. Only a new source has a form.
- **Programm** (`admin/program/`, `convex/program.ts`): `program.week` gives a city's week as day summaries (thin = the digest's rule); `?day=YYYY-MM-DD` opens a week on a day (Zahlen links it). Series, deals and places are summary lists; an event opens `EventPane` (tile, decisions, ranking, links).
- **Venues** (`admin/organizers.tsx`, `admin/venues/`): `nextStep` (`venues/status.ts`, tested) decides whose move it is and the tile's button; "Erinnern" posts a message about the profile gaps into the venue's conversation. The venue page is `VenuePane` (phone: Überblick, Programm, Gespräch, Intern; desk: two columns from about 1160 px). The place page (`admin/place.tsx`) is `PlaceTile` plus what only we set; only a new place has a short form.
- **Zahlen and the pages under Mehr** (`numbers.tsx`, `users.tsx`, `drop.tsx`, `links.tsx`, `replies.tsx`, `log.tsx`): reworked in the same language; the log shows a change as before / after.

### Rework v5: Heute, every page in reach, one list (2026-12-24)

Why: 14 pages sat behind Mehr as identical rows, a broken source or a stuck job showed only once its page was open, tiles coloured by kind left no colour for "problem", and half the lists had no search. Mock-up: [admin-rework-4.html](../design/mockups/admin-rework-4.html), agreed on 2026-12-24 with one addition: pictures and icons wherever possible.

- **Heute** (`admin/today.tsx`): what broke on ink, what waits per lane with the pictures of the things themselves, the next seven days, what happens by itself in the next 30 days, tonight's events, and one quiet line of what runs. Existing queries only.
- **Signals** (`admin/signals.ts` `useSignals`): what broke (jobs, sources, the KI's cap) and how much waits, per page. The sidebar, Mehr, the phone's tab badges and Heute read the same hook. A new kind of trouble is one entry in `problems`.
- **Pages** (`admin/pages.ts` `PAGES`): every page once, with its group, icon, title and routes. The sidebar (`admin/side.tsx`; since 1.133.0 only the daily pages and those with a signal, see [below](#the-sidebar-what-needs-you-the-rest-in-one-place-11330-2026-12-27)), Mehr and the search are drawn from it: a new page is one line there and its route file.
- **One list** (columns, panel and groups since: v6) (`admin/list.tsx` `ItemList`, rules in `list-model.ts`, tested): search, filter chips with counts, sort by a column's head, groups with what needs somebody first. With nothing picked at the desk it is a table (`useRoomy`), beside a picked thing and on a phone it is `ListRow`s. A row always leads with a picture, a face or an icon (`lead`), says its state in words (`line`) and may carry one badge and its own control. `onSearch`: the server searches (venues, users).
- **Colour is a state** (`ThumbIcon` / `Badge` `light`): red broke, yellow waits, green only for "just went well". Kinds have no colour in the admin area any more. What runs is grey.
- **The pane** closes with its ×; the list then has the whole width again. A form with unsaved changes asks first, also when another row is picked (`leaving` in `components/form.tsx`; the navigation guard never hears of a pick).
- **Search everywhere** also finds pages, actions ("Neue Quelle"), sources and switches, without the server; events and places carry their picture (`adminSearch.find` `image`; a backend without it: icons). A hit opens the thing itself: a deal its panel (`/manage/admin/thing?at=deal:…`), a switch `/manage/admin/flags?id=…`.
- **Programm** at the desk is a calendar of seven columns; **Zahlen** has one view per question; **Einrichtung** is its own page.
- **Sidebar and stacks:** pages that are no tab live in Mehr's stack. Within one stack a sidebar row uses `dismissTo` (the open page makes room, nothing piles up), into another tab `navigate`: `dismissTo` does nothing across tabs.

### Rework v6: every page one shape, everything connected (2026-12-24)

Why: after v5 pages still differed (a status line here and not there, five words for "Neu", a click that opened a pane, a sheet, another page or nothing), and nothing said what it belongs to. Mock-up: [admin-rework-5.html](../design/mockups/admin-rework-5.html), agreed on 2026-12-24. The owner's rule for it: **the same everywhere, but where the pattern makes no sense, it is broken.** A break is written down where it happens (`aside`, `names` in the code).

**A page** (`AdminScreen` + `ItemList`), top to bottom:

1. Title, and under it one line that is always there: "12 Einträge, 3 brauchen dich" by itself (`useLine`), or the page's own (`line`, `PageLine`).
2. "Neu", the one blue button, the same word on every page; what it makes is said to a screen reader.
3. Search, then the chips (Alle, Braucht dich, the page's own), then further pills. Beside an opened thing they scroll sideways, so no row moves.
4. Four columns: **Name, Stand, Hängt zusammen, Zuletzt**, then one badge or the row's own control. A column nobody fills is not drawn. Beside an opened thing only name, state and badge stay.
5. What waits or alarms by its badge stands under "Braucht dich", the rest under "Alles andere". One group alone has no name.

Broken on purpose: the KI's bill stands over its tasks, and its third column is the last ten decisions; a Place-Konto shows how far it has come; a switch says what it does; the Eingang is in order of urgency only (its keys follow the order); Programm shows the week as a calendar (the list is one tap away); Heute, Zahlen, Testpublikum and Einrichtung are no lists and share the head only.

**Nothing opens by itself**, the Eingang included. After a decision there, and after "Erledigt" in Nachrichten, the next one opens.

**An opened thing** is one panel at the desk (`manageLayout.pane` wide, on every page) and one pushed page on a phone. Always: picture, name, one line, badge (`PaneHead`, or `Tile` which draws the same there), what is going on with it (`note`: red broke, yellow waits), its facts or its form, **Hängt zusammen**, **Verlauf**, what removes it as the last line (`DangerButton`, `Tail`), its actions pinned (`Dock`). Relations and history come from the frame: a page only says what is open (`thing={{ kind, id }}`, `kind` on `ListOrDetail`). Every editor lives in it. Under `InPane` the shared parts wear the panel's shape (no card, one column, the phone's dock). A window too small for both shows the thing alone.

**Relations** (`convex/relations.ts` `of`): everything one step away, by kind. It reads what is stored; nothing is kept twice. A click opens the thing in the same panel: the way is in the address (`via=place:…,source:…`, `admin/trail.ts`, tested), so a reload and a sent link keep it, and the path on top leads back. On a phone it is `/manage/admin/thing?at=<kind>:<id>`, which exists in every tab's stack. `admin/things.tsx` says which panel a kind has.

A new kind of thing: a case in `relations.of`, its icon in `admin/thing.tsx`, its panel in `admin/things.tsx`, its word in `i18n/manage/thing.ts`.

New with it: a job that hangs or failed can be started by hand (`jobs.again`, only then, logged); a search nobody got an answer to shows what of ours might fit; deals, series and links have panels; what the sources put live by themselves is in the Verlauf (chip "Automatisch"), no longer under Quellen.

### The opened thing: verdict, facts, decision (2026-12-26)

Mock-up [admin-panels.html](../design/mockups/admin-panels.html), agreed on 2026-12-25, built in 1.117.0. Why: every entry of the Eingang opened as the same dozen grey cells, what was missing did not stand out (an empty optional fact even had a check mark), and a decision gave no answer.

1. **Who it is** (`ThingHead`: `kind` over the name).
2. **The verdict** (`NoteBox`, `../tile.tsx`): red a problem, yellow missing or changed, green all there, violet the KI or a source says so and nobody checked it. What can be put right is a line in it with its button (`fixes`), and gets a check when it is done.
3. **The facts as rows.** `FactCells`, `Fact` and `Cells` draw rows under `InPane`, cells everywhere else. A missing fact is only in the verdict; what may stay empty is a chip ("+ Ende") or, read-only, the line "Ohne Angabe". `calm`: another question is asked, so no "Alles da." (`true`), or the gaps are no news either (`'gaps'`).
4. **What the kind is about:** before and after for a change (`BeforeAfter`), what differs side by side for a duplicate (`Twins`), a deal's tiers, a report's words (`Quote`), the map of a new Place.
5. **The decision** in the `Dock`. While something is missing "Freigeben" is not blue but "Trotzdem freigeben", without a question. What is flagged or doubted has the no in blue.

The list's badge says the same state (`badgeOf`, `inbox/row.tsx`).

**"Zurück"** (`inbox/held.ts`, tested): a decision leaves the list at once, but is sent only when its toast is over (8 s), with the next decision, or on leaving (the browser asks). So every kind can be taken back, and no mail or push is out before that. Until then another admin still sees the entry as waiting. Not held: "Alle von … freigeben", "Mehrere freigeben", the accept page, and decisions outside the Eingang. The word over the panel (`inbox/stamp.tsx`, 0.7 s) lies over the next entry; keys only take it away.

### Place and Place-Konto (2026-12-25)

A Place is what guests see; a Place-Konto is who runs it. One account may run several Places, a Place has one account or none (then it is the editorial's). An admin brings them together from either side, without a request (`venues/assign.tsx`): the cell "Place-Konto" on a Place's page (an account we have, a new one with its invite link, or back to the editorial), and "Place zuordnen" on an account's page, before "Neuen Place anlegen", so a listed bar is not entered twice.

- `adminContent.assignPlace` and an approved claim share `convex/lib/handPlace.ts`: events, series and running giveaways of the account before move along, deals hang on the Place. What others posted there, redemptions and the conversation stay.
- Also from one real account to another (owner, 2026-12-25): the sheet says who loses it, both accounts have it in their Verlauf. Nobody is told by itself. Refused: a suspended account, another region.

### Helping a team in (2026-12-25)

On an account's page under Intern (`venues/team.tsx`): each member with how they sign in, open invites, "Person hinzufügen" (mail, link, or an account we have: `team.adminInvite`, `team.adminAdd`). There are no passwords, so "forgot my password" is one of these:

- **Anmeldehilfe mailen** (`adminContent.mailSignInHelp`): their ways in, to the address the account proved itself.
- **Zugang umziehen** (`team.adminInvite` with `replaces`): whoever accepts, signed in however they like, takes the seat and its role, and the old account loses the Place. This is how a Place gets "another Google account": we cannot attach one, only a sign-in proves whose it is. The old address is told at once, so a stranger who talked us into it is noticed. A link for a member who was removed since is dead.
- **Überall abmelden** (`adminContent.signOutUser`). This and the help are on the person's page under Leute too, whose search finds a whole mail address.

Tests for who gets in and who is out: `convex/team.test.ts`.

### The sidebar: what needs you, the rest in one place (1.133.0, 2026-12-27)

Why: every page in the sidebar (v5) had grown to 25 rows, all as loud as each other, and the last ones fell under the fold (owner: "very cluttered"). Mock-up: [admin-sidebar.html](../design/mockups/admin-sidebar.html), direction C. This wins over v5's "every page in the sidebar".

- **Always there:** the five daily pages. Under them, **"Braucht dich"**: only pages with a signal (`useSignals`), always in the order of `pages.ts`, so a new one opens its row and moves no other past it; a row leaves when its signal does.
- **"Alle Seiten"** at the foot leads to `/manage/admin/more`, the screen the phone calls Mehr: at the desk the groups in two columns, without the search and "Braucht dich" (the sidebar has both). While a page without a signal is open, the row carries that page's name; a click still leads to all pages.
- **"Zur Übersicht"** is the last row, no longer an arrow by the wordmark.
- Zahlen, Leute, Testpublikum and Antworten are their own group "Leute" (`people`), out of Betrieb; the phone's Mehr has the same groups.

### Known limits

- Rework v6: relations of a list or a drop are read from the city's newest 200 (`SCAN`); a series' next dates from its last 100. A step in the panel is not a step of the browser's back button, which leaves the page: the panel has its own arrow.

- Rework v4: no patch API for deals and series yet (their tiles are read-only and open the form). The next-step button for a profile gap opens the profile, not the missing cell. A found place's and a source question's row does not say who has it. Zahlen's day link carries no city. The log cannot name its target (`admin.auditLog` returns no title).
- Nothing here has run against real inbound mail or been looked at on a device yet.
- A requester (no venue yet) cannot mark its conversation read and cannot attach an item to a message.
- The `mail` card files a mail under a venue; it does not offer the conversation the mail claimed.
- A venue member who writes to the contact address gets a conversation by address, not the venue's (no lookup of an account by its address). A moved conversation cannot be moved back, and a venue's conversation remembers one extra address.
- Attachments are kept as long as their message; there is no clean-up job, and files over 10 MB or past the tenth are dropped silently.
- A deal without a venue opens Inhalte from the search, not its place.
- The hourly stage job reads every venue in one transaction: fine for a few hundred.
- Admin search hit for a user without a name only shows when the account is among the newest 50.

## In the app (1.125.0)

Admins, and a Place's team for its own Place and things, act from the guest app too (`convex/why.ts`, `src/screens/here/`):
- **"Verwalten"** tops the ⋯ of an event or Place page and ends every card's long-press menu (on the web a long-press opens it straight away). It opens one sheet at `/here` with steps: the actions, "Warum hier?", the ask before anything destructive.
- **Actions**: Bearbeiten (the Mein Place editor), Absagen, Heute zu, Pausieren (deals), Ausblenden (admins: `admin.hide`, which tells the Place and costs it a trust level), Löschen (the [bin](BIN.md), with "Rückgängig"), "Ranking und Hype" (admins), "Im Admin öffnen" or, for a team, "In Mein Place öffnen". Admins see the Place's source, trust and last check.
- **"Warum hier?"** (admins, `why.rankOf`): the feed's own `rank()` over the item, for a viewer who told us nothing.
- **Konto**: an "Admin" row with the open count (`digest.today`), and "Als Gast ansehen", a device switch that hides all of this.
- Not built: "Doppelt?" by hand. Merging only happens by answering a duplicate question; nothing creates one by hand yet.
- **Papierkorb**: `/manage/admin/bin` (Betrieb) and a team's own at `/manage/<org>/bin` (Programm). See [BIN.md](BIN.md).

## Setup after deploy

1. Resend: add the domain `reply.mitda.de`, turn on receiving, add its MX record, create one webhook for `email.received` and what becomes of our mails (the events in [MAIL.md](MAIL.md#what-became-of-a-mail)) to `<convex site>/resend/inbound`. That is the address the backend serves its HTTP routes on (`EXPO_PUBLIC_CONVEX_SITE_URL`, the `site-…` host or `<backend>/http`), **not** the backend's API address: there the path answers 404. To check: a bare `POST` to the right address answers 400 (no signature), or 503 while `RESEND_WEBHOOK_SECRET` is unset.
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
| `src/screens/manage/admin/panes.tsx`, `admin/more.tsx`, `admin/search/`, `src/app/manage/admin/` | The frame: tabs on phones, sidebar at the desk, the Mehr hub, search everywhere |
| `convex/facts.ts`, `convex/lib/facts.ts`, `src/screens/manage/facts/`, `src/screens/manage/tile.tsx` | Fact cells: cards, single-fact patches, origins, the editors |
| `src/screens/manage/admin/program/`, `convex/program.ts` | Programm |
| `src/screens/manage/admin/sources.tsx` | Quellen |
| `src/screens/manage/admin/guides.tsx`, `guide-ideas.tsx` | Listen: suggestions from our data, the lists, the authors |
| `src/screens/manage/admin/audience.tsx` | Testpublikum: tonight as six made-up people see it |
| `src/screens/manage/admin/numbers.tsx` | Zahlen |
