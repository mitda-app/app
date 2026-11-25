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

> **Built (v1):** compose mode in the feed (header button → pick 2–5 events → share), `/v/<token>` vote page with name + one tap per option, votes visible to everyone with the link. **Not yet:** OpenGraph preview image, flamingo brand look + DM Sans, registration prompt, universal links, per-IP rate limit (a 50-voter cap per plan stands in), 90-day guest-data cleanup, guest token persistence on native (memory only).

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
