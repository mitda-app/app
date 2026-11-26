# Sharing & Voting

Product context: [../PRODUCT.md §3 P2](../PRODUCT.md#p2--sharing-link-first-whatsapp-native-as-fallback).

## Share sheet: two options, clear hierarchy

```
┌──────────────────────────────────────────┐
│  ★ Abstimmungs-Link teilen  (empfohlen)  │  ← Option A: primary button, full color, large
│    Freunde stimmen ohne App ab           │
├──────────────────────────────────────────┤
│  Als Bild & Text teilen                  │  ← Option B: secondary, muted/grey, smaller
│  für eine WhatsApp-Umfrage               │
└──────────────────────────────────────────┘
```

- A is pre-selected/visually dominant. B stays available, but less prominent. Never hide B.
- Both use the OS share sheet (WhatsApp, Signal, Telegram, …), so there is no WhatsApp API dependency.

## Option A — vote link

> **Plan tray (v3, 2026-11-26):** no compose mode any more. Every feed card (and the event page, and the iOS long-press menu) has a + that puts the event in an app-wide tray (`src/utils/plan-tray.ts`). A floating bar above the tab bar shows the count and, from 2 picks, the one blue action "Wer ist mitda?" → share sheet. Created tokens are kept on the device, so the **Pläne** tab (`plans.mine`) shows your plans as cards (options, votes, who voted) even without an account; signed-in users also see plans by `creatorId`.

> **Built (v2, 2026-11-25):** compose mode in the feed → share sheet with A (vote link, primary) and B (image & text, muted). `/v/<token>` vote page: pink brand look on web (native screen in the app), name + one tap per option, votes visible to everyone with the link, soft sign-up prompt after voting ([AUTH.md](AUTH.md)). Link preview via `generateMetadata` (server-rendered OG tags) with the share card from `GET <convex-site>/card?t=<token>` (Convex node action: satori + resvg, fonts embedded by `scripts/embed-card-fonts.mjs`). Votes go through `POST <convex-site>/vote` with a per-IP+plan limit (20 / 10 min, salted IP hash). Guest token persists in the keychain/keystore on native. Plans and votes are deleted after 90 days (daily cron). Universal links / App Links for `mitda.de` (`/v`, `/e`, `/p`, `/auth`): see "Deep links" below.

- URL: `https://<domain>/v/<share_token>`. The token is random, unguessable and non-sequential.
- The link preview (OpenGraph image + title) is the **same share card as in B**, so it looks good in WhatsApp even before anyone clicks.
- The web vote page must be **fast and work without an account or install**: static shell + one API call, with a target of under ~1 s on mobile.
- Flow: open → enter a display name (remembered on the device) → tap an option → see the current results (votes within a plan are always visible, see [DATA_MODEL.md](DATA_MODEL.md#visibility-rules)).
- **After voting**, show a soft registration prompt with concrete benefits: get notified about the result, a reminder before the event, deals for this group. Never a hard wall.
- If the app is installed, universal links (iOS) and App Links (Android) open the same URL in the app.

### Guest voting

- A guest gets a random `guest_token` stored on the device (cookie/localStorage), plus a display name.
- One vote per token per plan (the guest can change it). Rate-limit per IP + plan.
- Manipulation is acceptable for friend plans (low stakes). Guest votes **never** feed public rankings of venues.
- On registration, link the existing guest votes to the new account.
- Delete guest data with the plan, or after 90 days at the latest (GDPR minimisation).

## Option B — image & text

- **Share card image:** rendered server-side (Convex HTTP action, see [ARCHITECTURE.md](ARCHITECTURE.md)). It contains the options (name, time, price, deal badge), the date and a small brand mark. Format 1080×1350 or similar, so it's readable in the chat without opening.
- **Text** (copied to the clipboard / passed to the share sheet), e.g.:

  ```
  Was machen wir Freitag? 🗳️
  1) Kneipenquiz @ Bar X – 20:00, kostenlos
  2) Konzert @ Atomino – 21:00, 12 €
  3) Bowling – 4er-Deal: Runde aufs Haus
  (Tipp: als WhatsApp-Umfrage einfügen)
  ```
- WhatsApp's share intent **cannot pre-fill native polls**. The user creates the poll and pastes the option lines. Keep the option lines short so they fit poll options.
- Optionally add the link (A) at the end of the text, which gives people one more chance to land on the web.

## Measuring

Track A vs. B usage and conversions (vote page opens → votes → registrations) with privacy-friendly analytics. Revisit the hierarchy with data.

## Deep links (mitda.de)

- App config (`app.json`): bundle id / package `de.mitda.app`, iOS `associatedDomains: applinks:mitda.de`, Android `intentFilters` with `autoVerify` for `/v/ /e/ /p/ /auth/`.
- Verification files: `APPLE_TEAM_ID=… ANDROID_CERT_SHA256=… node scripts/well-known.mjs` writes `public/.well-known/apple-app-site-association` and `assetlinks.json` before `expo export`. Serve the Apple file as `application/json`.
- They only work once `https://mitda.de` serves the web app over HTTPS and a build with these entitlements is installed. Until then links open in the browser, which is the intended fallback.
- `EXPO_PUBLIC_WEB_URL=https://mitda.de` makes shared links use the domain.

## Rate limit caveat

The vote endpoint reads the client IP from `X-Forwarded-For` (first hop). The reverse proxy in front of Convex must overwrite that header, or clients can spoof it.
