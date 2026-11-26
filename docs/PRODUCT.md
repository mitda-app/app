# Product Brief — mitda

> Source of truth for *why* this product exists and *what* to build first.
> Coding agents: read this before writing code. If a task conflicts with this brief, ask the owner instead of guessing.
> Status: building MVP slice 1 (Discover feed). Last updated: 2026-11-25 (v2).

## 1. One-liner

**Going out in Chemnitz, built for groups.** Find something to do, get a group deal, and get home again, with the planning staying in the group chat where it already happens.

We don't win on one feature. We win on a **combination of pillars (§3) that no competitor has together**, plus local relationships that big platforms can't copy quickly.

## 2. Competitive landscape

| Competitor | Their position | Their weakness we exploit |
|---|---|---|
| **Rausgegangen** (active in Chemnitz) | Culture/event calendar + tickets, own "Geheimkonzerte" | Single-person browsing, ticket-centric, focus on big events. Nothing for groups, deals or getting home. |
| **NeoTaste** (not in Chemnitz yet, market leader elsewhere) | Restaurant deals via **subscription** | Biggest public complaints: free trial turning into a yearly plan, cancellation trouble, few partners outside big cities, restaurants refusing deals. → We are **free, no subscription, ever**. |
| **Qrush** | Club/nightlife events | Nightlife only, no groups/deals |
| **Familienapp Chemnitz** | Family events | Families only |
| Eventim, eventfinder, meinestadt, allevents | Ticketing/aggregators | Generic, not local |
| **WhatsApp** (incl. native polls) | Where groups actually plan | No content, no deals, no info. **We complement it, we don't replace it.** |

Lesson from failed social-planning apps (HN/TechCrunch): "empty room syndrome" and cold start kill them, because the app is useless until friends are on it. **Design rule: the app must be useful to ONE person (the planner) even if nobody else in the group installs it.**

## 3. Differentiation pillars

### P1 — Group-native deals (core business pillar)
Deals designed for groups, not individuals. Examples:
- **Tiered group deals:** e.g. "4 people → free round of shots, 8 people → reserved table + pitcher". **Each venue defines its own tiers, perks and conditions freely.** We don't impose a fixed scheme, so the data model must stay flexible (see [tech/DATA_MODEL.md](tech/DATA_MODEL.md#deal)).
- **Weak-night fillers ("Dienstags-Retter"):** venues post last-minute deals for empty weekday nights. That's our B2B pitch. Rausgegangen sells tickets to already-full events. **We fill empty tables.** Venues can measure the value (redeemed groups), which makes the sales conversation easy.
- **Free for users, no subscription.** Venues pay later per redeemed group or for visibility (performance-based). Users never pay for deals.
- **Redemption must be trivial for staff:** the planner shows a code on their phone, staff confirm the headcount with one tap. Only the planner needs the app.

### P2 — Sharing: link first, WhatsApp-native as fallback
Owner insight: many people don't want to click links or switch apps when WhatsApp polls work. But the link is what brings in registrations. So we offer both, with a clear hierarchy:
- **Option A — "Share vote link" (primary, visually highlighted, recommended):** friends vote on a fast web page without an account. After voting they get a soft prompt to register (benefits: get the result, a reminder, see deals). This is the growth engine.
- **Option B — "Share as image/text" (secondary, visually muted):** a **share card image** (options, time, price, deal, small brand mark) + **pre-formatted text**. The group votes with WhatsApp's own poll. WhatsApp's share intent can't pre-fill native polls, so the user turns the text into a poll in one step.
- Growth comes from the link (A) and from branding on share cards (B).
- The app's value is **before** (finding/composing) and **after** (deal, reservation, getting home) the vote.
- Technical design: [tech/SHARING.md](tech/SHARING.md).

### P3 — "Wie komm ich heim?" (getting there and back)
A real pain for the surrounding region (Erzgebirge, Mittweida, Zwickau) and students without cars:
- Show the **last public-transport connection home** for each event/place.
- Later: midpoint finder for groups from different places, taxi/sharing hints.
- No competitor does this. It's fully automatable: open timetable data (Germany-wide DELFI GTFS incl. regional trains, VMS GTFS) and a self-hosted open-source routing engine (MOTIS). Technical design: [tech/TRANSIT.md](tech/TRANSIT.md).

### P4 — Hyperlocal completeness + editorial voice
- We cover what big platforms miss: Studentenclubs, Kneipenquiz, Vereinsfeste, flea markets, open mics, free events ("Kostenlos heute").
- **Weekly "Wochenend-Drop"** (e.g. Thursday 17:00): 5 curated picks with personality. A ritual builds a habit and gives a clear push-notification moment. The editorial voice is local and witty, and it's part of the brand.

### P5 — Local relationships (moat)
In-person relationships with venues, Studentenclubs, Fachschaften and Vereine. Large platforms don't send people into Chemnitz bars. This is slow to copy. When NeoTaste arrives, venues should already be ours.

## 4. Social proof without the "ghost town" effect

Low numbers ("2 votes", "1 comment") make the app look dead. Rules:
- **No raw vote/like/attendee counts are shown publicly** until a per-item threshold is reached (initial value: 20, configurable). See [tech/DATA_MODEL.md](tech/DATA_MODEL.md#visibility-rules).
- Use **qualitative signals** instead: "Beliebt", "Geheimtipp", "Neu", "Heute fast ausgebucht" (only when it's true; venue-provided).
- **Friend-scoped signals** are fine at any number ("2 friends are going").
- **Curated picks** (P4) carry social proof at launch instead of crowd numbers.
- **Built (v1, 2026-11-26):** "Gerade angesagt" and "Beliebt" are computed hourly from what people save, plan, redeem and open, relative to the city (top tenth, at least 5 people); "Geheimtipp" is editorial; admins can override. In-app only, no push. "Heute fast ausgebucht" is not built. Design: [tech/HYPE.md](tech/HYPE.md).
- **Comments:** not in the MVP (also for moderation/DSA reasons). Add them once there's enough activity and moderation tooling.

## 5. Target users (priority order)

1. **Gen Z, 14–27** (owner decision 2026-11-26; before: 18–30). Bored, "hier ist tote Hose", nobody knows what's on. Core within it: students and young adults. TU Chemnitz has ~10k students. **The Erstiwoche (start of semester) is the yearly acquisition peak.** New students know nothing about the city and want to meet groups. Partner with Fachschaften/Studentenclubs.
2. **Venues and organizers**: bars, clubs, Studentenclubs, cultural venues. They want full weak nights.
3. **People from the surrounding region** coming into town (P3).
4. Later: families, tourists.

## 6. MVP scope

1. **Discover:** a "Tonight / This weekend" feed of events + places, with filters (free, deals, category). Map + list.
2. **Compose & share:** pick 2–5 options → vote link (primary) or share card + WhatsApp text (secondary) (P2).
3. **Group deals:** a small set of hand-signed partner venues, with simple code redemption (P1).
4. **Wochenend-Drop:** a weekly curated list + push notification (P4).
5. **Organizer submission form** (under 60 s), admin review before publishing.
6. **Social proof rules** from §4 from day one.

**P3 (getting home) is the first post-MVP feature**, or part of the MVP if transit data turns out easy to get.

**Non-goals for MVP:** comments, ticket sales, paid visibility, multiple cities, in-app chat, public profiles and followers between people, ML recommendations, user subscriptions (never). (The crew of §7.2 is not a friend graph: nobody adds anybody, and nothing but removals is stored.)

## 7. Feature ideas — status after owner review (2026-11-25)

| Idea | Status | Notes |
|---|---|---|
| **"Überrasch mich"** | ✅ Approved, high priority, v1 built | The group sets budget + vibe + time, and the app builds a full evening (e.g. food → bar → event) with deals at each stop. Design: [tech/SURPRISE_ME.md](tech/SURPRISE_ME.md). |
| **Kneipentour generator** | ✅ Approved, **not a prominent feature** | Built on the same engine as Überrasch mich (preset "bars only, 3–4 stops"). Surfaced subtly: a chip inside Überrasch mich and a "Mach eine Tour draus" link on bar pages. No tab or main-menu entry of its own. |
| **Tiered group deals** | ✅ Approved | Fully venue-specific (see P1). |
| **Weather-aware feed** | ✅ Approved, v1 built | Fully automated via DWD open data. Design: [tech/WEATHER.md](tech/WEATHER.md). |
| **Filters** (free, alcohol-free, deals, indoor, …) | ✅ Approved | Part of the MVP Discover feed. |
| **Personal ranking** ("Für dich") | ✅ Approved 2026-11-26, v1 built | Everything stays in the app; an editorial tier, the person's interests and an age fit decide what becomes the lead or a pick in the "Für dich" rail; the timeline below always lists everything by time. LLM tagging, long-running exhibitions and "Weniger davon" follow. Design: [tech/RANKING.md](tech/RANKING.md). |
| **Erstiwoche kit** | ✅ Approved | Onboarding for new students: city starter route (generated by the Überrasch mich engine), group deals for new groups of friends, Fachschaft partnerships. Timed to semester start. |
| **Chemnitz-Pass (stamp card)** | 🤔 Open, needs motivation design | See §7.1. Post-MVP. |
| **Venue & admin dashboard ("Mein Laden")** | ✅ Approved, building v1 | Venues manage places, events, deals and their team in the app and on the web; new venues ask to join or claim their listing; admins review. Design: [tech/MANAGE.md](tech/MANAGE.md). Statistics ("how many groups came via us", the basis of monetisation) come later with redemption. |
| **Social features** | ✅ Approved 2026-11-26, v1 built | Auch solo, Offene Runde, Crew, friend signals, Folgen, Listen. See §7.2 and [tech/SOCIAL.md](tech/SOCIAL.md). |
| ~~Stammtisch mode~~ | ❌ Rejected | The owner doesn't expect it to work. |

### 7.1 Chemnitz-Pass: what makes people collect?

A stamp card alone motivates nobody. The levers, in order of expected strength:

1. **Collect as a group, not alone (fits P1).** The whole group fills one card together, and the reward is for the group ("your group visited 5 new bars → round on the house at bar #6"). It's social, and it creates a reason to go out again.
2. **Themed, time-limited sets instead of one endless card.** E.g. "Biergarten-Sommer: 5 beer gardens until 31 Aug" or "Kulturhauptstadt-Erbe: 6 spots". Limited time creates urgency, and a small set feels achievable.
3. **A tangible reward co-funded by venues** at completion (free drink, entry). It only counts **first visits**, so venues get new guests rather than regulars.
4. **Identity and status:** a yearly shareable recap, "Dein Chemnitz-Jahr" (Spotify-Wrapped style: places discovered, groups, top neighbourhood). This doubles as a viral share moment every December.
5. **Discovery itself:** "You've only seen 12% of Chemnitz's bars" shows progress toward something.

**Verification:** stamps only via a code at the venue (staff-shown QR or linked to a deal redemption). GPS check-ins are too easy to fake. Keep it post-MVP, and test with one themed set first.

### 7.2 Social: going out with people, without a social network

Owner decision 2026-11-26. Six features, each useful to one person on day one and none with a public number (§4):

| Feature | In one line |
|---|---|
| **Auch solo** | Badge and filter for things you can go to alone. Needs no other users. |
| **Offene Runde** | A group at an event takes people in ("Wir sind 3, noch 2 Plätze"). The group deal is the hook: "Noch 2 bis zur Freirunde". **Under-18s only meet under-18s, adults only adults.** No chat; the host answers each request. |
| **Crew** | The people you plan with, found by themselves from vote links. No search, no friend requests. |
| **Friend signals** | "Lena und Max haben’s auf dem Schirm" on cards, from the crew's saves and votes. Can be switched off. |
| **Folgen** | Follow a place; one push per new event and deal there. |
| **Listen** | Save events and places; share a list by link, readable without an account. |

Not built on purpose: public profiles, followers between people, an activity feed, comments, chat. Sign-up is asked at the moment it buys something (join a round, save, follow), never as a wall. Details, rules and open points: [tech/SOCIAL.md](tech/SOCIAL.md).

Validate every idea with real users before building.

## 8. Content supply

1. Manual curation by the founder (first ~200 places, weekly events).
2. Organizer self-service.
3. Permitted structured feeds (venue iCal/RSS, public city data).
4. **No blind scraping** of other platforms, because texts/images are copyrighted. Store facts only and link to the source.

Every event has: source, last-verified timestamp, cancel/hide flag.

## 9. Platforms & architecture

Summary: one Expo codebase (iOS, Android, Web) and a self-hosted Convex backend in the EU. Every entity is city-scoped from day one.
Details live in the technical docs. Start at [tech/README.md](tech/README.md). Look, motion and OS integration: [design/README.md](design/README.md).

## 10. Weak spots & risks

1. **Name:** renamed from the working title "Chems" (chemsex slang, tied to Chemnitz) to **mitda** (2026-11-25). Brand line: "Bist du mitda?". Domains mitda.de + mitda.app were free on 2026-11-25; trademark search (DPMA/EUIPO, classes 9/35/41/43) still open.
2. **Deal supply:** group deals need venues to sign up before users exist. Start with 5–10 venues signed in person. A few great deals beat many weak ones. Avoid NeoTaste's failure mode of venues refusing deals: written agreements, and venues can pause deals themselves.
3. **Redemption fraud:** headcount is confirmed by staff and codes are single-use. Keep it simple, though: venues won't use complex tools.
4. **Legal (DE/EU)** (texts and to-dos: [tech/LEGAL.md](tech/LEGAL.md)): GDPR (EU host, privacy policy), Impressum, DSA once UGC exists, labelling of paid placements ("Anzeige"), youth protection for alcohol deals and age-restricted events (one self-declared age for both, asked at the first alcohol deal, never at sign-up: [tech/AGE.md](tech/AGE.md)). Cold calling businesses is restricted by UWG §7, and cold emails need consent, so prefer in-person visits. Posters/stickers only with venue permission.
5. **Small market:** ~250k inhabitants. Chemnitz is the test market. Keep costs near zero until §11 gates are met.
6. **Capacity:** apps + web + curation + venue sales is a lot. Strict MVP + single codebase.

## 11. Metrics & gates (no monetisation before gates)

| Metric | Why |
|---|---|
| Weekly active planners | Core usage |
| Share cards sent per week | Distribution |
| Deal redemptions per week (and avg. group size) | Value to venues and users |
| Wochenend-Drop open rate | Habit |
| Week-4 retention of planners | Habit |
| % feed items still correct | Content trust |

Gate for monetisation and city #2 (initial guess, revise with data): consistent weekly growth for 3 months, ≥20 active partner venues, and venues reporting measurable extra groups.

## 12. Monetisation (after gates)

1. **Performance fee per redeemed group deal** (venue pays). It's free for users, always.
2. Labelled sponsored placement in the feed / Wochenend-Drop.
3. Affiliate ticket links.
4. Paid venue dashboard tier.

## 13. Growth

- **One platform, many cities** (city filter, city-independent name).
- Erstiwoche every semester, partnerships with Studentenclubs/Fachschaften.
- Share-card branding as the viral loop.
- Venues promote their own deals ("Find us on X").
- Referral: reward people who bring **active planners**, not installs (e.g. an exclusive group deal).
- Geofenced ads only after retention is proven.

## 14. Open decisions (owner)

- [x] Final product name: **mitda** (decided 2026-11-25; trademark search still open, §10.1)
- [x] Stack (§9): Expo + self-hosted Convex on an EU VPS (decided 2026-11-25)
- [x] Language: DE + EN from the start, DE is the source/fallback (decided 2026-11-25)
- [x] Design direction: native chrome per platform (Liquid Glass / Material 3 Expressive), brand only in content; Android dynamic color + fixed brand accent; MVP integrations = baseline + Live Activities + widgets (decided 2026-11-25). See [design/README.md](design/README.md)
- [x] Brand identity: Electric Blue (action) + Flamingo (surface) + Plum (deals), Unbounded display font, DM Sans on web/share cards (decided 2026-11-25). See [design/BRAND.md](design/BRAND.md)
- [x] UI rework with the new logo (decided 2026-11-26): plan tray with + on every card instead of a compose mode; Unbounded feed hero ("Heute Abend.") instead of the bar title, map tile removed from the feed; third tab **Pläne**. See [design/BRAND.md](design/BRAND.md#the-brand-in-the-app-2026-11-26)
- [x] Entdecken v3 (decided 2026-11-26): all filters in three menu pills (Wann: Heute/Morgen/Wochenende/7 Tage · Was: Events/Orte + category · Extras); places listed below the events ("Orte, die immer gehen"); pictures on cards and pages from an upload or a link, switchable off per entry, brand art as fallback; tab titles in the display font without a bar; share sheet reduced to three buttons
- [x] Entdecken v4 + Pläne v2 (decided 2026-11-26, replaces the three menu pills and the "Nach Zeit / Für dich" switch of v3): Entdecken is an edited front page. A day strip pinned under the title (Heute · Morgen · Wochenende · the next five days) is the only control row; "Was" and "Extras" sit in one filter sheet behind one button. Below: one lead (the Drop or the top pick), the rails "Für dich" and "Mit Gruppendeal", Überrasch mich, the whole evening by time as uniform rows, then the places. Pläne shows what you are in on by state (Als Nächstes · Braucht dich · Läuft · Gemerkt · Deal-Codes) and takes Gemerkt, Folge ich, the crew and the deal codes from Konto; the planner closes a vote with "Festmachen". Open: folding the map into Entdecken
- [x] Search (decided 2026-11-26): its own tab (on iOS the system search button next to the four tabs). Finds every upcoming event and every place by name, word or category, whatever "Wann" and the filters in Entdecken say; a series shows its next date only. The filters stay in Entdecken (browsing is the main job, search is for something you already have in mind); the search tab only has the category chips
- [x] Age & alcohol (decided 2026-11-26): birth month + year asked once at the first alcohol deal, never at sign-up; unknown age sees everything; too young gets the venue's alcohol-free variant; events that don't fit are greyed out; a plan follows its planner. See [tech/AGE.md](tech/AGE.md)
- [x] Transit data access for P3: VMS publishes open GTFS (CC BY 4.0). See [tech/TRANSIT.md](tech/TRANSIT.md)
- [x] Pictures for entries without one (decided 2026-11-26): free photos from Wikimedia Commons (Pexels isn't issuing keys; Openverse bot-blocks the server's hosting IP), searched by category once when the entry is created, never generated; credit shown on the photo and in full on the detail page. See [tech/DATA_MODEL.md](tech/DATA_MODEL.md#images)
- [x] "Wie komm ich heim?" (decided 2026-11-26): self-hosted MOTIS (Transitous forbids commercial use); Germany-wide DELFI timetable cut to Saxony (measured: it holds every VMS bus plus the regional trains that VMS data lacks), checked daily and imported when it changes (weekly); free live feed for the night; answers computed fresh from the newest import (no server cache, no stored stop ids) and re-checked on the night, push only when the answer changes; home stop on the device, stored on the server only with the night reminder; first release = event/place pages, home stop, plans, night reminder (push + Live Activity). See [tech/TRANSIT.md](tech/TRANSIT.md)
- [ ] Deal fee model and first 5–10 partner venues
- [ ] Legal entity before taking money

## 15. Research notes (2026-11-25)

- Rausgegangen is active in Chemnitz (events, tickets, giveaways, Geheimkonzerte).
- NeoTaste reviews (Trustpilot, check-app.de): complaints focus on subscription traps (trial → yearly plan), cancellation, few partners outside big cities, restaurants refusing deals.
- Social-planning apps commonly fail on cold start / "empty room". Partiful is a counterexample: the invite itself is the product and works without the recipient installing anything.
- Local guides show plenty of activity supply in Chemnitz (bouldering, escape rooms, black-light minigolf, VR, sauna) that's rarely presented with groups in mind.
