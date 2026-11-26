# Technical Documentation — Index

Product intent lives in [../PRODUCT.md](../PRODUCT.md). These docs explain **how** to build it. Look, motion and OS integration: [../design/README.md](../design/README.md).
Status: design proposals, no code yet. When code exists and differs from a doc, update the doc in the same change.

| Doc | Covers | Product reference |
|---|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Stack, components, hosting, background jobs, compliance | PRODUCT §9 |
| [DATA_MODEL.md](DATA_MODEL.md) | Entities, deal tiers, place attributes, visibility rules | PRODUCT §3 P1, §4 |
| [AUTH.md](AUTH.md) | Accounts: email link, Apple, Google; guest-vote claiming; deletion | PRODUCT §3 P2 |
| [SHARING.md](SHARING.md) | Vote link (A), share card + text (B), guest voting, deep links | PRODUCT §3 P2 |
| [TRANSIT.md](TRANSIT.md) | "Wie komm ich heim?": last connection home, automated | PRODUCT §3 P3 |
| [AGE.md](AGE.md) | One self-declared age for alcohol deals and age-limited events; alcohol-free variants | PRODUCT §5, §10.4 |
| [WEATHER.md](WEATHER.md) | Weather-aware ranking, automated | PRODUCT §7 |
| [MANAGE.md](MANAGE.md) | Venue & admin dashboard: roles, review, join/claim requests, team invites, repeating events | PRODUCT §3 P1/P5, §7 |
| [SURPRISE_ME.md](SURPRISE_ME.md) | "Überrasch mich" evening builder + Kneipentour preset | PRODUCT §7 |

## Ground rules for all agents

- **Keep it simple.** Rule-based logic before ML, managed services before self-hosting, one codebase.
- **EU hosting, GDPR first.** Collect the minimum, and keep precise locations on the device where possible.
- **Every external data source** gets: attribution (licence), a cache, a timeout, and a graceful fallback (the feature degrades, the app never breaks).
- **Everything is city-scoped** (`city_id`), even though only Chemnitz exists at launch.
- **German UI first.** All user-facing strings go through i18n from day one (EN is likely later).
