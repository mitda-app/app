# Descriptions

> "Worum geht's?": a few sentences of free text on an event, a series or a place. Owner decisions 2026-11-30.

## Decisions (owner, 2026-11-30)

1. **One voice.** One field, written by the venue. Admins can edit it; the venue sees that in the existing "approved with edits" notice. No public byline.
2. **Imports get a draft, never the source's words.** The model writes a short summary in its own words from what a source says about the event. It is a draft: it goes live only when an admin accepts the find. Sources that publish on their own and the hourly "fill empty fields" step never write it. This extends PRODUCT §8.4 (facts only): the summary is ours, and a draft that repeats 8 or more words of the source in a row is thrown away (`copiedFrom`).
3. **Review like everything else.** Events and series: the existing review (an untrusted venue's edit waits, a trusted venue's goes live and lands in the inbox's look lane). Places: an untrusted venue's description waits in `pendingChange` like a name or address change; a trusted venue's goes live and lands in the look lane; an admin's goes live.
4. **English from v1.** After every save the model translates the text into the other app language. Since 1.45 the Wochenend-Drop's title, intro and blurbs get their English the same way ([MANAGE.md](MANAGE.md#wochenend-drop)).

## Data

`descriptionFields` in `convex/schema.ts`, on `events`, `eventSeries` and `places`:

- `description`: as written. Plain text with paragraphs, at most 800 characters, no links (websites and tickets have their own fields; links are where spam lives). Checked by `checkDescription` (`convex/lib/description.ts`): spaces squeezed per line, at most one empty line in a row, blank = unset. Errors `bad description`, `description link`.
- `descriptionAlt`: `{ lang, text }`, the model's translation, `lang` = the language of `text`. Cleared on every change and written again by `descriptions.translate` (scheduled by the change; written only if the description is still the same text). German in, English out and the other way round; another language in, German out.
- `places.pendingChange.description`: an untrusted venue's text waiting for an admin.
- `finds.fact.description`: the model's draft for a found event.

A series passes its text to its dates; a date edited on its own (`detached`) keeps its own. Merging two entries fills an empty description from the other.

## Where it shows

| Surface | What |
|---|---|
| Event page | "Worum geht's?" after the deal box, before the line-up |
| Place page | Below the title block |
| Both | Five lines, "Mehr" opens the rest in place. With a translation in the viewer's language: the translation, "Übersetzt · Original zeigen" |
| Link previews and search engines | Meta description (clipped to 140) and the structured data's `description` (about 300), else the old text |
| Calendar export | The text, then the link |
| Search | The words of the description count; rows never carry the text |
| Dashboard previews | A two-line excerpt |

Feed cards, share cards, vote options and pushes leave it out on purpose: cards stay scannable and shared rows small.

## Writing it

- In the event, series and place forms the field sits right after the title, with a placeholder that asks what to expect, for whom, and what's special.
- **"Entwurf schreiben"** (`descriptions.draft`, managers and admins, rate-limited): the model writes 2–3 sentences from the form's own facts in our voice (BRAND.md's words and address) and fills the field. Events and Places are described by the Redaktion, in the third person, never "wir"/"unser". The style is one block, `STYLE` in `convex/lib/describe.ts` (precise, every sentence a fact, no filler, mood or hype, our words), shared with the summary the finder's model writes for a found event (`SUMMARY_RULE` in `lib/reader.ts`), so the two sound alike. **"Anpassen"** (1.80) beside it opens a sheet: a note for the model (context and wishes; its facts count as given) and four one-tap changes of the text in the field, "Kürzer", "Länger", "Genauer", "Anders formulieren" (`change` and `note` on `descriptions.draft`, both optional, so older builds are untouched). Nothing is invented: only what the form says.
- **From the Place's own website** ("the page in one go", [MANAGE.md](MANAGE.md#the-page-in-one-go)): the same prompt with the site's text (`site` in `draftInput`), checked with `copiedFrom`; nothing to say or another place's site gives no text.
- The form sends its `placeId`: the Place's own words and corrections go along, for an account that runs it (`allowDraft`).
- The venue's profile checklist asks for the place's description.
- Changing the text notifies nobody (`convex/changes.ts` tracks time, place and cancellation only).

## Imports

The model that reads a listing page writes `summary` for each event it finds (`SUMMARY_RULE`, reader version `v5`). When the listing gave none (code-read sources: iCal, JSON-LD, embedded data), the read of the event's own page, which happens anyway for a new find, asks for one, so there is no extra model call; the source's text is never stored. Every draft passes `checkDescription` and `copiedFrom` (`ownWords` in `convex/lib/extract.ts`), or it is dropped. A source that publishes on its own publishes without the draft. The admin sees the draft on the find's card and in the quick-event form, can change it, and it goes live with the accepted event (`finds.decide`, `finds.saveEvent`). A wording change at the source never raises a "change" question.

## Review in the inbox

A waiting place description shows old and new text on the place-change card. A trusted venue's new text puts the place in the look lane (`places.unseen`); "Rausnehmen" there takes down the description only, not the place. The venue's profile checklist counts the description (`placeGaps`, `GAP_TOTAL` = 5); a text waiting for review counts as done.

## Translation and drafts

`convex/descriptions.ts`: `translate` (internal, scheduled on every change; a series is translated once and the result copied to its dates) and `draft` (20 an hour per venue account). Prompts and checks: `convex/lib/describe.ts`. No model key = no translation and no draft ("Entwurf schreiben" says so), nothing else breaks. Over the day's limit or switched off ([AI.md](AI.md#cost)), a draft says which, and a translation is written the next day.
