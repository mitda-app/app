# Categories

Owner, 2026-12-21: the 15 categories that did every job "don't work for everything" (Kultur held a puppet theatre, a museum and the Stadthalle; 19 of 70 events had none). Since 1.88.0 there are two levels. Mock-up: `docs/design/mockups/categories.html`.

- **27 categories** say what an entry *is*: the word on cards and pages, what the AI sorts into, what admins and venues pick.
- **8 groups** are how a person *asks*: the setup stickers, Konto's interests, the first row of filter and search chips. A group is never stored on an entry.

One source: `convex/lib/categories.ts` (`GROUPS`, `PLACE_CATEGORIES`, `EVENT_CATEGORIES`). Labels: `category` and `group` in `src/i18n` (de, en). Icons: `categoryIcons` and `groupIcons` in `src/components/media.tsx`. Colours: every category wears its group's family (`groupFamily` in `src/constants/theme.ts`). The types fail the build when a key lacks a label or an icon; the Android widget needs its drawable (`scripts/widget-icons.py`, a test names the missing one).

| Group | Categories (P = place, E = event) |
|---|---|
| Essen (`eat`) | restaurant P, snack (Imbiss) P, cafe P, food (Food-Event: brunch, buffet, tasting) E |
| Bars & Kneipen (`bars`) | bar P, pub (Kneipe) P, shisha P, beergarden P |
| Feiern (`night`) | club P, party E, festival E |
| Musik (`live`) | music (Konzert) E, venue (Halle & Bühne) P |
| Bühne (`stage`) | theater P E, comedy E, show E, talk (Lesung & Vortrag) E |
| Kino (`cinema`) | film P E |
| Kunst (`art`) | museum (Museum & Ausstellung) P E, culture (Kulturzentrum) P |
| Aktivitäten (`todo`) | play (Spiel & Spaß) P E, sport P E, park (Draußen) P E, quiz E, games (Spieleabend) E, workshop E, market (Markt & Messe) E |

## Rules

- **Asking by group.** A picked group means all its categories; the row under it narrows to some of them (`wantedCategories` in `src/screens/feed/filters.ts`). The servers only ever get categories (`feed` filters, `search.find` `categories`).
- **Interests** are asked in groups and saved as the categories of the picked groups (`useInterestPick`), so ranking and "weniger davon" work on categories as before. shortcut: a category added to a group later is not in a saved pick.
- **Age.** bar, pub, shisha, beergarden and club are the adult categories (never on the public start page). A source's event at a bar, pub or club is from 16, at a shisha lounge from 18 (`finds.nightAge`); as an evening stop a club and a shisha lounge are from 18 (`placeAgeMin`).
- **No children's events** (owner, 2026-12-21: "we will not publish them"): the page reader skips them. Indoor playgrounds stay, as `play`.
- **The AI names every found event's categories** (1.87.1, `CATEGORY_RULE` in `convex/lib/reader.ts`); the sources' own default is only for feeds no model reads.

## Moving the old data

Done on 2026-12-21, on the one backend there is: a one-off had the model sort every place, event and series anew (125 places and 44 events changed), widened people's interests to whole groups and cleared the sources' default categories. The one-off is deleted; no entry carries an old key.
