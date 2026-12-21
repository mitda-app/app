# The model: routing, cost, memory

Owner, 2026-12-21: every ask to Claude is billed where we can see it, can be capped and switched off, and learns from what people correct. Backend built in 1.90.0 (not deployed yet); the admin page "KI" and Quellen are its face ([The page](#the-page)). What the reader does with a page is in [FINDS.md](FINDS.md), the texts in [DESCRIPTIONS.md](DESCRIPTIONS.md).

| File | What |
|---|---|
| `convex/lib/reader.ts` | `claude(task, …)`: the only place that talks to the API, and `ROUTES`. No Convex imports (`npm run reader:check` runs it on saved pages) |
| `convex/ai.ts` | `ask(ctx, task, …)`: what the backend calls, `claude` with bill, switches and memory; the weekly rules; the page's queries and mutations |
| `convex/lib/aiCost.ts` | Prices, `costOf`, the default cap, `stopOf` |
| `convex/lib/memory.ts` | What counts as a correction, what goes along with an ask, the prompt that makes rules |
| `convex/lib/note.ts` | Writes corrections: one helper per kind of decision |
| `convex/judge.ts`, `convex/lib/judge.ts` | What is judged before a person looks: the gate, "Doppelt?", an unsure category ([Judgements](#judgements)) |

## Routing

Messages API through the official SDK (`@anthropic-ai/sdk`), structured outputs (`output_config.format`; every object in a schema has `additionalProperties: false`, required fields first, and strings are required with "" for none: more than a few optional fields are refused as too complex), adaptive thinking with `output_config.effort`, no `temperature`.

| Task | Model | Effort | Used by |
|---|---|---|---|
| `listing` | `claude-sonnet-5-6` | low | `readPage` (a source's page) |
| `detail` | `claude-haiku-5-5` | medium | `finder.detail` (an event's own page) |
| `site` | `claude-haiku-5-5` | medium | `finder.website`, `maps.fromSite`, `draftPage.read` |
| `translate` | `claude-haiku-5-5` | low | announcements, descriptions, drops |
| `hours` | `claude-haiku-5-5` | low | `descriptions.hours` |
| `flyer` | `claude-sonnet-5-6` | low | Instagram post pictures (`flyerText`) |
| `photos` | `claude-sonnet-5-6` | low | best Maps photos (`bestPhotos`) |
| `draft` | `claude-sonnet-5-6` | medium | "Entwurf schreiben", the description of a drafted page (German copy people read) |
| `post` | `claude-sonnet-5-6` | low | "Text zum Posten" ([MANAGE.md](MANAGE.md#a-text-to-post)) |
| `gate` | `claude-haiku-5-5` | medium | `judge.gateFacts`, `judge.run` (found events before they go live, up to 40 an ask) |
| `duplicates` | `claude-haiku-5-5` | medium | `judge.run` (is a "Doppelt?" one thing, up to 20 pairs an ask) |
| `repair` | `claude-sonnet-5-6` | low | `repair.find` (which link of a site is its new events page, [FINDS.md](FINDS.md#repair)) |
| `guides` | `claude-sonnet-5-6` | low | `guideIdeas.suggest` (which themes of our data make a list, its title and intro; weekly, [GUIDES.md](GUIDES.md#suggestions)) |
| `audience` | `claude-sonnet-5-6` | low | `audience.look` (what six made-up people would mind about tonight, one ask for all; [RANKING.md](RANKING.md#test-audience)) |
| `rules` | `claude-opus-5-6` | medium | `ai.learn` (corrections into rules, weekly) |

**Escalation, no router model:** an answer that is cut off (`max_tokens`), refused (`stop_reason: refusal`), not parseable, or fails the caller's own check (`ok`) is asked once more one tier up (Haiku → Sonnet → Opus; one step only). The upper answer stands; a refusal or a busy model up there gives back the first usable answer. `ok` is wired where the caller already checks the answer against the page: `readPage` (more than half of the events it said fail `backed`) and `finder.detail` (a ticket link, picture, price, age or "free" it said that `extras` drops), and in the judges (an event or pair it left out). Refusals are handled this way, not by the API's server-side fallback (beta, Sonnet only; Haiku has none). The SDK retries 429, 5xx and timeouts itself (twice, 120 s a try, 420 s for a listing); a failure becomes `ai <status>`, an answer that stays unusable `ai refusal|max_tokens|unreadable`.

## Cost

- **The bill.** Every ask is logged with its tokens and cost: the one a tier up as its own (`up`), refused and cut-off answers too (they are paid for), one the API turned down with no tokens. `aiDays` holds one count per day, task and model, spread over four rows so reads side by side do not collide. Rows go after 400 days.
- **Money is whole micro-dollars**, because Anthropic bills in dollars. Nothing is converted; the queries say `currency: 'USD'`. Prices: `PRICES` in `lib/aiCost.ts`, from [the pricing page](https://platform.claude.com/docs/en/about-claude/pricing) (2026-12-21). Haiku 5.5 costs five times as much for a prompt over 100,000 tokens. A model without a price fails its test and throws in `ai.log`: add it there when `TIERS` changes.
- **The cap**, $5 a day (the city's day) until an admin sets another, is a soft stop: it is checked before an ask, what runs finishes, and the step up still goes out.
- **The switches:** one for everything, one per task.
- **Stopped** (`ai cap`, `ai off`; `isPaused` in `lib/sourceProblem.ts`): a source is not counted as failing, nobody is pushed, its tile says why, and it is read at the next hourly round that may ask. An event's own page and a translation are tried again the next day (`nextDay`). A person's own request ("Entwurf schreiben", hours from text, "Automatisch ausfüllen") fails with that reason in words. Maps photos fall back to Google's order, as without a key.
- Not [Flags](FLAGS.md): `flags.mine` sends every flag's value to every app and knows only on/off and variants, while these are the admins' own and the cap is an amount.

## Memory

### Corrections (`aiCorrections`)

One row per decision of a person about something the machine said: the topic, source and Place, a title, `fields` with both answers side by side (`was`, `now`), who and when. Nothing changed = "blieb so". What belongs to one thing (`target`: an event with all its dates, a Place, a drop) is one decision, however many saves it took: the machine's first answer stays, the person's last one counts, and approving an event whose start was corrected leaves it a corrected one.

A **topic** is a task of `ROUTES` or a judgement no ask is behind yet: `categories` (part of the page reads' and the gate's answer), `places` ("Neuer Place"). A found event's fact counts for `listing` when the listing said it, else for `detail`; its text counts for `draft`.

| Where | Topic | Written by |
|---|---|---|
| Any save or "Stimmt so" of an event or Place whose value was still the model's (`origins` = `ai`): `facts.patch*`, `finds.saveEvent`, the venue's forms, "Passt" on a found Place | by the fact | `noteOrigins` → `noteFacts` |
| A found event approved, rejected, discarded | `listing` and what else of it was the model's | `countFind` → `noteFound` |
| "Änderung" and "Verschwunden" at a source the model reads | `listing` | `finds.decide` |
| "Doppelt?": the model's answer (none yet: "the same", as the shortlist said) beside the admin's | `duplicates` | `finds.decide` |
| A found event the gate had a word on, approved or discarded. Clean and discarded without a reason is left out: it says nothing about its like | `gate` | `noteFound` |
| One tap on "Was ist es?": the first guess beside the pick; "Zurück" takes it back | `categories` | `judge.sort`, `judge.unsort` |
| "Neuer Place", with what was corrected on the card and the photo picked | `places`, `photos` | `finds.decide` → `notePlace` |
| The ages a found event suits | `detail` | `admin.rankEvent` |
| What its website sounded like (`places.websiteKind`) beside the categories a person chose | `site` | `noteFacts` |
| A draft or hours the model wrote into a form, against what was saved (`aiWritten`, matched by person and title, for 3 hours) | `draft`, `hours` | `noteWritten` |
| The English of a drop or announcement, edited or sent out (`en.ai`: still the model's) | `translate` | `drop`, `announcements` |
| "Text anpassen" on a text to post | `post` | `posts.edit` |
| A fact of a drafted page confirmed or changed, and its hours' "Stimmt so" | `site` | `draftPage.take`, `answerHours` |
| A suggested list taken over (what was taken out of it; none = blieb so), its title and intro as edited later, or turned down | `guides` | `guideIdeas.take`, `guides.save`, `guideIdeas.dismiss` ("Zurück" takes it back) |
| A failing source's link replaced | a proposed one taken over (blieb so) or turned down | `repair` | `finds.saveSource`, `repair.accept`, `repair.dismiss` |
| A report upheld about a start, price or hours still the model's | by the fact | `noteReport` |

**A Place's own lines** ("So kennen wir dich", [MANAGE.md](MANAGE.md#so-kennen-wir-dich)) are `aiRules` with task `profile` and its `placeId`: how it writes, its words. `draft` and `post` read them. They go along under a heading of their own, quoted, on the data's side of the ask (its people typed some of them), only for that Place, and are left out of `allRules`: no admin list, no weekly run. Corrections of `draft` and `post` are likewise told to that Place's texts only (`mayTell`).

**Privacy:** only what events, Places and our own texts say; nothing about guests, and not a report's note. `by` is a staff id as in the audit log, shown to admins and never sent to the model. Rows go after a year (`retention.cleanup`): one round of seasons.

### What goes along with an ask (`ai.recall`, `memoryFor`)

The active rules, then up to six corrections: the same source first, then the same Place, then the topic in general, newest first; 2,500 characters at most together. Rules are instructions. Corrections hold words from web pages, so they are one quoted line each under a heading that says they are data. Whether an event was discarded is left out: "Nur dieses Event nicht" must not cost its like; that reaches the model through the source's skip list and the rules.

`READS` says which topics a task reads: `listing`, `detail` and `gate` (all three with `categories`), `duplicates`, `site`, `draft`, `post` (both with the Place's own lines), `translate`, `repair`, `guides`. Only the part that is the source's or its Place's own is in the page's hash: a correction or rule there has that one page read again, a rule for everywhere none.

### Rules (`aiRules`)

One plain German sentence each, for everywhere, a source, a Place or a category. Mondays `ai.learn` takes the new corrections of each topic that is read, in groups of at least three (a source's own, then a Place's, then the rest together), and has them turned into rules; each needs two corrections behind it and keeps them (`from`). A learned rule is active at once.

- An admin can write one, change it, switch it off or delete it. A rule a person wrote, changed or switched off is never touched again by the weekly run; an untouched learned one may be replaced by a better wording.
- A deleted rule stays as a marked row: the run is told not to write it again, the same words are refused in code, and a correction is only learned from once.
- By hand: `npx convex run ai:learn`.
- **"Weglassen: Parkscheine"** (`skipOf`): a source's or Place's own rule that begins like this is followed by code as well. A title with that word is left out of pages no model reads (iCal, structured data), and the reader gets the word on its own list (`readPage` `skip`) instead of among the rules. Switched off or deleted, it stops at the next read. "Verwerfen" with words at a found event writes one (`leaveOut`).
- **A source's old notes and skip list** (`sources.notes`, `sources.skip`) are rules since 1.90: `npx convex run ai:moveNotes`, once after the deploy, safe to run again. A line of the notes is a rule, a line over 200 characters is split at its sentences. Nothing is lost: until it ran, and for an older build that still saves them, the reader follows the two fields as before. A page with notes is read once more after it.

## Judgements

Owner, 2026-12-21: the model may hold back and advise; it never publishes what waits, never discards and **never merges two entries, an admin always decides**. Built in 1.90, `convex/judge.ts`. What each one is for: [FINDS.md](FINDS.md#the-gate).

- **An answer** is a verdict, how sure it is (`sure`, `fairly`, `unsure`: "Sicher", "Ziemlich sicher", "Unsicher", never a number), one German sentence why, and the rule of ours it went by. The model copies the rule's words, code finds the rule (`ruleNamed`); a rule deleted since is not shown. It is stored on the find (`finds.gate`, `finds.twin`, `finds.category`).
- **What goes in** are the facts and up to 400 characters of the page around the title, one JSON object a line. All of it is strangers' text: the prompt says so, and only a verdict out of fixed words and one sentence (links cut out, 240 characters) comes back. An Instagram post's words are left out, since the sentence quotes and is kept (Meta's terms).
- **Off, over the cap, or not answering:** everything goes on as without it. A source that may publish does, a card has no verdict. `judge.run` (hourly, and after every read that asked something) judges what still waits. An ask that was paid for and gave nothing usable is not repeated.
- **Scored** by `npm run judge:check` (`convex/lib/fixtures/judge.json`: 26 events, most of them off the reader's saved pages, and 10 pairs; labelled by Claude, not checked by a person). 2026-12-21, Haiku 5.5 at medium, four runs: held back or let through as labelled 97 of 104 (95 for the labelled reason), category open or not 36 of 36, pairs 39 of 40; $0.006 a run. Sonnet 5.6 at low, two runs just before the last wording of the prompt: 48 of 52, 18 of 18, 20 of 20; $0.065 a run. Seven of Haiku's nine misses, and all of Sonnet's, are two events whose label is itself arguable (public skating, the theatre's open foyer), so Haiku does it. Run it before and after every change to a prompt.

## The page

"Mehr" → "KI" (`src/screens/manage/admin/ai/`, mock-up `docs/design/mockups/ai-admin.html` §1), a list with its pane at the desk, two screens on a phone.

- **The list:** today and the month against the cap, in dollars as they are billed (nothing converted); the main switch; the cap in a sheet; then every task in one of four blocks (`GROUPS` in `model.ts`): Lesen, Einordnen, Schreiben, Aufpassen. A row has the last ten decisions as dots (a ring = changed), what it did today and its cost. A task nobody has judged has no dots and says why it is quiet, so no share is claimed. `categories` and `places` have no switch: no ask is behind them.
- **A task:** its switch with what "off" means, its rules, the newest corrections (theirs → ours), 30 days with the day the newest rule was learned, and what they cost. Rules only where an ask reads them (`learns`). An empty part is left out.
- **A rule's sheet** (`RuleSheet` in `kit.tsx`, used by Quellen and the inbox too): its words, where it holds, what it was learned from. Deleting is a step of the same sheet. A new rule may hold everywhere or at the sources and Places corrected lately.
- **Quellen** has the same rows for one source ("Was sie hier gelernt hat", `ai.sourceRules`).

## Adding a task

1. A line in `ROUTES` with model, effort and room. Its switch and its bill follow from that; its place, icon and words on the page are `GROUPS` and `TASK_ICON` in `admin/ai/model.ts` and `tasks` in `src/i18n/manage/ai.ts` (`model.test.ts` says what is missing). A topic that was only judged so far leaves `JUDGED`.
2. Ask through `ask(ctx, task, system, input, schema, { sourceId, placeId, eventId, ok })`. With pictures: `claude(…, { meter: metered(ctx) })`.
3. Catch it: `isPaused(e)` is not a failure. Someone waiting hears `ai cap` / `ai off` (`manage.error` has the words); a job tries again at `nextDay()`.
4. Where a person confirms or changes the answer, one `note(…)` (or a value whose `origins` are `ai`, then the save does it).
5. A line in `READS` if rules and corrections should go along: then it is learned from, too.
