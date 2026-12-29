# Funde — new events and places, found automatically

> Owner decisions 2026-11-29: the backend looks for new events, new places and changes on its own, every hour; nothing is ever listed twice; admins hear at once when something needs them; a queue in the admin dashboard to check, fill in and decide. A source publishes without review only after an admin switched that on for it, the switch can be taken back, and everything published that way is listed. Pages without structured data are read by Gemini (Google AI Studio key); since 1.88.1 by Claude (`ANTHROPIC_API_KEY`, "Claude" below). Instagram is parked.
> Status: v1 built 2026-11-29. Pure parts are tested, and the reader was tried on real Chemnitz pages (weltecho.eu: 187 events from JSON-LD; c3-chemnitz.de and theater-chemnitz.de have no structured data and need Gemini; chemnitz.de answers bots with 403); the whole run has not yet been tried against the dev deployment (needs a deploy and `GEMINI_API_KEY`).
> Reworked 2026-11-30 (owner: pictures, minimum age, ticket links and "Passt am besten für" were missing, pages behind the listing were not opened): the model now sees the page's links and pictures, and every new event's own page is read once ([Details](#details-the-events-own-page)). Run against the deployment 2026-11-30 (brauclub.de: 9 of 9 events with picture, ticket link and "Passt am besten für").

## The idea in one line

A **find** is "source X lists item Y, and that is our entry Z". Every rule below follows from keeping that link.

```
sources ──hourly──▶ read (iCal / JSON-LD / Claude) ──▶ facts ──▶ match against our entries
                                                                  ├─ ours already, same facts      → nothing
                                                                  ├─ ours already, other facts     → "Änderung" (or a silent fix)
                                                                  ├─ maybe ours                    → "Doppelt?"
                                                                  ├─ not ours                      → new event, in review (or live, at a trusted source)
                                                                  └─ ours, but no longer listed    → "Verschwunden"
```

Facts (PRODUCT §8): title, time, place, price, age, link, ticket link, and since 2026-11-29 the event's own picture with its credit ([Pictures](#pictures)). Never a source's texts: since 2026-11-30 the model writes a short description in its own words instead, a draft that goes live only when an admin accepts the event ([DESCRIPTIONS.md](DESCRIPTIONS.md)). Every found event carries `source` (the source's name) and `sourceUrl`.

## Sources

Admins keep them under *Admin → Funde → Quellen* (`sources` table, `finds.saveSource`).

| Kind | What | Read |
|---|---|---|
| `web` | A venue's or the city's programme page, or an iCal link. One address; we tell by the content what it is. A CineStar cinema's address is read as its programme instead ([CINEMA.md](CINEMA.md)). | hourly |
| `maps` | The same kinds of place on Google Maps, and for places we have their hours, website, phone and closures ([Google Maps](#google-maps)). One per city. | daily; each place's panel every 30 days |
| `osm` | Bars, pubs, clubs, beer gardens, cafés, restaurants and fast food (category `food`), cinemas (`film`), theatres and arts centres, and things to do (`activity`, 1.81.0) with a name within 7 km of the city centre or 4 km of a town of the region (1.124.0) on OpenStreetMap (Overpass, ODbL, no key), in one query. One per city. | daily |

Per web source: an optional **place** (a venue's own calendar: every event happens there), picked on the source's page (search, tap to remove). A new source saved without one gets the place it is named after, when exactly one published place fits; after that only the admin's pick counts. Also **categories**, set on each new event the page itself gives none for. The model picks 1 to 3 categories for every event it reads (owner, 2026-12-21: "the AI should fill in the categories"), from the listing and again from the event's own page when the event still has none; those are its judgement, marked `ai`. A source without a place names the venue per event; we take it only when exactly one published place fits the name (`placeByName`), else the event comes without a place for an admin to fill in.

Deleting a source (`finds.removeSource`) puts it in the [bin](BIN.md) for 30 days: switched off, its open questions wait with it. Gone for good, what it remembers goes (its finds and their photo copies, cinema showings, its rules); its events and places stay.

## Reading a source (`convex/finder.ts`, `convex/lib/extract.ts`)

`finder.tick` (cron, minute 35) schedules one `finder.read` per active source, 1 s apart (they may share a site). Reads run side by side: nothing waits for the model's per-minute limit in advance; a model that answers 429, 5xx or not in time is asked again twice by the SDK (`claude`: exponential backoff, minding `retry-after`), and only then is the read a failed one (`ai 429`, `ai 529`, …). The Funde screen shows each source's next read ("Nächstes Lesen 21:35", computed on the client from this schedule: keep `nextLine` in `finds.tsx` in step with it). Pages are asked the way a browser asks (owner, 2026-11-29: browser `User-Agent`, `Accept`, `Accept-Language`), because many sites, chemnitz.de among them, refuse every other client; one retry after 3 s when there is no answer, a 5xx or a 429. Nothing beyond that: no cookies, no challenge solving, no rendering of JavaScript-built pages (a render service is the next step when a source needs it). A read that fails touches nothing but the source's own `fails` and `error`.

**What the model is asked in the hourly round waits for a batch** at half the price ([AI.md](AI.md#batches)): the read ends, and goes on with the page it fetched when the answer is there, mostly within the hour, after 2 hours at the latest directly. Until then the hourly round leaves the source alone, and it does not count as failing. "Jetzt lesen" and every other button read at once, and so do the gate and the details of something on tonight or tomorrow. A page read again meanwhile wins over the one that waited.

1. **iCal** (`BEGIN:VCALENDAR`): every `VEVENT`. A repeating event is read as its first date only (shortcut).
2. **JSON-LD**: every schema.org `Event` in the page's `application/ld+json` blocks, also inside `@graph` and lists.
3. **Embedded data** (`dataEvents`): a ticket shop that builds its page in the browser shows almost nothing to read but ships its events as JSON (`<script type="application/json">`, Next.js). Every object with a name and a start date is an event; its page is the page's own link that ends in the object's slug. Seen 2026-11-30 on tickets.chemnitzerfc.de (vivenu). Shown as "Strukturierte Daten" like JSON-LD.
4. **None of these:** the page goes to Claude, which returns events as JSON. It gets the visible text with the page's links and pictures kept (`pageMarkup`: `[text](address)`, `![description](address)`, at most 100 000 characters), because an event's own page, its ticket link and its picture are addresses a visitor never reads. Only when the visible text's hash changed since the last good read, so an unchanged page costs nothing. The hash carries the reader's version (`READER` in `convex/lib/reader.ts`, `v8` since 1.101.1): raising it makes every page be read once more.

   The model tends to leave the addresses out after the first events of a long list (seen 2026-11-30 on brauclub.de: 2 of 23). The prompt asks for them for every event, and code fills what is still missing (`readFacts`): the link whose text is exactly the title, and the picture described as the title or sitting inside that link.

Only events of the next 6 weeks are taken (a venue's whole season would flood the queue); later ones come in as they get nearer, and the source's row says how many are waiting (`sources.later`). When the first of them (`sources.nextAt`) comes into the window, the page is read again even if its text did not change (since 1.101.1; before, such events were never taken in: Stadthalle's concert of 3 February). **A date without a year** is the nearest one (`nearestYear`): the model takes the next, and code moves it back a year when that is over half a year away and the page nowhere says that year (Imagine Pub's past evenings were read as next year's). Times without an offset are the city's wall clock. A day without a time is kept as `noTime` and never changes a start we have.

### The check on what the model says (`backed`)

Soft hyphens and zero-width marks inside words (transit-club.de writes "Dou­ble Trou­ble") are taken out of the page and of what the model says before anything is compared: the model drops them, and five real events were dropped for it (2026-11-30).

All checks run on the visible text (`pageText`), never on the markup: an address holds numbers and words the page does not show. For every event the model must return a **quote** from the page. Code drops the event unless the quote and the title stand on the page word for word, the quote holds the day and (when a time is claimed) the hour, and the month is in the quote or at least on the page. An invented event or a misread day fails this and never reaches the queue. What it cannot catch: a right day read under the wrong month heading; that is what review is for.

Two things the scoreboard showed (2026-11-30) and the check now allows: brackets in a quote are the markup's and are ignored (fritz-theater.de, 40 of 40 real events were dropped), and a list under day headings states the day once and the hour per event, so a quote may be two pieces of the page, the second standing after the first (weltecho.eu, 74 dropped); and a long title the page shows cut off ("FLOWERS & FABINI feat. Babett Niclas & ...") counts when a link's or picture's description spells it out, the one thing the check takes from the markup.

### The scoreboard (`npm run reader:check`)

`scripts/reader-check.mjs` runs the listing read (`convex/lib/reader.ts` `readPage`, the same code `finder.read` uses) on saved real pages in `convex/lib/fixtures/reader/` and counts, per page and in total, the events expected, found, missed and invented, the reads our check dropped, and for each field (time, end, price, age, link, ticket link, picture, cancelled) how many were right, wrong, missing or said without the page saying it. Pages with JSON-LD or iCal are their own ground truth: they are scored as code reads them and again as the model reads them with the structured data taken out. The other pages were labelled by Claude (`"labelled": "claude"`: not yet checked by a person); `ignore` lists titles whose status as an event is unclear and `note` says why. Both sides are cut to the reader's 6-week window. Every change to the prompt, the model or the extraction code is judged by it: run it before and after (`--json` to compare, `--model`/`--effort` to try another model or effort, `--jobs 1` for low rate limits; the escalation below still applies to a model of the tiers). Answers vary a lot between runs (the same page gave 0, 103 and 112 events), so compare several runs. It is a report and always exits 0. Pages needing no model run without a key.

First run, 15 pages, 291 events expected on model-read pages, default model: 223 found, 68 missed, 0 invented, 116 dropped by our own check; no start, price, age or link was wrong. The losses were ours, not the model's: the two cases above and second showings on one day (below). With those fixed, the same day: 290 of 291 found, 0 invented, 2 dropped (one run; what is left is a title in other quotation marks than the page's). `dropped` lines in the output show each read the check refused, with its quote. (Those runs were on Gemini, before 1.88.1.)

On Claude (2026-12-21, `listing` on Sonnet 5.6 at effort low, the whole page in one ask), three full runs: 233, 235 and 233 of 291 found, 1 "invented" and 1 dropped each time. Almost all of the misses are the children's shows the prompt tells the reader to leave out (Der Feuervogel 22, Das Mädchen von weither 14, Dornröschen 8, …): the fixtures were labelled with them, so they were moved to `ignore`; without them a run found 236 of 237 (missed: "Adventsflimmern" twice, less the double-counted day below). Other misses in the three runs: "Adventssonntag" (2, in two of the three runs). The "invented" one is the second day of a two-day event, labelled as one. Five Weltecho starts count as wrong: the page says "20:00 Uhr" and "Konzert 20:30", and the reader takes the concert. Haiku 5.5 on the same pages found 70 to 114, varying by run: it stops early on a long page. Sonnet and Opus 5.6 read both long pages at every effort tried (low, medium, high), so pages are not split. A long page takes up to about 4 minutes; an action may run 10.

How the model is asked, which one does what, what it costs, the daily cap and what it learns from corrections: [AI.md](AI.md). Rows stored before 1.88.1 may still say `gemini 429`: `lib/sourceProblem.ts` and the Quellen screen read both. `ai cap` and `ai off` (the day's limit, a switch) are no failed read: the source waits and says so.

Pictures go as base64 image blocks (JPEG, PNG, GIF, WebP only). Claude's limits: 10 MB base64 a picture, 128 MB a request, 600 pictures a request, 8000×8000 px, and over 20 pictures in one request each must stay under a smaller size ("many-image" limit). Ours: 4 MB a picture (`MAX_IMAGE_BYTES`), at most 20 a post and 16 MB a post (`MAX_POST_BASE64`, for memory, as posts are read side by side), Maps photos at 512×384.

The page text is untrusted: the prompt says so, and the answer is only ever used as facts that pass the check. We only send public page text, never anything about our users.

Env: `ANTHROPIC_API_KEY` (required for pages without structured data; those sources fail with `no key` without it). `GEMINI_API_KEY` stays for place vectors only (`convex/embed.ts`, [RANKING.md](RANKING.md)).

## Title and subtitle (`convex/lib/subtitle.ts`, tested)

Owner, 2026-12-09: a long title is often two things in one. An event has a short `title` (its name: "Good Feeling", "Wildwood") and an optional `subtitle` (the rest: "Die 2010er Party Dez 26", "Familienkino"). In the dashboard both are typed by hand; what a source brings is split.

**Never on the fact.** `fact.title` stays as written: it makes the key (`madeKey`) and is what the next read is compared with, so a split there would lose every find's handle and bring the events twice. The split happens when a fact becomes an event (`finds.eventFromFact`) or changes its title (`applied`), through `partsOf(fact)`:

1. **The model's parts, where a model reads.** The page reader returns, besides `title`, a `name` and a `subtitle` (`NAME_RULE` in `convex/lib/reader.ts`), and `readFacts` keeps them on the fact only when the written title backs them (`saidParts`): both copied out of it, and together all of it, so no word is invented and none is lost; only separators, quotes and a date may fall away. A `name` that is the whole title is the model's "one name": no split, whatever the heuristic thinks. For titles code read (iCal, JSON-LD, embedded data) the detail read's model, asked anyway, says the parts too (`finder.detail` with `split`, no extra call); `setDetail` takes them only while the title still reads as the source wrote it and no person set it.
2. **Else the heuristic** (`splitTitle`), at the first separator that passes its guards, the rest staying together:

| Separator | Rule |
|---|---|
| `: ` | After a label, the label is the subtitle: one word that names a kind ("Lesung", "LIVE", "Party", anything ending in -kino, -konzert, -ausstellung …), or one all-caps word in a title that is not all caps ("CHEMNITZ: …"). After two or more words the first part is the name and the rest its tagline ("Thunder Road: Die Bruce Springsteen Hommage"). One word that is no label: no split ("Tatort: Chemnitz"). |
| ` - `, ` – `, ` — `, ` \| `, ` // `, ` · ` | Title first, subtitle after; a label standing first swaps them ("Konzert - …"). |
| Guards | Not inside quotes or brackets; not when the same separator comes again (a list: "A \| B \| C"); both parts keep 3 letters and at most 120 characters; a single word under 6 letters is a title only next to several words or a label ("ZEBRA - Afrobeats, Dancehall", "JANIZ \| Albumrelease", but not "Rock - Pop"). |
| Cleaning | Separators at the ends go; quotes go when they wrap a whole part. A part that is only a date, weekday or time is dropped (the page shows the date); a date inside a longer subtitle stays as written. No separator, no split: "Forgotten Gems Dez 26" stays whole. |

**Against the source later.** `sig` (what makes a find look changed) leaves `name` and `subtitle` out, so no find made before the split looks changed. `differs` and the dashboard's origin of the title use `titleIs`: the event's title is the source's when it is the whole written title (older events, or someone who wants it whole) or any split of it that `covers` it, whoever cut it and wherever. So a better heuristic, another answer of the model or an admin moving the cut never opens an "Änderung"; a really new title does, and comes split.

**By hand.** The venue's event form and the admins' title fact have an "Unterzeile" field under the title (`manage.createEvent` / `updateEvent`, `facts.patchEvent`: `subtitle`, optional; unset = left alone, empty = cleared). It belongs to the `title` fact (`EVENT_FIELDS` in `convex/lib/facts.ts`): who changes it owns the title from then on. An event created or edited by hand is never split. Series and Funde's quick form have no field for it yet.

**Older events:** `npx convex run finds:splitTitles` (dry run by default: returns what it would change, 200 events a page, `cursor` for the next) splits the titles of upcoming found events whose title's origin is the source or the model and that have no subtitle; `'{"dryRun":false}'` does it, page after page.

## Details: the event's own page

A listing rarely says everything: the age limit, the ticket shop and the poster are on the page behind it. So every new event gets one more read, 1 s apart and side by side (`finds.askDetail` → `finder.detail`):

1. The event's own page, when the source links one (`url`), is fetched once.
2. **Code first:** the schema.org `Event` on that page (the one of that day, or the only one) gives picture, age, price and ticket link (`offers.url`); else the page's preview picture (`og:image`), unless it is the listing page's own (`sources.siteImage`: that one is the site's logo).
3. **Then the model**, with that page's text, links and pictures: minimum age, price, ticket link, the event's picture, checked like a listing's (a number that is not on the page, a link or picture that is not one of the page's, is dropped).
4. **"Passt am besten für"** (`fitAgeMin` / `fitAgeMax`, [RANKING.md](RANKING.md)): the model's own judgement from what kind of event it is, the one thing here that is not a fact. An event without a page of its own gets only this, from its title. Admins correct it in the event form.

**Minimum age at a bar, a pub or a club** (owner, 2026-11-30): what a source finds at a place with the category bar, pub or club is from 16, at a shisha lounge from 18 (`finds.nightAge`), set when the event is made. An age a page states wins: the listing's at once, the event's own page when the detail read finds one.

`finder.setDetail` **fills gaps only** (the one exception: a stated age replaces that house rule): what the listing said, or an admin entered meanwhile, is never overwritten, and nothing here notifies anyone. A model still busy after those waits is asked again after 10 minutes, three tries in all. The same read runs for an event we already have once its source starts to link its page. `npx convex run finds:redetail` runs it once for every upcoming found event (after a change to this step).

The **ticket link** is a real one (a ticket shop, "Tickets", "VVK"), never the event's page: that is `sourceUrl` and shows as "Quelle".

## Duplicates (`convex/lib/match.ts`, tested)

Three layers, so nothing is listed twice:

1. **The source's own handle** (`key`: iCal UID, the event's link, else title + day; always title + day for pages the model reads, so finds made before it saw links keep their handle). Seen again = the same find, updated, never a second entry. A later showing of the same title on the same day carries its start in the handle (the theatre plays a piece at 10:00 and 13:00: 21 of 159 performances were lost before), the earliest keeps the plain one. An admin's "no" is remembered the same way: a rejected draft and a "nicht aufnehmen" keep their find.
2. **Across sources and hand-made entries**, in plain code:

| | Sure (`same`) | A question (`maybe`) |
|---|---|---|
| Events | same place, starts within 90 min, titles alike | same place and time but other title · same place, same night, titles alike, other hour · no place on one side, starts within 90 min, titles alike |
| Places | names alike, within 60 m | names alike within 300 m · the very same name anywhere in the city |

   Titles are alike when one contains the other or half their words are shared (case, accents and punctuation aside). `same` links the find to our entry without asking; `maybe` becomes "Doppelt?". An event is never matched against another one the same source lists (two showings in one evening are two events). Hidden events are never matched (that includes the losers of a merge).
3. **Every entry saved by hand:** `flagDuplicate` runs the same match right after `manage.createEvent` and `adminContent.createPlace`. A hit becomes "Doppelt?" at once, with a push to admins; the save itself always goes through. `npx convex run finds:sweep '{"cityId":"…"}'` runs it once over a city's existing places and upcoming events.

A pair an admin called "nicht dasselbe" is never asked again.

**The model's view** (since 1.90, `judge.run`): this code stays the shortlist; for a `maybe` the model compares both sides, events and places alike, and the card says whether it is one thing, how sure and why. It is advice: nothing is merged or linked without an admin (owner, 2026-12-21). The filled button is the answer it advises. "So bleibt es" says what a yes leaves. No event vectors: the shortlist held every pair of the fixtures it should.

## What happens to a fact (`finds.takeFact`)

| Our entry | The source says | Result |
|---|---|---|
| none, no match | — | New event as a draft in review. It is an entry of the Eingang (an `event` of `inbox.list` with the source it was found at, chip "Events"): the opened card says how it was read and what is missing, its facts are filled in there, and approving publishes it. |
| none, `maybe` | — | "Doppelt?" in Funde. "Ist dasselbe" links it; "Nicht dasselbe" creates the event as above. |
| linked, draft in review | something new | The draft follows the source. |
| linked, public | something new | "Änderung" in Funde: ours → the source's, field by field. "Übernehmen" applies it and runs `eventChanged`, so people who saved or voted for it get the usual notice. "So lassen" keeps ours until the source changes again. |
| linked, edited by an admin | the same as before | Nothing: an admin's edit wins until the source says something new (`settled`). |
| linked, public, upcoming | no longer lists it | "Verschwunden". "Absagen" cancels the event (with the notice); "Bleibt" never asks again unless it comes back and vanishes again. |

A page that lists none while events it brought are still to come (more than a day away) counts as a failed read (`no events`), not as "everything was cancelled" (`lostEvents` in `finder.ts`). When none is still to come, simply nothing is on: a good read, "Gerade nichts angekündigt.", no warning (owner, 2026-12-24: 8 of 11 warnings were such pages).

Found events belong to the place's organizer when a venue runs the place (so the venue sees and manages them and does not enter them again), else to the house organizer. Approving one gives the venue no trust point and no "approved" notice: it was not their submission.

## Filling in and adding by hand (`finds.saveEvent`)

Owner, 2026-11-30: "add events quickly, see what is missing in found events and edit it quickly". A found event is filled in on its card in the Eingang, fact by fact. A new one is added with "Event hinzufügen" (Eingang and Programm, `/manage/admin/event/new`): a short form (title, start, description, place, template, categories, entry, age, ticket link) with what is still missing on top, shrinking as it is filled; live on save (`source: 'manual'`). `finds.newEvents` and `finds.saveEvent` with an `eventId` are left from the form found events had; no current build calls them.

- The place is searched among **all** places of the city, not only the house venue's (the venue form can't offer more): the event moves to the picked place's venue, else to the house organizer.
- What the form has no field for (end age, programme, solo, picture, awareness) is set from the event's own page.

## Discarding a find (`finds.discard`)

Owner, 2026-11-30: saying no to what a source found must not feel like rejecting a venue. A found draft therefore has **"Verwerfen"** instead of "Ablehnen" / "Zurückgeben", in *Funde → Neue Events* and in the inbox (`DiscardSheet`). Nobody is notified and the draft is deleted, not kept as rejected. The sheet has three answers:

| Answer | What happens |
|---|---|
| "Nur dieses Event nicht" (or nothing) | The draft goes; its find stays, so this source never brings it again. |
| "Falsch gelesen, neu lesen" | The draft and its find go, and the source is read again at once: the event comes back fresh. |
| Anything typed ("keine Krimi-Dinner") | As the first, and the words become a rule of the source ("Weglassen: …"): events of that kind are left out from now on. |

### Teaching the reader

Per web source, in its pane: **"Was sie hier gelernt hat"**, one sentence per rule, on or off, learned or written by an admin ([AI.md](AI.md#rules-airules)). They go along with the read of this page, and a changed one has this page read again, no other. What admins corrected here goes along too, and once a week becomes new rules.

A rule **"Weglassen: Parkscheine"** also holds for what code reads (iCal, JSON-LD, embedded data): a title with that word is left out (`leftOut`), so a shop's parking tickets stay away. The free notes and the skip list of before 1.90 (`sources.notes`, `sources.skip`) became such rules (`ai:moveNotes`).

`npx convex run finds:clearRejected` deletes every found draft that was rejected the old way, with its finds, so the sources bring them again (one-off, run 2026-11-30).

## Repair (`convex/repair.ts`, `convex/lib/repair.ts`, tested)

A source whose page is gone, moved or closed to us (`http 404`, `410`, `403`) or lists nothing where it listed events (`no events`) has its site searched for the new page, the second time in a row it fails and then at most every four days (`mayRepair`). Not for Instagram, a CineStar cinema or a paused source.

1. **By code:** the old page (a "not found" page still shows the menu), the start page, and `sitemap.xml` (of an index, the one with the pages). Every link of the same host or one below it is a candidate; imprint, contact, archive and the like are not, nor another source's page or one an admin turned down here. A site whose start page leads to a new address is searched there. The start page itself counts where it lists events. All fetches go through `fetchChecked`; five pages at most, the picked one included.
2. **One ask** (`repair`) chooses among the links, or none. It says how sure it is and why, in a sentence for admins.
3. **The proof:** the picked page is read like any source's (`readPage`, with this source's rules). Only when it lists upcoming events is it proposed: the address, how many, three of them (`sources.repair`). One date alone is always "unsicher": it may be a single event's page.

Often the truth is simply that nothing is on (a season is over): then nothing is proposed and nobody hears of it. A proposal waits in the inbox ("Quelle repariert?", `repair.open`), admins get the quiet push. **Only an admin's yes changes the source:** `repair.accept` sets the address and reads it at once (`sources.repaired`: shown on the row for a week, in the pane for good), `repair.dismiss` leaves it, and that page is not proposed again. Both are remembered as decisions about `repair`. A proposal is void as soon as the source reads again or gets another address (`openRepair`). The cap or the switch: searched the next day.

By hand: `npx convex run repair:find '{"sourceId":"…"}'`.

## Several dates (`convex/lib/dates.ts`, tested)

Owner, 2026-12-21 (mock-up `docs/design/mockups/termine.html`): an event a source lists on several dates (a cinema special, a weekly quiz) came as one inbox card per date. Each date stays **its own event** (plans, votes, "Wie war's?" and older builds work unchanged), but the dates are **linked**: every event the finder brings gets `events.dates` = `datesKey(source, place, title)`, the source's whole title with case and spaces ignored. Same source, same title, same place is the same event; a title that changes per date ("Quiz #12") never links, so two events never merge.

- **Inbox** (`inbox.list` with `dates`, since 1.79): the waiting dates of one group are one entry, its first date, with every date on the card (`card.dates`). The row says "6 Termine". The tile's first cell lists the dates as chips: × takes one out (↺ brings it back; the last one cannot go). What is typed in the other cells holds for all ("Was du hier einträgst, gilt für alle 6 Termine."). **"Alle 5 freigeben"** and **"Verwerfen"** act on the group (`finds.decideDates`): approving first copies the card's facts to the other dates (`SHARED`, not the times, tickets or the source's page), the dates taken out are discarded once. The bulk "Alle von … freigeben" counts each date. A group is never approved by a swipe. Older builds get one entry per date, as before.
- **A date that comes later** joins a live group without a card (`liveDate` in `takeFact`): when an upcoming date of its group is published, the new one goes live at once with that date's facts.
- **Guests**: a list shows a group once (`foldDates`): the first date not yet begun is the card, the later ones in the list's window are its `also`, a quiet line under it ("+ So. 11:00 und 14:40", "+ 14:40" on the card's own day, past three "+ 4 weitere Termine"). Entdecken (`feed.list`), the map's preview (`map.place`) and a place's "Was läuft" (`places.get`) do it; search shows a group once (`once`). The event page lists the other dates under **"Weitere Termine"** (`events.get` `dates`), one row per day with its times, before "Hinkommen"; a tap opens that date's page.
- `npx convex run finds:linkDates` links what the sources found before 1.79 (waiting drafts and upcoming live events; one-off, safe to run again).
- shortcut: an uploaded picture (`imageId`) is not shared on approval (it is a file one event owns); a picture link is, and is mirrored again for each date.

## Instagram (`convex/lib/instagram.ts`)

Owner, 2026-11-30: Instagram is no longer parked; bars and clubs announce most nights there. A web source whose address is an account (`https://www.instagram.com/clubatomino/`) is read through Meta's official API, never by fetching the page (guests get a login wall). Nothing else about the source differs: same queue, same notes and skip list, same switch for publishing without review.

- **Access:** Business Discovery of the Graph API (`GET /{our account}?fields=business_discovery.username(<venue>){media…}`), with a system-user token of our Meta app (`INSTAGRAM_TOKEN`, permissions `instagram_basic`, `instagram_manage_insights`, `pages_read_engagement`) and our own account's id (`INSTAGRAM_USER_ID`). No App Review was needed: the app only serves our own account. It reads professional accounts only, no stories. About 200 calls an hour; a read is one call.
- **Reading:** the posts of the last 30 days (at most 12) become a small page: per post its link, its caption and the text on its pictures (`postsHtml`). The pictures (a post's image, a carousel's slides) are written down by the model first (`flyerText`), then the usual reader runs on that page with the usual check, so an event must stand in a caption or on a flyer with its day. The reader is told to take only events with a calendar date; "this Saturday" alone never passes the check anyway. An event's link is its post.
- **Unchanged accounts cost nothing at the model:** the hash is over the posts' ids and captions (and the notes), so pictures are read only when a post is new or edited.
- **Meta's terms** (Developer Policies §6.2, Platform Terms §3.d and §5.a): captions and pictures are read and not stored (while a [batch](AI.md#batches) is out the captions and the pictures' addresses wait in its job's file, at most a few hours, then both are deleted, at Anthropic too), a post's picture is never taken as the event's picture (`detail` does not open a post), and the model provider must not use the data for itself: **the key must be one of a project with billing** (the free tier may use requests to improve Google's products).
- **What the check cannot catch:** a date the model misread on a flyer, since the flyer's text is the model's own transcription. That is what review is for.
- Not scored on the scoreboard: saved posts would be stored Instagram content. shortcut: no cancellations from an "UPDATE" caption, no line-up from the bio (no dates in it).
- Errors: `no instagram key`, `instagram <Meta's code>` (110: no such account, or not a professional one; 10: the token lacks a permission; 190: the token is no longer valid).

## The gate

Owner, 2026-12-21 (mock-up `docs/design/mockups/ai-admin.html` §2). Before a found event is taken in, `finder.read` has every new one judged (`judge.gateFacts`, one ask for a read's new events, more only past 40): is the date plausible, is it one event (not a course over several dates, opening hours, a voucher or an ad), is it public, do price, age and kind fit. How it is asked and scored: [AI.md](AI.md#judgements).

- **Code first** (`obvious`): an old year in the title, an end before the start, a start between 2 and 6 at night, a title about opening hours, vouchers or a closed party, prices that contradict each other. No ask is spent on these.
- **A source that may publish on its own:** nothing in doubt → live as before. A doubt → a draft in "Funde" with the reason. "Fine, I guess" counts as a doubt.
- **Every other source:** the same word as advice on the draft's card. The admin decides.
- **Off, over its cap, or failing: everything is as without the gate**, code's part included, and a complete event of such a source goes live unseen. What waits is judged by the next `judge.run`. Something on tonight or tomorrow is judged at once, the rest may wait for a [batch](AI.md#batches).
- A date that joins a live event ("Several dates") is not held back: its facts were checked. A draft the source changes is judged anew. A cinema's special screenings are judged like the rest (since 1.132.0), without a page's words. What the admins wrote at "Verwerfen" for the source counts as a doubt of its own ([AI.md](AI.md#rules-airules)).
- The gate sees the listing, not the event's own page: that one is read afterwards (`finder.detail`).

**"Kategorie".** The same ask says when two categories fit about equally ("Offene Bühne": comedy or music?). A live event with such a guess becomes a card with both as big choices; one tap sets it on every date of the event. At most 5 cards at once, the soonest first (`judge.unsorted`). One that waits for review has the question on its own card. The question is open until a person set, confirmed or edited the categories anywhere (`origins`). The listing's own schema has no field for it: that schema is at the API's limit.

## Publishing without review

Off for every new source. *Quelle → "Ab jetzt automatisch veröffentlichen"* (`finds.setAuto`, audit log `admin.source.auto.on/off`) is the admin's own decision once a source has proven itself. From then on:

- a **complete** new event (a place, a time, categories) goes live at once, unless the gate doubts it ([above](#the-gate)); an incomplete one still waits in review;
- small corrections (title, end, price, age, ticket link) are applied;
- **cancellations and starts that move by 30 minutes or more still ask**, because a wrong one sends real people a false notice;
- what already waits stays in the queue. Switching it off takes effect with the next read.

*Verlauf → "Automatisch"* (`finds.autoLog`) lists the newest 100 entries that went live or were corrected that way, with the source, for the occasional look. Places are never listed unseen.

## How right a source is (`sources.stats`, `convex/lib/findStats.ts`)

Owner, 2026-11-30: accuracy of what is found comes first; this is the live error rate an admin looks at before "automatisch veröffentlichen" (still the admin's own decision, nothing suggests or flips it). On the source's page: "Seit 30.11.: 38 freigegeben, davon 33 unverändert · korrigiert: Uhrzeit 2, Preis 1 · ergänzt: Alter 12, Ticketlink 9 · falsch gelesen 1"; the list shows the share approved unchanged.

- Each admin save of a found draft (`finds.saveEvent`, the venue form) is compared with the event just before it; the changed fields are kept on its find (`finds.edits`). A field that had a value is **corrected**; one that was empty, or held only our stand-in (a start without a time, the source's default categories), is **filled in**. Each field once.
- Counted once per event (`finds.counted`), for the source that brought it: at approval (`admin.decide`, `approvedEdit`) with its fields; at "Verwerfen" as misread ("Falsch gelesen, neu lesen") or discarded. An event published on its own counts as approved at once; an admin's later edits to it are counted as they happen.
- Fields: title, time, end, place, price, age, ticket link, categories, picture. What the event-page read filled is not the admin's; changing it counts as corrected. "Übernehmen" and venues' own edits are not counted.
- Counting started 2026-11-30, no backfill. `dropped` is not summed up: it is per read, and the same unbacked event would count again every hour.

## Places

The public Overpass server is often busy (502 on 2026-11-30): two mirrors are asked after it, in turn (`OVERPASS` in `finder.ts`).

The OSM source takes in **bars, pubs, clubs and beer gardens unasked** (owner, 2026-11-30; `NIGHT_PLACES` in `finds.ts`; 64 in Chemnitz that day) and asks "Neuer Place" for every other place it has and we don't. A place that looks like one we have is always a "Doppelt?", never taken in. "Aufnehmen" creates a published place of the house organizer with name, pin, address and category. "Nicht aufnehmen" is remembered. A place OSM stops listing becomes "Verschwunden" ("Ausblenden" / "Bleibt").

**Details and sync** (owner, 2026-11-30; `finds.fillPlace`, run on every daily read for each place we have that OSM lists, and when one is taken in). Measured that day for Chemnitz: 521 places, 72 % with `opening_hours`, 46 % with a website.

- **Gaps are filled unasked:** opening hours (`lib/osmHours.ts`, only what it reads for sure, `source: 'osm'`), an empty address, the website (`places.website`, shown on the place page). Nothing a person entered is overwritten.
- **Hours that came from OSM and nobody edited since follow OSM.** Edited hours are ours and stay.
- **A new name or address at OSM is a question** ("Änderung", `ask: 'change'` on the place's find), and only when the place still reads as OSM had it before. "Übernehmen" takes both from OSM; "So lassen" is asked again only when OSM changes once more.

**The venue's own website** (`finder.website`, once per place, 5 s apart; `places.websiteAt`):

1. Its preview picture becomes the place's picture when it has none of its own (not one whose address says logo or icon), credited to the venue with a link.
2. The model reads the page for the weekly hours (in OSM's syntax, so the same parser checks them; every hour must stand on the page) and for the link to the venue's list of events. Hours are taken only when the place has none. A site that says the venue opens for its events only ("nur zu Veranstaltungen geöffnet") sets that instead (`eventsOnly`, 1.113.0): the model copies the sentence, and it must stand on the page and speak of events (`websiteFacts`).
   **Every other fact** (1.121.0): the same ask returns a list of `{ fact, value, quote }` for setting, price level, tags, the house's age, booking link, phone, address and awareness signals. `siteSaid` (`convex/lib/extract.ts`) keeps an entry only when its quote stands on the page and speaks of that fact, or, for a link, number or address, when it is the page's own. `siteFill` (`convex/lib/facts.ts`) puts them into open facts only, with origin `ai`: never over a person's value, and a fact a person cleared stays empty. Setting and price level always have a value, so there it replaces what only a rule said (`unsaid`; the rule by kind is `ruleFor`: a park is outdoors with no price level). Awareness signals go to `awarenessPending` and wait for an admin, once, and never for a claimed place. A place nobody runs here and without a description gets one in our words (a second ask, `DRAFT_PROMPT`; a copied run is thrown away).
3. The events page is fetched and must really list events (calendar data, or two dates in its text: `listsEvents`). Then it **becomes a source of its own**, tied to the place, unless the place or that page already has one. Its events wait in the queue like any source's; admins hear "Neue Quelle".

**Checking what came in** (Funde, "Neue Places prüfen"; `finds.foundPlaces`, `finds.checkPlace`): every place OSM brought that no admin has looked at, 15 at a time (complete ones all at once, for the Eingang's filter "Vollständige Places"), as the Place's own tile with every fact (a stock photo counts as a missing photo), and links to prove it: Google Maps (a search for name and address) and the OSM object. The website read also asks the model what kind of place the site makes it sound like (`places.websiteKind`); when that is none of the place's categories the card says so. It is applied only to a place without any category. What the page itself says the place is, with its words (up to three `kind` entries of `siteSaid`, 1.122.0), is added beside the source's category, never beside a person's pick. "Passt" takes the place off the list (`finds.checkedAt`), "Ausblenden" hides it and is remembered. The "Neuer Ort" cards carry the same Google Maps and website links and OSM's hours. The model is asked once per place, 5 s apart, with the back-off of `claude`; a place without a website is not judged by it at all. `npx convex run finds:rewebsite` has every website read again at the next OSM run.

shortcut: a website is read once; a place whose site changes is not read again (clear `websiteAt` to do so). No Instagram: places have no field for it. Phone numbers and the price level ("10–20 €" in the list: under 10 = €, under 30 = €€, else €€€) also come from Google Maps ([below](#google-maps)). A place's description is written by the venue, an admin or the model in our words, never copied from its site ([DESCRIPTIONS.md](DESCRIPTIONS.md)).

## Google Maps

Owner, 2026-12-17: the scraper should find much more, by reading Google Maps in a headless browser; then (same day) it should work like the OpenStreetMap source and together with it, without a token. Built 2026-12-17. The browser part was tried that day on real Chemnitz places (a "Bar" search: 112 results, 102 of our kinds; panels of Brauclub, Lokomov, Atomino with website, address, phone and the whole week's hours; Moe's Bar and Atomino's old address listed as "Dauerhaft geschlossen"). The backend part has not yet run against a deployment.

**A source like OpenStreetMap's.** Admins add it under *Admin → Funde → Quellen* as "Google Maps (Places)", one per city (`sources.kind: 'maps'`). It is read once a day by the same cron, shows its count, last read and problems like every source, and what it finds goes through the same steps as OSM's spots (`finds.takeSpot`, `finds.fillPlace`): a place we have is linked and its gaps filled, a place that looks like one of ours is a "Doppelt?", one we don't have is a "Neuer Place".

**The browser.** Convex functions cannot run one, so our own small service does: `scripts/maps-browser.mjs` (`npm run maps:browser`), its own container (`maps/Dockerfile`, Coolify), reached on the server's internal network through `MAPS_URL` (e.g. `http://maps:8080`), exactly like the route planner's `TRANSIT_URL`. It has no public address, so there is no token. It only reports what the page shows; every rule is the backend's (`convex/maps.ts`, `convex/lib/maps.ts`, tested). It does one request at a time, 2–5 s apart. Two things the page needs: a browser that does not call itself `HeadlessChrome` (Maps then leaves the week's hours out), and the cookie wall answered "Alle ablehnen" (kept in its profile). Google's bot check (`/sorry`) is the error `maps blocked`; the next day tries again.

**Looking like a person's browser** (owner, 2026-12-18): each of these was a tell of the headless browser, checked in a probe before and after. `navigator.webdriver` off (`--disable-blink-features=AutomationControlled`); a 1920×1080 screen with the window and page sizes that go with it (headless said 800×600 inside a bigger window); the User-Agent and its client hints (`Sec-CH-UA`, `userAgentData`) as plain Chrome (Chromium in the container) on the platform it runs on; Berlin's time zone and German, whatever the server is set to (`Emulation`, and `TZ` in the container); WebGL naming an ordinary Intel card instead of a software renderer (a script in every page, a `Proxy` so the function still reads as native). Where it stops: no captcha solving and no rotating proxies; a bot check is Google's no, and is reported as one. The real disguise is the volume: one browser, one request at a time, about 260 a day.

```
finder.tick ─daily─▶ finder.read (kind 'maps') ─▶ maps.search, one per word of `SEARCHES` (lib/maps.ts), 20 s apart
                                                    └─▶ maps.ingest: each result list (up to 120) through takeSpot
                                                 ─▶ maps.planLookups ─▶ maps.lookup, up to 250: one place panel each ─▶ maps.took
```

1. **Searches** (around the city centre; results further out than OSM's 7 km are left out). **The towns of the region** (owner, 2026-12-27, 1.124.0): each read also searches `TOWNS_PER_DAY` (2) towns, one word per kind (`TOWN_WORDS`) around the town's centre, results within 4 km; the towns take turns in order of name (`townsOfDay`), so all 17 around Chemnitz come round in 9 days and Google sees about twice the city's 31 searches, not 18 times. In the report a town's search reads "Bar · Flöha"; it is compared with nothing the day before (another town's turn). A result's kind is Google's own category label mapped to ours (`mapsCategory`: "Irish Pub" → pub, "Diskothek" → club, "Hotel" → none, left out). **Things to do** since 1.81.0 (owner, 2026-12-21: no climbing hall, escape room or play centre was ever found, because nothing searched for them and no label mapped to a kind): the second row of searches, and labels like "Kletterhalle", "Escape-Room-Zentrum", "Freizeitzentrum", "Indoorspielplatz", "Bowlingbahn", "Minigolfplatz", "Hallenschwimmbad" are the kinds `play` and `sport`. Left out on purpose: "Spielplatz", "Spielhalle" (gambling), a club's own lanes ("Kegelverein"). OpenStreetMap brings the same kinds from its `leisure` key (`OSM_LEISURE` in `finder.ts`: escape games, bowling, minigolf, indoor play, trampoline parks, water parks, ice rinks; climbing halls and pools only come from Maps). Google names the category the search asked for when a place has several ("Heck-Art": Restaurant under "Bar", Biergarten under "Biergarten"), so **Maps never takes a place in unasked**; OSM still does for bars, clubs and beer gardens. A list entry gives name, pin, Google's id (the find's key, `0x…:0x…`), category, street and "Dauerhaft geschlossen".
2. **Place panels**: up to 250 a day, from 14:00 Berlin time (the window ends at 23:00), when people look up bars, at random a little apart: spread over the window but never closer than 45 s and never further than 60 s on average (a panel with its photos takes the server's browser ~28 s, pause included; at 25 s apart, the pace of a round planned at 21:44, the queue grew past the backend's 3 min wait and 202 of 250 panels were lost, 2026-12-25, fixed in 1.119.1; the service also skips a request whose caller stopped waiting; owner, 2026-12-20: 157 panels over the whole evening was too slow; `panelTimes` in `lib/maps.ts`). The daily read itself, the searches, runs only between 10:00 and 20:00 (`finder.tick`); "Jetzt lesen" runs at once, its panels in the next window. In that order: first the places Maps found that are not ours yet (`spot.readAt` on the find: "Neuer Place", "Doppelt?", or quiet while OSM asks; nobody is asked about one before its panel is read), then our published places (`places.mapsAt`); never read first, then the longest ago, again after 30 days. A list entry has only name, pin, category and street, so without the panel a "Neuer Place" card had no hours, website or phone (seen 2026-12-18 on an empty dev database: 161 cards, none complete); with it the card is complete before anyone decides, and "Aufnehmen" carries everything over. The panel is found by a search for name and address, from a list the entry with the place's Maps id, else its name nearest the pin; taken only when the name matches and the pin is within 300 m. From it: the full address (with the town from the Plus Code line where Maps names the district: "Annaberger Str. 73, 09111 Chemnitz", `fullAddress`), website, phone (`+49…`), the week's hours (`mapsWeek`; also written in OSM's syntax as the spot's `hours`, which is what the card shows), the place's own category (a list names the one the search asked for). Before a holiday Maps marks a day ("Donnerstag (Heiligabend)"); when the row only warns "Die Öffnungszeiten können abweichen." it still shows the usual hours and is taken (fixed 2026-12-21, 1.80.0: in Christmas week every place has three such rows, and none of 157 got hours). A week with a day that carries the holiday's own hours is not taken and read again in 2 days; the card shows its other days and that one as "unknown" (`osmHoursOf`), which `parseOpeningHours` never takes. After a change to what a panel brings, `npx convex run maps:reread` reads every found place again at the next round.

   **Hours on a page of their own** (1.111.0): a place with several tables of hours (its own, kitchen, delivery) shows only "Weitere Öffnungszeiten"; the browser opens that page, and only the first table, the place's own, is taken (`mapsWeek`). Until then such places had none: Peter Pane, Hans im Glück. A week with so many holidays that nothing of it is taken is read again in 2 days too, not in 30.

   **The picture** (owner, 2026-12-18: "scrape one picture, determine which is the best, set it with credits"): the panel's main photo opens Maps' photo viewer; its first 6 photos (videos left out) are read with who took them (the viewer's profile link, `/maps/contrib/…`) at 1600×1200 (`sized`: the size is the address's `=w…-h…` end). The browser waits for the thumbnails to fill and, per photo, until the viewer shows another one than before (fixed 2026-12-21: fixed waits read a slow page too early, a place with six photos came back with one or none, 57 of 157 places without a photo). A place whose panel has only Street View has no photo to take. The backend shows the model small copies (512×384) and asks for up to 4 that best show a guest the place, best first (`PHOTO_PROMPT` in `convex/maps.ts`: the room or front, sharp, wide; never a person as the subject or a face close up, a menu, flyer, sign, logo, a dish close up unless nothing else, blurry or dark) or none. Without the model the first 4. The best one goes onto the spot (`spot.image`) and, like every source's picture, only into a place with none of its own (a stock photo counts as none; a person's upload, an earlier picture or "Bild zeigen" off stay), copied into our storage (`mirror.ts`) and credited to its author linked to their Maps profile: "Foto: Marcel (Google Maps)". A Maps picture comes before the venue website's preview picture, which is read after the panel and only fills a place still without one. For a place Maps found that is not ours yet, every pick is copied into our storage when its panel is read (`spot.photos`, each with its `storageId`), so the "Neuer Place" card shows the chosen one big and the others small below it; a tap on one makes it the place's photo (`finds.pickPhoto`; owner, 2026-12-19: "let it pick some pictures and we'll select the one we want"). Clients load only our copies. Taking the place in uses the chosen copy; answering the card deletes the others, a new read replaces them (keeping the admin's pick while Maps still shows it) and deletes the old ones. The card shows every fact a place can bring (kind, website, phone, photo with its author, address, hours), each marked "Keine Angabe" when the source has none. What a panel read stays on the find: the daily lists only add "closed for good".

**Asked only once complete** (owner, 2026-12-18: the first cards came with nothing but a name and a street): a place Maps finds that is not ours waits, unasked, until its panel is read (found places go first in the day's panels); `maps.took` then links it if it is ours by now, or asks "Neuer Place" with everything on its card, unless OSM asks about it already. So new Maps places appear in Funde one by one as the day's panels are read (from 14:00, 45 to 60 s apart), not all at once.

**Corrected on the card** (owner, 2026-12-21: "let me make changes directly in Eingang"; until then a card with a gap had to be taken in, searched for and fixed on the place). Name, address, pin, categories, hours, website and phone of a "Neuer Place" are the place's own fact cells (`SpotFacts`): a tap opens that fact's editor (`/fact?kind=spot&id=<find>`, the same editors a place has), "Stimmt so" confirms the source's value. What is saved waits on the find (`finds.fix`, `finds.fixSpot`), never on the source's `spot`, so the next read does not undo it; the card shows it over the source's values. "Aufnehmen" makes the place from the spot and applies the corrections as an admin's own values (`admin.patchPlace`: hours without a source's credit, origins `admin`). The photo is still picked on the card. shortcut: no own picture upload before the place exists; that is the place's cell after "Aufnehmen".

**Its website is read before anyone decides** (owner, 2026-12-29: "only then, a description or so is written, after being accepted. Show such things instantly, in Eingang"; 1.137.0). What `finder.website` used to find after "Aufnehmen" (description, tags, kinds, age, booking link, setting, price level, awareness, hours, picture, events page) is read while the place waits and kept on the find (`finds.site`): 15 an hour in batches, the oldest first (`finder.readFoundSites`), and at once when a card is opened whose website nobody read yet (`finder.readFound`). The card shows it as "KI", computed by the same rules that fill the place (`spotFill`), and each value is corrected there. "Aufnehmen" applies it (`finder.applySite`) without another read; a corrected website is read anew. Answered, it is deleted, its picture's copy too unless the place took it. Awareness signals nobody confirmed on the card still wait for an admin afterwards. Places OpenStreetMap has taken in unasked are read as before.

**"Aufnehmen mit Notiz"**: [AI.md](AI.md#notes).

**Together with OpenStreetMap:**

- **One place, both sources.** Each source keeps its own find per place; both link to the same place of ours. A Maps pin with our name within 300 m is that place (OSM's and Google's pins of one building often differ by more than the 60 m that count as "same" between two sources' strangers).
- **"Automatisch ausfüllen" in an admin's "Neuer Place"** (1.75, `maps.prefill`): a Google Maps link (share links are followed), a name (searched in the admin's city) or the place's website. Maps: the same panel read as above (photos judged, not copied), taken only when it is the place the link names or its name matches; fills name, address, pin and kind, and the rest (hours, website, phone, photo) rides along as a spot into `adminContent.createPlace`, which fills the new place's gaps with `fillPlace`. A website: the model reads name, address and kind, each kept only when it stands on the page; the pin is the address's (route planner search); the site's hours, picture and events page are read by `finder.website` once the place exists. Errors: `no prefill`, `maps unavailable`.
- **Never asked twice.** A place the other source already asks about ("Neuer Place") is kept quiet here. Once an admin takes it in through either source or adds it by hand, the next read links the other source's find to it and its question, if any, goes.
- **Who wins:** a person's value always. Gaps are filled by whichever source has it first (address, website, phone). Hours: Google Maps' replace OpenStreetMap's (venues keep their Maps listing up to date, OSM's hours are often old), never the other way round; each source's hours follow it while nobody edited them (`hours.source`: `osm` / `maps`, credited on the place page as "Zeiten: Google Maps").
- **Closed for good.** A published place of ours Maps calls "Dauerhaft geschlossen" (in a list or its panel) becomes "Verschwunden" on its Maps find, asked once ("Bleibt" is remembered); listed open again, the question goes. The card says "Laut Google Maps dauerhaft geschlossen." OSM has no such mark (a closed place simply leaves it), so this is new. A closed place we don't have is not asked about. "Vorübergehend geschlossen" is not acted on.
- Only rename counts as a "Änderung" from Maps: its address differs between list ("Neumarkt 2") and panel ("Neumarkt 2, 09111 Zentrum").

**Every kind is searched for** (owner, 2026-12-25: "no category is empty"; 1.111.0). `SEARCHES` lists the words by the kind they are there to find, and a test fails when a kind of `PLACE_CATEGORIES` has none; before, nothing searched for snack bars, shisha bars, museums, parks, halls or ice rinks. Each word was tried on the real page. Labels are matched as whole kinds: "Automobilclub" or "Veranstaltungsplaner" are not a club or a hall. A park with fewer than 20 ratings, or a museum, stage, hall, cinema, club or activity with fewer than 5, is left out (`isMinor`: anyone can add a tree as a "Park"); what is left out by it keeps no number.

**What a read brought** (`sources.report`, on the source's page under Quellen; 1.111.0): places by kind, results per search, Google's labels that fit no kind of ours, and of the places read one by one how many had an address, hours, a website, a phone, a photo, and which were not found again. Admins get a push, and the source a warning, when a search failed twice, a list did not finish loading, a list came back at less than half of the last time, a kind has no place at all (`searchProblems`; pushed only when the words change), or when a round of 15 or more panels had not one with, say, hours (Google rebuilt its page), or a third were not read or not found (`panelProblems`).

**When it goes wrong** (1.111.0). A page that does not load or cannot be read is an error, never "nothing found": the search is tried once more, the panel comes again with the next round. A request that hangs is ended after 150 s and the browser restarted (it held up every later one before); the browser also restarts every 150 requests. After a bot check the service does not ask Google for 6 hours, the searches stop and the round of panels ends. Pressing "Jetzt lesen" twice begins one new read and ends the old one. Lists are read until they say they are at their end: before, a list that did not grow within 1.2 s counted as read. To a guest Google often says "Die Ansicht ist beschränkt" and shows only part of a long list (70 to 114 of 120); that is noted (`cut: 'limited'`), no fault, and not worked around: the big kinds have more than one word instead. The service logs one line per request.

Facts only, as with every source (PRODUCT §8), and one photo per place with its author's credit: no reviews or texts are read or stored. **The rating** (owner, 2026-12-27; 1.130.0): Google's stars and how many gave them, from the search's list, stand on top of a "Neuer Place" card, as five stars, for the admin's decision (`spot.rating`, `spot.ratings`). They stay on the find, never on the Place, and guests never see them.

**Sorted before anyone is asked** (owner, 2026-12-27: "I decline all gas stations, and it still puts these as suggestions"; 1.130.0; [AI.md](AI.md#found-places)). After the searches, and hourly once an admin decided something new, the model goes through every place that waits (`judge.fitPlaces`): what the admins keep refusing is left out (`finds.outAt`, no card, no panel read), the others get their name without the town, the legal form and the like (`finds.fit.name`; the card shows the source's own name beside it). **What the KI did stands on the source's page, with why** (`judge.changes`; owner, 2026-12-28; 1.135.0): "Angehalten" (events the gate doubts, with the rule behind it, to the Eingang), "Weggelassen" ("Doch fragen", `finds.askAgain`, brings it back for good), "Namen gekürzt" (before, reason `fit.nameWhy`, "Rückgängig" = `finds.keepName`, which it learns from). Only what nobody decided about yet; the card of a "Neuer Place" says the same about its name. Places OpenStreetMap has taken in unasked (bars, pubs, clubs) are not sorted.

Errors on the source (Quellen explains them): `maps off` (no `MAPS_URL`), `maps unreachable`, `maps blocked`, `maps 500` (the browser's own message in `errorDetail`, with the search it broke on), `maps none` (nothing of our kinds found). A panel that fails (the browser, Google) or photos the model could not judge (the first one is taken) do not fail the source: each is pushed to admins with its reason, once an hour per reason (`maps.panelFailed`, `maps.took`), and the round counts it ("3 nicht gelesen").

Setup (like MOTIS): a Coolify application from this repository, build pack Dockerfile, base directory `/`, Dockerfile location `/maps/Dockerfile`, port 8080, **no domain**; under Network, connect it to the `coolify` network with the alias `maps` (as MOTIS has `motis`). The dev backend has `MAPS_URL=http://maps:8080` since 2026-12-18. Until the container answers, the source says "Der Browser für Google Maps antwortet nicht." (`maps unreachable`); then "Jetzt lesen" on the source, or the next daily read. Try the browser alone: `npm run maps:browser -- --try "Brauclub, Neumarkt 2, Chemnitz"` or `-- --search Bar`.

shortcut: the selectors and German labels are what Maps showed on 2026-12-17; when Maps changes its page, the report and its push say what stopped coming, and `--try` / `--search` show it.

## Merging (`convex/merge.ts`)

"Ist dasselbe" on two entries of ours merges them; the older one stays unless the admin picks the newer. What moves to the winner: rounds, Presse & Posts, finds, the newest 2000 saved lists and 1000 plans with their votes, and for places also events, active series, deals, followers, sources and cinema showings. The winner takes fields only the loser had; when only the loser has its own account, that account gets the winner with what we posted there, as an approved claim does. The loser is **hidden, not deleted**, so older references still resolve and a wrong merge can be undone by hand. Two places run by two different venues are not merged ("two venues").

## Pictures

Owner decision 2026-11-29: a found event shows the picture its source shows for it, credited automatically.

- **Where it comes from:** the event's `image` in the page's structured data, or the picture the model points at beside the event in a listing (it must be one of the page's pictures); else from the event's own page ([Details](#details-the-events-own-page)): its structured data, its preview picture (`og:image`), or the picture the model points at there. The listing page's own preview picture is the site's logo and is never taken. iCal feeds have no picture.
- **Credit:** `imageCredit` on the event: who the page names (`creditText`, `creator`, `copyrightHolder`), else the source's name, with a link to the page. Clients show it as "Foto: …" like a stock photo's credit (`imageFor`).
- **Like every picture** it is copied into our storage (`mirror.ts`); clients never load it from the source.
- **Replacing it** (an upload or another link in the event form) drops the credit. "Bild zeigen" off hides it.
- Without a picture the event falls back as before: its place's picture, else a stock photo.
- Places from OpenStreetMap get no picture from there; they get a stock photo as every new place does.
- **Rights:** a credit is not a licence. A venue's event picture used to announce that venue's event is rarely objected to, but it is the venue's (or a photographer's) work. Partners grant it in Partnerbedingungen § 5; other venues need the Bildfreigabe ([LEGAL.md](LEGAL.md#picture-rights-owner-2026-12-02)). Take a picture down when asked ("Stimmt was nicht?" reaches the admins).

## What the model may fill in

Everything the page gives: time, end, price, age, venue, link, ticket link, picture, up to three categories (of quiz, music, party, culture, sport, games, activity, market), "outdoor". The prompt forbids guessing and says a missing field is right and an invented one is a serious error. Code then checks each extra on its own and drops it, keeping the event, when the page does not say it: a price or age whose number is nowhere on the page, a link or picture that is not one of the page's, "free" or "cancelled" without such a word, a category we don't have, "outdoor" without a word for it. Categories and the "suits best" ages are what the model judges rather than copies; when it gives none, the source's categories are used. Structured data gets its category from the schema.org event type (`MusicEvent` → music).

What an admin still has to fill in is listed on the event's card in Funde ("Fehlt noch: Place, Uhrzeit, Kategorie, Preis").

## Warnings

A source's last read leaves a code in `error` (`http 403`, `unreachable`, `ai 429` (older rows `gemini 429`), `no key`, `no events`, `no places`, `overpass 504`, `maps blocked`, …) and, for pages the model read, `dropped`: how many events it reported that the page did not back. **Admins hear it at once, in words** (owner, 2026-12-18: "tell me exactly what went wrong"): `finder.readFailed` pushes "Quelle „Google Maps“: Google Maps hält uns für einen Bot. Suche „Bar“." (`lib/sourceProblem.ts`) on the first failed read and whenever the code changes, at most once an hour per source; the next read that works pushes "lässt sich wieder lesen" (`readOk`). The error's own words beside the code (the Maps browser's message) are kept in `errorDetail` and shown after the reason.

**What a read does right now** stands on its tile under Quellen with a spinner (`sources.work`, set through `finder.working`; `Working` is the app's one spinner): "Wird gerade gelesen …", for Google Maps "Sucht „Bar“ (2 von 9) …", then the panels' round "Liest „Brauclub“ (28 von 244) …" and "Fotos von „Brauclub“ werden analysiert …". A step older than 10 minutes belongs to a read that died and is not shown.

The Funde screen turns them into words: a "Probleme mit Quellen" block at the top, a warning icon on the source's row, and the reason at the top of the source's page. A page that did not answer (`unreachable`, `http …`) is a warning and a push only from the second time in a row (`isAlarm`). A read that worked but found nothing is no warning, only a note on the source's page. A page that keeps failing with `no events` is not sent to the model again until its text changes.

## What admins hear

A push to all admins (`tellFinds`): routine finds at most once an hour; at once for a question about an event within 48 hours, a duplicate between two public entries, and a source's failed read (`finder.readFailed`, below).

## Limits and shortcuts

- One level deep: a listing and each event's own page. A listing that only links further listings (a month per page) needs one source per page; so does a shop's event sold on several dates when only its product page lists them (Café & Tee Contor's tastings).
- An event whose source gives it no handle and that moves to another day shows as "Verschwunden" plus a new event.
- Private-network protection of the fetch is the one in `fetchableUrl` (https, public-looking host, every redirect checked).
- OSM and Google Maps cover the city's 7 km and 4 km around each town; a place between towns further out is not found.
- The title's split is only as good as its separators where no model reads; an admin corrects it in the title fact.
- Not built: venue newsletters, tips from users.
