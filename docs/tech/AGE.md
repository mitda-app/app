# Age & alcohol

Product context: [../PRODUCT.md](../PRODUCT.md) §5 (audience 14–27) and §10.4 (youth protection). Decided by the owner on 2026-11-26.

**Goal:** show as much as possible to everyone, keep alcohol offers away from people who say they are too young, and never add a step to sign-up.

## Rules

1. **One age value for everything.** The user gives **birth month + year** once. It decides alcohol deals *and* events with an age limit. No full birth date, no OS age signal (owner: it can be wrong and then hides content).
2. **Every item has "from" and "to".** Events, series and places: `ageMin`, `ageMax`, both optional (none = for everyone). Any whole year up to 99: the usual 14 / 16 / 18 / 21, and an Ü30 or Ü40 party (the pickers offer these as chips and take any other age typed; `checkAges` in `convex/lib/manage.ts`). A place's is the house's own rule, set by the Place or an admin in its fact editor, live at once (1.84), or read off its own website where that states it ("Einlass ab 18"; 1.121.0, only while nobody set one). Deals: `ageMin` (16 = beer, wine, sparkling wine; 18 = spirits; unset = no alcohol).
3. **Three states of a viewer:**

| State | What they see |
|---|---|
| **Unknown** (never answered) | Everything with full text ("Shots für alle"), age badges on events. An alcohol deal says who it is for on the card itself: the pill "Ab 18" behind the perk, and with a variant the line "sonst 1× Runde Limo". A brand's round with alcohol is not shown (rule 13). An alcohol deal's details (tiers, how to redeem) open only after the question. |
| **Known** | What fits. A deal they are too young for is swapped for its **alcohol-free variant**; without one, the deal is not shown. Events and places that don't fit are **greyed out with the badge** ("ab 18", "bis 17"), still tappable, and never a pick of "Für dich". |
| **"Lieber nicht"** | Not stored: stays unknown. The alcohol deal stays closed; the next tap asks again. |

4. **When we ask.** Never at sign-up or in setup.
   - **Required:** the first tap on "Deal ansehen" of an alcohol deal.
   - **Voluntary:** one dismissible card in the feed ("Sag uns, wann du geboren bist, dann zeigen wir dir, wo du auch reinkommst."). Dismissed once = gone.
   - Changeable and removable any time in the account screen.
5. **A plan follows its planner.** Share card, link preview and vote page show deals the way the planner may see them: a planner under 18 gets the alcohol-free variants in the plan. A guest on the vote page who is known to be too young gets the alcohol-free variant as well.
6. **Venues decide the deals.** The deal form has a required choice (no alcohol / beer, wine, sparkling wine / spirits), pre-selected from keywords in the text, and an optional alcohol-free variant. An answer below what the text sounds like ("Kein Alkohol", "1 Runde Shots") is refused by the server (`checkDeal`, 'alcohol unclear') until the venue confirms it (`ageSure`, not stored).
7. **The venue checks the ID.** Our answer is self-declared and may be a lie; that is accepted. At redemption staff see "Alkohol: Ausweis checken" (when redemption is built).
8. **Pushes and the Wochenend-Drop** name alcohol only for users known to be 18+. Users known to be under 16 get no marketing pushes (GDPR Art. 8). Applies when push sending is built.
9. **Ads by channel** (marketing, not code): alcohol deals only in ads targeted 18+ and on posters in bars, clubs and at the university; campaigns near schools use motifs without alcohol.

10. **Open rounds have two age pools** (under 18 / 18+) that never see each other; a round needs a known age. See [SOCIAL.md](SOCIAL.md#offene-runde). The first birth date an account gives is kept (`users.birthLocked`, also after removing the answer): a later one must land in the same pool, else `age locked` and the age sheet says to write to us ([SECURITY.md](SECURITY.md#age-pools)).

11. **People-to-people features start at 14** (owner, 2026-12-07; `MEET_MIN_AGE` in `convex/lib/social.ts`). Someone who is under 14 by their stated birth month has no rounds and no crew: no crew link, no "Ich bin heute unterwegs", no crew signals in either direction, no crew plans, no crew pushes. Everything else in the app stays. After voting on the same plan, under-18s and everyone else are not offered to each other as crew (`mayAsk`, [SOCIAL.md](SOCIAL.md#crew)). Enforced on the server: `requireReady` (rounds) and `requireCrew` (crew) throw `too young`, the round queries return nothing, and `crewOf` is empty for them and leaves them out of everyone else's crew. An unknown age is not too young: the crew never asked for one, and rounds ask for it anyway. Said once and plainly where the person meets it: the age sheet opened for a round ("Runden und Crew gibt’s ab 14. Alles andere geht."), a round link, a crew link and the crew page. The event page shows them no round section. Like every age here it is self-declared (rule 7); the lock of rule 10 keeps the pool, not this limit. Someone who was in a round before the rule, or says they are under 14 later: the round's actions (`say`, `live`, `answer`, `update`, `kick`) refuse them, pushes and live updates skip them and the others no longer see them (`visibleIds`); only leaving and *Melden* stay open. The one-off `rounds.dropYoung` (internal; `npx convex run rounds:dropYoung`, safe to run again) takes such members and requests out and closes the rounds such a person hosts, telling the others "Die Runde fällt aus".

12. **Überrasch mich builds for the planner's age** (1.45; [SURPRISE_ME.md](SURPRISE_ME.md#v4-145)). The age goes to `surprise.build`, which is personal anyway. Unknown: everything. Known under 18: no stop that does not fit (an event's own rule; a place's own age lock, and without one its kind stands in: a club from 18, a bar or beer garden from 16), the evening ends at midnight, deals count only as their alcohol-free variant, and there is no Kneipentour. The yes/no plan made from the evening follows rule 5.

13. **An alcohol deal stays on the first view** (owner, 2026-12-25). § 6 Abs. 5 JMStV bans alcohol advertising that is aimed at minors, appeals to them in particular or shows them drinking; it does not ban that a minor can see it. So the deal shows, with its age beside it as a pill (`Badge` with `on`; owner, 2026-12-25), "(ab 18)" only inside a sentence (`ageNote`, `perkFrom` in `src/utils/deal-note.ts`, everywhere a perk is worded for an unknown age; a text for the group and an Instagram story always say it).
    **Exception:** a round with alcohol that a brand pays for ([CAMPAIGNS.md](CAMPAIGNS.md)) is plain alcohol advertising: only for a known 18+, also when it is beer (`dealFits` in `convex/lib/age.ts`, asked by the client, plans, the evening engine and `redeemPerk`). Everyone else gets its alcohol-free side as an ordinary plum deal, pill "Anzeige" and "geht auf …", without the brand's look; without that side, nothing.
14. **Wording.** A deal or campaign with alcohol is refused when its texts call for heavy drinking (flat rate, saufen, drinking games) or speak to minors (Schüler-, Abi-Party): `badAlcoholWords` in `convex/lib/alcohol.ts`, error `bad alcohol words`. In our own posts and pictures: nobody drinking, no school or youth themes; ads outside the app by rule 9.
15. **The alcohol-free variant is recommended,** never forced: the form says why and fills one in with a tap ("Vorschlag übernehmen"); every template with alcohol brings one.

## Data

| Where | Field | Notes |
|---|---|---|
| `deals` | `ageMin?: 16 \| 18` | Replaces `requiresAge18` (still read for old rows: `true` = 18) |
| `deals` | `titleAlcoholFree?: string` | Set = the deal has an alcohol-free variant |
| `deals.tiers[]` | `perkAlcoholFree?: string` | Tiers without it are left out of the variant. The variant shows no prices and no description |
| `events`, `eventSeries` | `ageMax?: number` | Next to the existing `ageMin` |
| `places` | `ageMin?`, `ageMax?` | The house's age lock (1.84); the fact `age` of a place (`facts.patchPlace`, null clears an end) |
| `users` | `birthYear?`, `birthMonth?` | Synced from the device after sign-in |
| device (guest store, keychain) | birth month + year | For people without an account |
| device (app store, gone on reinstall) | card dismissal | `src/utils/app-store.ts` |
| `plans` | `dealAge?: number` | The planner's age, stored only when under 18 |

Age is computed **conservatively** from month + year: a birthday counts from the first day of the month *after* the birth month.

## Code

- `convex/lib/age.ts`: pure functions used by server and client (`ageAt`, `fitsAge`, `dealFor`), with tests.
- Queries return both variants of a deal; the client picks with the viewer's age, so queries stay cacheable. Only plans apply the planner's age on the server.
- Client: `useAge()` (device + account), the age sheet (`/age?from=deal|round`: the copy leads with the opener's feature, the rest on the side; feed card and account open it plain), the gate inside `DealBox`.

## Open

- A place's age lock does not reach its events: an event without a limit of its own at an 18+ place shows no badge (found events at a bar or club still get the house rule "ab 16", `nightAge`).
- The map, plans and the vote page do not grey a place outside the viewer's age yet; the feed, the lists' rows and the place page do.
- The readers take a source's minimum age only up to 21: an "Ü30" on a scraped page is set by hand.

- Legal review before launch: are rules 13 to 15 enough for an app from 14 (JMStV §6(5))?
- Birthday moment ("Du bist 18. Die Deals jetzt auch.") once pushes exist.
- Campaign links that start in the alcohol-free view (school/holiday campaigns).
