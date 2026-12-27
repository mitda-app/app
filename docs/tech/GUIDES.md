# Listen, authors and the tip

> Decided with the owner on 2026-12-13 (1.48), from mock-ups: [../design/mockups/listen-tipp-autoren.html](../design/mockups/listen-tipp-autoren.html). Product: [PRODUCT.md](../PRODUCT.md) P4 and §7. In code a curated list is a **guide** (`lists` are a person's saved lists, [SOCIAL.md](SOCIAL.md)); in the app and on the web it is a "Liste".

Three things, one voice:

| | What | Where it shows |
|---|---|---|
| **Listen** | A themed list of places and events ("Bei Regen"), in the author's order, each entry with one sentence why | Entdecken (the house's), "Alle Listen", an entry's "Steht auf", the web |
| **Authors** | Who wrote a list: the house ("mitda Redaktion") or a local with a face, a role, a bio and one link | The byline and the author sheet in the app; a profile page on the web |
| **Der Tipp** | One insider line on a place or event, written by an admin | Under the quick actions on its page; the reason of a "Für dich" pick of the editorial tier |

## Owner decisions

1. **Locals are quiet in the app and loud on the web.** In the app their lists have no rail in Entdecken and nobody can be followed; they are under "Alle Listen", on "Steht auf" and behind a shared link. On the web every list and every author is a page, and the start page shows them with their face: a named person is what readers and search engines trust.
2. **Nobody pays for a place on a list.** The app and the site say so ("Kein Place bezahlt für einen Platz auf einer Liste."). Selling list spots would break that sentence; change the sentence first.
3. **No push.** The Drop stays the only editorial push.
4. **A list has to stay true.** Entries that are taken down or (events) over drop out by themselves; a list with fewer than three entries left (`GUIDE_MIN_LIVE`) is not shown as a card anywhere. "Zuletzt geprüft" is set when a list is published and by "Geprüft" in the editor; the admin page marks a published list unchecked for 90 days.
5. **Not built on purpose:** following an author, saving a list, comments, an author writing in the app themselves (an admin types it in), articles.

## Data (`convex/schema.ts`)

- `authors`: cityId, slug, name, role, bio?, imageId?, link?, house?. One house author per region, made when the first list without an author is saved.
- `guides`: cityId, slug, title, intro?, authorId, items `[{ kind, id, why? }]`, status (`draft` / `published`), checkedAt.
- `places.tip`, `events.tip`: the tip line, at most 140 characters.

Slugs are made from the first title or name (`slugify`, umlauts spelled out) and then stay, so a printed or indexed address keeps working. The rules for what may be saved are in `convex/lib/guides.ts` (tested).

## Backend (`convex/guides.ts`)

Public: `list` (the region's cards, split into `house` and `people`), `get` (one list; rows have the feed's shapes, so `FeedRow` renders them), `author`, `forItem` ("Steht auf"). Each takes the client's `now`. A card carries its first three pictures; a picture that would need its credit shown is sent as `null`, so the fan draws brand art.

Admin: `adminList`, `adminGet`, `save`, `setStatus`, `check`, `remove`, `uploadUrl`, `saveAuthor`, `removeAuthor` (refused while the author has lists, binned ones too), `tipOf`, `setTip`. The entry picker is the Drop's (`drop.candidates`). Every change writes an audit row. `remove` and `removeAuthor` put the list or author in the [bin](BIN.md) for 30 days (a list as a draft, an author off its page); gone for good, a list's suggestion stays without it.

Feed rows (`eventRow`, `placeRow`) and the page queries (`events.get`, `places.get`) return `tip`.

## App

- Components: `src/components/guide.tsx` (`GuideFan`, `AuthorAvatar`, `GuideCard`, `GuideRow`, `GuideTip`, `GuidesOn`). Screens: `src/screens/guide/index.tsx`. Copy: `src/i18n/guides.ts`.
- **Entdecken:** "Von der Redaktion" under the day's list and above "Bald", the house's lists only, "Alle Listen" at the header's end. One list is a row, not a one-card rail. Filters do not hide it; the empty feed has none.
- **Pläne:** the same rail (`GuideRail`) as the chapter "Von der Redaktion", always there, under "Deins" and above what is over (owner, 2026-12-13).
- **A list** (`/lists/<slug>`): display title, the byline (opens the author sheet, `/author`), the intro, the entries with their why and the "+" into the plan, share in the bar.
- **"Alle Listen"** (`/lists`): the house's rows, then "Von Leuten aus der Stadt".
- **Event and place pages:** the tip card under the quick actions; "Steht auf" before "Presse & Posts".
- **Pick card:** a pick whose reason is the editorial tier shows the tip itself under the title, two lines at most.

## Web ([SITE.md](SITE.md), [SEO.md](SEO.md))

`src/screens/site/guides.tsx`: `/lists/<slug>` (the entries numbered, who wrote it and when it was last checked right under the title, the author box at the end), `/lists` (locals first), `/by/<slug>` (the profile; a pushed page in the apps), and the start page's band "Frag die, die jeden Abend da sind." (two locals and one house list when there are both).

The action on a list is **"Abstimmung starten"**: it puts the list's first five entries (`PLAN_MAX`) into the plan tray, replacing what was there, and opens the plan sheet. No account needed.

Before launch the start page has no band, entries do not link to `/p` and `/e`, the action is the waitlist, and the pages are `noindex` and not in the sitemap. Once launched they are indexed like `/e` and `/p`, with `ItemList` + `CreativeWork` (author, `dateModified`) and `ProfilePage` structured data.

## Admin ([ADMIN.md](ADMIN.md))

Mehr → "Listen" (`/manage/admin/guides`, `src/screens/manage/admin/guides.tsx`): the suggestions (`guide-ideas.tsx`, [below](#suggestions)), the lists with their state and check date, the authors, both editors. The pieces shared with the Drop editor are in `picks.tsx`. The tip is a row on the admin's place and event pages that opens a sheet (`tip.tsx`).

## Suggestions

Owner, 2026-12-21, mock-up [ai-admin.html](../design/mockups/ai-admin.html) §4. On top of "Listen" stand up to three lists put together from what the database knows ("Vorschlag"). An admin takes wrong entries out in place, then "Entwurf übernehmen" makes an ordinary draft in the editor above. **Nothing is ever published by it.**

1. **Code finds the themes** (`THEMES` in `convex/lib/guideIdeas.ts`): open late, open on a Monday, Sunday mornings, outdoors, something to do together, stages, cheap, solo, without alcohol, students, free, from 16, a deal, every week, and a few words in descriptions (Billard, Brunch, …). Each entry has the fact that put it there and where that is from ("laut Place", "von uns", "laut Karte", "laut Website"; `saidBy`). **What a rule filled in is no fact:** price level 2 and "drinnen" are defaults on nearly every Place.
2. **The model picks and writes** (`guides` in [AI.md](AI.md#routing)): which themes with at least five entries make a list, the best five to eight of each, title, intro and one sentence for whom. `readIdeas` keeps only entries it was offered, and no text with a link, a number none of the facts has, or the name of a Place or event.
3. **When:** Mondays (`guideIdeas.suggest`, after the weekly rules), as many as are missing to three. What still waits is checked again first: an entry whose fact no longer holds goes. By hand: `npx convex run guideIdeas:suggest '{"now":true}'`.
4. **A theme is proposed once.** Taken or turned down, its row in `guideIdeas` stays. What was taken out, and what a person makes of title and intro in the editor, is noted for the memory.

How sure ("Sicher", …) is worked out from where the facts are from, not asked. The entry's fact becomes its sentence why in the draft.

**"Zu wenig Angaben":** a theme with some entries but fewer than five, while more than half of the Places asked lack the one fact it takes, shows which fact, for how many, and those Places; a tap opens that fact's editor. Three at most, the nearest to a list first. On 2026-12-21 (191 Places): "Gut zu wissen" (solo, alcohol-free, students, free) is missing for 187, a description for 185, hours for 73, and the price level is the default on 190. Filling in "Gut zu wissen" opens the most lists: four themes from one editor.

A new fact is a new line in `THEMES`; there is no tag system beside the Places' own four tags.

## Shortcuts and open points

- **German only.** Titles, intros, whys, bios and tips are shown as written in every app language. Translate like the Drop does (`drop.translate`) when English readers matter.
- **A region's published lists are read whole** (60 at most) for cards, "Steht auf" and the sitemap. Past that: a table of list entries with an index, and a paged index page.
- **No preview picture** for list and author links: the `og` endpoint has no kind for them yet.
- **List data loads in the browser**, like `/e` and `/p`: title, description and canonical are in the server's HTML, the `h1` and the JSON-LD are not.
- **A place's street address is not on a list row**, so the web entry says the town, not "Brühl 23".
- **A portrait that is uploaded and never saved stays in storage.**
- **Drafts cannot be previewed** on the guest pages; the editor is the preview.
