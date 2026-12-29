# Brand-funded deals ("Kampagnen")

Product: [PRODUCT.md §12](../PRODUCT.md#12-monetisation) (decided 2026-12-21). Mock-ups: `docs/design/mockups/brand-deals.html`. Built in 1.86.0, not yet seen on a device and not deployed.

A brewery or drinks brand pays for a round at the venues that join its campaign. The venue pays nothing: no goods, no fee. Only admins can create a campaign; while none exists, nothing in the app changes for anyone.

## How it works

1. **We set up a campaign** in the admin area (Mehr → Kampagnen, `/manage/admin/campaigns`): the brand's name, sentence, logo and three colours; the round (one tier: group size, the round, an alcohol-free round, age); the frame (dates, the nights and hours venues may pick from, rounds in total and per Place); who brings the goods (`delivery`: the brand with its normal delivery, or we). A new campaign is a draft; "Offen" lets venues join; "Geschlossen" stops venues joining on their own, the deals that exist run on.
2. **Or we add a Place ourselves** (1.87.0): on the campaign's page ("Place hinzufügen", a search) or on the Place's admin page ("Kampagnen"). Any published Place, also one without a venue account, on all of the campaign's nights; not on a draft, and still on a closed campaign (closed only stops venues joining on their own). `campaigns.adminJoin`, `campaigns.forPlace`.
3. **A venue joins** in Mein Place: a card on "Heute" opens one sheet (what it is, which nights, a last look, done). Joining makes an ordinary deal at its Place (the content is ours, no review), paused until the goods are there (see "Goods" below), marked with `campaignId` and carrying the brand's look (`brand`). So claiming, the staff check, age rules, the blocker, pausing and the monthly recap work as for any deal.
4. **Guests see the brand's poster**: on a Place or event page the deal block is the brand's colour, logo and sentence with our tier list inside; the hem on feed cards takes the brand's colour and logo; the claim sheet shows the logo. The screen staff check is unchanged. "Anzeige" stands on the poster until the legal check says whether it is needed.
5. **The brand reads its numbers** at `/campaign/<token>` (private link from the editor, no sign-in, not indexed): rounds given, people, Places by name, nights. No guest is named.

## Rules

- **With alcohol, only for a known 18+** (1.107.0, [AGE.md](AGE.md) rule 13), whatever age the drink itself has. Everyone else sees the round without alcohol, in plum, without logo and colours; a campaign without one is invisible to them, so its editor recommends it. Every card, row and the claim sheet carry the pill "Anzeige" and "geht auf …".
- **The terms are the campaign's.** A venue picks its nights (out of the campaign's) and can pause the deal, or remove it while no round has been given (later the rows are the brand's report and count against the total); `manage.updateDeal` refuses a campaign deal. Saving the campaign rewrites the terms of every joined deal and keeps each venue's nights.
- **Rounds.** A venue's share is its deal's cap with the period `ever`: the campaign's `perPlace` when it joins, or what we set it to later (a refill: "Anteil ändern" on the campaign's page, `campaigns.setShare`, above what it gave out and inside the campaign's rounds). Joining stops when the shares promised leave less than one `perPlace` (`lib/campaign.ts` `full`), so the total is never promised twice and needs no check at claim time. Saving the campaign keeps each venue's share; a new `perPlace` is for venues that join from then on. Only activations in front of staff by real guests count (`counted`, as a fee would); the deal keeps their number in `given` (`campaigns.countRound`, called by every write that changes what counts: an activation, an objection and its answer, a row deleted), so no list reads the rows. At most 200 venues per campaign (`PLACES_MAX`) and 1,000 rounds per venue (`SHARE_MAX`).
- **Goods (1.96.0).** The app counts rounds, not bottles, so the venue says where the goods are (`campaigns.stock`, on the round's page in Mein Place; we can say it too, the chip on the campaign's page, `campaigns.setStock`). "Ware ist da" starts the round: until then the deal is paused and its switch is hidden (`manage.setDealStatus` refuses with 'no stock'). "Ware ist alle" ends it at once (`stockOutAt`) and pushes us the count at that moment. A refill for a venue with nothing left to pour (reported gone, or all given) clears both, so the round starts again when the new goods are reported there.
- **Heads-up.** With 5 rounds left (`LOW`) the venue gets a notice (`campaign.low`) and we a push; we get another when the last round is given (`campaigns.roundGiven`).
- **When a venue's rounds are gone, its deal ends**: the activation that takes the last one pauses the deal (`redemptions.activate`), and the Place shows its own deal again. A campaign past its last date ends like any dated deal (`manage.endDeals`).
- **Next to the venue's own deal.** A campaign deal has dates, so by the tie rule (`lib/deals.ts` `pickDeal`) it is the one guests get during its hours; outside them the venue's own deal shows. shortcut: a Place shows one deal at a time, so a group can't choose between the two at the same hour; that needs the Place page to list several deals.
- **Colours are data, checked on save**: the brand's text on its colour needs 4.5:1, its mark 3:1 (`lib/campaign.ts` `lookProblem`). They are the only colours in the app that don't come from the theme.
- **Alcohol**: a campaign with an age is hidden from younger guests exactly like any alcohol deal ([AGE.md](AGE.md)); it can carry an alcohol-free round.
- **Older builds** get the deal as an ordinary plum deal (they ignore `brand`), and read the rounds left with "heute frei" (they have no words for a count that is for good).

- **Deleting** (`remove`) puts a campaign nobody joined in the [bin](BIN.md) as a draft for 30 days; one with deals is closed instead, so its numbers stay.

## Where it is

| What | Where |
|---|---|
| Table `campaigns`; `campaignId`, `brand`, `given`, `stockAt` and the cap period `ever` on `deals` | `convex/schema.ts` |
| Validation, contrast, the deal a venue gets | `convex/lib/campaign.ts` (+ test) |
| Admin functions, `offers` and `join` for venues, `report` for the brand | `convex/campaigns.ts` |
| `brand` and `rounds` on the public deal and the card teaser | `convex/lib/deals.ts` |
| Logo and look | `src/components/campaign.tsx` |
| Poster, hem, claim sheet | `src/components/deal-box.tsx`, `card-frame.tsx`, `rail-card.tsx`, `src/screens/redeem/pick.tsx` |
| Offer card, join sheet, read-only deal page | `src/screens/manage/home.tsx`, `campaign-join.tsx`, `content/deal.tsx` |
| Admin list and editor | `src/screens/manage/admin/campaigns.tsx`, `campaign-editor.tsx` |
| The page that sells campaigns, and its enquiries | `/for-brands` ([SITE.md](SITE.md#the-partner-pages)), `convex/enquiries.ts` |
| Brand report | `src/screens/site/campaign-report.tsx`, route `src/app/campaign/[token].tsx` |

## Open

- Legal: whether the poster needs "Anzeige"; what delivering alcohol ourselves means for tax and liability.
- Campaigns are offered to every venue; a limit to a region comes when a second region does.
- No message to the venue the day before its rounds run out.
- The brand pays a fixed price per campaign, invoiced outside the app.
