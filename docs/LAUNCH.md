# Launch checklist — mitda

What has to happen before mitda goes public in the App Store, Google Play and on mitda.de. Written 2026-11-27 from the code and docs as they stand; tick items off here and keep it current.

**Prices are as of 2026-11 and must be checked on the linked pages before buying.**

## Contents

- [0. Order](#0-order)
- [1. What to buy](#1-what-to-buy)
- [2. Free accounts and registrations](#2-free-accounts-and-registrations)
- [3. Legal](#3-legal)
- [4. Production server](#4-production-server)
- [5. App and repo changes for production](#5-app-and-repo-changes-for-production)
- [6. Store listings](#6-store-listings)
- [7. Content](#7-content)
- [8. Final test on real devices](#8-final-test-on-real-devices)
- [9. Can wait until after launch](#9-can-wait-until-after-launch)

## 0. Order

Some steps take days, so start them first.

1. **Now:** request a D-U-N-S number, the Apple and Google accounts, a trademark search, and a lawyer's quote. Waiting times run from a few days to two weeks.
2. **Then:** the production server (§4), the mailbox, and the app config (§5).
3. **Then:** store builds, TestFlight and closed testing, and the final device test (§8).
4. **Last:** the store listings (§6), submitting for review, and content (§7) in parallel.

## 1. What to buy

| What | Where | Cost (check) | Needed for | Status |
|---|---|---|---|---|
| **Apple Developer Program** | [developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/) | 99 €/year | The App Store and TestFlight. Without it none of these work on iPhones: push (reminders, drop, plan results), **Sign in with Apple** (app and web), universal links (`mitda.de` links opening the app), Live Activities | [x] 2026-11-29 |
| **Google Play Console** | [play.google.com/console](https://play.google.com/console/) | 25 US$ once | Google Play | [ ] |
| **Domain `mitda.de`** (if not registered yet) | Any German registrar, e.g. INWX or Hetzner | About 1 €/month | Web app, shared links, email, universal links | [ ] check who owns it |
| **Mailbox `hallo@mitda.de`** | A mail host, e.g. mailbox.org, or the registrar's mail | About 1–3 €/month | The DSA contact point and report address; it must be read ([LEGAL.md](tech/LEGAL.md)). Resend can only *send* | [ ] |
| **Server backups** | Hetzner Cloud Console → server → Backups | +20 % of the server price | Database, uploaded pictures and the transit data live only on this VPS | [ ] |
| **Lawyer review of the four legal texts** | IT/media-law firm, ask for a quote | Quote | [LEGAL.md](tech/LEGAL.md) "Open before launch" | [ ] |
| **Trademark "mitda"** (recommended) | Search for free at [DPMAregister](https://register.dpma.de) and [TMview](https://www.tmdn.org/tmview); file at [DPMA](https://www.dpma.de) | 290 € online (up to 3 classes) | So nobody can make you rename after launch (PRODUCT §10.1, still open) | [ ] |

These are free, so don't buy them:

- **Expo / EAS:** the free plan is enough, and builds can keep running on GitHub Actions or locally. Expo push is free.
- **Firebase (Android push):** free.
- **Resend:** the free plan sends 3,000 mails a month and 100 a day, enough for sign-in links and report receipts.
- **Bright Sky (weather), OpenFreeMap (map tiles), the gtfs.de timetable, OpenStreetMap, Wikimedia photos:** all free.
- **The Hetzner VPS:** already paid. The VPS also hosts the transit planner MOTIS. If it runs out of memory, size it up rather than splitting it.

**Recurring costs after launch:** Apple 99 €/year, plus the domain, mail and backups (a few € a month), plus the VPS you already pay.

## 2. Free accounts and registrations

- [ ] **D-U-N-S number for the GbR.**
  - Get it via [Apple's D-U-N-S lookup](https://developer.apple.com/enroll/duns-lookup/). It's free and can take up to two weeks.
  - Apple and Google both need it for an **organization** account.
  - Decision: enroll as the GbR (the store shows "Felix Kinze & Leon Trepesch GbR") or as Felix personally (it shows his name).
  - Apple may reject an unregistered GbR as an organization. In that case: register it as an eGbR, or enroll personally.
  - **Recommended:** organization for both stores.
  - **Google, important:** a *personal* account must run a closed test with at least 12 testers for 14 days before it may publish. An organization account doesn't have to.
- [ ] **Apple, after enrolling:**
  - [ ] Identifiers: App ID `de.mitda.app` with the capabilities Push Notifications, Sign in with Apple, Associated Domains, App Attest, and App Groups (`group.de.mitda.app`); App ID `de.mitda.app.ExpoWidgetsTarget` (the widget) with App Groups (`group.de.mitda.app`). Build with `EXPO_NO_CAPABILITY_SYNC=1`: EAS can't set App Attest through Apple's API, and it would turn Sign in with Apple off, because sign-in runs on the web and the app has no entitlement for it, but the Services ID needs it on.
  - [ ] Services ID `de.mitda.web` (Sign in with Apple on the web). Return URL: `<CONVEX_SITE_ORIGIN>/oauth/apple/callback` ([AUTH.md](tech/AUTH.md)).
  - [ ] Keys:
    - one key with **Sign in with Apple**, which gives `AUTH_APPLE_KEY_ID` and `AUTH_APPLE_PRIVATE_KEY`;
    - one with **Apple Push Notifications service**, which gives `APNS_KEY_ID` and `APNS_KEY_P8`.
    - Each .p8 file downloads only once; keep it in a password manager.
  - [x] Note the **Team ID** (Membership): `BBXW459564`. It's needed for `AUTH_APPLE_TEAM_ID`, `APNS_TEAM_ID` and the universal-link file.
  - [ ] App Store Connect: create the app. Declare your EU **trader status** (DSA); the GbR's address, phone and email then appear publicly in the store.
  - [ ] Push for Expo: on the first `eas build`, let EAS create the push key, or upload the APNs key under `eas credentials`.
- [ ] **Google:**
  - [ ] Play Console: create the app, then the identity check and trader details.
  - [ ] Google Cloud: an OAuth client "Web" (`AUTH_GOOGLE_CLIENT_ID` / `_SECRET`) with redirect `<CONVEX_SITE_ORIGIN>/oauth/google/callback`. Set the consent screen to "In production", with the privacy URL `https://mitda.de/legal/privacy`.
  - [ ] Firebase:
    - create a project and add an Android app `de.mitda.app`;
    - download `google-services.json` (it goes into the repo, §5);
    - create a service-account key for FCM V1 and upload it to EAS (`eas credentials` → Android → Push).
    - **Without this, Android gets no push in store builds:** no reminders, no "Heimweg" Live Update, no drop.
- [ ] **Resend:** EU region, add the domain `mitda.de` and set the DNS records it shows (SPF/DKIM) at the registrar. Create the API key, which becomes `RESEND_API_KEY`.

## 3. Legal

The full list is in [tech/LEGAL.md](tech/LEGAL.md#open-before-launch). In short:

- [ ] Lawyer review of the Impressum, Datenschutz, Nutzungsbedingungen and Partnerbedingungen. Also ask about:
  - the reports form (DSA Art. 16: name and good-faith statement?);
  - link-preview pictures (Presse & Posts);
  - alcohol deals shown to unknown ages ([AGE.md](tech/AGE.md));
  - the age pools in rounds ([SOCIAL.md](tech/SOCIAL.md)).
- [ ] Sign the processing agreements (Art. 28 DSGVO) the privacy text claims:
  - Hetzner: AVV in the console.
  - Cloudflare: DPA (with SCCs) in its self-serve terms; check it covers the account.
  - Resend: DPA.
  - Expo: DPA (push).
  - Apple and Google: covered by their developer agreements. Check that the privacy text names APNs and FCM; § 10 currently names Expo, Apple and Google.
- [ ] Server logs kept for at most 7 days (reverse proxy and Convex), as the privacy text promises (§4).
- [ ] OpenFreeMap: check its privacy terms, or self-host the tiles.
- [ ] Asking for consent to changed Nutzungsbedingungen in the app: promised in the text, not built yet. Needed only for the first change after launch, so it can follow soon after.
- [ ] `hallo@mitda.de` exists and someone reads it.
- [x] Data credits: the Impressum "Quellen" and the transit footer name DELFI/GTFS.DE (CC BY 4.0, live data CC BY-SA 4.0), OpenStreetMap, DWD and Wikimedia.

## 4. Production server

Today there is one self-hosted Convex backend on Coolify, used for development. For launch:

- [ ] **A separate production backend** (recommended). A second Convex service on Coolify with its own volume, URL and admin key. Dev keeps working without risking real data. MOTIS can be shared: same `coolify` network, alias `motis`.
- [ ] **Backend settings (Coolify env):**
  - `CONVEX_CLOUD_ORIGIN=https://api.mitda.de` (or similar) and `CONVEX_SITE_ORIGIN=https://<site origin>`, both public HTTPS.
  - A strong, unique `INSTANCE_SECRET`.
  - `DO_NOT_REQUIRE_SSL` **unset**.
  - `DISABLE_BEACON=true`, which stops the backend's anonymous usage ping (the privacy text promises no third-party calls).
  - The image pinned to a version instead of `:latest` (`docker-compose.yml`), so a restart never upgrades by surprise.
- [ ] **Convex env** (`npx convex env set …` against prod; details in [AUTH.md](tech/AUTH.md) and [TRANSIT.md](tech/TRANSIT.md)):

  | Var | Prod value |
  |---|---|
  | `SITE_URL` | `https://mitda.de` |
  | `RESEND_API_KEY`, `AUTH_EMAIL_FROM` | From Resend; `mitda <hallo@mitda.de>` |
  | `AUTH_APPLE_CLIENT_ID`, `AUTH_APPLE_TEAM_ID`, `AUTH_APPLE_KEY_ID`, `AUTH_APPLE_PRIVATE_KEY` | From §2 |
  | `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET` | From §2 |
  | `IP_HASH_SALT` | **New** random value (not the dev one) |
  | `TRANSIT_URL` | `http://motis:8080` |
  | `GEMINI_API_KEY` | A Google AI Studio key. The finder reads source pages without structured data with it ([FINDS.md](tech/FINDS.md)). Optional `GEMINI_MODEL`, default `gemini-3.5-flash-lite` |
  | `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY_P8`, `APNS_BUNDLE_ID=de.mitda.app` | From §2 |
  | `APNS_PRODUCTION` | `1` (store and TestFlight builds use production APNs) |

- [ ] **Deploy:** `npx convex deploy` with `.env.local` pointing at prod. Keep the prod admin key out of the repo and out of chat.
- [ ] **Web app on `mitda.de`:**
  - Build: `npx expo export -p web`, after writing the universal-link files (§5).
  - Serve it as a static site in Coolify with HTTPS.
  - `apple-app-site-association` must be served as `application/json` without a redirect ([SHARING.md](tech/SHARING.md#deep-links-mitdade)).
- [ ] **DNS:** `mitda.de` (web), the backend hostnames, and the mail records (MX from the mail host, SPF/DKIM from Resend).
- [ ] **Mail logo (BIMI):** DMARC at enforcement and the `default._bimi` record pointing at `https://mitda.de/bimi.svg` (Yahoo, AOL, Fastmail); Branded Mail in Apple Business Connect (Apple Mail). Gmail needs a CMC/VMC later. Steps: [tech/MAIL.md](tech/MAIL.md#the-logo).
- [ ] **Logs at most 7 days:** set log rotation for the reverse proxy (Traefik/Caddy in Coolify) and the Docker containers, e.g. Docker `max-size` / `max-file`.
- [ ] **Backups:** turn on Hetzner backups, plus a regular `npx convex export` to somewhere off the server. **Try one restore.**
- [ ] **Transit:** MOTIS imports a new timetable at 02 UTC each night. Check after a few days that it actually did, either in the container logs ("new timetable imported" / "feed unchanged") or via `timetable_metrics.json`.
- [ ] **Uptime check (free):** e.g. Uptime Kuma in Coolify, or a free external monitor on `https://mitda.de` and the backend URL. Otherwise nobody notices an outage at night.

## 5. App and repo changes for production

- [ ] **EAS environment "production"** (expo.dev → project → Environment variables):
  - `EXPO_PUBLIC_CONVEX_URL` = the prod backend URL;
  - `EXPO_PUBLIC_CONVEX_SITE_URL` = the prod HTTP-actions URL;
  - `EXPO_PUBLIC_WEB_URL=https://mitda.de`;
  - `EXPO_PUBLIC_CONVEX_HTTP_URL` only if a proxy serves HTTP actions under a path.
  - Reference this environment in `eas.json` → `build.production`.
- [ ] **`app.json`:** `android.googleServicesFile: "./google-services.json"` (from Firebase, §2). Bump `version` per release; build numbers auto-increment (`appVersionSource: remote`).
- [ ] **Universal links:** `APPLE_TEAM_ID` defaults to `BBXW459564` in `scripts/well-known.mjs`; set `ANDROID_CERT_SHA256` as a build variable of the web app in Coolify (the `Dockerfile` runs `scripts/well-known.mjs`), redeploy, then check both `/.well-known/` files return 200. Take the SHA-256 from Play Console → App integrity → **App signing key**, not the upload key. Today (2026-11-29) both files are 404 on mitda.de, so every link opens the site, also with the app installed: sign-in links fail ("open on the device you asked on") and vote links skip the app. iOS can take up to a day to fetch the Apple file; already installed builds may need an update or reinstall.
- [ ] **Releases:** follow [tech/RELEASE.md](tech/RELEASE.md): backend first, EAS Update for JS (`--environment production`), `npm run api:save` after each release.
- [ ] **Builds:**
  - `eas build --profile production --platform all`, then `eas submit`;
  - or build on GitHub Actions like the dev IPA, but signed.
  - Native modules added since the last dev build: `expo-widgets`, `expo-task-manager`, `expo-location`, `modules/heimweg-live`.
- [ ] **Checks before the first store build:**
  - `npx tsc --noEmit`, `npx eslint .`, `node --test convex/lib/*.test.ts src/**/*.test.ts`.
  - `exp://` auth returns are already limited to development (`convex/lib/authReturn.ts`), so nothing to do there.
- [ ] **Error reports (decision):** the app has none. Without them, crashes in the store are only visible as Apple/Google crash counts. Self-hosted GlitchTip, or Sentry's EU region, would work, but needs a line in the privacy text. Recommendation: at least the store consoles at launch; add GlitchTip once people use the app.

## 6. Store listings

Both stores:

- [ ] Name "mitda", short description, long description (German; English optional).
- [ ] Screenshots:
  - iPhone 6.9″ and 6.5″, plus iPad only if the iPad build stays on;
  - Android phone.
  - From the real app with real Chemnitz content.
- [ ] App icon (exists), support URL (`https://mitda.de` or a contact page), privacy URL `https://mitda.de/legal/privacy`.
- [ ] Privacy:
  - Apple "App Privacy" labels, Google "Data safety" form.
  - Answer from the privacy text: email (account), name, push token, age (birth month/year), coarse home location only with the reminder, no tracking, no ads.
- [ ] Age rating: fill in Apple's questionnaire and Google's IARC honestly. Alcohol deals and 18+ events count as alcohol references and likely raise the rating; the app's own minimum age is 14.
- [ ] **Apple review notes:**
  - Most of the app works without an account, and Sign in with Apple works for reviewers.
  - If the reviewer asks for a demo account: email sign-in needs a mailbox, so give them a prepared test account, or say they can use Apple sign-in.
  - Explain the location use ("Wie komm ich heim?", "In der Nähe") and push (reminders, drop).
  - Account deletion is in the app (required).
- [ ] Google: a content rating, target audience (not children), and an ads declaration (no ads). Without an organization account: the closed test (12 testers, 14 days) first.

## 7. Content

From PRODUCT §8 and §14. An empty Chemnitz is the biggest launch risk (§4 "ghost town").

- [ ] About 200 places curated, with pictures, opening hours and categories.
- [ ] Events for at least the first two weeks, then refreshed weekly, each with source and last-verified date.
- [ ] Editorial picks for the first weekends, so social proof works without crowd numbers.
- [ ] First partner venues with group deals. The fee model is still open, and **no money before a legal entity** (PRODUCT §14).
- [ ] A venue onboarding text and invitation flow tested with one real venue ([MANAGE.md](tech/MANAGE.md)).

## 8. Final test on real devices

With store-signed builds (TestFlight and a Play internal test), on one iPhone and one Android phone, on the **production** backend:

- [ ] Sign-in: email link, Apple, Google. Account deletion.
- [ ] Push: weekend drop, plan result, event changed.
- [ ] Night reminder:
  - turn on "Heimweg begleiten" for an event tonight;
  - the push arrives 30 min before leaving;
  - Live Activity on the Lock Screen and Dynamic Island; Live Update notification on Android;
  - an update from the server; it ends after the departure.
- [ ] Universal links: a `mitda.de/v/…`, a `/e/…`, a `/l/…` and a `/r/…` link from WhatsApp open the app; without the app they open the web page.
- [ ] Email sign-in: ask for the link in the app, tap it in the mail app (Apple Mail, Gmail) → it signs in inside the app. In Gmail's in-app browser the page shows "In der App öffnen", which finishes it in the app. An `/invite/…` link opens the app on Android too (needs a build from 1.4.0 on).
- [ ] Share card, vote page on the web, guest vote → sign-in claims it.
- [ ] Light/dark mode, the largest text size, VoiceOver/TalkBack on the main screens (design checklist, [design/README.md](design/README.md)).
- [ ] Poor network or flight mode: every screen shows a state, nothing hangs.

## 9. Can wait until after launch

- Home-screen widgets (decided: not now).
- Starting the Live Activity from the server (push-to-start), so it appears without opening the app ([TRANSIT.md](tech/TRANSIT.md#later)).
- Analytics (needs an age check if it relies on consent, [LEGAL.md](tech/LEGAL.md)).
- English store listing, more cities, the paid venue tier.
