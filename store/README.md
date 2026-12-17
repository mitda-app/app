# Store pictures

How the pipeline runs: [docs/tech/DEVICE_TESTING.md](../docs/tech/DEVICE_TESTING.md) "Store screenshots". This file holds what the captures show.

## The house Place: Fernlicht

The deal, vote and way-home slides need content that is always there. It comes from one Place of our own (owner, 2026-12-17): a club, set up like any other Place with its own Place-Konto, and nothing in the app marks it as ours. It was created through the admin functions on 2026-12-17 and is **live**, like the other test content before launch.

| | |
|---|---|
| Place-Konto | Fernlicht |
| Place | Fernlicht · Club · € · drinnen · Tags: House, UK Garage, 2010er, Hof |
| Address | Annaberger Straße 77a, 09111 Chemnitz (a house number the open map data does not know) |
| Beschreibung | Club in einer alten Werkhalle. Zwei Floors, ein Hof zum Luftholen und Preise, bei denen man nicht vorher zu Hause trinken muss. Freitags House und Garage, samstags nur Hits. |
| Öffnungszeiten | Fr und Sa 23:00 bis 05:00 |
| Bild | Unsplash `photo-1630395822970-acd6a691d97e` (picked by the owner) |

**Serien** (weekly, so there is always a next one; both 23:00 bis 05:00, 4 bis 6 €, ab 16). Titles and texts read like a party's own promo post (owner, 2026-12-17: caps brand name, emojis, floors, P16, Muttizettel), not like our voice:

| Title | When | Floors |
|---|---|---|
| FOMO FRIDAY | Fr | House, Disco & UK Garage · Hip-Hop & Trap · Hof |
| MAIN CHARACTER PARTY | Sa | Pop & Hits der 2000er und 2010er · Techno, DnB & Baile Funk · Hof |

**Gruppen-Deal** (no alcohol in it: the store shows the slide to every age):

| | |
|---|---|
| Titel | Zu viert rein, einmal gratis |
| Gilt | Fr und Sa, 23:00 bis 01:00, 1× pro Tag |
| 4+ | 1 Eintritt aufs Haus |
| 6+ | 2 Eintritte aufs Haus |
| 8+ | 2 Eintritte aufs Haus + eure eigene Sitzecke |
| Regel | nicht kombinierbar |
| Kleingedrucktes | Gilt an der Abendkasse, solange Platz ist. |

Before launch it has to go: hiding the Place alone is not enough, its dated events stay public (without the Place, its picture and the deal), so end the two series and hide their dates too.

## A capture run

1. Pick a Friday or Saturday, so Fernlicht's night is in "Heute" and its deal runs.
2. Run the simulator check with `flow` = `store` and the links of the Lichthupe event (`deal=`), a vote that holds it (`vote=`) and the event once more for the way home (`home=`). Links are the app's own (`mitda://e/<event id>`): the simulator build opens no web links.
3. Copy the captures into `captures/<platform>/` and run `npm run store:shots`.
