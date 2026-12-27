# Announcements

What we tell everyone: a season ("18 Tage bis Silvester."), news about the app, a notice ("Heute Nacht fährt keine
Bahn."), and what venues must hear from us (the fee announcement, PRODUCT §12.1). Owner, 2026-12-13. Mock-ups:
[../design/mockups/announcements.html](../design/mockups/announcements.html).

## What it is

One poster card, like the welcome card, with no name above it:

- **Guests:** at the top of Entdecken. One poster at a time: the welcome card first, then the announcement, then the age question.
- **Venues:** at the top of "Heute" in the dashboard (owners and managers; only accounts with a venue can read these).

There is no news page, no archive and no pop-up. One announcement shows at a time: what cannot be closed first, then
the newest (`byRank`). A closed one is gone on that device (`mitda.news.closed`), and the next one on shows.

A card has a drawing, a title, an optional line, and an optional button with its link (a path inside the app or an
https page; the two come together, the card itself is not pressable).

## Countdown

Optional, to any moment (`countdown.to`). Two looks:

- `number`: the count is the headline and the title says what it counts to ("18 Tage" / "bis Silvester.").
- `sticker`: a crooked badge beside the drawing ("Noch 78 Tage"); the title stays a sentence of its own.

It shows days, hours from two days out, minutes and seconds in the last hour, then "Jetzt." (`leftOf`, rounded down).
The number rolls when it changes. From zero until `endsAt` the card shows its closing texts (`countdown.after`) when it
has any. The card runs its own clock, so nothing is fetched again at zero.

## Who sees it

- `audience`: guests or venues.
- `account` (guests only): everyone, only who has an account, or only who has none (`fitsAccount`; the server knows
  from the session). Venues always have one. An announcement for people without an account cannot have a push.
- An optional region (none: every region).
- Versions, so one announcement reaches every build on one side of a release (`fitsVersion`): `minVersion` ("Ab",
  included) for news about something older builds lack, `belowVersion` ("Älter als", not included) for everyone who
  needs an update, both together for a range. "1.40" is read as "1.40.0" (`tidyVersion`). A build that sends no
  version only gets announcements without a version limit.
- **A push knows no version:** it goes to every account of the audience and region, whatever build their phone runs.
  The builder says so beside the switch when a version limit is set.

## Push

A switch per announcement, off by default. It goes out once, when the announcement starts (`send`, scheduled for
`startsAt` by `save`; `pushedAt` makes it final). The editor says how many accounts it goes to and asks before it is
planned: a push cannot be taken back.

- Guests get it as the fifth kind of Einstellungen → Mitteilungen, "Neues von mitda" (`news`, on until switched off;
  Android channel `5-news`). Nobody known to be under 16 (AGE.md rule 8).
- Venues get it on the channel without a switch, like their other venue notices.
- Builds from before the kind existed get it on their default channel and cannot switch it off until they update.
- With a countdown the count is in the text: "18 Tage bis Silvester." (`number`) or "Noch 18 Tage. …" (`sticker`).
- It opens the card's link when that is a path inside the app, else Entdecken or the dashboard.

## English

The model translates title, line and button after a save (`translate`, as for the Drop). The English shows only while
it is that of today's German (`en.of`); without a key or after a failure the German shows. An admin can type over it
in the builder's text sheet: `save` takes a whole English (`en`, every text the German has) and stores it as written.

## Builder

Admin → Mehr → Ankündigungen (`/manage/admin/announcements`). Owner, 2026-12-13: the card is the builder. Mock-ups:
[../design/mockups/announcements-builder.html](../design/mockups/announcements-builder.html).

- **A new one starts with "Was willst du sagen?"**: a festival or big night (countdown, guests), news about the app
  (only for this version on), a notice (no ×), something for venues. Each sets the drawing, the audience, the countdown
  and whether it can be closed. "Wie letztes Mal" copies an old one so it starts now (`copyOf`).
- **"LÃ¶schen" puts it in the [bin](BIN.md)** (`remove`): a draft for 30 days, "Wiederherstellen" brings it back as it
  was, and a push still waiting goes out then.
- **The card on top is the real one.** A tap on the drawing opens the pictures, a tap on the count the countdown
  (it also has a row under the card, for a card without one), a tap on the words
  their text and its English, a tap on the button where it leads. Chips above it show it at other moments: the last
  hour, at zero, in English. While it is shown at zero, the words and the button being changed are the closing ones.
- **Under the card, one row each for what is not on it:** the button and its target by name, who gets it, when it runs
  (in words), the push.
- **The link is picked, not typed** (`LinkSheet`): an event or a place (the Drop's candidates, the coming three
  months, with a search), a list, a page of the app (a fixed set per audience, `PAGES`), or "Eigener Link" for an
  address. Picking an event that is still ahead offers its start as the countdown. The server looks a stored link up
  again when the builder opens (`targetAt`), so the row shows the name and says when the target is gone.
- **A venue's own pages** are stored with `~` for the venue (`/manage/~/costs`); the card fills in whose dashboard it
  is on (`venuePath`). A push cannot know the venue and opens the dashboard.
- **Time is a choice:** start now, today 18:00, tomorrow 09:00 or a date; end with the countdown, a day after it, a
  week after the start, or a date (`startAt`, `endAt`). A saved one reads back as the same choice (`endModeOf`).
- **"Veröffentlichen" opens "Das passiert"**: who gets it from when until when, the push and how many accounts it goes
  to, what shows at zero. **"An mich"** sends the push of what is in the builder to the admin's own phones (`test`).
- **The sheets are routes** (`/announce-sheet?part=…`, `AnnounceSheet`), so the OS presents them: they slide in, take
  touches and scroll when long. The in-page `SheetHost` is for short action sheets only; with fields and lists that
  grow it jumped and lost its touches (owner, 2026-12-13). The draft lives in one shared value (`builder`) that the
  page and its sheets both read and change.
- A draft never shows and never sends. "Zurückziehen" makes a published one a draft again.

## Code map

| File | What |
|---|---|
| `convex/lib/announce.ts` (+ test) | The rules, pure: validation, who it fits, the countdown and its words, the push text, the English |
| `convex/announcements.ts` | Admin functions, the push at the start, `current` (public) |
| `convex/schema.ts` `announcements` | The table |
| `src/components/announcement.tsx` | `useAnnouncement`, `AnnouncementCard`, `Announcement` |
| `src/screens/manage/admin/announcements.tsx` | The list and the builder with its sheets |
| `src/app/announce-sheet.tsx` | The route of the builder's sheets |
| `src/screens/manage/admin/announcements-model.ts` (+ test) | The builder's draft, pure: templates, pages, time as choices, the fields of a save |
| `convex/lib/pushKinds.ts`, `convex/lib/notify.ts` `news.out` | The fifth kind of push and its text |

## Not built

- A season skin, a season rail, season stamps (ideas from the brainstorm).
- An uploaded picture: the card wears one of the 23 drawings we have (`ART_GROUPS`: always, winter, spring and
  summer, autumn, notice; CC0 from Kitbitz, as all our illustrations). A new one: the PNG in
  `assets/images/illustrations/`, a line in `BLOBS` (story-card.tsx) with its inset, its key at the end of its group,
  and its name in `manage.announce.arts`.
- On the desk the builder uses the same sheets as on the phone; the mock-up's "card left, fields right" is not built.
- The link search finds events of the coming three months and published places of the builder's region only.
