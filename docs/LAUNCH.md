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
- [9. On launch day](#9-on-launch-day)
- [10. Can wait until after launch](#10-can-wait-until-after-launch)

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
| **Google Play Console** | [play.google.com/console](https://play.google.com/console/) | 25 US$ once | Google Play | [x] 2026-12-08 |
| **Domain `mitda.de`** (if not registered yet) | Any German registrar, e.g. INWX or Hetzner | About 1 €/month | Web app, shared links, email, universal links | [ ] check who owns it |
| **Mailbox `hallo@mitda.de`** | A mail host, e.g. mailbox.org, or the registrar's mail | About 1–3 €/month | The DSA contact point and report address; it must be read ([LEGAL.md](tech/LEGAL.md)). Resend can only *send* | [ ] |
| **Server backups** | dashserv.io (the live database and uploaded pictures) and Hetzner Cloud Console → server → Backups (website, error log) | Check at dashserv; Hetzner +20 % of the server price | The database and pictures live only on the dashserv server | [ ] |
| **Lawyer review of the four legal texts** | IT/media-law firm, ask for a quote | Quote | [LEGAL.md](tech/LEGAL.md) "Open before launch" | [ ] |
| **Trademark "mitda"** (recommended) | Search for free at [DPMAregister](https://register.dpma.de) and [TMview](https://www.tmdn.org/tmview); file at [DPMA](https://www.dpma.de) | 290 € online (up to 3 classes) | So nobody can make you rename after launch (PRODUCT §10.1, still open) | [ ] |

These are free, so don't buy them:

- **Builds, updates, push:** no paid service. Store builds and updates run on GitHub Actions (macOS minutes for iOS count 10× against a private repo's free allowance) and our own backend ([tech/RELEASE.md](tech/RELEASE.md) §3); the backend sends pushes to Apple and Google itself. Nothing goes through Expo's servers.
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
  - [ ] Identifiers: App ID `de.mitda.app` with the capabilities Push Notifications, Sign in with Apple, Associated Domains, App Attest, and App Groups (`group.de.mitda.app`); App ID `de.mitda.app.ExpoWidgetsTarget` (the widget) with App Groups (`group.de.mitda.app`). Release iOS signs automatically through the App Store Connect API key: Xcode turns on the capabilities the app's entitlements name and leaves the others (Sign in with Apple must stay on for the Services ID, although the app has no entitlement for it). After the first release build, check in Identifiers that Sign in with Apple is still on.
  - [ ] Services ID `de.mitda.web` (Sign in with Apple on the web). Return URL: `<CONVEX_SITE_ORIGIN>/oauth/apple/callback` ([AUTH.md](tech/AUTH.md)).
  - [ ] Mail to hidden addresses: Certificates, IDs & Profiles → Services → **Sign in with Apple for Email Communication** → register the sending domain `mitda.de` and the From address (SPF and DKIM must pass). Without it Apple drops our mail to anyone who chose "E-Mail-Adresse verbergen": their result mails go to that forwarding address ([AUTH.md](tech/AUTH.md#linking)).
  - [ ] Keys:
    - one key with **Sign in with Apple**, which gives `AUTH_APPLE_KEY_ID` and `AUTH_APPLE_PRIVATE_KEY`;
    - one with **Apple Push Notifications service**, which gives `APNS_KEY_ID` and `APNS_KEY_P8`.
    - Each .p8 file downloads only once; keep it in a password manager.
  - [x] Note the **Team ID** (Membership): `BBXW459564`. It's needed for `AUTH_APPLE_TEAM_ID`, `APNS_TEAM_ID` and the universal-link file.
  - [ ] App Store Connect: create the app. Declare your EU **trader status** (DSA); the GbR's address, phone and email then appear publicly in the store.
  - [ ] App Store Connect → Users and Access → Integrations → **App Store Connect API** → a Team key with the **Admin** role (automatic signing makes certificates and profiles, which needs Admin). GitHub → repo → Settings → Secrets and variables → Actions → secrets `ASC_KEY_ID`, `ASC_ISSUER_ID` and `ASC_KEY_P8` (the .p8 file's text). Release iOS uses them.
  - [ ] Push: the backend sends to APNs itself with the push key above: set `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY_P8` (the PEM text; literal `\n` is fine), `APNS_BUNDLE_ID=de.mitda.app` and `APNS_PRODUCTION=1` on the production backend (leave `APNS_PRODUCTION` unset on a backend that serves development builds: they use the sandbox; set wrong, every iOS token is dropped until each phone's next start). The same key carries the Live Activity updates. Missing: the log says `APNs not configured` and iOS pushes are skipped.
- [ ] **Google:**
  - [ ] Play Console: create the app, then the identity check and trader details.
  - [ ] Google Cloud: an OAuth client "Web" (`AUTH_GOOGLE_CLIENT_ID` / `_SECRET`) with redirect `<CONVEX_SITE_ORIGIN>/oauth/google/callback`. Set the consent screen to "In production", with the privacy URL `https://mitda.de/legal/privacy`.
  - [ ] Google Cloud, same project: the OAuth clients "Android" for the account sheet (§5 "Google sheet on Android").
  - [x] Firebase (project `mitda-66700`, `FCM_SERVICE_ACCOUNT` set on the production backend 2026-12-20):
    - create a project and add an Android app `de.mitda.app`;
    - download `google-services.json` (it goes into the repo root, §5 "Android push");
    - Project settings → Service accounts → Generate new private key; set the whole JSON on the backend as `FCM_SERVICE_ACCOUNT` (`npx convex env set FCM_SERVICE_ACCOUNT "$(cat key.json)"`). The account needs the role "Firebase Cloud Messaging API Admin", and the Firebase Cloud Messaging API (V1) must be enabled. Missing: the log says `FCM not configured`.
    - Builds from before 1.69.2 registered Expo push tokens; those still go through Expo's push service until the phone runs a newer build.
    - **Without this, Android gets no push in store builds:** no reminders, no "Heimweg" Live Update, no drop.
- [ ] **GitHub, for releases without Expo** ([tech/RELEASE.md](tech/RELEASE.md) §3), Settings → Secrets and variables → Actions → secrets:
  - **First take the Android upload key out of EAS**, while the Expo account is still there: `npx eas-cli credentials --platform android` → production → Keystore → Download. Losing it means asking Google for a new upload key. Then `ANDROID_UPLOAD_KEYSTORE` (the .jks as base64: `base64 -w0 upload.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Never built for Play: make a new key instead (`keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`) and keep it in the password manager.
  - `PLAY_SERVICE_ACCOUNT_JSON`: Google Cloud → a service account with a JSON key; Play Console → Users and permissions → invite its address with "Release apps to testing tracks". Play takes uploads by API only after the first AAB was uploaded by hand (take it from the Release Android run's artifacts).
  - `GOOGLE_SERVICES_JSON`: the text of Firebase's `google-services.json`, unless the file is committed (§5 "Android push").
  - `CONVEX_SELF_HOSTED_URL` and `CONVEX_SELF_HOSTED_ADMIN_KEY` of the production backend, for the Update workflow.
  - Variables: the `EXPO_PUBLIC_*` of §5, as repo Variables or in the GitHub environments `production` and `preview`.
- [ ] **Resend:** EU region, add the domain `mitda.de` and set the DNS records it shows (SPF/DKIM) at the registrar. Create the API key, which becomes `RESEND_API_KEY`.

## 3. Legal

The full list is in [tech/LEGAL.md](tech/LEGAL.md#open-before-launch). In short:

- [ ] Lawyer review of the Impressum, Datenschutz, Nutzungsbedingungen and Partnerbedingungen. Also ask about:
  - the reports form (DSA Art. 16: name and good-faith statement?);
  - link-preview pictures (Presse & Posts);
  - alcohol deals shown to unknown ages ([AGE.md](tech/AGE.md));
  - the age pools in rounds ([SOCIAL.md](tech/SOCIAL.md));
  - moderation by AI (privacy text §§ 7 and 14): legal basis, special categories and children in pictures, whether the terms must name it (DSA Art. 14), and what the privacy text still lacks about Einladungen ([LEGAL.md](tech/LEGAL.md#open-before-launch)).
- [ ] Resend → Webhooks → the one to `/resend/inbound`: one webhook with `email.received`, `email.delivered`, `email.delivery_delayed`, `email.bounced`, `email.complained`, `email.failed` and `email.suppressed`. Without them nobody sees that a mail did not arrive ([MAIL.md](tech/MAIL.md#what-became-of-a-mail)), and a dead address counts as told about changed partner terms ([LEGAL.md](tech/LEGAL.md#accepting-the-terms)).
- [ ] DNS: `_dmarc.mitda.de` TXT → `v=DMARC1; p=none; rua=mailto:dmarc@mitda.de`. Zahlen → Mails says when to make it stricter ([MAIL.md](tech/MAIL.md#dmarc)).
- [ ] Akquise's own sender: domain `hey.mitda.de` at Resend with its DNS records, then `OUTREACH_FROM` in the backend's environment ([MAIL.md](tech/MAIL.md#akquises-own-sender)).
- [ ] Moderation is off after the deploy. Turn it on (admin, Mehr → KI → Moderation) only once the website with the new §§ 7 and 14 is online.
- [ ] Sign the processing agreements (Art. 28 DSGVO) the privacy text claims:
  - dashserv.io: it holds the live database. No AVV on its site (2026-12-22): ask support for one.
  - Hetzner: AVV in the console.
  - Resend: DPA.
  - Anthropic: part of its Commercial Terms (AI, § 14).
  - Apple and Google: covered by their developer agreements. Accept Google's Firebase data processing terms for push; § 10 names APNs and FCM.
- [ ] Server logs kept for at most 7 days (reverse proxy and every container), as the privacy text promises (§4 "Logs at most 7 days": the repo caps the size, the 7 days are set on the server).
- [ ] OpenFreeMap: check its privacy terms, or self-host the tiles.
- [x] Asking for consent to changed Nutzungsbedingungen in the app: built in 1.45 ([LEGAL.md](tech/LEGAL.md#consent-to-changed-terms)); raising one constant asks every account once.
- [ ] `hallo@mitda.de` exists and someone reads it.
- [x] Data credits: the Impressum "Quellen" and the transit footer name DELFI/GTFS.DE (CC BY 4.0, live data CC BY-SA 4.0), OpenStreetMap, DWD and Wikimedia.

## 4. Production server

Since 2026-12-19 the app, `.env.local` and the GitHub Variables and secrets use the production backend on Coolify: API `https://serve.mitda.de`, HTTP actions `https://login.serve.mitda.de`, dashboard `https://dashboard.serve.mitda.de` (only with a one-time link from the admin area, [SECURITY.md](tech/SECURITY.md) "The database dashboard"). The old test backend (`*.temp.buffinteractive.net`) is no longer used.

- [x] **A separate production backend.** A second Convex service on Coolify with its own volume, URL and admin key. It runs on its own server, so MOTIS and the maps browser run there too (`motis-prod`, `maps-prod`, same `coolify` network, aliases `motis` and `maps`, no public domain).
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
  | `MAPS_URL` | `http://maps:8080` (the Google Maps browser, `maps/Dockerfile`; docs/tech/FINDS.md "Google Maps") |
  | `ANTHROPIC_API_KEY` | A Claude API key. The finder reads source pages without structured data with it, and it translates, drafts and reads flyers ([FINDS.md](tech/FINDS.md)) |
  | `AI_BATCH` | Not set. `off` sends every background ask directly, at full price ([AI.md](tech/AI.md#batches)) |
  | `GEMINI_API_KEY` | A Google AI Studio key, for place vectors only ("Ähnliche Places", [RANKING.md](tech/RANKING.md)) |
  | `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_KEY_P8`, `APNS_BUNDLE_ID=de.mitda.app` | From §2 |
  | `APNS_PRODUCTION` | `1` (store and TestFlight builds use production APNs) |

- [ ] **iOS Live Activity updates (the five `APNS_*` rows above).** Without them the server cannot change a Live Activity: a delayed last train never reaches the Lock Screen, and a round's activity never updates. Nothing else tells you, so check it.
  - The key: [developer.apple.com](https://developer.apple.com/account/resources/authkeys/list) → Certificates, Identifiers & Profiles → Keys → "+" → tick **Apple Push Notifications service (APNs)** → download `AuthKey_<KEY ID>.p8` (once only).
  - Set, against the production backend:
    - `npx convex env set APNS_KEY_ID <the 10 characters in the file name>`
    - `npx convex env set APNS_TEAM_ID BBXW459564`
    - `APNS_KEY_P8`: the whole text of the .p8 file, with its BEGIN and END lines. Paste it in the backend's dashboard (Settings → Environment Variables): the value starts with dashes, which the command line can take for an option
    - `npx convex env set APNS_BUNDLE_ID de.mitda.app`
    - `npx convex env set APNS_PRODUCTION 1`
  - Check: `npx convex env list` shows all five. Then turn on "Heimweg begleiten" on an iPhone (§8) and look at the backend's log (`docker compose logs backend`, or the dashboard's Logs): while a variable is missing, every skipped update writes the error line `APNs not configured (<names> unset): iOS Live Activity update NOT sent` (`convex/apns.ts`). No such line and the activity changes: done.

- [ ] **Deploy:** `npx convex deploy` with `.env.local` pointing at prod. Keep the prod admin key out of the repo and out of chat.
- [ ] **Web app on `mitda.de`:**
  - Build: `npx expo export -p web`, after writing the universal-link files (§5).
  - Serve it as a static site in Coolify with HTTPS.
  - `apple-app-site-association` must be served as `application/json` without a redirect ([SHARING.md](tech/SHARING.md#deep-links-mitdade)).
- [ ] **DNS:** `mitda.de` (web), the backend hostnames, and the mail records (MX from the mail host, SPF/DKIM from Resend).
- [ ] **Mail logo (BIMI):** DMARC at enforcement and the `default._bimi` record pointing at `https://mitda.de/bimi.svg` (Yahoo, AOL, Fastmail); Branded Mail in Apple Business Connect (Apple Mail). Gmail needs a CMC/VMC later. Steps: [tech/MAIL.md](tech/MAIL.md#the-logo).
- [ ] **Logs at most 7 days.** The privacy text (§ 2) says: "Server-Protokolle löschen wir nach spätestens 7 Tagen" (IP address, time, address called, device type).
  - **Enforced by the repo:** `docker-compose.yml` caps the backend's and the dashboard's logs at 3 × 10 MB each. That is a size limit, not a time limit: Docker cannot rotate by age. The web server (`scripts/web-server.mjs`) writes no access log, only errors.
  - **Not enforced until done on the server** (as root, once; it covers every container on the host: backend, web app, proxy, error reports, MOTIS):
    1. [ ] Create `/etc/logrotate.d/docker-containers`:

       ```
       /var/lib/docker/containers/*/*-json.log {
         daily
         rotate 6
         maxage 6
         dateext
         copytruncate
         compress
         missingok
         notifempty
       }
       ```

       Each night the day's log is copied away and emptied, and copies older than 6 days are deleted, so no line lives longer than 7 days.
    2. [ ] Create `/etc/cron.daily/docker-old-logs` (then `chmod +x` it) for the files Docker itself splits off when a log passes its size limit:

       ```sh
       #!/bin/sh
       find /var/lib/docker/containers -name '*-json.log.[0-9]*' -mtime +6 -delete
       ```
    3. [ ] The proxy's access log. Coolify → Servers → the server → Proxy → configuration: look for `--accesslog`. Not there or `--accesslog=false`: nothing is written, done. `--accesslog=true` without `--accesslog.filepath`: it goes to the container's log, which step 1 covers. With `--accesslog.filepath=…`: remove that line (or add the file's path on the host to the block in step 1), then restart the proxy.
    4. [ ] Check: `logrotate -d /etc/logrotate.d/docker-containers` runs without an error. A week later `find /var/lib/docker/containers /data/coolify/proxy -name '*log*' -mtime +7` prints nothing.
- [ ] **Backups:** built and rehearsed ([tech/BACKUP.md](tech/BACKUP.md)): the Hetzner server fetches an encrypted copy of the live data every night. Still to do: set up the container in Coolify (its section "Setting it up"), and turn on Hetzner's own backups for the website and the error log.
- [ ] **Transit:** MOTIS imports a new timetable at 02 UTC each night. Check after a few days that it actually did, either in the container logs ("new timetable imported" / "feed unchanged") or via `timetable_metrics.json`.
- [ ] **Uptime check (free):** e.g. Uptime Kuma in Coolify, or a free external monitor on `https://mitda.de` and on `/health` of the backend's HTTP address (503 also when a background job stands still, [tech/ERRORS.md](tech/ERRORS.md#jobs-2026-12-24)). Otherwise nobody notices an outage at night.

## 5. App and repo changes for production

- [ ] **Build variables** (GitHub → Settings → Secrets and variables → Actions → Variables, or in the environment `production` there to differ from `preview`):
  - `EXPO_PUBLIC_CONVEX_URL` = the prod backend URL;
  - `EXPO_PUBLIC_CONVEX_SITE_URL` = the prod HTTP-actions URL;
  - `EXPO_PUBLIC_WEB_URL=https://mitda.de`;
  - `EXPO_PUBLIC_CONVEX_HTTP_URL` only if a proxy serves HTTP actions under a path.
  - `EXPO_PUBLIC_IOS_STORE_URL` = the App Store link (`https://apps.apple.com/de/app/mitda/id…`) and `EXPO_PUBLIC_ANDROID_STORE_URL` = the Play link, as soon as each exists ([CONVERSION.md](tech/CONVERSION.md)). Without them a build still reaches its store from the update screen (Play by package id; the App Store through Apple's lookup, which only finds a listed app) and Android still shows "mitda bewerten"; the iOS "mitda bewerten" row needs the link.
- [x] **Android push:** (file in the repo root since 2026-12-20; the check on a phone is still open) put Firebase's `google-services.json` (§2) into the repo root and commit it. That is the only step: `app.config.js` sets `android.googleServicesFile` when the file is there, and leaves it out when not (the build then works as before, without push, and a `production` build prints a warning). The file holds no secret (the same values ship in every APK). To keep it out of git instead: put its text in the GitHub secret `GOOGLE_SERVICES_JSON`; Release Android writes it to a file and `app.config.js` prefers that. Check: `npx expo config --json` shows `android.googleServicesFile`; after the build a push from the server arrives on an Android phone (§8). The FCM V1 service-account key for sending is a second, separate step (§2).
- [ ] **Google sheet on Android:** signing in with Google opens Android's own account sheet instead of a browser tab ([AUTH.md](tech/AUTH.md) "Google, Android build"). It is built and off; until both steps are done the button uses the browser, as before. Nothing goes into the app build or the repo, and no new variable: the sheet uses the web client id the backend already has (`AUTH_GOOGLE_CLIENT_ID`, §4).
  1. **Register the app with Google**, once per signing key. [console.cloud.google.com](https://console.cloud.google.com/) → the **same project** as the "Web" client (§2) → Google Auth Platform → Clients → Create client → Application type **Android** → package name `de.mitda.app` → SHA-1 certificate fingerprint → Create. One client for each key a build is signed with:
     - the store app: Play Console → the app → Test and release → App integrity → Play app signing → **App signing key certificate** → SHA-1 (not the upload key);
     - builds installed outside Play (the beta APK, the Release Android artifact): `keytool -list -v -keystore upload.jks` → SHA1 of the upload key (§2 "GitHub, for releases");
     - a build made on this machine (`npm run android`): `keytool -list -v -keystore android/app/debug.keystore -storepass android` → SHA1.

     The client ids Google shows for these are not used anywhere: Google only needs to know the package and key. Changes can take a few minutes, sometimes hours, to apply.
  2. **Turn it on:** the Schalter page (`/manage/admin/flags`) → `googleSheet` → Bearbeiten. First "Zielgruppe" with "nur Admins": then only signed-in admins get the sheet, which is enough to try it (below). When it works: "Zielgruppe" with Android and a percentage, or "Für alle an". Without a phone at hand: `npx convex run flags:cliSet '{"key":"googleSheet","rule":{"state":"everyone","value":true,"audience":{},"percent":100},"adminId":"<users id>"}'`. A build takes a new Schalter value at its next start.
  3. **Check** on an Android phone with a build from 1.45 on, signed with a registered key (restart the app once after step 2):
     - as an admin signed in by email link: Konto → Konto & Daten → "Mit Google anmelden": a system window with the phone's Google accounts opens, no browser. Pick one: the page lists Google with its address;
     - signed out (Schalter "Für alle an"): the Google button opens the same window, and picking an account signs in, to the same account as the browser flow did before;
     - the first sign-in after a deploy takes a moment longer (the backend fetches Google's keys once).
  4. **If the browser still opens:** the error reports ([ERRORS.md](tech/ERRORS.md)) show why. `DEVELOPER_ERROR` or "28444": this build's fingerprint or the package name is not registered (step 1), or the Android client is in another Google Cloud project than the web client. No report at all: the Schalter is off for this person, the app was not restarted, or `AUTH_GOOGLE_CLIENT_ID` on the backend is still a placeholder. **If the window opens, an account is picked and then nothing happens:** also the fingerprint (Google reports it as "closed"); `adb logcat -s GoogleSignInController` says so. Turn the Schalter off until it is fixed: everyone is back on the browser at their next app start.
- [ ] **`app.json`:** bump `version` per release; build numbers count up by themselves (minutes since 2020, set by the release workflows).
- [ ] **Universal links (iPhone):** `APPLE_TEAM_ID` defaults to `BBXW459564` in `scripts/well-known.mjs`, so the Apple file is written on every web build. Check: `curl -sI https://mitda.de/.well-known/apple-app-site-association` is 200 with `content-type: application/json`. iOS can take up to a day to fetch it; already installed builds may need an update or reinstall.
- [ ] **Android app links:** one step once the fingerprint exists. Until then `https://mitda.de/.well-known/assetlinks.json` is 404 and every link opens the browser, also with the app installed: sign-in links fail ("open on the device you asked on") and vote links skip the app. The web build says so in capitals, and the web server writes `MISSING /.well-known/assetlinks.json` to its log at every start.
  1. Get the SHA-256 fingerprint of the key Google signs the store app with: Play Console → the app → Test and release → App integrity → Play app signing → Settings → **App signing key certificate** → SHA-256 (not the upload key). For builds installed outside Play (the Release Android artifact), the upload key's as well: `keytool -list -v -keystore upload.jks` → SHA256.
  2. Coolify → the web app → Environment variables → add `ANDROID_CERT_SHA256` as a **build variable** (several fingerprints: comma-separated), then redeploy. The `Dockerfile` runs `scripts/well-known.mjs`, which stops the build if the value is no SHA-256 fingerprint.
  3. Check: `curl -s https://mitda.de/.well-known/assetlinks.json` shows the fingerprint; `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://mitda.de&relation=delegate_permission/common.handle_all_urls` lists `de.mitda.app`; on a phone with the app, `adb shell pm get-app-links de.mitda.app` says `verified` for `mitda.de` (reinstall, or `adb shell pm verify-app-links --re-verify de.mitda.app`).
- [ ] **iOS privacy manifest:** `app.json` → `ios.privacyManifests` declares no tracking, the required-reason APIs the app and its libraries use (UserDefaults `CA92.1` and `1C8F.1` for the widgets' app group, file timestamps `C617.1` `0A2A.1` `3B52.1`, disk space `E174.1` `85F4.1`, system boot time `35F9.1`) and the collected data types from the privacy text. After the first upload to App Store Connect, read Apple's mail: it lists any reason still missing ("ITMS-91053"); add it there and rebuild. Keep the list equal to the "App Privacy" answers in §6, and change both when the privacy text changes.
- [ ] **System texts in the phone's language:** the iOS location question and the widgets' names in the widget gallery come from `assets/locales/de.json` and `en.json` (`locales` in `app.json`). They follow the **phone's** language, not the language chosen in the app: the system shows them, and it only knows its own setting (or the per-app language under iOS Settings → mitda → Language). Any other phone language gets English. Check after the next build: an iPhone set to English asks for the location in English and lists "Tonight", "Up next" and "Crew" in the widget gallery.
- [ ] **Releases:** follow [tech/RELEASE.md](tech/RELEASE.md): backend first, the Update workflow for JS, `npm run api:save` after each release.
- [ ] **Builds:**
  - the Release iOS and Release Android workflows, channel `production` ([tech/RELEASE.md](tech/RELEASE.md) §3);
  - Native modules added since the last dev build: `expo-widgets`, `expo-task-manager`, `expo-location`, `modules/heimweg-live`.
- [ ] **Checks before the first store build:**
  - `npx tsc --noEmit`, `npm run lint`, `npm test`. The same run on every push to `main` and every pull request (`.github/workflows/ci.yml`): the last run on `main` is green.
  - `exp://` auth returns are already limited to development (`convex/lib/authReturn.ts`), so nothing to do there.
- [ ] **Error reports:** our own GlitchTip takes the app's, the website's and the backend's errors ([tech/ERRORS.md](tech/ERRORS.md)). For the backend, set `SENTRY_DSN` and `CONVEX_LOG_KEY` in its environment and check that an error arrives.

## 6. Store listings

**Apple listing is in `store.config.json`** and was pushed to App Store Connect on 2026-12-18 (version record `1.0`, de-DE): name, subtitle, promo text, description, keywords, categories (Entertainment, Lifestyle), copyright, marketing/support/privacy URLs, review contact and notes, the age rating answers, and the six 6.9″ screenshots (the `store/out/mockup-5/` renders; Apple's processed copies are kept in `store/apple/screenshot/`, which the file points at). Change the file, then `EXPO_APPLE_TEAM_ID=BBXW459564 npx eas-cli metadata:push` (`metadata:pull` to read back; it overwrites the file). The App Store Connect API key on EAS signs in. shortcut: this is an Expo service; once the ASC_* GitHub secrets exist, move it to a workflow. The **app icon** has no upload: App Store Connect takes it from the build picked for the version, so it shows once a store build is attached. Still by hand in App Store Connect: **App Privacy** (Apple has no API for it; answers below), the **price** (free) and **availability**, the EU **trader status**, and picking the build. Before submitting, set the version record to the build's version (`apple.version`, e.g. `1.69.1`).

Both stores:

- [x] Apple (2026-12-18) [ ] Google: Name "mitda", short description, long description (German; English optional).
- [ ] Screenshots (Apple 6.9″ done 2026-12-18; 6.5″ is no longer required):
  - iPhone 6.9″ and 6.5″, plus iPad only if the iPad build stays on;
  - Android phone.
  - From the real app with real Chemnitz content.
- [ ] App icon (exists), support URL `https://mitda.de/help`, account deletion URL for Google Play `https://mitda.de/help/delete-account`, privacy URL `https://mitda.de/legal/privacy`.
- [ ] Privacy:
  - Apple "App Privacy" labels, Google "Data safety" form.
  - Answer from the privacy text: email (account), name, push token, age (birth month/year), coarse home location only with the reminder, no tracking, no ads.
  - Apple's form must say the same as the privacy manifest in `app.json` (`ios.privacyManifests`, §5), which lists: email, name, phone number (a place's contact, optional), user ID, device ID (device check value, push token, device count), coarse location (the reminder's home, rounded to about 100 m), other user content (plans, votes, lists, interests, answers), product interaction, other data (birth month and year), all linked to the account; crash data and other diagnostic data, not linked. Nothing is used for tracking. A location sent once and not stored (activating a deal, "Meinen Standort verwenden") is not "collected" in Apple's sense.
- [ ] Age rating: fill in Apple's questionnaire and Google's IARC honestly. Alcohol deals and 18+ events count as alcohol references and likely raise the rating; the app's own minimum age is 14.
- [x] **Apple review notes** (2026-12-18, in `store.config.json`):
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

- [ ] Sign-in: email link, Apple, Google. Account deletion. On the Android phone Google opens the system's account window, not a browser (§5 "Google sheet on Android"), with the Play-signed build: its key is another one than the internal builds'.
- [ ] Push: weekend drop, plan result, event changed.
- [ ] Night reminder:
  - turn on "Heimweg begleiten" for an event tonight;
  - the push arrives 30 min before leaving;
  - Live Activity on the Lock Screen and Dynamic Island; Live Update notification on Android;
  - an update from the server; it ends after the departure.
- [ ] Universal links: a `mitda.de/v/…`, a `/e/…`, a `/l/…` and a `/r/…` link from WhatsApp open the app; without the app they open the web page.
- [ ] Email sign-in: ask for the link in the app, tap it in the mail app (Apple Mail, Gmail) → it signs in inside the app. In Gmail's in-app browser the page shows "In der App öffnen", which finishes it in the app. An `/invite/…` link opens the app on Android too (needs a build from 1.4.0 on).
- [ ] Share card, vote page on the web, guest vote → sign-in claims it.
- [ ] Home-screen widgets on both phones: place Heute Abend, Als Nächstes and Crew; a tap opens the app; on Android the Crew widget shows a crew member who says "Ich bin heute unterwegs" within about 15 minutes with the app closed (the server's crew push, since 1.74.0). Android's were last compiled on 2026-12-07, before the 1.59 restyle: the local `android/` project no longer configures on the Windows machine, so the next Release Android run is their first compile since ([SYSTEM_INTEGRATION.md](design/SYSTEM_INTEGRATION.md#android-built-2026-12-07-new-look-2026-12-16-not-yet-compiled-or-tried-on-a-device)).
- [ ] Light/dark mode, the largest text size, VoiceOver/TalkBack on the main screens (design checklist, [design/README.md](design/README.md)).
- [ ] Poor network or flight mode: every screen shows a state, nothing hangs.

## 9. On launch day

- [ ] Set `EXPO_PUBLIC_IOS_STORE_URL` and `EXPO_PUBLIC_ANDROID_STORE_URL` for the web app too and redeploy it (§5): `/get` and the button below need both.
- [ ] Mehr → Mails → "Launch-Mail" → Verschicken: the one mail the waitlist was promised, at most 40 a day on Resend's free plan ([tech/SITE.md](tech/SITE.md#waitlist)). With a long list, get a bigger plan and raise `MAIL_DAY` (`convex/lib/send.ts`) first.

## 10. Can wait until after launch

- Starting the Live Activity from the server (push-to-start), so it appears without opening the app ([TRANSIT.md](tech/TRANSIT.md#later)).
- Analytics (needs an age check if it relies on consent, [LEGAL.md](tech/LEGAL.md)).
- English store listing, more cities, the paid venue tier.
