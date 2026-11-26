# Ranking: what gets to whom

Product context: [../PRODUCT.md §3 P4](../PRODUCT.md) (complete *and* editorial). Owner decisions: 2026-11-26.
Goal: a 19-year-old and a 35-year-old open the same city and each sees what suits them first, and a place that is honestly not worth a visit is still in the app, just never recommended.

## Principle

**Ranking changes how prominent something is, never whether it exists.** Everything stays in the list, the map and search.

`score = quality × fit × context` (`convex/lib/rank.ts`, pure, shared by server and client, tests next to it).

| Part | Signal | Source | Effect |
|---|---|---|---|
| Quality | `tier`: `highlight` / `normal` / `listed` | Admin, per place (local knowledge). An event takes its place's tier unless an admin sets its own. | ×1.5 / ×1 / ×0.5. `listed` is never a pick. |
| Fit | The viewer's chosen interests | `users.interests` (setup, account). "Everything" and guests = no preference. | Match ×1.5, no match ×0.8 |
| Fit | Age prior: `fitAgeMin` / `fitAgeMax` on events ("suits best") | Admin now; an LLM pass at scrape/publish time later (step 3). | Inside ×1.2; outside −10 % per year, floor ×0.4. **Ignored when an interest matches.** |
| Context | Deal, crew signal, weather badge, free + viewer under 20 | Already in the feed rows | ×1.2, ×1.5, rain ×0.6 / sun ×1.2 / cold ×0.9, ×1.2 |
| Context | Hype: `proof` is `angesagt` / `beliebt` ([HYPE.md](HYPE.md)) | Hourly job | ×1.3 / ×1.15. Below an interest match on purpose. |

Outside the legal age ([AGE.md](AGE.md)) the score is 0; the card is greyed as before.

**The ladder:** what the person does > what they chose > the age prior. A 19-year-old who picked "Kultur" gets the Mikwe exhibition on top; one who didn't finds it in the timeline only. Behaviour (saves, plans, follows correcting the prior per age group) is step 5 and not built yet.

`fitAge*` is soft and separate from `ageMin` / `ageMax`, which are legal limits shown as badges.

## Where it runs

The feed queries stay viewer-independent (one cached result for everyone): they return `tier` and `fitAge*`, and the **client** scores with the viewer's age (which may live only on the device) and interests. Only the places query uses the tier on the server, because it cuts to 30 rows.

## What the user sees (Entdecken)

The front page (owner, 2026-11-26, replaces the "Nach Zeit / Für dich" switch and the compact rows):

- **The lead:** this week's Drop when there is one, otherwise the best-scoring pick as one big poster card.
- **"Für dich" rail:** up to 5 **picks** (score ≥ 1.2, not `listed`), each with its reason ("Dein Ding: Musik", "Gerade angesagt", "Tipp der Redaktion", or the crew line). Named **Empfohlen** when we know neither age nor interests, since then it is editorial, not personal. The age question is the rail's last card.
- **"Mit Gruppendeal" rail:** the day's events with a deal, from 2 on.
- **The timeline:** every event of the day by start time, as uniform rows. The score decides what gets a poster above, never how big a row is.

Venues never see a tier, and nothing in the app marks an entry as demoted.

## Admin

- Place form (Inhalte → Orte): **Einordnung** Highlight / Normal / Nur gelistet (`admin.updatePlace`).
- Event form, admins only: own tier or "Wie der Ort", and "Passt am besten für" age from–to (`admin.rankEvent`, audited). Saved separately, so a venue's edit never changes it.

Money never buys a tier: deals count in *context*, the tier is editorial.

## Not built yet

| Step | What |
|---|---|
| 3 | LLM pass over title + description at scrape time and on publish: proposes `fitAge*` and "long-running"; admin override wins |
| 4 | Long-running exhibitions as "läuft noch bis …" instead of a daily event |
| 5 | "Weniger davon", and behaviour per age group correcting the prior |

The weights are first values: tune them in `rank.ts` once there is usage data.
