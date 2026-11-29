# Funde — new events and places, found automatically

> Owner decisions 2026-11-29: the backend looks for new events, new places and changes on its own, every hour; nothing is ever listed twice; admins hear at once when something needs them; a queue in the admin dashboard to check, fill in and decide. A source publishes without review only after an admin switched that on for it, the switch can be taken back, and everything published that way is listed. Pages without structured data are read by Gemini (Google AI Studio key). Instagram is parked.
> Status: v1 built 2026-11-29. Pure parts are tested, and the reader was tried on real Chemnitz pages (weltecho.eu: 187 events from JSON-LD; c3-chemnitz.de and theater-chemnitz.de have no structured data and need Gemini; chemnitz.de answers bots with 403); the whole run has not yet been tried against the dev deployment (needs a deploy and `GEMINI_API_KEY`).

## The idea in one line

A **find** is "source X lists item Y, and that is our entry Z". Every rule below follows from keeping that link.

```
sources ──hourly──▶ read (iCal / JSON-LD / Gemini) ──▶ facts ──▶ match against our entries
                                                                  ├─ ours already, same facts      → nothing
                                                                  ├─ ours already, other facts     → "Änderung" (or a silent fix)
                                                                  ├─ maybe ours                    → "Doppelt?"
                                                                  ├─ not ours                      → new event, in review (or live, at a trusted source)
                                                                  └─ ours, but no longer listed    → "Verschwunden"
```

Facts (PRODUCT §8): title, time, place, price, age, link, and since 2026-11-29 the event's own picture with its credit ([Pictures](#pictures)). Never a source's texts. Every found event carries `source` (the source's name) and `sourceUrl`.

## Sources

Admins keep them under *Admin → Funde → Quellen* (`sources` table, `finds.saveSource`).

| Kind | What | Read |
|---|---|---|
| `web` | A venue's or the city's programme page, or an iCal link. One address; we tell by the content what it is. | hourly |
| `osm` | Bars, pubs, clubs, beer gardens, cafés, restaurants and fast food (category `food`), cinemas (`film`), theatres and arts centres with a name within 7 km of the city centre on OpenStreetMap (Overpass, ODbL, no key). One per city. | daily |

Per web source: an optional **place** (a venue's own calendar: every event happens there), picked on the source's page (search, tap to remove). A new source saved without one gets the place it is named after, when exactly one published place fits; after that only the admin's pick counts. Also **categories**, set on each new event. A source without a place names the venue per event; we take it only when exactly one published place fits the name (`placeByName`), else the event comes without a place for an admin to fill in.

## Reading a source (`convex/finder.ts`, `convex/lib/extract.ts`)

`finder.tick` (cron, minute 35) schedules one `finder.read` per active source, 6 s apart. Pages are asked the way a browser asks (owner, 2026-11-29: browser `User-Agent`, `Accept`, `Accept-Language`), because many sites, chemnitz.de among them, refuse every other client; one retry after 3 s when there is no answer, a 5xx or a 429. Nothing beyond that: no cookies, no challenge solving, no rendering of JavaScript-built pages (a render service is the next step when a source needs it). A read that fails touches nothing but the source's own `fails` and `error`.

1. **iCal** (`BEGIN:VCALENDAR`): every `VEVENT`. A repeating event is read as its first date only (shortcut).
2. **JSON-LD**: every schema.org `Event` in the page's `application/ld+json` blocks, also inside `@graph` and lists.
3. **Neither:** the page's visible text (at most 40 000 characters) goes to Gemini, which returns events as JSON. Only when the text's hash changed since the last good read, so an unchanged page costs nothing.

Only events of the next 6 weeks are taken (a venue's whole season would flood the queue); later ones come in as they get nearer. Times without an offset are the city's wall clock. A day without a time is kept as `noTime` and never changes a start we have.

### The check on what the model says (`backed`)

For every event the model must return a **quote** from the page. Code drops the event unless the quote and the title stand on the page word for word, the quote holds the day and (when a time is claimed) the hour, and the month is in the quote or at least on the page. An invented event or a misread day fails this and never reaches the queue. What it cannot catch: a right day read under the wrong month heading; that is what review is for.

Gemini: Interactions API (`POST /v1beta/interactions`, `Api-Revision: 2026-05-20`), structured output, `thinking_level: minimal`, `store: false`. Model: `GEMINI_MODEL`, default `gemini-3.5-flash-lite`. The page text is untrusted: the prompt says so, and the answer is only ever used as facts that pass the check. On AI Studio's free tier Google may use requests to improve its products; we only send public page text, never anything about our users.

Env: `GEMINI_API_KEY` (required for pages without structured data; those sources fail with a clear error without it), `GEMINI_MODEL` (optional).

## Duplicates (`convex/lib/match.ts`, tested)

Three layers, so nothing is listed twice:

1. **The source's own handle** (`key`: iCal UID, the event's link, else title + day). Seen again = the same find, updated, never a second entry. An admin's "no" is remembered the same way: a rejected draft and a "nicht aufnehmen" keep their find.
2. **Across sources and hand-made entries**, in plain code:

| | Sure (`same`) | A question (`maybe`) |
|---|---|---|
| Events | same place, starts within 90 min, titles alike | same place and time but other title · same place, same night, titles alike, other hour · no place on one side, starts within 90 min, titles alike |
| Places | names alike, within 60 m | names alike within 300 m · the very same name anywhere in the city |

   Titles are alike when one contains the other or half their words are shared (case, accents and punctuation aside). `same` links the find to our entry without asking; `maybe` becomes "Doppelt?". An event is never matched against another one the same source lists (two showings in one evening are two events). Hidden events are never matched (that includes the losers of a merge).
3. **Every entry saved by hand:** `flagDuplicate` runs the same match right after `manage.createEvent` and `adminContent.createPlace`. A hit becomes "Doppelt?" at once, with a push to admins; the save itself always goes through. `npx convex run finds:sweep '{"cityId":"…"}'` runs it once over a city's existing places and upcoming events.

A pair an admin called "nicht dasselbe" is never asked again.

## What happens to a fact (`finds.takeFact`)

| Our entry | The source says | Result |
|---|---|---|
| none, no match | — | New event as a draft in review. It shows in *Funde → Neue Events* (`finds.newEvents`: only what sources found, with how it was read and what is missing) and in the general queue (*Admin → Prüfen → Events*) with "Gefunden bei …"; "Bearbeiten" opens the normal event form to fill in what is missing, saving or approving publishes it. |
| none, `maybe` | — | "Doppelt?" in Funde. "Ist dasselbe" links it; "Nicht dasselbe" creates the event as above. |
| linked, draft in review | something new | The draft follows the source. |
| linked, public | something new | "Änderung" in Funde: ours → the source's, field by field. "Übernehmen" applies it and runs `eventChanged`, so people who saved or voted for it get the usual notice. "So lassen" keeps ours until the source changes again. |
| linked, edited by an admin | the same as before | Nothing: an admin's edit wins until the source says something new (`settled`). |
| linked, public, upcoming | no longer lists it | "Verschwunden". "Absagen" cancels the event (with the notice); "Bleibt" never asks again unless it comes back and vanishes again. |

A page that listed events and now lists none counts as a failed read, not as "everything was cancelled".

Found events belong to the place's organizer when a venue runs the place (so the venue sees and manages them and does not enter them again), else to the house organizer. Approving one gives the venue no trust point and no "approved" notice: it was not their submission.

## Publishing without review

Off for every new source. *Quelle → "Ab jetzt automatisch veröffentlichen"* (`finds.setAuto`, audit log `admin.source.auto.on/off`) is the admin's own decision once a source has proven itself. From then on:

- a **complete** new event (a place, a time, categories from the source) goes live at once; an incomplete one still waits in review;
- small corrections (title, end, price, age, ticket link) are applied;
- **cancellations and starts that move by 30 minutes or more still ask**, because a wrong one sends real people a false notice;
- what already waits stays in the queue. Switching it off takes effect with the next read.

*Funde → "Automatisch veröffentlicht"* (`finds.autoLog`) lists the newest 100 entries that went live or were corrected that way, with the source, for the occasional look. Places are never listed unseen.

## Places

The OSM source asks "Neuer Ort" for every place it has and we don't (the first run is long: it is the city's whole nightlife). "Aufnehmen" creates a published place of the house organizer with name, pin, address and category; the rest is filled in on the place's own page. "Nicht aufnehmen" is remembered. A place OSM stops listing becomes "Verschwunden" ("Ausblenden" / "Bleibt").

## Merging (`convex/merge.ts`)

"Ist dasselbe" on two entries of ours merges them; the older one stays unless the admin picks the newer. What moves to the winner: rounds, Presse & Posts, finds, the newest 2000 saved lists and 1000 plans with their votes, and for places also events, active series, deals and followers. The winner takes fields only the loser had. The loser is **hidden, not deleted**, so older references still resolve and a wrong merge can be undone by hand. Two places run by two different venues are not merged ("two venues").

## Pictures

Owner decision 2026-11-29: a found event shows the picture its source shows for it, credited automatically.

- **Where it comes from:** the event's `image` in the page's structured data; else, for an event with its own link, that page's structured data or preview picture (`og:image`), fetched once when the event is created (`finder.picture`). The listing page's own preview picture is the site's logo and is never taken. iCal feeds and plain listing text have no picture.
- **Credit:** `imageCredit` on the event: who the page names (`creditText`, `creator`, `copyrightHolder`), else the source's name, with a link to the page. Clients show it as "Foto: …" like a stock photo's credit (`imageFor`).
- **Like every picture** it is copied into our storage (`mirror.ts`); clients never load it from the source.
- **Replacing it** (an upload or another link in the event form) drops the credit. "Bild zeigen" off hides it.
- Without a picture the event falls back as before: its place's picture, else a stock photo.
- Places from OpenStreetMap get no picture from there; they get a stock photo as every new place does.
- **Rights:** a credit is not a licence. A venue's event picture used to announce that venue's event is rarely objected to, but it is the venue's (or a photographer's) work: see [LEGAL.md](LEGAL.md). Take a picture down when asked ("Stimmt was nicht?" reaches the admins).

## What the model may fill in

Everything the page gives: time, end, price, age, venue, link, up to three categories (of quiz, music, party, culture, sport, games, activity, market), "outdoor". The prompt forbids guessing and says a missing field is right and an invented one is a serious error. Code then checks each extra on its own and drops it, keeping the event, when the page does not say it: a price or age whose number is nowhere on the page, "free" or "cancelled" without such a word, a category we don't have, "outdoor" without a word for it. Categories are the one thing the model judges rather than copies; when it gives none, the source's categories are used. Structured data gets its category from the schema.org event type (`MusicEvent` → music).

What an admin still has to fill in is listed on the event's card in Funde ("Fehlt noch: Ort, Uhrzeit, Kategorie, Preis").

## Warnings

A source's last read leaves a code in `error` (`http 403`, `unreachable`, `gemini 429`, `no key`, `no events`, `no places`, `overpass 504`) and, for pages the model read, `dropped`: how many events it reported that the page did not back. The Funde screen turns them into words: a "Probleme mit Quellen" block at the top, a warning icon on the source's row, and the reason at the top of the source's page. Also a warning: a read that worked but found nothing (usually the wrong link).

## What admins hear

A push to all admins (`tellAdmins`): routine finds at most once an hour; at once for a question about an event within 48 hours, a duplicate between two public entries, and a source that failed three reads in a row. The overview shows the open count ("Funde").

## Limits and shortcuts

- A listing page is read as it is; detail pages behind it are not followed.
- An event whose source gives it no handle and that moves to another day shows as "Verschwunden" plus a new event.
- Private-network protection of the fetch is the one in `fetchableUrl` (https, public-looking host, every redirect checked).
- OSM covers the city, not the towns around it.
- Not built: Instagram (parked), venue newsletters, tips from users.
