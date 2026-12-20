# Kino: what the cinemas show

> Owner, 2026-12-20: show what the cinemas show, automatically. He took option B: ordinary films are a programme of their own, never one feed card per showing (about 35 a day at one cinema), and special screenings come in as events. He then asked for the screens to be built on how people decide. The approved mock-up is `docs/design/mockups/kino-2.html`; round 1 (`kino.html`) is superseded.
> Status: v1 built 2026-12-20 (1.76.0). Not yet deployed or run against the live backend. Seen on web only, with fixture data.

## Data: CineStar's feed

CineStar's website runs on a JSON feed that needs no key. It is not a published interface, so a change of shape is a failed read the admins hear about ("cinema feed changed"), never an empty programme.

| Address | What we take |
|---|---|
| `/api/cinema/` | Every cinema: `id`, `cinemaNumber` (for the ticket link), `slug`, `discountDay` (Kinotag; read as 1 = Monday, not yet confirmed) |
| `/api/cinema/<id>/show/` | The films with their showings: title, genres, poster, `screeningWeek` (1 = new, 0 = not started), the showings' times, FSK and marks (`OV`, `OMU`, `3D`, `SoVo`, `ET_…`) |
| `/api/movie/<movie>/` | Once per film: runtime (`duration`) and the first name of the cast |

**Film or special screening** (`isSpecial` in `convex/lib/cinema.ts`): a film with no `screeningWeek` or a showing marked `SoVo` (Sondervorstellung) or `ET_…` (event type) is a special screening: Live aus der MET, Best of Cinema, Seniorenkino, Sneak, previews. Seen 2026-12-20 on Chemnitz Am Roten Turm: the split is clean.

## How it is read

An admin adds a normal web source (*Admin → Funde → Quellen*) whose address is the cinema's feed or one of its pages on cinestar.de, and picks its place. `finder.read` sees the address (`cinestarOf`) and hands the read to `convex/cinema.ts` `readCinema` instead of reading a page. Hourly, like every web source.

- **Special screenings** become facts and go through `finder.ingest`: review, "Doppelt?", "Verschwunden", publishing without review, all as in [FINDS.md](FINDS.md). Category `film`, the poster as the picture with "CineStar" as its credit, FSK 16 and 18 as the minimum age.
- **Films** go to `films` (one per film, by `cinestar:<movie>`) and **showings** to `showings` (by `cinestar:<showtime>`), the next 14 days. A showing no longer listed is deleted. The runtime, the cast and our copy of the poster are read once per new film, at most 30 films per read.
- **Cleanup** (`cinema.cleanup`, daily 03:35 UTC): showings older than a day, and films no read listed for three days with no showing left, together with their poster copy.

Read errors, with their admin texts in `convex/lib/sourceProblem.ts` and the Quellen screen: `no cinema` (CineStar no longer lists it), `cinema feed changed`, `no place` (the source needs a place).

## A showing in a plan

A showing becomes an event only when someone wants to plan it: `cinema.asEvents` makes one event per showing (once; the showing keeps its `eventId`) with the status **`showing`**. Every listing reads `published` events through its index, so a showing never shows in the feed, the search, the map or a place's events. Plans, votes, the event page and "Wie war's?" treat it as live (`isOn` in `convex/lib/items.ts`), so the vote between two times of one film is an ordinary plan of two events, and builds from before Kino handle it as the event they already know. When a cinema moves a showing, its event moves with it; nobody is told (shortcut, see below).

## Screens (`src/screens/kino/`)

- **Entdecken**: the "Im Kino" rail on "Heute" and "Morgen", three posters ranked by the next start, "in 45 Min" on the very next start only. Shown only on a day with films.
- **Kino** (`/kino`, `?place=` for one cinema): day chips, mood chips ("Was Großes", "Zum Lachen", "Mit Kindern", "Original"; from genres, FSK and screen marks, `moodsOf`), one row per film with its runtime, age and one cast name, and its times as chips. Times that are over are not shown. "Heute Kinotag" only on that day. Films above the viewer's age are left out.
- **Evening sheet** (`/kino-evening`): "Dein Abend mit …": the walk there (with a known position), the film and its estimated end (start + 20 minutes of ads + runtime, `ADS_MIN`), where to go after (`cinema.after`: open places around the cinema from the walk matrix, one with a group deal first), the times up for the vote, "Wer ist mitda?" and "Tickets" (the showing in CineStar's shop).
- **A cinema's place page**: the Kinotag, the first two films, all films, and "Danach, ums Eck".

## Limits and shortcuts

- CineStar only. Other cinemas (Metropol, Clubkino Siegmar, Weltecho) stay ordinary web sources: their films come in as events.
- "Ende ca." assumes 20 minutes of ads for every film.
- A moved showing moves its event without a notice to the plan's people (`cinema.store`).
- Not built from the mock-up: friends' faces on films ("Lena und Max wollen rein"), the last train home in the evening sheet, the "Läuft noch" block in Pläne, the vote page's own title for a vote on times.
