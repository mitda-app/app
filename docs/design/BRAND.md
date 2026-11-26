# Brand — mitda

> Part of the [design system](README.md). Who mitda is, how it sounds and how it looks. Token values live in [FOUNDATIONS.md](FOUNDATIONS.md#brand-colors-hook-only-usebrand). Code: `src/constants/theme.ts`.
> Audience, customer language and campaign lines: [.agents/product-marketing.md](../../.agents/product-marketing.md).
> Status: decided by the owner on 2026-11-25. Logo: the waving hand as the i-dot, see [logo/README.md](logo/README.md) (accepted 2026-11-26, still open for edits).

## Name & line

- **mitda**, always lowercase, also at the start of a sentence and in the wordmark.
- Brand line: **"Bist du mitda?"** It works as the CTA ("Bist du mitda?" on the vote button) and as the share-card headline ("Freitag. Wer ist mitda?").
- Origin: *mit dabei*, which means joining in. Nobody gets left out, including people who don't drink or are on a budget.

## Personality

**Bold, but friendly.** The type is loud and the colours are soft. That tension is the brand.

- **The friend who always knows what's on.** Not the party animal and not the city portal. It's the person in the group chat who has already found the plan and the deal.
- **Inviting, not pushy.** It invites people to join and never shames them for staying home.
- **Cheeky, not cringe.** Audience is Gen Z (18–30). No youth slang, no "Yo Leute 🔥", no hype in caps. Dry, short, a bit self-deprecating: *"Heute ist Chemnitz im Winterschlaf. Am Samstag nicht."*
- **Local, but not provincial.** It knows the Kneipenquiz in the Weltecho, but the brand never says "Chemnitz brand", because it has to work in other cities too.

## Colour

Three brand colours with **fixed roles**, plus an ink colour. Hex values come from the owner's reference.

| Colour | Hex | Role | Never |
|---|---|---|---|
| **Flamingo Pink** | `#FAC7E1` | **Brand surface.** Large, soft areas: web voting page, Wochenend-Drop hero, share cards, deal box, stickers. | Text colour; small accents (it's too light) |
| **Plum Pink** | `#A5467C` | **Depth + deals.** Gradients (flamingo → plum), image fallbacks, **the deal burst**. | Body text on flamingo (3.8:1) |
| **Electric Blue** | `#004AFD` | **Action.** The primary button, links, the app tint. The only saturated colour, so the eye always lands on it. | Decoration; large areas |
| **Ink** | `#2A0A1E` | Text on flamingo, dark brand surfaces (dark share card, dark web page). | App screen background (it stays native) |

Rules:

1. **Blue = do something, plum = deal, flamingo = brand surface.** Don't swap roles. Users learn that the blue thing is the action and the plum burst is the deal.
2. **Never put blue and plum directly on each other** (text, outline, background). They're equally bright (1.1:1) and flicker. Separate shapes next to each other are fine.
3. **Text on flamingo is always ink** (12.3:1). Blue buttons on flamingo work (button vs. surface 4.2:1, white text on blue 6.2:1).
4. **In the app the pink stays in the content.** Screen backgrounds, bars and sheets are native (white/black, Liquid Glass, Material You). Pink appears in content: heroes, the deal box, stickers and image fallbacks. **Max 1–2 brand-filled elements per screen** still applies.
5. **On brand surfaces it can go big** (web, share cards, social, posters): full-bleed flamingo with a flamingo → plum gradient toward a corner, blue as the only action.
6. Blue as a plain tint is close to iOS system blue. Brand recognition must therefore come from **Unbounded + pink**, never from blue alone.

## Type

| Font | Where | Why |
|---|---|---|
| **Unbounded ExtraBold** (OFL, Google Fonts) | Display titles only: hero titles, deal headline, Drop title, share-card headline, wordmark (for now) | Wide, chunky, bold. Carries the brand in a single glance. |
| **System font** (SF Pro / Roboto) | Everything functional in the app: body, buttons, lists, navigation | Native, legible, scales with text size (design rule 1 + 6). |
| **DM Sans** (OFL, Google Fonts) | Body text on brand surfaces outside native screens: web voting page, share cards, social, print | Geometric like Unbounded, but narrow and quiet. Doesn't compete with it. Install it when the first of these surfaces is built. |

- Unbounded is **very wide**. Use it for short lines (≤ 3–4 words per line). Long names wrap early, so check real German titles ("Kneipenquiz im Weltecho") at large text sizes.
- No second loud font (no Space Grotesk, no serif). Unbounded does the shouting alone.

## Reference look: web voting page

The look the owner chose (2026-11-25), also for Wochenend-Drop heroes and share cards. Mock: [brand/web-vote-mock.html](brand/web-vote-mock.html).

- Flamingo background, a soft radial gradient into plum toward a bottom corner.
- Small `mitda` wordmark top left in Unbounded, ink.
- Huge Unbounded headline in ink, max 2 lines: **"Freitag. Wer ist mitda?"**
- One sentence of DM Sans body: *"Lena hat 3 Pläne vorgeschlagen. Stimm ab, ganz ohne Account."*
- **One** blue pill button: **"Abstimmen ›"**.
- Depth from shapes instead of 3D renders: a large flamingo → plum sphere cut off at the edge and a small blue sphere. Later, real venue photos can take this place.

Inspiration: a fintech landing page with the same three colours (flamingo surface, plum depth, electric-blue CTA, 3D objects). We take the colour roles and the calm, large surfaces. Unbounded makes it bold.

## The brand in the app (2026-11-26)

- **One title for every tab:** no bar, an Unbounded line at the top ("Heute Abend.", "Karte.", "Deine Pläne.").
- **Entdecken is a front page, Pläne is your evening** (owner, 2026-11-26): one lead, rails with a reason, then the whole evening by time; Pläne leads with what is next.
- **Cards are pictures first:** photo or brand art on top with the kind pill (Event / Ort) and the plum deal sticker, then the title, then the time in Unbounded.
- **Brand art:** entries without a photo get two circles and a category mark in the brand colours. Events are pink, places are ink.
- **Deals are plum** everywhere as text (`dealText`), never blue.
- **The hand** is the recurring sign: the Pläne tab icon, friendly empty states, the share sheet ("Dein Plan steht."), the vote page wordmark. Never in errors.

## Full-screen brand moments (2026-11-26)

Owner decision: **sign-in (`/welcome`) and setup (`/setup`) are the one exception to rule 4** ("pink stays in the content"). They have no chrome and are seen once, so they're a full-bleed poster: flamingo with the plum corner, ink text (dark mode: ink with a plum glow, flamingo text). Tokens: `usePoster()` in `theme.ts`, component `src/components/poster.tsx`.

- Headline in `type.poster` (Unbounded, big): "Bist du mitda?", "Lena ist mitda.".
- **Apple and Google buttons keep their owners' colours and wording** (`providerButton`); the marks are one colour (owner decision; Google's own rules ask for the coloured G, see Open). Apple first on iOS (App Store 4.8), none on Android. Email is a grey text link that opens its own view.
- The hand waves (`src/components/waving-hand.tsx`); interests are crooked stickers with their category mark that bob gently; a picked one pops ~6 % bigger, straightens up and fills with colour (scales stay below 1, so text is never scaled up and blurred). "Mich holt alles raus" picks them all in a random order on an uneven beat.
- The account tab shows the same poster as a card (`PosterCard`): signed out with the sign-in buttons, signed in with "Lena ist mitda." and the person's interest stickers in one line (a slow marquee when they don't fit). Everything below the card is native grouped rows.
- The **nudge** after a vote, a deal or a saved plan stays a native sheet with brand content inside, not a poster.
- After setup the app speaks first-name: "Heute Abend, Lena.", "Lena ist mitda." on the account tab.

## Open

- Logo: accepted for now, may still be refined ([logo/README.md](logo/README.md)). App icon, splash, favicon and in-app marks are rendered from `final/` by `scripts/brand-assets.mjs`; rerun it after a logo change.
- Google's sign-in branding rules ask for the standard coloured G; ours is one colour. Revisit if Google's app review objects.
- Trademark search for "mitda" (PRODUCT §10).
- Colour-blindness check of plum burst vs. blue button.
