# Technical Documentation — Index

Product intent lives in [../PRODUCT.md](../PRODUCT.md). These docs explain **how** to build it. Look, motion and OS integration: [../design/README.md](../design/README.md).
Setting up, commands and the folder map: [../../README.md](../../README.md).
When the code differs from a doc, update the doc in the same change.

| Doc | Covers | Product reference |
|---|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, components, hosting, background jobs, compliance | PRODUCT §9 |
| [DATA_MODEL.md](DATA_MODEL.md) | Entities, deal tiers, place attributes, visibility rules | PRODUCT §3 P1, §4 |
| [BIN.md](BIN.md) | The bin: delete, restore for 30 days, then purge with everything that hangs off it; the sweep and the tombstone for place sources | — |
| [BACKUP.md](BACKUP.md) | The nightly encrypted copy of the live backend on the other server: what is in it, setup, restore step by step, rehearsal | — |
| [AUTH.md](AUTH.md) | Accounts: email link, Apple, Google; guest-vote claiming; deletion | PRODUCT §3 P2 |
| [SECURITY.md](SECURITY.md) | Fraud and abuse: devices, attestation, bans, fake-location checks, rate limits, admin alerts, server hardening | PRODUCT §9 |
| [SHARING.md](SHARING.md) | Vote link (A), share card + text (B), guest voting, deep links | PRODUCT §3 P2 |
| [MAIL.md](MAIL.md) | Every mail we send: one template, the logo in the mail and in the inbox (BIMI) | — |
| [SITE.md](SITE.md) | The public site: start page (`/hello`), `/about`, `/for-places`, `/help`, `/press`, `/changelog`; what `mitda.de/` shows to whom | PRODUCT §5, §13 |
| [PLACE_LINK.md](PLACE_LINK.md) | A Place's link page for its bio, `mitda.de/@name`: the page, handle, colour and links, counting, "Dein Link" in Mein Place | PRODUCT §13 |
| [SEO.md](SEO.md) | Search index rules, link previews and branded preview pictures, structured data, sitemap and robots.txt | PRODUCT §13 |
| [CONVERSION.md](CONVERSION.md) | After the vote: account, then app; store links, `/get`, link preview, funnel counts | PRODUCT §3 P2 |
| [TRANSIT.md](TRANSIT.md) | "Wie komm ich heim?": last connection home, automated | PRODUCT §3 P3 |
| [CAMPAIGNS.md](CAMPAIGNS.md) | Brand-funded deals: a brand pays for a round, venues join, the brand's poster and report | PRODUCT §12 |
| [AGE.md](AGE.md) | One self-declared age for alcohol deals and age-limited events; alcohol-free variants | PRODUCT §5, §10.4 |
| [WEATHER.md](WEATHER.md) | Weather-aware ranking, automated | PRODUCT §7 |
| [LEGAL.md](LEGAL.md) | Impressum, privacy, terms, partner terms: decisions and open to-dos | PRODUCT §10.4 |
| [ADMIN.md](ADMIN.md) | Admin area v3: inbox, trust levels, conversations with reply by mail, venue pages, digest, search | PRODUCT §7 |
| [MANAGE.md](MANAGE.md) | Venue & admin dashboard: roles, review, join/claim requests, team invites, repeating events | PRODUCT §3 P1/P5, §7 |
| [SOCIAL.md](SOCIAL.md) | Auch solo, Offene Runde (age pools), Crew, friend signals, Folgen, Listen | PRODUCT §4, §7.2 |
| [VISITS.md](VISITS.md) | "Wie war's?": the morning-after question, the hints that someone was there, what an answer does to ranking, hype and the crew line | PRODUCT §4, §7.2 |
| [FLAGS.md](FLAGS.md) | Schalter: kill switches, staged rollouts by account, surface, version, city and percent; scheduled flips; A/B experiments as day counts; the admin page and the checks | PRODUCT §11 |
| [RELEASE.md](RELEASE.md) | Releasing without breaking older app builds: deploy order, compatible backend changes, minimum version and update screen, our own update server and store builds without Expo's services, the API check | — |
| [DEVICE_TESTING.md](DEVICE_TESTING.md) | Dev-client builds on real phones without developer accounts: local Android APK, iOS IPA via GitHub Actions + Feather | — |
| [ERRORS.md](ERRORS.md) | Crash and error reports to our self-hosted GlitchTip: setup, what a report may hold, source maps | — |
| [SIMULATED_USERS.md](SIMULATED_USERS.md) | AI personas (Sonnet agents) driving the web app as guests, and the load test against a local backend | §5 |
| [HYPE.md](HYPE.md) | Social proof: which entries are "Beliebt" / "Gerade angesagt", the signals, open tracking, admin override | PRODUCT §4 |
| [CATEGORIES.md](CATEGORIES.md) | The 27 categories and the 8 groups: one list, where each is used, age rules, moving the old data | PRODUCT §3 |
| [RANKING.md](RANKING.md) | What gets to whom: editorial tier, interests, age fit; picks rail, compact rows, "Für dich" | PRODUCT §3 P4, §7 |
| [NUMBERS.md](NUMBERS.md) | How many use mitda, who is online, who comes back, what people make and use: one row per install, day counters, the admin page | PRODUCT §11 |
| [REVIEWS.md](REVIEWS.md) | Asking for a store review: the points per moment, when the system sheet may show, the Konto rows, replying to reviews | PRODUCT §11 |
| [LINKS.md](LINKS.md) | Presse & Posts: articles and Instagram/TikTok posts on pages and in Entdecken, previews read without an API key | PRODUCT §3 P4, §7 |
| [GUIDES.md](GUIDES.md) | Listen (curated lists), their authors with a public profile, and the tip line on a place or event | PRODUCT §3 P4, §7 |
| [OUTREACH.md](OUTREACH.md) | Winning Places before launch: the Place's own page `/claim/<code>` (picture release, then the account), the admin's Akquise list, what the legal check changed | PRODUCT §8, §10, P5 |
| [INVITATIONS.md](INVITATIONS.md) | Einladungen: what a person starts themselves and invites to by link; who reads the address and the names | PRODUCT §7 |
| [GIVEAWAYS.md](GIVEAWAYS.md) | Verlosungen: one pot per event, entries alone or as a group, the balanced draw, confirming and moving up, the door list; off until the legal check | PRODUCT §7 |
| [ANNOUNCEMENTS.md](ANNOUNCEMENTS.md) | Announcements: the poster card on Entdecken and on a venue's "Heute", countdowns, who sees it, the push, the editor | PRODUCT §3 P4, §12.1 |
| [DESCRIPTIONS.md](DESCRIPTIONS.md) | "Worum geht's?": free text on events, series and places; review, drafts by the model, translation | PRODUCT §7, §8 |
| [CINEMA.md](CINEMA.md) | Kino: the cinemas' programme from CineStar's feed, special screenings as found events, a showing as an event only once it is planned | PRODUCT §7 |
| [FINDS.md](FINDS.md) | Funde: sources read every hour for new events, places and changes; duplicate matching and merging; the admin queue; publishing without review per source | PRODUCT §8 |
| [AI.md](AI.md) | The model: which one does what, what it costs, the daily cap and switches, corrections and the rules learned from them, how to add a task | PRODUCT §8 |
| [SURPRISE_ME.md](SURPRISE_ME.md) | "Überrasch mich" evening builder + Kneipentour preset | PRODUCT §7 |
| [../LAUNCH.md](../LAUNCH.md) | Launch checklist: what to buy, accounts, legal, production server and app config, store listings, content, final device test | — |

## Ground rules for all agents

- **Keep it simple.** Rule-based logic before ML, managed services before self-hosting, one codebase.
- **EU hosting, GDPR first.** Collect the minimum, and keep precise locations on the device where possible.
- **Every external data source** gets: attribution (licence), a cache, a timeout, and a graceful fallback (the feature degrades, the app never breaks).
- **Everything is city-scoped** (`city_id`), even though only Chemnitz exists at launch.
- **German UI first.** All user-facing strings go through i18n from day one (EN is likely later).
