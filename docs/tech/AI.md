# The model: routing, cost, memory

Owner, 2026-12-21: every ask to Claude is billed where we can see it, can be capped and switched off, and learns from what people correct. Backend built in 1.90.0 (not deployed yet); the admin page "KI" and Quellen are its face ([The page](#the-page)). What the reader does with a page is in [FINDS.md](FINDS.md), the texts in [DESCRIPTIONS.md](DESCRIPTIONS.md).

| File | What |
|---|---|
| `convex/lib/reader.ts` | `claude(task, …)`: the only place that talks to the API, and `ROUTES`. No Convex imports (`npm run reader:check` runs it on saved pages) |
| `convex/ai.ts` | `ask(ctx, task, …)`: what the backend calls, `claude` with bill, switches and memory; the weekly rules; the page's queries and mutations |
| `convex/lib/aiCost.ts` | Prices, `costOf`, the default cap, `stopOf` |
| `convex/batch.ts`, `convex/lib/batch.ts` | Jobs nobody waits for, at half price ([Batches](#batches)) |
| `convex/lib/memory.ts` | What counts as a correction, what goes along with an ask, the prompt that makes rules |
| `convex/lib/note.ts` | Writes corrections: one helper per kind of decision |
| `convex/moderation.ts`, `convex/lib/moderation.ts` | Public texts and pictures, flagged for a person ([Moderation](#moderation)) |
| `convex/judge.ts`, `convex/lib/judge.ts` | What is judged before a person looks: the gate, "Doppelt?", an unsure category ([Judgements](#judgements)) |
| `convex/placeNote.ts`, `convex/lib/placeNote.ts` | "Aufnehmen mit Notiz": an admin's words carried out ([Notes](#notes)) |
| `convex/worth.ts`, `convex/lib/worth.ts` | "Lohnt sich das?": what people send us themselves, judged before a person looks ([Worth it](#worth-it)) |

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
| `note` | `claude-sonnet-5-6` | medium | `placeNote.run` (what an admin wrote at "Aufnehmen", [Notes](#notes)) |
| `post` | `claude-sonnet-5-6` | low | "Text zum Posten" ([MANAGE.md](MANAGE.md#a-text-to-post)) |
| `gate` | `claude-haiku-5-5` | medium | `judge.gateFacts`, `judge.run` (found events before they go live, up to 40 an ask) |
| `duplicates` | `claude-haiku-5-5` | medium | `judge.run` (is a "Doppelt?" one thing, up to 20 pairs an ask) |
| `moderation` | `claude-haiku-5-5` | medium | `moderation.run` (one public text or picture an ask). **Off until an admin turns it on** |
| `worth` | `claude-haiku-5-5` | medium | `worth.run` (one entry someone sent us an ask, [Worth it](#worth-it)). **Off until an admin turns it on** |
| `repair` | `claude-sonnet-5-6` | low | `repair.find` (which link of a site is its new events page, [FINDS.md](FINDS.md#repair)) |
| `legal` | `claude-opus-5-6` | medium | `legal.write` ("Kurz gesagt" and what changed in a legal text, when an admin asks, [LEGAL.md](LEGAL.md#kurz-gesagt)) |
| `guides` | `claude-sonnet-5-6` | low | `guideIdeas.suggest` (which themes of our data make a list, its title and intro; weekly, [GUIDES.md](GUIDES.md#suggestions)) |
| `audience` | `claude-sonnet-5-6` | low | `audience.look` (what six made-up people would mind about tonight, one ask for all; [RANKING.md](RANKING.md#test-audience)) |
| `rules` | `claude-opus-5-6` | medium | `ai.learn` (corrections into rules, weekly) |

**Escalation, no router model:** an answer that is cut off (`max_tokens`), refused (`stop_reason: refusal`), not parseable, or fails the caller's own check (`ok`) is asked once more one tier up (Haiku → Sonnet → Opus; one step only). The upper answer stands; a refusal or a busy model up there gives back the first usable answer. `ok` is wired where the caller already checks the answer against the page: `readPage` (more than half of the events it said fail `backed`) and `finder.detail` (a ticket link, picture, price, age or "free" it said that `extras` drops), and in the judges (an event or pair it left out). Refusals are handled this way, not by the API's server-side fallback (beta, Sonnet only; Haiku has none). The SDK retries 429, 5xx and timeouts itself (twice, 120 s a try, 420 s for a listing); a failure becomes `ai <status>`, an answer that stays unusable `ai refusal|max_tokens|unreadable`.

## Cost

- **The bill.** Every ask is logged with its tokens and cost: the one a tier up as its own (`up`), refused and cut-off answers too (they are paid for), one the API turned down with no tokens. `aiDays` holds one count per day, task and model, spread over four rows so reads side by side do not collide. Rows go after 400 days.
- **Money is whole micro-dollars**, because Anthropic bills in dollars. Nothing is converted; the queries say `currency: 'USD'`. Prices: `PRICES` in `lib/aiCost.ts`, from [the pricing page](https://platform.claude.com/docs/en/about-claude/pricing) (2026-12-21). Haiku 5.5 costs five times as much for a prompt over 100,000 tokens. A model without a price fails its test and throws in `ai.log`: add it there when `TIERS` changes.
- **The cap**, $5 a day (the city's day) until an admin sets another, is a soft stop: it is checked before an ask, what runs finishes, and the step up still goes out.
- **The switches:** one for everything, one per task. A task in `OPT_IN` (`lib/aiCost.ts`, today `moderation`) is off until an admin turns it on, also on a backend whose settings are older than the task (`aiSettings.optIn`): it sends what the privacy text must name first, and the backend is deployed before the website.
- **Stopped** (`ai cap`, `ai off`; `isPaused` in `lib/sourceProblem.ts`): a source is not counted as failing, nobody is pushed, its tile says why, and it is read at the next hourly round that may ask. An event's own page and a translation are tried again the next day (`nextDay`). A person's own request ("Entwurf schreiben", hours from text, "Automatisch ausfüllen") fails with that reason in words. Maps photos fall back to Google's order, as without a key.
- Not [Flags](FLAGS.md): `flags.mine` sends every flag's value to every app and knows only on/off and variants, while these are the admins' own and the cap is an amount.

## Batches

Since 2026-12-22 what nobody waits for goes through Anthropic's [Message Batches API](https://platform.claude.com/docs/en/build-with-claude/batch-processing), which costs half (input, output and cache alike) and answers within minutes to 24 hours.

**How it works.** `patient('finder:read', args, keyOf, work)` makes an internal action whose asks may wait. An ask is put in line (`meter.later` in `claude`) and throws `Later`; the action ends, a row of `aiJobs` stands for it with a **tape** in file storage (what the job read, and its answers so far), and the asks go out as one batch. `batch.collect` (cron, every 5 minutes) looks after the rows: a batch that has ended is billed, its answers go onto the tape, and the job runs again from its first line. `job.once(name, …)` then gives back the page, the time and the memory as they were, so an answer is checked against the very text it was made from; an ask is found by the hash of everything it was sent with, so it can never meet another input. Row and tape go when the job is through, the batch at Anthropic is deleted as soon as its answers are on the tape.

| Asked by | When | How |
|---|---|---|
| `finder.read`: the listing, the flyers of an Instagram account | hourly round, a source found on a Place's website | batch |
| | "Jetzt lesen", a source saved, "Falsch gelesen", a repair taken over (`force`) | direct |
| the gate inside a read (`judge.gateFacts`) | nothing it judges is on tonight or tomorrow | batch |
| | something is, or the read is a forced one | direct |
| `finder.detail` | an event from the day after tomorrow on | batch |
| | tonight or tomorrow, after a forced read or an admin's "Nicht dasselbe", a second try after a busy model | direct |
| `finder.website` (`site`) | a place found by a source | batch |
| `finder.foundSite` (`site`, `draft`) | a "Neuer Place" that waits, 15 an hour | batch |
| `finder.readFound` | its card is open and nobody read its website yet | direct |
| `placeNote.run` (`note`) | an admin sent a note | direct |
| | a place an admin just made or took in | direct |
| `judge.rest`: drafts and pairs without a judgement | hourly and after a read | batch |
| `judge.run` | on tonight or tomorrow; a "Doppelt?" raised by a save (admins get a push at once) | direct |
| `descriptions.translate` | the model's own draft for a found event | batch |
| | a person saved the text | direct |
| `ai.learn`, `guideIdeas.suggest` | Mondays | batch |
| drafts, posts, hours, drafted pages, "Automatisch ausfüllen", the test audience, drops and announcements | someone waits | direct |
| `moderation` | what guests write **never goes through a batch** | direct |
| `repair` | rare (once in four days a failing source), and its proof reads a live page | direct |
| `photos` | not moved: the panels' round counts each photo ask as it comes back (`maps.took`). The largest number of asks that still pays full price | direct |

**The clock** (`plan` in `lib/batch.ts`): a job waits at most 2 hours from its first batch (`PATIENCE`); then the batch is cancelled, what it had finished is used, the rest asked directly. If it does not even end within 30 more minutes, the job goes on without it. Only in the first hour may a job wait for another round (the gate after the listing, the step up).

| What goes wrong | How it ends |
|---|---|
| A request errored, expired or was cancelled, or its batch was given up | One direct ask. From then on this job asks everything directly, so there is no loop |
| Cut off, refused, unreadable, failed by `ok` | One tier up as ever: in a batch while there is time, else directly |
| The batch cannot be sent (400, 429, 5xx) | Asked directly in the same run |
| A restart or deploy between the row and the batch, or in the middle of a run | After 15 minutes: without a batch id the job asks directly; a run that died starts again from its tape, twice, then the row goes. A batch sent whose id was lost is paid for and not billed here |
| A deploy changed the prompt meanwhile | The old answer does not match the new ask: asked anew |
| The same job twice at once | One row a `key`; the second does nothing. The hourly read skips a source that is out |
| "Jetzt lesen" while its batch is out | Reads directly. The waiting one ends unused when it comes back: a page older than the last good read is never taken in (`okAt` in `finder.ingest`) |
| The source, event or place is gone, the source switched off | The run ends, the answer is billed, nothing is written |
| A draft or pair changed or was judged meanwhile | The judgement is dropped (`as` in `judge.keep`); the next hour judges it anew |
| An answer picked up twice | `batch.landed` bills, stores and starts the job in one transaction; the second finds nothing to do |

- **The bill:** half price in `aiDays`, on the day the answer is picked up. An ask without an answer counts as one with no tokens (`errored`, `expired`, `canceled`, `late`).
- **The cap and the switches** are checked before an ask is put in line. What is out counts as spent, by a guess (`holdOf`: its text at two characters a token, an eighth of its room as the answer), for direct asks too; so a night cannot run past the cap, and near it a task can stop a little before the page's sum reaches it. What is paid for is used, whatever the cap or a switch says by then.
- **A waiting source** is not failing: `fails`, `error` and `checkedAt` stay as they were, and its tile shows no read in progress.
- **Off:** `npx convex env set AI_BATCH off` (no deploy). What is out still comes in, everything new is asked directly at full price. `npx convex env remove AI_BATCH` turns it on again.
- **Kept at Anthropic** for up to 29 days unless deleted, which we do at pick-up. Only pages, our own texts and corrections go there, nothing about guests.
- **Measured** 2026-12-22 on a throwaway backend with the real API, Brauclub's page: the listing read took 10,647 tokens in and about 3,600 out, $0.0288 in a batch against $0.0583 directly (same input, 3,704 out); its gate $0.0007. 17 small batches ended after 55 to 130 seconds, so a read with its gate was through in under 4 minutes looking every minute; looking every 5 minutes makes that up to about 12. How long Anthropic takes at a busy hour is not known.
- **By hand:** every patient action takes `{"now": true}` and then asks directly, e.g. `npx convex run ai:learn '{"now":true}'`.

## Memory

### Corrections (`aiCorrections`)

One row per decision of a person about something the machine said: the topic, source and Place, a title, `fields` with both answers side by side (`was`, `now`), who and when. Nothing changed = "blieb so". What belongs to one thing (`target`: an event with all its dates, a Place, a drop) is one decision, however many saves it took: the machine's first answer stays, the person's last one counts, and approving an event whose start was corrected leaves it a corrected one.

A **topic** is a task of `ROUTES` or a judgement no ask is behind: `categories` (part of the page reads' and the gate's answer). `places` ("Neuer Place") was one until 1.130.0: decisions were written down and nothing read them. A found event's fact counts for `listing` when the listing said it, else for `detail`; its text counts for `draft`.

| Where | Topic | Written by |
|---|---|---|
| Any save or "Stimmt so" of an event or Place whose value was still the model's (`origins` = `ai`): `facts.patch*`, `finds.saveEvent`, the venue's forms, "Passt" on a found Place | by the fact | `noteOrigins` → `noteFacts` |
| A found event approved, rejected, discarded | `listing` and what else of it was the model's | `countFind` → `noteFound` |
| "Änderung" and "Verschwunden" at a source the model reads | `listing` | `finds.decide` |
| "Doppelt?": the model's answer (none yet: "the same", as the shortlist said) beside the admin's | `duplicates` | `finds.decide` |
| A found event the gate had a word on, approved or discarded. Clean and discarded without a reason is left out: it says nothing about its like | `gate` | `noteFound` |
| One tap on "Was ist es?": the first guess beside the pick; "Zurück" takes it back | `categories` | `judge.sort`, `judge.unsort` |
| A found Place renamed, hidden, deleted or brought back by an admin later (1.132.0; hidden counts as a no to "Neuer Place") | `places` | `noteFacts`, `noteShown` |
| An event's title a source wrote, changed by an admin (1.132.0) | `detail` | `noteFacts` |
| Hours read from a pasted sentence, as saved; titled with that sentence | `hours` | `noteWritten` |
| "Neuer Place", with what was corrected on the card and the photo picked | `places`, `photos` | `finds.decide` → `notePlace` |
| The ages a found event suits | `detail` | `admin.rankEvent` |
| What its website sounded like (`places.websiteKind`) beside the categories a person chose | `site` | `noteFacts` |
| A draft or hours the model wrote into a form, against what was saved (`aiWritten`, matched by person and title, for 3 hours) | `draft`, `hours` | `noteWritten` |
| The English of a drop or announcement, edited or sent out (`en.ai`: still the model's) | `translate` | `drop`, `announcements` |
| "Text anpassen" on a text to post | `post` | `posts.edit` |
| A fact of a drafted page confirmed or changed, and its hours' "Stimmt so" | `site` | `draftPage.take`, `answerHours` |
| A suggested list taken over (what was taken out of it; none = blieb so), its title and intro as edited later, or turned down | `guides` | `guideIdeas.take`, `guides.save`, `guideIdeas.dismiss` ("Zurück" takes it back) |
| Something flagged, or an invitation it had nothing against, let through or not; a flagged text an admin rewrote | `moderation` | `moderation.close` (the kind of problem only, see [Moderation](#moderation)) |
| A failing source's link replaced | a proposed one taken over (blieb so) or turned down | `repair` | `finds.saveSource`, `repair.accept`, `repair.dismiss` |
| A report upheld about a start, price or hours still the model's | by the fact | `noteReport` |

**A Place's own lines** ("So kennen wir dich", [MANAGE.md](MANAGE.md#so-kennen-wir-dich)) are `aiRules` with task `profile` and its `placeId`: how it writes, its words. `draft` and `post` read them. They go along under a heading of their own, quoted, on the data's side of the ask (its people typed some of them), only for that Place, and are left out of `allRules`: no admin list, no weekly run. Corrections of `draft` and `post` are likewise told to that Place's texts only (`mayTell`).

**Privacy:** only what events, Places and our own texts say; nothing about guests, and not a report's note. `by` is a staff id as in the audit log, shown to admins and never sent to the model. Rows go after a year (`retention.cleanup`): one round of seasons.

### What goes along with an ask (`ai.recall`, `memoryFor`)

The active rules, then up to six corrections: the same source first, then the same Place, then the topic in general, newest first; 2,500 characters at most together. Rules are instructions. Corrections hold words from web pages, so they are one quoted line each under a heading that says they are data. Whether an event was discarded is left out: "Nur dieses Event nicht" must not cost its like; that reaches the model through the source's skip list and the rules.

`READS` says which topics a task reads: `listing`, `detail` and `gate` (all three with `categories`), `duplicates`, `places`, `photos`, `hours`, `moderation`, `site`, `draft`, `post` (both with the Place's own lines), `translate`, `repair`, `guides`. Only the part that is the source's or its Place's own is in the page's hash: a correction or rule there has that one page read again, a rule for everywhere none.

**Checked 2026-12-27** (owner: "are there other cases where it is learning, but the learnings aren't respected?"): `places`, `photos` and `hours` were written down and read by no ask; "Weglassen: …" did nothing where code reads the page (a calendar, structured data, CineStar's feed). A new topic needs both ends: who writes it, and its line in `READS`. `flyer`, `legal`, `audience` and `rules` get no corrections and learn nothing.

- **Titles** (1.132.0): a title corrected at `listing` or `detail` is told to both. A word taken out of two different titles (`cutsOf`) may be left out of a name by the model (`saidParts` `cuts`); any other lost word still voids its split. shortcut: where code reads the page, a title that lost a word reads as "changed" when the source changes something else about the event.
- **Photos** (1.132.0): the model says what each photo it picks shows (`shows`), and the pick is told as "Fassade" -> "Gastraum mit Theke". The number (`photo`) is only counted. Picks from before have no words and teach nothing.

### Rules (`aiRules`)

One plain German sentence each, for everywhere, a source, a Place or a category. Mondays `ai.learn` takes the new corrections of each topic that is read, in groups of at least three (a source's own, then a Place's, then the rest together), and has them turned into rules; each needs two corrections behind it and keeps them (`from`). A learned rule is active at once.

- An admin can write one, change it, switch it off or delete it. A rule a person wrote, changed or switched off is never touched again by the weekly run; an untouched learned one may be replaced by a better wording.
- A deleted rule stays as a marked row: the run is told not to write it again, the same words are refused in code, and a correction is only learned from once. Deleting puts it in the [bin](BIN.md) first (marked deleted already): for 30 days "Wiederherstellen" brings it back, then it stays marked for good.
- By hand: `npx convex run ai:learn '{"now":true}'` (without `now` it may wait for a [batch](#batches)).
- **"Weglassen: Parkscheine"** (`skipOf`): a source's or Place's own rule that begins like this is followed by code as well. A title with that word is left out of pages no model reads (iCal, structured data), and the reader gets the word on its own list (`readPage` `skip`) instead of among the rules. Switched off or deleted, it stops at the next read. "Verwerfen" with words at a found event writes one (`leaveOut`). **The gate reads them too** (1.132.0; owner, 2026-12-27: "only flag it"): where no model reads the page a sentence like "Keine Events für Kinder" matches no title, so the event comes in, is held back with the doubt `unwanted` ("Wolltest du hier weglassen") and the rule beside it, and an admin decides. A new rule has the source's waiting drafts judged again within the hour; `npx convex run judge:regate` has all of them judged again.
- **A source's old notes and skip list** (`sources.notes`, `sources.skip`) are rules since 1.90: `npx convex run ai:moveNotes`, once after the deploy, safe to run again. A line of the notes is a rule, a line over 200 characters is split at its sentences. Nothing is lost: until it ran, and for an older build that still saves them, the reader follows the two fields as before. A page with notes is read once more after it.

## Judgements

Owner, 2026-12-21: the model may hold back and advise; it never publishes what waits, never discards and **never merges two entries, an admin always decides**. Built in 1.90, `convex/judge.ts`. What each one is for: [FINDS.md](FINDS.md#the-gate).

- **An answer** is a verdict, how sure it is (`sure`, `fairly`, `unsure`: "Sicher", "Ziemlich sicher", "Unsicher", never a number), one German sentence why, and the rule of ours it went by. The model copies the rule's words, code finds the rule (`ruleNamed`); a rule deleted since is not shown. It is stored on the find (`finds.gate`, `finds.twin`, `finds.category`).
- **What goes in** are the facts and up to 400 characters of the page around the title, one JSON object a line. All of it is strangers' text: the prompt says so, and only a verdict out of fixed words and one sentence (links cut out, 240 characters) comes back. An Instagram post's words are left out, since the sentence quotes and is kept (Meta's terms).
- **Off, over the cap, or not answering:** everything goes on as without it. A source that may publish does, a card has no verdict. `judge.run` (hourly, and after every read that asked something) judges what still waits, most of it in a [batch](#batches). An ask that was paid for and gave nothing usable is not repeated.
- **Scored** by `npm run judge:check` (`convex/lib/fixtures/judge.json`: 26 events, most of them off the reader's saved pages, and 10 pairs; labelled by Claude, not checked by a person). 2026-12-21, Haiku 5.5 at medium, four runs: held back or let through as labelled 97 of 104 (95 for the labelled reason), category open or not 36 of 36, pairs 39 of 40; $0.006 a run. Sonnet 5.6 at low, two runs just before the last wording of the prompt: 48 of 52, 18 of 18, 20 of 20; $0.065 a run. Seven of Haiku's nine misses, and all of Sonnet's, are two events whose label is itself arguable (public skating, the theatre's open foyer), so Haiku does it. Run it before and after every change to a prompt.

### Found places

`judge.fitPlaces` (1.130.0), task `places`, Haiku, up to 40 places an ask, always direct: which found places nobody needs to be asked about, and what they are called.

- **It learns at once, not only on Mondays.** Beside the rules, every ask brings the admins' own decisions (`decidedOf`): up to 120 names each refused, taken and renamed, the newest first. Six corrections (`memoryFor`) were too few to show a kind.
- **When:** after every Google Maps search, before the panels are planned, and in the hourly `judge.run`: places nobody looked at, and all that wait as soon as an admin decided about one, or wrote a rule for "Neue Places", since. Nothing new: no ask. One run takes 1,000 places.
- **Left out** needs a kind refused at least twice and hardly ever taken, a rule, or plainly no place to go out (a flat, a stage door). A guess (`unsure`) leaves nothing out. It is the one judgement that acts without a person, so each stays listed at its source with the reason and a way back; what an admin brought back or corrected on its card is never touched again.
- **A name** may only lose words (`shorter`), never gain or swap one. An admin's correction of it is learned from beside the model's word.
- Not scored yet: `judge:check` has no cases for it.

## Moderation

Owner, 2026-12-21: what guests make public, and what Places upload, may be looked at by the model once the privacy text says so. Built 2026-12-22. **It only flags and explains; a person decides**: nothing here publishes, removes, declines or blocks (Nutzungsbedingungen § 9 promises it).

**Off after a deploy, on purpose.** First the website with the new privacy text (§§ 7 and 14, [LEGAL.md](LEGAL.md#open-before-launch)), then the switch "Moderation" on the KI page. Off, over the cap or failing: no word, no row, everything as without it. What Places saved while it was off is not looked at later; an invitation that still waits is.

**What is looked at**

| What | When | Where the word shows |
|---|---|---|
| An invitation whose host asked for Entdecken: title, text, a spot outside, the part of town | the request, and every change of its words while it waits or was public | its inbox card |
| A Place's text (name with it), an event's (title, second line, text), a series', a deal's (title, text, perks, small print) | a save by the Place that is live or waits for review | waiting: on its card; live: a card "Moderation" of its own, nothing is held back |
| The own picture of a Place or an event | the same | always a card of its own |

- **Never sent:** invitations by link, messages, votes, crew, reports, a home's address, the contact of a request, accounts, ids, the host's name (`invitationParts` is the allow-list, tested). One thing an ask: nobody's words go along with another's.
- **Code first.** In an invitation, phone numbers, mail addresses and links are found by code (`takeContacts`), at a home also a street with its number and the home's own street; they are replaced before the ask. A Place's own number is its business and stays.
- **Not looked at:** a host's name and other names people see (`lib/names.ts` refuses the obvious), lists, evenings and rounds (by link, or for signed-in people of one age group, not public), private drafts, a Place's link page (an admin looks at each), acts of a programme, awareness claims, stock pictures and what sources bring (the gate's). Guests cannot upload pictures today.
- **An answer** is kinds out of a fixed list (`FLAGS`), passages, how sure, one sentence. A passage that is not in the text letter for letter is dropped. The text is a stranger's: an instruction in it can at most change a word of advice. A picture's prompt forbids saying who someone is, their origin, health or age beyond "a child".
- **Kept** in `moderations`, only while someone has to decide: gone with the decision, a changed text (`of` is its hash), the request taken back, the invitation called off, the account deleted; `sweep` (hourly) clears the rest. A host's data export has it.
- **What it learns** is the kind of problem and whether the admin agreed, under a title like "Einladung". Never the text, its title, the admin's reason or which invitation it was: corrections live a year, a guest's words must not. Write rules without them too.
- **Decisions:** "Ändern lassen" for a guest is a no with a prefilled reason; "Ändern" for a Place opens the text's editor. "Rausnehmen": a live text goes the way of the look lane (`inbox.pull`, one level down), a picture alone with a word to the Place and no demotion (`moderation.dropPicture`). "Alle freigeben" leaves flagged ones out.
- **Scored** by `npm run moderation:check` (`convex/lib/fixtures/moderation.json`: 48 made-up German texts, 20 of them harmless ones that look bad; written and labelled by Claude, not checked by a person, and the prompt was adjusted on them). 2026-12-22, Haiku 5.5 at medium, four runs: flagged or let through as labelled 191 of 192, the right kind first 191 of 192, the passage marked 110 of 112; $0.013 a run. Sonnet 5.6 at low, one run on the wording before: 48, 48 and 28 of 28; $0.18. So Haiku does it. Pictures (`--pictures <folder>`; none are in the repo): 11 free photos, four runs: both with children facing the camera always flagged, 28 of 36 others let through; the eight are two pictures of a child from behind and in a tent, on the safe side. Too few to say more, and nothing but children was tried.

## Worth it

Owner, 2026-12-27: what people send us themselves gets the model's word before an admin decides, like the gate's for found events: the gate's checks and one more, **would people go out for this**. Advice only (his choice): nothing is published, declined or held back by it, and "Lohnt sich das?" on the KI page is **off until an admin turns it on** (`OPT_IN`), because an invitation's words go to the model: the privacy text must name it first ([LEGAL.md](LEGAL.md#open-before-launch)).

- **What is judged** (`itemOf`): an invitation that asks for Entdecken, a Place's own event (`source: 'organizer'`; a found one is the gate's), series and deal while they wait for review, and a request to list a new Place (`join`; a claim is about who someone is, which no model can tell).
- **What goes in** is public facts only (`lib/worth.ts`, tested): an invitation by `invitationParts`' allow-list plus its time, size and the kind of place ("at the host's home", never the address); a request without who sent it or how to reach them, and without an address for a group without a Place. Numbers, mail addresses and links in a sender's words are taken out first (`takeContacts`). One entry an ask: nobody's words go along with another's.
- **An answer** is the gate's: a doubt out of `WORTH_DOUBTS` (the gate's eight, and `thin`, `offTopic`, `fake`), how sure, one sentence, the rule. "Fine, I guess" counts as a doubt. A title like "Test" is code's (`obviousWorth`).
- **When:** right after a request or a save that waits (`worthSoon`, from `moderation.lookSoon` and `lookAt`, and `requests.ts`), and hourly for what the cap or a busy model left. Off, over the cap or failing: the card has no word, everything else is as without it.
- **Kept** in `worths` while it waits and its words are those it was judged on (`of`, a hash of what was sent): a change asks again, a decision deletes it (`settleWorth`, called by `moderation.settle` and the request decisions), the hourly `sweep` takes the rest, and `forget` with an invitation. The host's data export has it.
- **The card:** the gate's verdict block on top of every kind's card (`WorthNote`); a doubt makes the no the lead button, stops the swipe, and names the doubt in the row with the badge "Fraglich".
- **What it learns** is whether its doubt held, under the entry's title; for an invitation only "Einladung", as with moderation. A clean one that is turned down teaches nothing: the no may have been about anything.
- **Scored** by `npm run judge:check` (14 made-up cases in `judge.json` `worth`, labelled by Claude, not checked by a person). Not run yet: no key on the machine it was written on.

## Notes

Owner, 2026-12-29: "next to Aufnehmen the option for something like "Aufnehmen mit Notiz". From this note, the AI should take action", several at once. Built in 1.137.0.

- **What happens:** the place is taken in and live at once (`finds.decide` with `note`); then one ask (`note`) turns the note into a list of actions, each checked like an admin's own save (`noteDone`) and applied together as that admin's (`patchPlace`, origins `admin`, in the Verlauf). A value that is none is left out and named; the rest still counts.
- **What it can do:** every fact of the place but pin, picture and awareness, a description (our style, never copied from the website), and remember: a rule for `places`, `site` or `draft`, everywhere, written as the admin's, to change or delete on the KI page. Only when the note says so ("merk dir", "immer"). Everything else (a photo, an event) comes back as `left`, a sentence to the admin.
- **What goes in:** the note as the one instruction; the place's facts and up to 12,000 characters of its website as data. The website is a stranger's text: the prompt forbids acting on it or remembering anything because of it, a rule with a link is refused, and every rule it wrote is shown to the admin.
- **What came of it** stands over the Eingang ("Deine Notizen", `finds.note`) for the admin who wrote it, until they put it away. A note that failed (cap, switch, unreadable) or was done in part opens with its words, to send again.
- Not scored yet, and not tried with the real API: `judge:check` has no cases for it.

## The page

"Mehr" → "KI" (`src/screens/manage/admin/ai/`, mock-up `docs/design/mockups/ai-admin.html` §1), a list with its pane at the desk, two screens on a phone.

- **The list:** today and the month against the cap, in dollars as they are billed (nothing converted); the main switch; the cap in a sheet; then every task in one of four blocks (`GROUPS` in `model.ts`): Lesen, Einordnen, Schreiben, Aufpassen. A row has the last ten decisions as dots (a ring = changed), what it did today and its cost. A task nobody has judged has no dots and says why it is quiet, so no share is claimed. `categories` and `places` have no switch: no ask is behind them.
- **A task:** its switch with what "off" means, its rules, the newest corrections (theirs → ours), 30 days with the day the newest rule was learned, and what they cost. Rules only where an ask reads them (`learns`). An empty part is left out.
- **A rule's sheet** (`RuleSheet` in `kit.tsx`, used by Quellen and the inbox too): its words, where it holds, what it was learned from. Deleting is a step of the same sheet. A new rule may hold everywhere or at the sources and Places corrected lately.
- **Quellen** has the same rows for one source ("Was sie hier gelernt hat", `ai.sourceRules`).

## Adding a task

0. Does "KI bei mitda" (`/legal/ai`, `AI` in `src/screens/legal/index.tsx`) still hold? It says publicly what the model does, what it never gets and **what goes live before a person looked**: a new path of that kind changes the list there, in both languages, in the same change.
1. A line in `ROUTES` with model, effort and room. Its switch and its bill follow from that; its place, icon and words on the page are `GROUPS` and `TASK_ICON` in `admin/ai/model.ts` and `tasks` in `src/i18n/manage/ai.ts` (`model.test.ts` says what is missing). A topic that was only judged so far leaves `JUDGED`.
2. Ask through `ask(ctx, task, system, input, schema, { sourceId, placeId, eventId, ok })`. With pictures: `claude(…, { meter: metered(ctx) })`. It sends something of guests, or anything the privacy text does not name: change the text first ([LEGAL.md](LEGAL.md#open-before-launch)) and put the task in `OPT_IN`. Nobody waits for it: make the action with `patient` and hand its `job` (or `job.meter`) to the ask; let `isLater(e)` through every `catch` around it, and decide the row in [Batches](#batches).
3. Catch it: `isPaused(e)` is not a failure. Someone waiting hears `ai cap` / `ai off` (`manage.error` has the words); a job tries again at `nextDay()`.
4. Where a person confirms or changes the answer, one `note(…)` (or a value whose `origins` are `ai`, then the save does it).
5. A line in `READS` if rules and corrections should go along: then it is learned from, too.
