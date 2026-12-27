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
| **Evento** (evento.one; live in Chemnitz, Leipzig, Dresden, Zwickau) | Free web event calendar, filled by crawling venue and city pages; ads and sponsored tiles prepared | A calendar only: no accounts, no push, no native app in the stores, no venue relationships, no deals. Culture-heavy, nightlife thin. See §15. |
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
- **Redemption must be trivial for staff:** the planner activates the deal on their own phone in front of staff, who only look. No tap per group; a venue can say "Stimmt nicht" for 7 days (owner, 2026-12-27). Only the planner needs the app.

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
- **Listen and the tip** (1.48): themed lists that outlive a week, written by the Redaktion and by locals with a name and a face, and one insider line per place ([tech/GUIDES.md](tech/GUIDES.md)).
- **Weekly "Wochenend-Drop"** (e.g. Thursday 17:00): 5 curated picks with personality. A ritual builds a habit and gives a clear push-notification moment. The editorial voice is local and witty, and it's part of the brand.

### P5 — Local relationships (moat)
In-person relationships with venues, Studentenclubs, Fachschaften and Vereine. Large platforms don't send people into Chemnitz bars. This is slow to copy. When NeoTaste arrives, venues should already be ours.

## 4. Social proof without the "ghost town" effect

Low numbers ("2 votes", "1 comment") make the app look dead. Rules:
- **No raw vote/like/attendee counts are shown publicly** until a per-item threshold is reached (initial value: 20, configurable). See [tech/DATA_MODEL.md](tech/DATA_MODEL.md#visibility-rules).
- Use **qualitative signals** instead: "Beliebt", "Geheimtipp", "Neu", "Heute fast ausgebucht" (only when it's true; venue-provided).
- **Friend-scoped signals** are fine at any number ("2 friends are going").
- **Curated picks** (P4) carry social proof at launch instead of crowd numbers.
- **Built (v1, 2026-11-26):** "Gerade angesagt" and "Beliebt" are computed hourly from what people save, plan, redeem and open, relative to the city (top tenth, at least 5 people); "Geheimtipp" is editorial; admins can override. In-app only, no push. Design: [tech/HYPE.md](tech/HYPE.md).
- **Built (v1, 2026-11-28): live signals.** What the system derives by itself, with no work for venues: "Heute was los" (enough accounts committed to it for tonight), "Fast weg" (a deal's own limit is nearly used up; this replaces the venue-provided "Heute fast ausgebucht"), "Läuft jetzt" / "Heute ab 21 Uhr" for deals, "Schließt um 23", "Gleich los" / "Läuft gerade", "Runde sucht noch 2". A status typed in by the venue is not built on purpose, with one exception since 2026-12-24: an event is sold out, or has tickets only at the door. Design: [tech/HYPE.md](tech/HYPE.md#live-signals).
- **Comments:** not in the MVP (also for moderation/DSA reasons). Add them once there's enough activity and moderation tooling.

## 5. Target users (priority order)

1. **Gen Z, 14–27** (owner decision 2026-11-26; before: 18–30). Bored, "hier ist tote Hose", nobody knows what's on. Core within it: students and young adults. TU Chemnitz has ~10k students. **The Erstiwoche (start of semester) is the yearly acquisition peak.** New students know nothing about the city and want to meet groups. Partner with Fachschaften/Studentenclubs.
2. **Venues and organizers**: bars, clubs, Studentenclubs, cultural venues. They want full weak nights.
3. **People from the surrounding region** coming into town (P3).
4. Later: families, tourists.

## 6. MVP scope

1. **Discover:** a "Tonight / This weekend" feed of events + places, with filters (free, deals, category). Map + list.
2. **Compose & share:** pick 1–5 options (one thing is a yes or no, two and more are a vote, owner 2026-12-13) → vote link (primary) or share card + WhatsApp text (secondary) (P2).
3. **Group deals:** a small set of hand-signed partner venues, claimed in the app and activated on the guest's phone in front of staff (P1, [tech/MANAGE.md](tech/MANAGE.md#redemption-claim-then-activate-in-front-of-staff)).
4. **Wochenend-Drop:** a weekly curated list + push notification (P4).
   - **Announcements** (owner, 2026-12-13): one poster card on Entdecken and on a venue's "Heute" for seasons, news and notices, with an optional countdown and push. [tech/ANNOUNCEMENTS.md](tech/ANNOUNCEMENTS.md).
5. **Organizer submission form** (under 60 s), admin review before publishing.
6. **Social proof rules** from §4 from day one.

**P3 (getting home) is the first post-MVP feature**, or part of the MVP if transit data turns out easy to get.

**Non-goals for MVP:** comments, ticket sales, paid visibility, launching a second region (the app supports it: §14 Regions), in-app chat, public profiles and followers between people, ML recommendations, user subscriptions (never). (The crew of §7.2 is not a friend graph: nobody is in it without a yes, and only people you voted or went out with can be asked.)

## 7. Feature ideas — status after owner review (2026-11-25)

| Idea | Status | Notes |
|---|---|---|
| **"Überrasch mich"** | ✅ Approved, high priority, v1 built | The group sets budget + vibe + time, and the app builds a full evening (e.g. food → bar → event) with deals at each stop. Design: [tech/SURPRISE_ME.md](tech/SURPRISE_ME.md). |
| **Kneipentour generator** | ✅ Approved, **not a prominent feature** | Built on the same engine as Überrasch mich (preset "bars only, 3–4 stops"). Surfaced subtly: a chip inside Überrasch mich and a "Mach eine Tour draus" link on bar pages. No tab or main-menu entry of its own. |
| **Tiered group deals** | ✅ Approved | Fully venue-specific (see P1). |
| **Weather-aware feed** | ✅ Approved, v1 built | Fully automated via DWD open data. Design: [tech/WEATHER.md](tech/WEATHER.md). |
| **Filters** (free, alcohol-free, deals, indoor, …) | ✅ Approved | Part of the MVP Discover feed. |
| **Personal ranking** ("Für dich") | ✅ Approved 2026-11-26, v1 built | Everything stays in the app; an editorial tier, the person's interests and an age fit decide what becomes the lead or a pick in the "Für dich" rail; the timeline below always lists everything by time. "Weniger davon" (v1 built 2026-11-28): the reason line on a pick opens "Warum sehe ich das?", where the person turns a category down or mutes a place or series; account only. LLM tagging and long-running exhibitions follow. Design: [tech/RANKING.md](tech/RANKING.md). |
| **Erstiwoche kit** | ✅ Approved | Onboarding for new students: city starter route (generated by the Überrasch mich engine), group deals for new groups of friends, Fachschaft partnerships. Timed to semester start. |
| **Chemnitz-Pass (stamp card)** | 🤔 Open, needs motivation design | See §7.1. Post-MVP. |
| **Venue & admin dashboard ("Mein Place")** | ✅ Approved, building v1 | Venues manage places, events, deals and their team in the app and on the web; new venues ask to join or claim their listing; admins review. Design: [tech/MANAGE.md](tech/MANAGE.md). Statistics ("how many groups came via us", the basis of monetisation) come later with redemption. |
| **Social features** | ✅ Approved 2026-11-26, v1 built | Auch solo, Offene Runde, Crew, friend signals, Folgen, Listen. Since 2026-11-28 Folgen also covers organizers (a Fachschaft, a party collective without a venue of its own); series and categories can't be followed on purpose. See §7.2 and [tech/SOCIAL.md](tech/SOCIAL.md). |
| **"Wie war's?" and "Noch mal?"** | ✅ Approved 2026-11-27, v1 built 2026-11-28 | The morning after, one card in Pläne asks how it was (War super · War okay · Nicht meins · War nicht da, plus "Fand nicht statt" for the admins). Any hint that the person went is enough to ask (a deal, a fixed plan, a round, a Heimweg reminder, a calendar entry, being near, a save). Answering needs an account; guests see the card as a reason to sign up. The answer feeds the ranking and the crew line ("Lena fand's super"). After "War super" the card offers the next date or something similar as a new vote. Design: [tech/VISITS.md](tech/VISITS.md). |
| **Places in a plan** | ✅ Approved 2026-11-27, v1 built 2026-11-28 | A vote can hold places as well as events; the plan then carries the evening's day and time ("Wann?"). Design: [tech/SHARING.md](tech/SHARING.md). |
| Evening cost estimate, a feed for 14–17, guest interests / swipe deck, a status entered by venues | ❌ Not building (owner, 2026-11-27) | Price levels and event prices are enough; the others were dropped after review. |
| **Listen, Der Tipp, authors** | ✅ Approved and v1 built 2026-12-13 (1.48) | Curated content beyond the weekly Drop. Themed lists by the Redaktion ("Bei Regen", "Erstes Date") under the day in Entdecken, each entry with one sentence why. One insider line ("Der Tipp") on a place or event. Lists by locals (a bartender, someone who books concerts) with a face and a profile: quiet in the app ("Alle Listen", "Steht auf"), prominent on the web, where every list and author is a page and the start page shows them. Nobody pays for a place on a list. No push, no following, no articles. Design: [tech/GUIDES.md](tech/GUIDES.md), mock-ups `docs/design/mockups/listen-tipp-autoren.html`. |
| **Einladungen** | ✅ Approved 2026-12-14, slice 1 built (1.51) | People start something themselves (a party at home, a birthday in a Place, football in the park) and invite by link, without an account, like a vote. Places make events, people make invitations. Started from the + on Pläne, under a Place's deal and under Entdecken's evening. The address of a home and the names show only to guests who said yes. In a Place the invitation shows the group's deal tier. Not built yet: "Offen für alle" and the crew as audiences, table requests the Place answers in the app or by mail, reporting. Design: [tech/INVITATIONS.md](tech/INVITATIONS.md), mock-ups `docs/design/mockups/einladungen.html` and `einladungen-2.html`. |
| **Presse & Posts** | ✅ Approved 2026-11-27, v1 built | Articles and Instagram/TikTok posts linked to events, places and the city: a rail on their pages and "Aus Chemnitz" in Entdecken. Venues add to their own items, admins to anything. Preview with picture, read without an API key. Design: [tech/LINKS.md](tech/LINKS.md). |
| **Kino** | ✅ Approved 2026-12-20, v1 built | What the cinemas show, read automatically: films as a programme of their own (a rail in Entdecken, a Kino page, a cinema's place page), special screenings as events. Built on "our evening": the end time, where to go after, a vote on the time. Design: [tech/CINEMA.md](tech/CINEMA.md). |
| **Beschreibungen** | ✅ Approved 2026-11-30, v1 built | "Worum geht's?" on events, series and places. One voice: the venue writes it, admins can edit. Same review as everything else. "Entwurf schreiben" drafts it from the entry's facts; found events arrive with a draft the model wrote in its own words, live only when an admin accepts. Translated into English from v1. Design: [tech/DESCRIPTIONS.md](tech/DESCRIPTIONS.md). |
| **"In deine Story"** | ✅ Approved and v1 built 2026-12-01 | Event and round pages share to Instagram Stories: the event's photo as the background, a flamingo sticker on top (title, time, "Kommt wer mit?"; for a round the free seats as dots and the group-deal line), the link copied for the link sticker. Never another person's name. Behind a native two-item menu on "Teilen" (no custom share UI); hidden without Instagram or a Meta app id. Links carry `src=story`, counted on the Numbers page. Design: [tech/SHARING.md](tech/SHARING.md), mock-up `docs/design/mockups/story-and-home.html`. |
| **"Bin daheim"** | ✅ Approved and v1 built 2026-12-01 | One tap tells the people you were out with tonight (your round, crew who joined your "unterwegs") that you got home. Positive only: nobody is ever shown as not home. Offered as a round quick message, on the crew card in Pläne, and as a local notification at the expected arrival when the Heimweg reminder is on; with nobody in the app it hands a text to WhatsApp. Only "home" and the time, deleted after two days; no location, no safety promise. Design: [tech/SOCIAL.md](tech/SOCIAL.md), [tech/TRANSIT.md](tech/TRANSIT.md). |
| **Secrets** | ✅ Owner picked four of 40 ideas 2026-12-09, built in 1.46 | Small things to find: Chemnitz drawn at the foot of Konto with the version (since 1.47 one window of the hotel lights up per place the person has been to); shaking the phone deals an evening (Entdecken opens Überrasch mich, in there it shuffles); a tie of two is decided by a coin whose faces are the two options; the step onto a deal's top tier gets "Ganze Bande" (a light across the row, a rising haptic). Pull to refresh four times was already there. |
| **Konto rework: "Dein Revier"** | ✅ Approved and v1 built 2026-12-10 (1.47) | Konto shows where you have been: the places with the last event you were at there, your nights out and group deals, private and from the "Wie war's?" answers ([tech/VISITS.md](tech/VISITS.md)). The name carries no city, so it holds for the towns around and for later regions. Einstellungen is gone: four doors with their state (Für dich, Mitteilungen, App, Konto & Daten), sign-out and delete behind the last. One question at a time instead of "Nicht angegeben" rows; feedback is a sheet in the app. Mock-ups: `docs/design/mockups/konto-rework.html`. |
| **The Place's link** | ✅ Approved and v1 built 2026-12-14 (1.50) | A Place's own page at `mitda.de/@name` for its bio: its brand and colour in front, what is on, the deal, its links. Only this Place on it, mitda as the signature. Design: [tech/PLACE_LINK.md](tech/PLACE_LINK.md), mock-ups `docs/design/mockups/place-link.html`. |
| **Everyday helpers for Places and us** | ✅ Approved and v1 built 2026-12-24 (1.102) | Places: "Heute zu" or longer tonight from the tab Heute, "Ausverkauft" and "Nur Abendkasse", publish later ([tech/MANAGE.md](tech/MANAGE.md)). Us: a push when a background job stands still, the backend's errors in GlitchTip ([tech/ERRORS.md](tech/ERRORS.md)), what people search for and don't find ([tech/RANKING.md](tech/RANKING.md)), approving several at once ([tech/ADMIN.md](tech/ADMIN.md)). |
| **Verlosungen** | ✅ Approved 2026-12-25, v1 built (1.109), off until the legal check | A Place gives away tickets, goodies or something money can't buy for an event. People enter alone or as a group by link, with the same chance either way; a group wins together. Winners say yes or the next one moves up; the Place can give everyone else a small extra. mitda draws. Design: [tech/GIVEAWAYS.md](tech/GIVEAWAYS.md), mock-up `docs/design/mockups/giveaways.html`. |
| **Venue Geheimwort** | 💡 Noted 2026-12-09, not building yet | A venue sets a password; saying it to the staff gets a secret extra. A B2B feature (P1, P5) that spreads by word of mouth. |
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
| **Offene Runde** | A group at an event takes people in ("Wir sind 3, noch 2 Plätze"). Since 2026-11-30 Pläne lists the rounds in town that still have a seat. The group deal is the hook: "Noch 2 bis zur Freirunde". **Under-18s only meet under-18s, adults only adults.** No chat; the host answers each request. Since 2026-11-29 (round v2): its own page with who comes (preset tags), where and when to meet (spot, time, a sign), preset quick messages on the night ("Bin da", "10 Min später") and a live surface on the lock screen. |
| **Crew** | The people you plan with. Since 2026-12-25 both have to say yes: after voting on the same plan one asks the other. Since 2026-11-29 also from rounds: two people who both say "Gerne wieder" the morning after are crew. Since 2026-11-30 also by a crew link or QR code that the other person accepts. No search; only someone you planned with can ask. The crew's home is a group in Pläne: "Ich bin heute unterwegs" / "Bin dabei", the crew's plans of the week, and crew-only rounds. |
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
5. **Funde** (owner, 2026-11-29): the backend reads a list of sources every hour (venue and city pages, iCal feeds, OpenStreetMap for places), finds new events, new places, changes and cancellations, and never lists anything twice. Admins decide in a queue; a source publishes on its own only after an admin switched that on for it. Facts only, as in 4, with one exception the owner decided the same day: the event's own picture from the source, always with its credit and a link. And one addition (owner, 2026-11-30): the model may write a short description of a found event in its own words, as a draft an admin accepts; the source's wording is never kept ([tech/DESCRIPTIONS.md](tech/DESCRIPTIONS.md)). Design: [tech/FINDS.md](tech/FINDS.md).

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

Gate for city #2 (initial guess, revise with data): consistent weekly growth for 3 months, ≥20 active partner venues, and venues reporting measurable extra groups. Fees don't wait for city #2: they start in Chemnitz, a set time after release (owner, 2026-12-02; see §12.1).

## 12. Monetisation

1. **Performance fee per redeemed group deal** (venue pays), with a monthly cap so small venues aren't afraid of open bills. It's free for users, always.
2. **Paid "Dienstags-Retter" pushes:** a venue pays to push its last-minute weak-night deal to matching people nearby; at most 1–2 a night per city.
3. **Paid extras for venues (open, 2026-12-27):** the plan once sold statistics, team, several places and planning ahead, but the app, /for-places and the help promise that numbers and team stay free, and planning ahead is free already. What is paid instead waits for the owner's choice; until then no new promise and no price.
4. **Grants and public money:** the only item that can start before the gates (Capital of Culture 2025 legacy and night-culture funds, EXIST, SAB, Prototype Fund).
5. **Labelled sponsored placement ("Anzeige")** in the feed, a rail or the Wochenend-Drop; never inside the editorial picks.
6. **Brand sponsors that aren't venues** (e.g. transit or taxi for Heimweg, a bank for the Erstiwoche kit, a brewery for the Kneipentour); alcohol brands only to a known age of 18+ ([tech/AGE.md](tech/AGE.md)).
7. **Affiliate links:** ride apps on Heimweg, ticket shops (e.g. Eventim) for big events.
8. **Ticket platform, maybe:** our own ticketing for organizers and businesses, the organizer pays the fee (e.g. self-hosted pretix). Still a non-goal for the MVP (§6).
9. **Job ads from venues:** bars hiring student staff.

Owner noted these for later (2026-12-02); none is decided or built. Never: a user subscription, banner ads, selling personal data.

**Decided 2026-12-21** (the venue paid twice: the goodie and our fee). Mock-ups: `docs/design/mockups/brand-deals.html`. Brand-funded deals are built (1.86.0, [tech/CAMPAIGNS.md](tech/CAMPAIGNS.md)), not yet seen on a device or deployed; the other two points are not built. Everything stays free until we set it otherwise in the admin area: a campaign exists only once an admin creates one, and fees need billing first.

- **Brand-funded deals ("Kampagne"), next to the venue's own deals.** A brewery or drinks brand pays for the round. We set up one campaign per brand (what the round is, how many, from when to when); a venue joins with one tap in Mein Place. The stock reaches the venue one of two ways, set per campaign: with the brand's normal delivery, or we bring it ourselves (owner, 2026-12-21). The brand pays us a fixed price per campaign with a budget of rounds; its report shows what it got, with the venues' names. No money passes through us to venues, and the venue pays no fee on a campaign deal. Guests see the deal as the brand's own poster: its colour, logo, product picture and sentence around our tier list, and its colour on the feed card's hem (a plain "geht auf …" line looked cheap). Alcohol brands only to a known age of 18+ (item 6).
- **A venue's own deals: the venue picks how it pays.** Per activated group with a monthly cap (item 1, as the agreement says), or a fixed monthly price with unlimited deals. Amounts stay unnamed in public (§12.1 point 7).
- **Deals that cost the venue nothing** (a reserved table, no queue, free entry before a set time, cloakroom) as templates in the deal editor.
- When a venue's rounds are gone, its campaign deal ends. A venue may run a campaign round and its own deal; the brand's look also shows on the claim sheet, never on the screen staff check.
- Still open: charging only for a crew's first visit; whether a campaign deal needs the "Anzeige" label (legal check); tax and liability when we deliver alcohol ourselves.

### 12.1 From free to paid, without losing venues (owner, 2026-12-02)

Venues use mitda free now; fees come later, in Chemnitz itself. The aim is that no venue is surprised and every venue has reasons to stay. **Built (v1, 2026-12-02):** the monthly recap and "Was kostet mitda?" in Mein Place ([tech/MANAGE.md](tech/MANAGE.md)), the "Was es kostet" section on /for-places ([tech/SITE.md](tech/SITE.md)), founding-partner numbers by acceptance order, ended by `FEES_ANNOUNCED_AT`. Not built: billing, the opt-in at the switch, the recap's story card ("Teilen"), the founders' real signature and photos.

1. **Said from day one.** The written agreement with each venue (§10.2) states it: free from release for a set time; later a fee per redeemed group deal with a monthly cap; we announce the start **2 months** ahead; the venue decides then whether to go on. Draft wording: [tech/LEGAL.md](tech/LEGAL.md#fees-for-places-draft).
2. **Free for good, stated plainly:** the Place, its events, series, hours, descriptions, pictures and followers. Fees only ever touch deals, paid pushes and the paid dashboard tier. A venue that doesn't pay keeps its listing; only its deals pause, and one tap switches them back on. This also keeps the city complete for guests (P4).
3. **Founding partners:** venues that join before fees start pay a lower price for a fixed time after the start (size and length still open, §14). Terms only, no badge guests see, so it can't read as paid placement.
4. **The value shows before it costs: the "Schattenrechnung".** Every month Mein Place shows what mitda brought ("34 Gruppen, 118 Leute", the weeknights apart) and "Kosten für dich: 0 €", counted exactly as a fee would be (activated in front of staff). No "would have cost": the price isn't public (point 7). Built on the activated-redemption counts Mein Place already has ([tech/MANAGE.md](tech/MANAGE.md#redemption-claim-then-activate-in-front-of-staff)). Venues see the value and get used to the price months before paying.
5. **Opt-in at the switch.** When fees start, each venue accepts the fee terms in the app. Without that, its deals pause and nothing is billed. The Partnerbedingungen already promise this ("nur mit einer gesonderten Vereinbarung, der ihr ausdrücklich zustimmen müsst"). Who doesn't accept tells us honestly whether we're worth the price.
6. **Value that grows with time, never a trap:** followers (Folgen), past groups to win back, "Wie war's?" ratings. No cancellation maze; pausing stays one tap.
7. **No price in public before the announcement** (owner, 2026-12-02): copy, flyers, the agreement and Mein Place name no amount, discount or date. They promise only what holds at any price: a fixed amount per group that was really there, a monthly cap, price and start in writing 2 months ahead, nothing without the venue's yes, founding partners pay less than later venues for a fixed time, founding status only until the fees are announced. Mock-ups: `docs/design/mockups/free-to-paid.html`.

## 13. Growth

- **One platform, many cities** (city filter, city-independent name).
- Erstiwoche every semester, partnerships with Studentenclubs/Fachschaften.
- Share-card branding as the viral loop.
- Venues promote their own deals ("Find us on X").
- Referral: reward people who bring **active planners**, not installs (e.g. an exclusive group deal).
- Geofenced ads only after retention is proven.

## 14. Open decisions (owner)

- [x] Final product name: **mitda** (decided 2026-11-25; trademark search still open, §10.1)
- [x] One word for a venue: **Place** everywhere, DE and EN, guests, venues and admins; "Place-Konto" only where an account and its Places meet (decided 2026-12-01). See [design/BRAND.md](design/BRAND.md)
- [x] Stack (§9): Expo + self-hosted Convex on an EU VPS (decided 2026-11-25)
- [x] Language: DE + EN from the start, DE is the source/fallback (decided 2026-11-25)
- [x] Design direction: native chrome per platform (Liquid Glass / Material 3 Expressive), brand only in content; Android dynamic color + fixed brand accent; MVP integrations = baseline + Live Activities + widgets (decided 2026-11-25). See [design/README.md](design/README.md)
- [x] Brand identity: Electric Blue (action) + Flamingo (surface) + Plum (deals), Unbounded display font, DM Sans on web/share cards (decided 2026-11-25). See [design/BRAND.md](design/BRAND.md)
- [x] UI rework with the new logo (decided 2026-11-26): plan tray with + on every card instead of a compose mode; Unbounded feed hero ("Heute Abend.") instead of the bar title, map tile removed from the feed; third tab **Pläne**. See [design/BRAND.md](design/BRAND.md#the-brand-in-the-app-2026-11-26)
- [x] Entdecken v3 (decided 2026-11-26): all filters in three menu pills (Wann: Heute/Morgen/Wochenende/7 Tage · Was: Events/Orte + category · Extras); places listed below the events ("Orte, die immer gehen"); pictures on cards and pages from an upload or a link, switchable off per entry, brand art as fallback; tab titles in the display font without a bar; share sheet reduced to three buttons
- [x] Entdecken v4 + Pläne v2 (decided 2026-11-26, replaces the three menu pills and the "Nach Zeit / Für dich" switch of v3): Entdecken is an edited front page. A day strip pinned under the title (Heute · Morgen · Wochenende · the next five days) is the only control row; "Was" and "Extras" sit in one filter sheet behind one button. Below: one lead (the Drop or the top pick), the rails "Für dich" and "Mit Gruppendeal", Überrasch mich, the whole evening by time as uniform rows, then the places. Pläne shows what you are in on by state (Als Nächstes · Braucht dich · Läuft · Gemerkt · Deal-Codes) and takes Gemerkt, Folge ich, the crew and the deal codes from Konto; the planner closes a vote with "Festmachen". Open: folding the map into Entdecken
- [x] Search (decided 2026-11-26): its own tab (on iOS the system search button next to the four tabs). Finds every upcoming event and every place by name, word or category, whatever "Wann" and the filters in Entdecken say; a series shows its next date only. The filters stay in Entdecken (browsing is the main job, search is for something you already have in mind); the search tab only has the category chips. 1.45 (2026-12-07): before anything is typed it shows "Zuletzt gesucht" (five at most, on the device only, remembered once a result was opened) and "Probier mal" (words that find something upcoming); search stays inside the region and the town Entdecken is narrowed to; small typos and ae/ss spellings are forgiven. See [tech/RANKING.md](tech/RANKING.md#search)
- [x] Age & alcohol (decided 2026-11-26): birth month + year asked once at the first alcohol deal, never at sign-up; unknown age sees everything; too young gets the venue's alcohol-free variant; events that don't fit are greyed out; a plan follows its planner. See [tech/AGE.md](tech/AGE.md)
- [x] Transit data access for P3: VMS publishes open GTFS (CC BY 4.0). See [tech/TRANSIT.md](tech/TRANSIT.md)
- [x] Pictures for entries without one (decided 2026-11-26): free photos from Wikimedia Commons (Pexels isn't issuing keys; Openverse bot-blocks the server's hosting IP), searched by category once when the entry is created, never generated; credit shown on the photo and in full on the detail page. See [tech/DATA_MODEL.md](tech/DATA_MODEL.md#images)
- [x] "Wie komm ich heim?" (decided 2026-11-26): self-hosted MOTIS (Transitous forbids commercial use); Germany-wide DELFI timetable cut to Saxony (measured: it holds every VMS bus plus the regional trains that VMS data lacks), checked daily and imported when it changes (weekly); free live feed for the night; answers computed fresh from the newest import (no server cache, no stored stop ids) and re-checked on the night, push only when the answer changes; home = address, stop, town or current position, kept on the device (on the server only with the night reminder, rounded to ~100 m); Apple/Google Maps for live times and alternatives; first release = event/place pages, home stop, plans, night reminder (push + Live Activity). See [tech/TRANSIT.md](tech/TRANSIT.md)
- [x] Voting v3 (decided 2026-11-27): several picks per person instead of one (the option most people can make wins); the planner fixes and deletes a plan without an account (bound to the device that made it), push is what an account adds; the planner gets one push per new voter, everyone who voted gets one when it is fixed; the Pläne tab's vote card is the live vote itself. See [tech/SHARING.md](tech/SHARING.md#voting-v3-2026-11-27)
- [x] Six gaps closed (decided and v1 built 2026-11-26; not yet tried on a device):
  - **Opening hours:** a week of time ranges per place, nights past midnight allowed, plus exceptions. Shown as "Offen bis 2" / "Öffnet 18 Uhr", with a "Jetzt offen" filter. A Place without regular hours says "Nur bei Events offen", one that never closes (a park) "Durchgehend offen". Überrasch mich and the Kneipentour only pick places open at each stop and skip places with unknown hours (as long as the places with known hours are enough for an evening: [SURPRISE_ME.md](tech/SURPRISE_ME.md)). Built: [DATA_MODEL.md](tech/DATA_MODEL.md#opening-hours). The first hours are imported once from OpenStreetMap (ODbL, credited); after that admins and venues edit them, with no admin check.
  - **Changes to events:** a push when an event is cancelled, its start moves by 30 minutes or more, or it gets a new place. It goes to everyone who saved it, has it in a plan or an open vote, holds a deal code for it, or is in a round there. Followers of the place don't get it. One push per person; changes within 10 minutes are combined; the venue can add a reason. Guest voters see a banner on the vote page.
  - **"Stimmt was nicht?":** a quiet link at the bottom of event and place pages. Fixed reasons, including the DSA report (written reason required, optional email for the confirmation). No account needed; limited per device. Reports go to the admin queue, venues see the ones about their own items (not DSA ones), and nothing is hidden automatically.
  - **Add to calendar:** a one-off entry through the system's new-event sheet (no permission needed); an .ics file on the web. Since 1.45 with the Place's address, a reminder two hours before (no setting) and the link back; a fixed plan offers it on its vote page in the app too, and a fixed evening is one entry with its stops in the notes. No subscribable feed for now.
  - **Distance:** location is asked only when someone first uses "In der Nähe" or the map's locate button, and stays on the device. Shown as walking minutes up to about 2 km, km beyond; places are sorted by nearest; the home stop is used when there's no location. Entdecken stays ordered by time.
  - **Awareness signals:** a fixed list (Awareness-Team vor Ort, Awareness-Konzept, Queer-freundlich, Ansprechbar bei Belästigung, Kostenloses Leitungswasser, Rückzugsraum) on places and events. Venues set them; an admin approves the first time. One "Awareness" badge on cards, a filter under Extras, and they can be reported through "Stimmt was nicht?".
- [x] Public site (decided and v1 built 2026-11-27): a start page at `/hello` that a browser new to mitda gets at `mitda.de/` (everyone else gets the feed), with tonight's real events as its proof and "Was geht heute?" into the feed as its one action; `/about` (why, mission, the two of us, how we earn money) and `/for-places` (the venue pitch, into the join form). "Doch." is the motif for now. See [tech/SITE.md](tech/SITE.md)
- [x] Start page v2 (decided and built 2026-11-28): every block proves "Doch." with real events: objection carousel with proof cards, tonight as a departures board, throwable category stickers over a rail, a pinned phone for "So geht's", a poster that follows the clock in Chemnitz. Real photos only, `noImage` respected. `/about` and `/for-places` got the same treatment. See [tech/SITE.md](tech/SITE.md#the-start-page-top-to-bottom)
- [x] Partner pages (decided and built 2026-12-21): `/partners` as the door for Places, organizers and brands, with who pays what; `/for-organizers` (free, also without a Place of their own, events at any Place); `/for-brands` (sells the campaigns of §12 by what a brand gains: seen, tried, a foot in the door, counted). No prices in public. Brands' enquiries and organizers' requests land in the admin inbox. See [tech/SITE.md](tech/SITE.md#the-partner-pages).
- [x] Help centre and press page (decided and built 2026-12-24): `/help` with search, topics and articles for guests and Places, no tickets; `/press`; the Place's own link shown on `/for-places`. [tech/SITE.md](tech/SITE.md)
- [x] Festivals and big sites (decided and v1 built 2026-11-27; not yet tried on a device):
  - **Big sites:** a place can reach further than its pin (a radius, up to 3 km) and have named entrances. On the site you count as "there" ("Du bist da"), walking minutes and the route lead to the nearest entrance (else the site's edge), a group deal can be activated anywhere on it, and the map shows its area. Admins set both, like the pin.
  - **Programme:** an event can list its acts (name, time, stage name) on its page, by night and stage, with "Läuft gerade"; search finds the event by an act's name. Acts are not events of their own: they can't be saved or voted on one by one. Stages are names only, no map points.
  - **Several days:** one event from Friday to Sunday, in Entdecken on every day it runs (anything longer than 24 hours). A later day's card shows that day's first act, or "bis So" when it is simply on.
  - Design: [tech/DATA_MODEL.md](tech/DATA_MODEL.md#big-sites), [tech/RANKING.md](tech/RANKING.md#several-days).
- [x] Regions (decided 2026-11-28): users, places and events come from Chemnitz **and the towns around it** (Flöha, Frankenberg, Limbach-Oberfrohna, …), more cities later. A region (`cities` row) is a city plus its towns (`towns` rows); a place's town comes from its address. Cards name the town only outside the city itself; the filter sheet can narrow to one town. The app takes the region nearest to where you are or live, remembers it, and offers a switch in Konto once there are two. Chemnitz looks exactly as before. See [tech/DATA_MODEL.md](tech/DATA_MODEL.md#regions)
- [x] Categories v2 (decided and built 2026-11-29): food places under one kind, **Essen** (`food`: restaurants and Imbiss alike, imported from OpenStreetMap), which events can carry too (a tasting, a street-food night); **Comedy** and **Kino** (`film`) split out of Kultur. "Überrasch mich" can now open an evening with dinner. Keys: `src/i18n/de.ts` → `category`
- [x] Free now, paid later (decided 2026-12-02, §12.1): fees start in Chemnitz a set time after release, announced 2 months ahead, opt-in per venue; listing stays free for good; founding partners get a lower price for a fixed time; a monthly "Schattenrechnung" shows the value first.
- [x] What counts for a fee (decided 2026-12-27): no staff tap; the venue can object for 7 days, we decide, and the month is fixed on the 10th of the next one. Billing details, prices and invoices are not built until there is a company. [tech/MANAGE.md](tech/MANAGE.md#the-frozen-month-2026-12-27).
- [ ] What the paid extras for venues are (§12 item 3)
- [ ] Deal fee model (price per group, monthly cap) and first 5–10 partner venues
- [ ] How long after release fees start; founding-partner discount and how long it lasts
- [ ] Legal entity before taking money

- [x] Places dashboard (decided 2026-11-29): the application stays short (plus the kind of place) and a guided setup follows after acceptance; a weekday without an answer saves but is flagged to the venue and to us, and guests see no times for it instead of "closed"; the dashboard's home carries the brand (status card, guide), forms stay calm but assisted. Detail: [tech/MANAGE.md](tech/MANAGE.md) "Rework v3".
- [x] Admin area v3 (decided 2026-11-29): one inbox by urgency instead of a queue per table, for several admins on phone and desk; three trust levels (Neu, Vertraut, Partner) with automatic demotion; real conversations with venues, answered in the app or by replying to the mail; a venue page that mirrors the venue's own journey; a daily digest in the app and as a push, no mail; search everywhere. Detail: [tech/ADMIN.md](tech/ADMIN.md).
- [x] Framing pictures (decided and built 2026-11-30): venues and admins frame an entry's own picture (upload or link) without cutting the file: a focus point that always stays in view, a zoom, and Automatisch / Füllen / Ganz zeigen. One framing serves every shape the app shows (feed 2:1, page 4:3, tiles 1:1), with live previews of all three in the form. Detail: [tech/DATA_MODEL.md](tech/DATA_MODEL.md#images).
- [x] Sign-up rework (decided and built 2026-12-11, mock-ups `design/mockups/signup-rework.html` and `signup-rework-2.html`): "Erst machen, dann behalten". A guest can pick interests before any account (from Konto; the poster never opens by itself, owner 2026-12-11); the sign-in sheet shows the thing that was tapped and the tap finishes by itself after sign-in; the sheet that opened by itself on a deal is gone; Konto signed out is the signed-in head as a question, not a card (since 2026-12-13 on Konto's stage, mock-up `design/mockups/konto-head-2.html`); setup is one screen with the Drop question; every ask is counted per reason. Not taken: the argument "Liegt nur auf diesem Handy", and a new layout for the three ways in (the buttons stay as they are for now). See [tech/AUTH.md](tech/AUTH.md#nudge).
- [x] Einladungen (decided 2026-12-14, mock-ups `design/mockups/einladungen.html` and `einladungen-2.html`): people's own things are invitations by link, not events; the + on Pläne gets the system's tip; the kind is found by searching our categories, not picked from a fixed few; the sheet is built like the plan sheet; "Hierher einladen" will also ask for a table, and the Place sets whether and how it takes such requests (in the app, or by a mail we write). See [tech/INVITATIONS.md](tech/INVITATIONS.md).
- [ ] Einladungen: does "Offen für alle" ship in v1; is a confirmed table a promise; may a Place answer a table request from the mail without signing in

## 15. Research notes (2026-11-25)

- Rausgegangen is active in Chemnitz (events, tickets, giveaways, Geheimkonzerte).
- NeoTaste reviews (Trustpilot, check-app.de): complaints focus on subscription traps (trial → yearly plan), cancellation, few partners outside big cities, restaurants refusing deals.
- Social-planning apps commonly fail on cold start / "empty room". Partiful is a counterexample: the invite itself is the product and works without the recipient installing anything.
- Local guides show plenty of activity supply in Chemnitz (bouldering, escape rooms, black-light minigolf, VR, sauna) that's rarely presented with groups in mind.

### Evento (evento.one), looked at 2026-12-15

- **What it is:** a web calendar (home, categories, event page, one settings page with "Event eintragen", feedback, Impressum). No sign-in, no saving, no push. A native wrapper and a "Jetzt App downloaden" banner are in the code but switched off, with no store links.
- **Who:** one private person as provider (Impressum: an address in St. Egidien and one in Leipzig), five names under "Credits". No company form.
- **History:** started as evento-leipzig.de (certificates since April 2022; the domain now redirects with `utm_source=evento_leipzig_sticker`, so stickers were their offline channel). Relaunched on a new backend on 2026-10-31 with four cities.
- **Content:** crawled, with change and cancellation checks. On a Tuesday in December Chemnitz had 42 things running, 32 of them "Kultur" (museums, theatre, city calendar), and the "Party" list was empty. Category counts: about 1,900 entries for Chemnitz, about 2,200 for Leipzig.
- **Money:** AdSense and "Gesponsert" tiles are built in; ads were off that day.
- **Social:** TikTok @evento.one, opened 2026-10-29, bio only about Chemnitz, 89 followers, 17 videos, 2,245 likes. Instagram could not be read without a sign-in.
- **What it means for us:** they compete with our Discover feed and with search traffic, not with groups, deals, getting home or Mein Place. We don't race them on the size of the culture calendar; we win where a crawler finds nothing (Studentenclubs, bars, deals, venues that post with us themselves).
