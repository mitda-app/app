# Ranking: what gets to whom

Product context: [../PRODUCT.md §3 P4](../PRODUCT.md) (complete *and* editorial). Owner decisions: 2026-11-26.
Goal: a 19-year-old and a 35-year-old open the same city and each sees what suits them first, and a place that is honestly not worth a visit is still in the app, just never recommended.

## Principle

**Ranking changes how prominent something is, never whether it exists.** Everything stays in the list, the map and search.

`score = quality × fit × context` (`convex/lib/rank.ts`, pure, shared by server and client, tests next to it).

| Part | Signal | Source | Effect |
|---|---|---|---|
| Quality | `tier`: `highlight` / `normal` / `listed` | Admin, per place (local knowledge). An event takes its place's tier unless an admin sets its own. | ×1.5 / ×1 / ×0.5. `listed` is never a pick. |
| Fit | Follows the place or the organizer | `follows` | ×1.6 for the place and its events, and for a followed organizer's events anywhere |
| Fit | Learned taste: category → 0..1 | What the person saves, plans, votes for and redeems (`convex/taste.ts`, weights as in [HYPE.md](HYPE.md); one save ≈ 0.17, six ≈ 1) | ×(1 + 0.7 × taste), up to ×1.7. From 0.3 on the category counts as "liked". |
| Fit | The viewer's chosen interests | `users.interests` (setup, account). "Everything" and guests = no preference. | Match ×1.5. The stronger of taste and interest counts; nothing matching while we know their taste ×0.8 |
| Fit | "Weniger davon": the categories the person turned down, the places and series they muted | `users.less`, chosen on a pick (account only, `convex/less.ts`) | Category ×0.5 (`LESS`), and it is never "liked" or the pick's reason; the item's other categories still count. A muted place or series keeps its score but is **never a pick**. Neither is ever the lead or "Mal was anderes". In Überrasch mich (1.45) a muted place or series is never a stop, and a turned-down category only when no evening can be built without it. |
| Fit | Age prior: `fitAgeMin` / `fitAgeMax` on events ("suits best") | The model proposes it for every found event ([FINDS.md](FINDS.md) "Details"); the admin's value wins. Events entered by hand: admin only. | Inside ×1.2; outside −10 % per year, floor ×0.4. **Ignored when an interest matches.** |
| Context | Deal, crew signal, weather badge, free + viewer under 20 | Already in the feed rows | ×1.2, ×1.5, rain ×0.6 / sun ×1.2 / cold ×0.9, ×1.2 |
| Context | Distance | Measured on the device (`useNear`); the position is never sent | Events: ≤ 1 km ×1.15, > 5 km ×0.9. Places (1.62, `nearness`): smooth, ×1.25 next door, ×1 at 2 km, ×0.6 from 6 km on |
| Fit | Learned traits (1.62): what the places they like are like, key → 0..1 | The same signals as the taste, counted per price level, in- or outdoors, tag and town (`traitsOf`, `taste.mine` → `traits`); an event counts for in- or outdoors only | ×(1 + 0.15 per fitting trait), up to ×1.45. Never a reason on its own. |
| Fit | "Others also liked" (1.62) | The hourly job (`convex/hype.ts`, `alsoLiked`) writes up to 5 neighbours per place (`places.also`): places that at least 5 of the same people did something with, closest crowd first. `taste.mine` → `also`: the neighbours of the places the viewer did something with. | ×1.3 for the place and its events; reason "Mögen Leute wie du", below an interest. Silent until enough people overlap. |
| Time | Already running (started over 30 min ago) | The clock | ×0.6 |
| Fit | "Wie war's?" the morning after ([VISITS.md](VISITS.md)) | `visits.rating` via `convex/taste.ts` | "War super" adds to the taste of the item's categories like a redemption (5) and lifts *Seen* for that series or place (`taste.mine` → `again`): it should come up again. "Nicht meins" takes 5 away, never below 0. |
| Fatigue | Seen: opened on this device in an earlier session, or saved / planned on the account. A repeating event counts as one thing (its series). | `mitda.opened` on the device, `taste.mine` | ×0.5. Not for a Place the viewer follows (1.62). |
| Quality | Hype: `proof` is `angesagt` / `beliebt` ([HYPE.md](HYPE.md)) | Hourly job | ×1.3 / ×1.15. Below an interest match on purpose. |

Outside the legal age ([AGE.md](AGE.md)) the score is 0; the card is greyed as before.

**Context is capped at ×2 in total**, so a deal plus the crew plus sun can't outweigh fit.

**A pick needs merit.** Score ≥ 1.2 is not enough: quality × fit must be above 1, or the crew has it on their radar. A deal or good weather alone is not a recommendation (the deals have their own rail).

**The ladder:** what the person does (follows, learned taste) > what they chose > the age prior. A 19-year-old who picked "Kultur" or keeps saving exhibitions gets the Mikwe exhibition on top; one who didn't finds it in the timeline only. Behaviour correcting the age prior *per age group* is not built yet.

`fitAge*` is soft and separate from `ageMin` / `ageMax`, which are legal limits shown as badges.

## Where it runs

The feed queries stay viewer-independent (one cached result for everyone): they return `tier` and `fitAge*`, and the **client** scores with the viewer's age (which may live only on the device) and interests. Only the places query uses the tier on the server, because it pages (`feed.placePage`: the first `limit` rows and the total); it puts the places that are open (or open later today) at the query's `now` first, so the first page is the open ones. "Alle Places" asks for 30 more as the list nears its end (`useFeed().morePlaces`), and the client sorts each page of 30 by distance on its own, so a later page never reorders the rows above it.

## Learning (1.63)

Owner, 2026-12-17: the weights were guesses and the model only counted what people did. Since 1.63 it sees what it showed and what came of it. `rank()` is now a product of named factors (`FACTORS`), each raised to an exponent that is 1 until a fit says otherwise.

| What | How | Where |
|---|---|---|
| **Outcome rows** | Every card of the lead, "Für dich" and the places rail is posted once per session when its row comes near the screen: its factors, its position, main category, part of the day, and for a Place its id, under a key the app makes up. Opening the card's page posts the key again. No user, no device; not sent while "Nutzung mitzählen" is off; 60 calls per IP in 10 minutes; gone after 90 days. | `src/utils/learn.ts`, `POST /learn`, `convex/learn.ts`, table `outcomes` |
| **Ignored, on the device** | How many sessions something was among the first three cards of a rail without being opened (`mitda.shown`, 300 entries, sent only into the person's own data export). From the second session on ×0.9 each, floor ×0.5 (`tired`). Opening it clears the count. Read once per start, so the feed does not reshuffle. | `src/utils/learn.ts`, `Viewer.ignored` |
| **Forgetting** | What they planned, voted for, redeemed or rated counts half after 120 days (`TASTE_HALF_LIFE`). A save or a follow has no date and holds while it stands. | `convex/lib/taste.ts`, `taste.mine` |
| **The hour** | From the rows: how much better a Place of a main category is opened in a part of the day (morning 5–11, day, evening 17–22, night) than on average, 0.7–1.3, from 50 cards per cell. Places only. | `fitHours`, `Viewer.hours` |
| **Similar Places** | Each Place's name, categories, tags and description become a vector (`gemini-embedding-2`, 256 numbers, table `placeVectors`); per Place the up to 5 nearest of its region above `LIKE_MIN` are written to `places.like`. The neighbours of the Places the viewer did something with get ×1.25 and the reason "Ähnlich wie {Place}". Works from the first save. Needs `GEMINI_API_KEY`. | `convex/embed.ts`, `nearest`, `taste.mine` → `like` |
| **Fitted weights** | Daily, logistic regression on the newest 8000 rows: first how well the score as a whole predicts an open, then an exponent per factor held near 1 (0.5–2). The position is fitted and thrown away. Not before 2000 rows with 100 opens, and not at all while the score does not predict opens. | `fitWeights`, `learn.fit`, table `learned`, `learn.current` |
| **Exploration** | Places shown fewer than 10 times in the window are `rare` and get ×1.15 (`novel`), so there is something to learn about them. | `rareOf`, `Viewer.rare` |

**Every signal can be seen and turned down (owner, 2026-12-17, 1.64).** "Warum sehe ich das?" now says, under its one sentence, what else spoke for the item and against it ("Dafür spricht auch: in deiner Nähe, hat einen Deal." / "Dagegen: kennst du schon."; `whyOf`, from the factors of that very score; the editorial tier is never named as a minus). The new signals are reasons of their own with their own sentence: "Mögen Leute wie du", "Ähnlich wie {Place}", "Passt zu deinen Places" (learned traits, from ×1.3), "Noch wenig gezeigt" (exploration). The sheet opens from a Place on the Places rail and from a Place row too (long-press menu on iOS and Android; a Place without a reason gets a sentence on the order). And it offers to switch that kind of suggestion off: `users.less.kinds` (`LESS_KINDS`: `also`, `like`, `trait`, `novel`; `less.add({ kind })`), after which the factor is 1 and never the reason. Konto → Interessen lists it as a chip to take back. The data export names all of it ([LEGAL.md](LEGAL.md) "Data access").

By hand: `npx convex run learn:fit` (says what it learned), `learn:reset` (back to the guesses until the next fit), `embed:sweep` (`{"force": true}` after changing `LIKE_MIN`), `embed:report` (each Place's three nearest with how near: look at it before trusting `LIKE_MIN`, which is a first value).

Limits: a card counts as shown when its row is mounted, which is near the screen, not in view. Only opens are an outcome, not saves or visits. The rows are anonymous and the route is public: someone could post made-up rows, which the rate limit, the floors and the 0.5–2 clamp bound. The widgets and the Pläne starter picks rank without the learned values.

## Places (1.62)

Owner, 2026-12-17. Until 1.61 a Place's personal score only chose the label on its card; the order was the same for everyone (the server's, then nearest first).

- **The order** of every Places list and rail on Entdecken: open first (as the server ranks them), then the viewer's score, which holds taste, interests, traits, follows, "others also liked", "Weniger davon", seen, the deal, the weather and the way there. Distance is one factor of it, no longer the sort: a Place they would love 1.5 km away beats a so-so one next door, but not one across town. A muted Place counts half in this order. Still page by page of 30, so a later page never reorders the rows above it.
- **In "Für dich":** up to two Places next to the events, only for a reason of the viewer's own (their thing, followed, "others also liked"), never for the editorial tier alone: a Place is there every day and would be on the rail every night. On "Heute" only one that is open or opens later, and not one that closes within the hour or, from 14:00 on, by 18:00: closed before the evening is no tip for tonight (`openRank`, 1.94.0; the test audience found it). One per place holds across both (an event at a bar and the bar are one). The lead stays an event. A Place on the rail is not on the Places rail again; its long-press menu has "Warum sehe ich das?" like an event's.
- **Not built:** the server's first page of 30 is still the same for everyone, so a Place that only this viewer would love and that ranks below 30 for all comes up only in "Alle Places". A "Similar places" rail on a Place page from `places.also`.

## Test audience

Owner, 2026-12-21, mock-up `docs/design/mockups/ai-admin.html` §5. Mehr → "Testpublikum" (`/manage/admin/audience`, `src/screens/manage/admin/audience.tsx`): tonight's first five for six made-up people, and one sentence on what feels wrong, with the rows it means marked. Admins only; it changes nothing guests see.

- **The people** (`PEOPLE` in `convex/lib/audience.ts`) are fixed, so two weeks can be compared: Lena 19, Jonas 17 in Mittweida, Aylin 26, Tim 21 (told us nothing), Deniz 27 (starts at 22:00), Greta 45. Each is a `Viewer`: age, interests, traits, a position and a clock. Lena, Jonas, Aylin and Tim are the ones of [SIMULATED_USERS.md](SIMULATED_USERS.md).
- **The first five** is the feed itself: `frontOf` (`lib/rank.ts`: the lead and "Für dich") is the very function Entdecken renders, over the answers of `feed.list` and `feed.placePage`; after it the evening's other events and the open Places. Worked out in the page, so it is instant and costs nothing.
- **The sentences** are one ask for all six (`audience.look`, 12 an hour), on "Neu fragen". Code drops a sentence that names rows it was not given or numbers no row has. The last run is kept (`audienceRuns`), and a sentence shows only over the very rows it is about.
- **Vorher / Nachher:** one signal counts more or less (its exponent at 2 or 0.5, the most and the least the daily fit may give it), or what the fit learned against the first guesses, once there is a fit. "Vorher" is what guests get today. Whether a list got better is the model's word; that it stayed the same is code's.
- **What it cannot do:** put a weight into effect (`learned` is replaced by the daily fit; the first guesses are in `rank.ts`), or hold what no `Viewer` holds: a car, the last train, a child, a budget in euros. Distance hardly moves events: their factor has three steps (1 km, 5 km), only a Place's is smooth.

## What the user sees (Entdecken)

The front page (owner, 2026-11-26, replaces the "Nach Zeit / Für dich" switch and the compact rows):

- **The lead:** this week's Drop when there is one, otherwise the best-scoring pick as one big poster card.
- **"Für dich" rail:** up to 5 **picks** (score ≥ 1.2, not `listed`), each with its reason ("Folge ich" for a followed place or organizer, "Dein Ding" with the category as a tag, "Gerade angesagt", "Tipp der Redaktion", or the crew line). `pickRail` keeps it varied: one per place, two per main category. From three picks on, people whose taste we know get one card from outside it, "Mal was anderes": the best thing they would not have been shown, never a `listed` or seen one. Named **Empfohlen** when we know neither age nor interests, since then it is editorial, not personal. The age question is the rail's last card.
- **"Warum sehe ich das?" and "Weniger davon"** (owner, 2026-11-27; picks only: the lead and the "Für dich" cards, never the Drop or a timeline row): on iOS and Android the card's long-press menu has the entry (owner, 2026-11-28: the reason line is no longer a button there). The web has no long-press menu, so there the pick's reason line is the button, marked with the info glyph (1.45; a pick without a reason says "Warum sehe ich das?" in that line), the way the web already carries a card's + on the card. Every event and place page has "Weniger davon" in its ··· menu (the sheet then skips the why sentence). It opens our sheet (`/why`, `src/screens/feed/why-sheet.tsx`): one sentence on why the pick is there, then the choices, which name what "davon" means: "Weniger {Kategorie}" (the item's two main categories), "Nichts mehr von {Ort}", "Diese Reihe nicht mehr" (a date of a series). A choice is saved on the account (`less.add`; a guest gets the sign-up sheet, trigger `less`), the sheet closes, the card fades out and the next pick slides into its place (the lead cross-fades), and the toast offers "Rückgängig". Turning down a category that was a chosen interest takes it out of the interests (the undo puts it back); picking it as an interest again takes it off the list. **Nothing leaves the timeline, the map or search.** To take it back later: Konto → Interessen lists what is turned down as picked chips (`LessList`). Lists are capped (20 categories, 50 places, 50 series; the oldest goes).
- **The order** (1.45, mock-up `docs/design/mockups/v145-entdecken.html`): day strip → context row → lead → "Für dich" → "Mit Gruppen-Deal" → "Kostenlos heute" → Überrasch mich → the links → the day by time → "Bald" → the places (`feedRows`, `src/screens/feed/rows.ts`, tested). A rail that does not come about is not there (no empty state). Left open in front, the page moves its clock every 10 minutes, once the list lies still (`useMovingClock`). **Nothing twice** across the lead and the rails: each rail leaves out what the lead or a rail before it shows, and a Place on the deal rail is not on the places' rail again. **At most three rails above the day:** with "Für dich" and the deals both there, "Kostenlos heute" goes when one of the two has fewer than three cards or the links rail follows (`frontRails`, `src/utils/rails.ts`, tested). When one card of a rail has a label line ("Neu", "Dein Ding"), every card of it keeps that line free, so the titles stand at one height.
- **"Mit Gruppen-Deal" rail:** the day's events with a deal and the Places that have a deal that day without an event carrying it (a bar's weak-night deal, the business's core case), taking turns, a Place first; from 2 on. A Place's deal is the picked day's (`dealIn`, `convex/lib/feed.ts`): the one valid now, else the first that begins before the day's window ends, so a bar at 14:00 with a deal from 20:00 is on tonight's rail and its hem says "Heute ab 20 Uhr". Not with the "Mit Deal" filter (the list is the rail then) and no Places with "Places" picked (they are the rows).
- **"Kostenlos heute" rail:** only on "Heute", only events entered as free (an unknown price is not free, a Place is never "kostenlos"), from 3 on, and not while the "Kostenlos" price filter is on.
- **The timeline:** every event of the day by start time, as uniform rows. The score decides what gets a poster above, never how big a row is.
- **"Von der Redaktion"** (1.48, [GUIDES.md](GUIDES.md)): the house's curated lists, under the day list and above "Bald" (on a day without events after it). One list is a row. Not ranked, not filtered. A pick whose reason is "Tipp der Redaktion" shows the entry's tip line itself when it has one.
- **"Bald" rail** (`feed.soon`), under the day list: from the end of the day strip to six weeks ahead, soonest first, what is of the editorial tier (`highlight`, the event's or its place's), ticketed (`ticketUrl`), or of a place or organizer the viewer follows; one per place, 12 at most, from 2 on. The card says the date ("Sa., 19.12. · 20:00 · Stadthalle"). An exhibition that is on enters only in its last 14 days, as "Nur noch bis 20.12.", sorted by that day. It takes the feed's filters, and is not there with "Mit Deal" or "Places". The client sends `follows` only when the viewer follows something, so everyone else shares one cached answer. Cost: two bounded reads (the first 400 published events after the strip, the long runs ending within 14 days), places read once each, rows built only for the 12 shown; past 400 events in six weeks the far end of the rail is lost. It is not ranked for the viewer ("Weniger davon" does not reach it yet).
- **A day without events:** the note ("Diese Places gehen trotzdem.") is followed by "Bald", which rises to just under it, then places: the deal rail, then up to 10 place rows (open first, none that is on the rail) and "Alle Places" (the "Places" filter); then tomorrow's rail, the age question, Überrasch mich and the links. Under the note one button says when the next thing is ("Als Nächstes: Freitag, 3 Sachen", `feed.nextDay`), unless tomorrow's rail does. From 21:00 to 06:00 the rows are only Places that are open, open before the morning or never told us their hours; parks come last everywhere (`openRank`, 4). With none open the note says "Jetzt hat fast alles zu." and tomorrow's rail comes first.
- **The age question waits for the welcome card:** it shows once that card is gone, never both at once.
- **The filter** (1.45, a modal page: [COMPONENTS.md](../design/COMPONENTS.md) "Entdecken's filter"; state in `src/screens/feed/filters.ts`). `feed.list`, `feed.soon` and `feed.placePage` take the new picks as optional args next to the ones shipped builds send (the single `category` and `free` keep working): `categories` (any of them), `priceMax` in euro cents ("bis 10 €": free, or from at most that; an event without a price is left out, and of the Places only one tagged `free` stays, since a Place has a level, no price), `priceLevel` (Places only, exact: "€€"), `outdoor` (nothing that is indoors only; the mirror of `indoor`), `student` (owner decision: the Place tag `student`; an event counts by its place). "Kostenlos" is the first step of "Preis" and still travels as `free`. The day bar's filter disc counts every pick (`filterLabels`).

Venues never see a tier, and nothing in the app marks an entry as demoted.

## Several days

Owner, 2026-11-27: a festival is one event from Friday to Sunday and is in Entdecken on each of its days (`convex/lib/span.ts`, pure, tested).

- **Started and not over** (1.45): an event that began before the list's start and has not ended stays in it, with its own start time, marked "Läuft gerade" (`running` in `span.ts`; without an end it lasts `EVENT_MS`, 2 hours, exactly as "Läuft gerade" counts it). Only in a list that starts in the night the event began in (`stillOn`): Saturday's list, which starts at 06:00, does not take Friday's party that runs until 07:00. Before, a club night left "Heute", the map and Überrasch mich the minute it began. The list is sorted by the time the card says, so what is running comes first.
- **Which (several days):** an event with an end more than 24 hours after its start. A club night into the morning is not one.
- **Where:** every list of what's on reads through `eventsIn` (`convex/feed.ts`): the events starting in the window, plus those that started before it and are not over (from the night the list starts in, by start; runs of more than a day come from the by-end indexes, below). Entdecken and the map (`feed.list`), search, and a place's "Demnächst hier".
- **What the card says** (`cardTime`): in a later day's list its `startsAt` is that day's first act from the programme ([DATA_MODEL.md](DATA_MODEL.md#programme)), and the deal and weather badge are checked for that time. Without an act that day, or while it is on right now, it is simply on: `runsUntil` is set, the card says "bis 23:00" / "bis So" instead of a time (`formatRun`), and `startsAt` is the start of the list, so it sorts first and never counts as "already running".
- **Long runs** (1.45; mock-up `docs/design/mockups/v145-entdecken.html`, the Friday phones): an event that runs longer than 7 days (an exhibition, a Christmas market) is a normal row of each day it is open (`longRunTime`). Its time is that day's opening, `endsAt` on the row that day's closing, and `longUntil` its last day: the caption reads "läuft noch bis 11.1." before the price. Open that day = its place's opening hours when every weekday is answered, else its own clock (from "27.11. 10:00" to "23.12. 21:00" = daily 10–21; a closing at or after midnight belongs to the day it opened on), and only a run that starts and ends at the same time of day is simply on ("bis 11.1." in the time tile). Closed that day, or closed already today: not in the list. Its opening (the start itself) is an event like any other. It is never the lead, a pick or a rail card on those days; `endingSoon` (`span.ts`, the last 14 days) is what the "Bald" rail uses for "Nur noch bis 20.12.". Search and the map keep finding them. Überrasch mich asks `eventsIn` without them (`long: false`): it cannot tell whether one is open at night.
- **Who gets long runs:** `feed.list` returns them only with `long: true`, which Entdecken and the map send (`useFeed`). Without it a long run is what it was before 1.45 (a festival for its first week, then gone), so the widgets, the Pläne starter picks, the site and older builds never rank an exhibition as tonight's event.
- **How they are found:** `events.longUntil` is the end of a long run and unset on every other event; the index `by_city_status_long` reads only the long runs that are not over. Every writer of an event's start or end calls `markLongRun` (`convex/lib/longRun.ts`) after its write: `manage.createEvent` / `updateEvent`, `facts.ts`, the finder (`finds.ts`, five writes), `series.ts`, `merge.ts`. A new writer must too. The same call keeps `events.runUntil`: the end of a run of one to seven days (a festival), null on every other event, read through `by_city_status_run`. Unset means not marked yet: `eventsIn` then finds the event by its start within the last 7 days, so none is missing before the backfill, or when a writer forgets the call on a new event. After the deploy that adds the field run `npx convex run feed:backfillRuns` once: from then on a list no longer reads the week's finished events (it pages by itself; running it again changes nothing).
- **For a rail** (the "Bald" rail of the next wave): ask `feed.list` with `long: true` and keep the rows that pass `inRail(row, now)` (`src/screens/feed/rows.ts`): every event, and a long run only in its last 14 days. `PickCard` then words it "Nur noch bis 20.12. · smac". A range of several days (`week`) holds a long run once, at its first opening.
- **Not covered:** the Drop sees an event by its start only; a place's "Demnächst hier" (`convex/places.ts`) still looks back 7 days.

## Admin

- Place form (Inhalte → Orte): **Einordnung** Highlight / Normal / Nur gelistet (`admin.updatePlace`).
- Event form, admins only: own tier or "Wie der Place", and "Passt am besten für" age from–to (`admin.rankEvent`, audited). Saved separately, so a venue's edit never changes it.

Money never buys a tier: deals count in *context*, the tier is editorial.

## Search

The search tab ranks by fit, not by taste (`convex/search.ts`, pure part in `convex/lib/search.ts` with tests).

- **What a word is looked for in:** the title; then the other names on the entry (place, organizer, the programme's acts and stages, the title and perks of a deal valid then; for a place: of its deals whose dates hold now); then the running text (address, description and its translation). Every word has to be found; each counts where it is found best.
- **Order:** ranked first, cut to 30 after. The title beats the other names, which beat the running text; among equals the sooner event (places: the alphabet). Events are then handed over by date, because the tab lists them by day (shipped builds group them in the order they arrive).
- **Spelling:** case, accents, ß/ss and ä/ae, ö/oe, ü/ue make no difference (a text is read in both spellings, so a word part like "esbar" still finds "Bluesbar"). One typo per word (a letter missing, extra, wrong, or two swapped; words of 4 letters and more, against the title and the names) counts only when nothing fits as typed, so a typo never stands between real hits. The same pass takes a mistyped category label ("cafee", "biergartn"): the app compares the words with the labels in its own language and in German and sends the categories as `labelTypos`; descriptions are never searched for typos.
- **Where:** the region, and the town or distance step Entdecken is narrowed to (`town`, `towns`); the tab itself has no place control, its empty state names the place.
- **Before typing:** "Zuletzt gesucht" (five at most, on the device only, kept once a result was opened, emptied on sign-out) and "Probier mal": a fixed set of words of which `search.ideas` returns those that find something upcoming. The set lives on the server (`IDEAS`); the query answers only a clock on the full hour and that exact set, and nothing else before it reads, so a region shares one cached answer per hour. A word marked `drinks` is never shown to a known under-18.
- **Limit:** each search scans the region in memory (up to 1000 upcoming events, places, organizers, and the active deals of the region's places). Past that it needs a search index. Deals carry no region: past 1000 active deals overall they are read place by place, until deals get a `cityId`.

### Searches without a result (2026-12-24)

A text searched in the whole region (no category, no town) that finds nothing is counted once it has rested for two seconds: `search.missed` keeps the words and how often per week (`searchMisses`), no person, no device, no time of day. `missOf` drops fragments, numbers, links and addresses. Each text counts once per app session, never while "Nutzung mitzählen" is off, and goes after 13 weeks. Admins read them under Mehr → Nicht gefunden.

**Off** until the flag `searchMisses` is on, and that waits for the privacy text ([LEGAL.md](LEGAL.md#open-before-launch)).

## Not built yet

| Step | What |
|---|---|
| 3 | LLM pass on publish for events entered by hand (found events have it: [FINDS.md](FINDS.md) "Details"), and "long-running"; admin override wins |
| 5 | Behaviour per age group correcting the prior ("Weniger davon" is built, see above) |
| 6 | Outcomes beyond the open (saved, planned, "War super") in the fit; "alone or with the crew" as context |

## Measuring it

Anonymous counts per reason kind (shown once per session, every open): [CONVERSION.md](CONVERSION.md) "Pick counts", read with `npx convex run funnel:picks`. Compare kinds with each other; it is not a click-through rate.

The weights are first values: tune them in `rank.ts` once there is usage data.
