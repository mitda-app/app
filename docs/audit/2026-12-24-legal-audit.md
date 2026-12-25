# Legal audit: German and EU law, 2026-12-24

Written at v1.105.1. **Not a lawyer's opinion.** Texts and open lawyer questions: [../tech/LEGAL.md](../tech/LEGAL.md); this page lists what those miss or get wrong.

**How it was made.** Legal texts, docs, code and the live site read; public pictures counted through the live backend's public queries; statutes read at gesetze-im-internet.de (BGB, BDSG, DDG, TDDDG, UrhG, UWG) and gesetze-bayern.de (JMStV), and the regulators' "OH Digitale Dienste". GDPR, DSA, AI Act, CRA and KUG are from knowledge and secondary sources. Not checked: contracts, registrations and server settings outside the repo, the app on a device. "Likely" and "doubtful" are our reading.

## Cookie banner

**None needed for what the site sets today, provided the usage counting changes (2).** No ads, no third-party analytics, fonts and pictures from our own server. A banner is due the day a Meta/TikTok pixel, Google Analytics or an embedded player arrives; it then has to be as easy to refuse as to accept, and nothing may load before the yes.

## Act now: the site is public

| # | Finding | Why | Do |
|---|---|---|---|
| 1 | **204 of 214 public Places show a photo copied from Google Maps**; 14 of 15 events checked and 3 Places show a source's picture with a credit only | The photo belongs to whoever took it. Copying and publishing without a licence infringes §§ 16, 19a, 72 UrhG; a credit is no licence (§ 97: stop, damages, lawyer's fees, per picture). The browser that reads Maps hides that it is automated (FINDS.md "Looking like a person's browser"), which breaks Google's terms and makes "by accident" hard to argue. Systematic copying can also touch database rights (§ 87b) | Hide every Maps photo, stop taking new ones, fall back to brand art, Commons or a released picture. Then decide on the other source pictures. Stop the Maps reader or move to a licensed source |
| 2 | **Usage counting is on by default** and reads a device id (Android ID, keychain, browser storage) only to count | § 25 TDDDG needs consent unless the access is strictly necessary for the service the user asked for. The regulators say even simple visitor counts are not automatically part of it; ours is also there to show Places our reach. An off switch is an objection, not consent. Up to €300,000 (§ 28 TDDDG). The planned EU exemption for own anonymous counting is not law | Off until a yes (one question in setup), or count without reading anything from the device. Privacy §§ 2, 3, 6 change with it. The same question for impression rows and experiment counts |
| 3 | **Unasked mails to Places** (Akquise, channel "mail") | Advertising by mail needs prior express consent, businesses included (§ 7 Abs. 2 Nr. 2 UWG). Warning letter, injunction, costs | Remove "mail" except as an answer. Post, visits stay |
| 4 | **Processing contracts** the privacy text says exist: dashserv has none on file, others unticked | Art. 28 DSGVO; and the text would be untrue | Sign and file, dashserv first (it holds everything). No contract: move the data |

## Before launch

| # | Finding | Do |
|---|---|---|
| 5 | **No GDPR paperwork in the repo**: record of processing (Art. 30), security measures (Art. 32), weighing of interests for every lit. f use, breach plan (72 h, Art. 33), a routine for requests (one month, Art. 12) | Write them. The privacy text is most of the record already |
| 6 | **Impact assessment (Art. 35) and data protection officer.** Users from 14, taste profiles, nights out, meeting strangers: an assessment is likely, or at least a written reason why not. If one is needed, § 38 Abs. 1 S. 2 BDSG demands an officer **whatever the headcount**, and privacy § 1 ("müssen wir nicht benennen") is wrong. A draft law would drop this; it is not passed | Do the screening first; then name an external officer or keep the reasoning |
| 7 | **Crew sharing is on by default** (`crewVisible ?? true`): saves, follows and plans, also for 14 to 17-year-olds | Art. 25(2): the default must be the private one. Ask once, or off for under 18 |
| 8 | **"Wie war's?" keeps three years of where someone was at night.** A queer party, a faith or party event can reveal Art. 9 data, which lit. b and f do not carry | Months, not years; keep the derived taste only; leave such events out |
| 9 | **Alcohol deals visible to unknown ages** in an app from 14 | § 6 Abs. 5 JMStV: alcohol ads must not address minors; § 24: up to €500,000, for some breaches €2 million. **Corrected 2026-12-25:** the rule bans aiming at minors, appealing to them and showing them drink, not that a minor can see it. Deals stay on the first view; see the solutions below |
| 10 | **No youth protection officer.** § 7 JMStV asks for one, named on the site, when an offer has content that can impair minors. Whether ours does is open. Under 50 staff, joining a self-regulation body (e.g. FSM) replaces it | Lawyer question; fix (9) first, it decides most of it |
| 11 | **Withdrawal right.** LEGAL.md says none is due because data only serves the service (§ 312 Abs. 1a S. 2 BGB). The exception needs *exclusively*; we also use redemptions to show Places and brands results. Doubtful. Without it: withdrawal notice, and since 2026-06-19 a "Vertrag widerrufen" function (§ 356a BGB) | Lawyer question; a short notice and a function beside "Konto löschen" is the cheap safe side |
| 12 | **Paid campaigns.** The feed card's hem says only "geht auf {Marke}"; "Anzeige" stands on the deal's page. /for-brands promises it on the card. Privacy says "Wir haben keine Werbung", terms § 5 says nobody pays for placement while a deal counts in the ranking | § 5a Abs. 4 UWG, § 6 DDG. "Anzeige" on the hem and claim sheet, both texts changed, campaign deals out of the ranking bonus, all before the first campaign |
| 13 | **Open-source notices are missing.** MIT, BSD and Apache ask for the copyright and licence text with every copy; `/legal/credits` leaves the software out on purpose | A generated licence file inside the app bundle and the web build. It need not be promoted, but it cannot be left out |
| 14 | **Apple answers**: `userGeneratedContent: false`, though names, invitations in Entdecken and open rounds are user content | Correct it before submitting. A wrong answer can get the app refused or removed. EU trader status too |
| 15 | **Scraping and AI reading**: no check for a site's machine-readable opt-out (§ 44b Abs. 3 UrhG), browser user agent | Read robots.txt and TDM reservations, name ourselves honestly, keep to facts |
| 16 | **Partners are personally liable.** A GbR's partners answer with everything they own. The plan already says no money before a legal entity | UG or GmbH before launch, liability insurance that covers copyright and data claims, a written partners' agreement. Every contract, the Impressum and the store accounts move with it |
| 17 | Trademark search for "mitda", trade registration (not recorded in the repo) | Search before spending on the name |
| 18 | `threads`, `messages`, `inboundMail` never deleted | Pick a period, build the cleanup |

## Later, or when something changes

- **Cyber Resilience Act.** Apps are products with digital elements. Since 2026-09-11 actively exploited holes and severe incidents must be reported (first warning within 24 h); the rest applies from 2027-12-11 (risk assessment, component list, updates, CE marking). Ask whether we already act commercially. Cheap now: a security contact (`/.well-known/security.txt` is a 404) and a one-page incident plan.
- **AI Act.** Art. 50 applies since 2026-08-02. No chatbot, no deepfakes; texts reviewed by a person are the safe case, so keep that review, above all where a source publishes on its own. Keep a note on how the team learned to use AI (Art. 4).
- **Creators and authors.** Paid posts need "Werbung" and a written contract with usage rights. Fees to freelance creatives can owe Künstlersozialabgabe (5.0 % in 2027; 2026 threshold €1,000 a year).
- **Fees for Places.** Separate agreement, terms, VAT, 2 months' notice. P2B rules still apply; their repeal is only proposed.
- **Tickets or money through us.** Payment law (use a licensed provider), order button, refunds, platform tax reporting (DAC7), accessibility.
- **Accessibility (BFSG).** Services of businesses under 10 people and at most €2 million are exempt. Lost with growth.
- **DSA.** Notice and reasons are built. Statements of reasons and the duty to report threats to life (Art. 18) apply at any size; more applies past small-enterprise size.
- **Our social channels** need their own imprint link and a privacy section (joint responsibility with the platform).
- **Bringing alcohol to venues ourselves**: ask about licence, tax and liability first.
- **Giveaways**: conditions of entry each time.

## What can cost money

| Who | What | Ceiling |
|---|---|---|
| Photographers, picture agencies, venues | Warning letter, damages per picture | No cap; the most likely bill |
| Competitors, consumer and trade associations | Warning letter for unfair competition | For missing information duties and GDPR breaches competitors of firms under 250 staff cannot claim their costs (§ 13 Abs. 4 UWG); associations can |
| Saxon data protection authority | GDPR | €10 or 20 million, or 2 or 4 % of turnover. For a firm this size far less, often an order first |
| Same | § 25 TDDDG | €300,000 |
| Media authority | Youth protection | €500,000, some breaches €2 million |
| Authority | Impressum | €50,000 (§ 33 DDG) |
| People concerned | Damages | Art. 82 DSGVO, per person |

## In order

Impressum, DSA contact, notice form, data export, deletion, double opt-in for the waitlist, changed-terms flow, processor list and picture credits for Commons and map data.

## Proposed solutions (2026-12-24, not decided, nothing built)

| Topic | Proposal | What is lost |
|---|---|---|
| Maps photos (1) | One rule in `imageFor` treats a Maps credit as no picture; stock photo or brand art shows. Refill: claim page, our own photos of fronts from the street (§ 59 UrhG) taken on Akquise visits, Commons | Pictures, until refilled |
| Counting (2) | Daily count from the request itself: IP + user agent hashed with a salt thrown away each night, no device id. Return from accounts and the two stores' own statistics | Return and weekly/monthly numbers of guests |
| Mails (3) | "mail" needs a recorded yes (their mail, a visit, their address typed on the claim page) | Cold mails |
| Paperwork (5, 6) | One short record beside the schema, and a check that fails when a table is missing in it; the assessment screening in the same file. Art. 30 is about to be limited to high-risk processing under 1,000 staff (Parliament agreed 2026-11-24, Council pending) | — |
| Alcohol deals (9) | **Built in 1.107.0** ([AGE.md](../tech/AGE.md) rules 13 to 15), with "Anzeige" on the cards (12). Stay visible to everyone of unknown age, as the owner needs. "ab 16" / "ab 18" on the card itself (`DealHem` shows none today); with an alcohol-free variant, both in one line until the age is known; plain words, no youth talk, nobody drinking; known minors see the variant or nothing (built); the first tap asks (built). Drinks brands' paid campaigns only to a known 18+ (PRODUCT §12 says so, `dealFor` treats unknown as fitting) | Reach of drinks brands' campaigns |
| Crew (7) | On for known adults and said once; off under 18 or age unknown | — |
| "Wie war's?" (8) | **Leave it** (corrected 2026-12-25; the owner needs the data and changes nothing that is not necessary). Three years are defensible because "Dein Revier" shows a person their own nights; the ranking itself reads only the 50 newest (`taste.ts`). Write that reason into the record, ask the lawyer about Art. 9, and add ratings to privacy § 6: "Beliebt" counts "War super" (`hype.ts`), the text does not say so | — |
| Withdrawal (11) | One page "Vertrag widerrufen" with a receipt mail, prefilled and tied to account deletion when signed in; notice in the terms; terms § 1 makes a contract only with an account | — |
| Campaigns (12) | Hem: "Anzeige · geht auf {Marke}"; factor `deal` = 1 for a deal with a brand; privacy and terms § 5 say it | The ×1.2 for paid rounds |
| Licences (13) | Generated file of copyright lines and licence texts without package names, inside app and web build. No npm package forces our code open; native libraries not scanned | — |
| Apple (14) | UGC and messaging "yes": Apple lists both from 4+. Alcohol "infrequent" already makes it 13+, so the rating stays. New questions (social media, shared location) to answer | — |
