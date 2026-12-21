# Kino: what the cinemas show

> Owner, 2026-12-20: show what the cinemas show, automatically. He took option B: ordinary films are a programme of their own, never one feed card per showing (about 35 a day at one cinema), and special screenings come in as events. He then asked for the screens to be built on how people decide. The approved mock-up is `docs/design/mockups/kino-2.html`; round 1 (`kino.html`) is superseded. Rounds 3 and 4 (`kino-3.html`, `kino-4.html`, 2026-12-20, approved: "Great. Go on with implementing.") calm the screens down: Entdecken's filters, posters instead of rows, no time chips, the time chosen once in the evening sheet's steps.
> Status: v1 built 2026-12-20 (1.76.0), the film page in 1.77.0. Backend deployed 2026-12-20 and reading CineStar Chemnitz. Seen on web only.

## Data: CineStar's feed

CineStar's website runs on a JSON feed that needs no key. It is not a published interface, so a change of shape is a failed read the admins hear about ("cinema feed changed"), never an empty programme.

| Address | What we take |
|---|---|
| `/api/cinema/` | Every cinema: `id`, `cinemaNumber` (for the ticket link), `slug`, `discountDay` (Kinotag; read as 1 = Monday, not yet confirmed) |
| `/api/cinema/<id>/show/` | The films with their showings: title, genres, poster, `screeningWeek` (1 = new, 0 = not started), the showings' times, FSK and marks (`OV`, `OMU`, `3D`, `SoVo`, `ET_…`) |
| `/api/movie/<movie>/` | Once per film: runtime (`duration`), cast, director, year, country, and the film's text (`teaser`, the distributor's press text, else the one-line `claim`; its closing "Quelle: …" becomes the credit, `aboutOf`) |

**Film or special screening** (`isSpecial` in `convex/lib/cinema.ts`): a film with no `screeningWeek` or a showing marked `SoVo` (Sondervorstellung) or `ET_…` (event type) is a special screening: Live aus der MET, Best of Cinema, Seniorenkino, Sneak, previews. Seen 2026-12-20 on Chemnitz Am Roten Turm: the split is clean. A special on several dates (one fact per showing) is one event per date, linked: one inbox card, once in a list, "Weitere Termine" on its page ([FINDS.md](FINDS.md#several-dates-convexlibdatests-tested)).

## How it is read

An admin adds a normal web source (*Admin → Funde → Quellen*) whose address is the cinema's feed or one of its pages on cinestar.de, and picks its place. `finder.read` sees the address (`cinestarOf`) and hands the read to `convex/cinema.ts` `readCinema` instead of reading a page. Hourly, like every web source.

- **Special screenings** become facts and go through `finder.ingest`: review, "Doppelt?", "Verschwunden", publishing without review, all as in [FINDS.md](FINDS.md). Category `film`, the poster as the picture with "CineStar" as its credit, FSK 16 and 18 as the minimum age.
- **Films** go to `films` (one per film, by `cinestar:<movie>`) and **showings** to `showings` (by `cinestar:<showtime>`), the next 14 days. A showing no longer listed is deleted. The runtime, the cast and our copy of the poster are read once per new film, at most 30 films per read.
- **Cleanup** (`cinema.cleanup`, daily 03:35 UTC): showings older than a day, and films no read listed for three days with no showing left, together with their poster copy.

Read errors, with their admin texts in `convex/lib/sourceProblem.ts` and the Quellen screen: `no cinema` (CineStar no longer lists it), `cinema feed changed`, `no place` (the source needs a place).

## A showing in a plan

A showing becomes an event only when someone wants to plan it: `cinema.asEvents` makes one event per showing (once; the showing keeps its `eventId`) with the status **`showing`**. Every listing reads `published` events through its index, so a showing never shows in the feed, the search, the map or a place's events. Plans, votes, the event page and "Wie war's?" treat it as live (`isOn` in `convex/lib/items.ts`), so the vote between two times of one film is an ordinary plan of two events, and builds from before Kino handle it as the event they already know. When a cinema moves a showing, its event moves with it; nobody is told (shortcut, see below).

## Screens (`src/screens/kino/`)

- **Entdecken**: the "Im Kino" rail on "Heute" and "Morgen", three posters ranked by the next start, "in 45 Min" on the very next start only. Shown only on a day with films; once tonight's last showing has started, "Heute" shows tomorrow's as "Morgen im Kino" (the cinema's page likewise says "Läuft morgen"), also on a night without events.
- **Kino** (`/kino`, `?place=` for one cinema): Entdecken's bar (the filter button, on the selected disc while a filter is on, and the days; `BarButton`, `BarDays` from `screens/feed/day-bar.tsx`), with a filter on the line that says which and Zurücksetzen, then the day's films as a shelf of posters (`FilmShelf`): three across, two at large text, the title on up to two lines, one time under it that never gets cut (`timeLine`: "in 45 Min." within the hour today, "ab 19:00" for several, the time itself for one, "· OV" when every showing left is in the original). A tile opens the film's page. Times that are over are not shown. Films above the viewer's age are left out. No Kinotag line (owner, 2026-12-20).
- **Filters** (`/kino-filter`, Entdecken's filter page `FilterFrame`): "Stimmung" (several: "Was Großes", "Zum Lachen", "Mit Kindern"; from genres, FSK and screen marks, `moodsOf`), "Uhrzeit" (one: before 18, 18 to 20, from 20 Uhr by the region's clock), "Länge" ("Unter 2 Stunden"), "Fassung" ("Original (OV)"). One store for page and filter page (`filters.ts`), applied on the device (`filter-core.ts`, tested): a film keeps only the showings that fit. The pinned button counts the films left.
- **Film page** (`/f/<id>`, `cinema.film`, public and shareable): poster, the runtime under the title (the one fact that plans the evening), "Wann" as a timetable (each day with its times as text, one line per cinema when there are several; nothing to press), "Über den Film": cast, director, age, year and country as labelled rows (owner, 2026-12-20: not in the line under the title; read once per film from the feed), "Worum geht's?" (owner, 2026-12-21: the distributor's text as CineStar shows it, cut at five lines with "Mehr" by `AboutText`, its source as "Text: …" in the small print at the foot of the page, as on a place page; German only, not translated), "Mehr bei CineStar". The bar is split (owner, 2026-12-20): Tickets (the next showing) as the smaller tonal button, "Wer ist mitda?" filling the rest, which opens the evening sheet; Teilen is then the bar's icon, as a lone quick action is no row. A film stays a month after its last showing: then, and for an unknown address, the page says it is no longer on and shows other films and "Überrasch mich".
- **Evening sheet** (`/kino-evening?film=&now=`, the steps of making a plan or an invitation: `Track` with "Film · Leute fragen · Steht", a back button from step 2 on, one filled action per step): 1. "Wann?": the poster beside the title, the days the film runs (`DayStrip`), that day's times as rows to tick with their estimated end (start + 20 minutes of ads + runtime, `ADS_MIN`); the first two are ticked, at most five, several make a vote. 2. "Euer Abend": the walk there (with a known position), the film and its end, where to go after (`cinema.after`: open places around the cinema from the walk matrix, one with a group deal first), "Wer ist mitda?" and Tickets (the first ticked showing in CineStar's shop) as the quiet action under it. 3. The plan's own sharing.
- **Lists stay calm** (owner, 2026-12-20): no time chips anywhere; a time is read in lists and on the film page, and chosen once, in the sheet.
- **A cinema's place page**: the Kinotag, the first three films as one shelf row, all films, and "Danach, ums Eck".

## Limits and shortcuts

- CineStar only. Other cinemas (Metropol, Clubkino Siegmar, Weltecho) stay ordinary web sources: their films come in as events.
- "Ende ca." assumes 20 minutes of ads for every film.
- A moved showing moves its event without a notice to the plan's people (`cinema.store`).
- Not built from the mock-up: friends' faces on films ("Lena und Max wollen rein"), the last train home in the evening sheet, the "Läuft noch" block in Pläne, the vote page's own title for a vote on times.
