# Security, fraud and abuse

Product context: [../PRODUCT.md](../PRODUCT.md) §9 risk 3 (redemption fraud). Decided with the owner on 2026-11-28. Details live in the feature docs; this page is the map.

## Principles

- **The server decides.** Every rule is in `convex/`; the app only shows what the server says. Access: `convex/lib/access.ts`.
- **No raw identifiers stored.** IPs, install ids, emails in ban rows and provider accounts are kept only as salted hashes (`ipHash`, `IP_HASH_SALT`).
- **Generous limits.** Signed in: per account. Signed out: per IP hash, about 3× higher, so a group on one café Wi-Fi isn't blocked (`caller()` in `convex/lib/rateLimit.ts`).
- **A blocked fraud attempt returns, it doesn't throw**, when its security event must be kept: a throw rolls back every write of the mutation, `logSecurity` included.

## Devices

`src/utils/device.ts` `deviceId()`: ANDROID_ID on Android (kept across reinstalls), a keychain id on iOS (outlives uninstalling), localStorage on web (anyone can clear it). The server stores only `deviceKey()` (`convex/lib/device.ts`).

`src/components/device-sync.tsx` (root layout) calls `devices.register` after every sign-in and app start, then `attestDevice`. Table `devices`: one row per device and account, so several accounts on one phone are visible.

## Attestation (App Attest / Play Integrity)

Proves a request comes from our real app on a real device. `convex/attest.ts` (`challenge`: one-time nonce, 5 min, 5/h), `convex/attestNode.ts` (`verify`), checks in `convex/lib/attest.ts` (Apple's App Attest root is pinned there), client `src/utils/attest.ts`.

- **iOS:** the full Apple attestation check (cert chain, nonce, key id, app id, counter 0, production). Re-attested at most every 30 days. Shortcut: no per-request assertions and no receipt / fraud metric yet.
- **Android:** Google decodes the token, we check request hash = nonce, package, `PLAY_RECOGNIZED`, `MEETS_DEVICE_INTEGRITY`. A sideloaded build never passes: test through Play internal testing.
- A failure sets `attested: false` and logs `attest.failed`; a Google outage logs nothing.
- `ATTEST_ENFORCE=1`: deal claims from the app need an attested device (`device not verified`). Turn it on once the attesting build is everyone's build. Known gap: the platform is the client's word, so a scripted client can claim to be the web, which is exempt.

Setup:
1. Apple: App Attest capability on `de.mitda.app` (entitlement in `app.json`, `production`), rebuild, set `ATTEST_IOS_APP_ID` = `TEAMID.de.mitda.app`.
2. Google: Play Console → App integrity → link a Cloud project; enable the Play Integrity API; create a service account there and put its JSON key in `PLAY_INTEGRITY_SERVICE_ACCOUNT`; set `PLAY_CLOUD_PROJECT_NUMBER` (the number, not the id). `ANDROID_PACKAGE` defaults to `de.mitda.app`.

All four are optional: unset, that platform stays unattested and nothing breaks.

## Bans

Admin → Nutzer → Konto sperren / Komplett sperren / Entsperren (`adminContent.banUser` with `full` / `unbanUser`, reason 2–300 characters, audited; admins can't be banned). Logic: `convex/lib/bans.ts`; details in [AUTH.md](AUTH.md#bans).

- **Account ban:** account functions off, the app works as signed out, a closable popup once per start (`src/app/banned.tsx`). **Full ban:** the app shows only `src/app/blocked.tsx` on the account's devices, signed in or not, the account is signed out everywhere and its emails get no link. [AUTH.md](AUTH.md#bans).
- A ban sets `users.bannedAt` (full: `banFull`) and bans its devices and every address the account has proven, by link or by Apple/Google (`signIns`), at the same level. The Apple/Google accounts themselves are banned at their next sign-in (`users.onSignIn`: they can't be listed earlier).
- `requireUser` refuses a banned account; `authUserId` treats it as a guest. An account-banned person can still sign in to see why and to delete the account. Deleting keeps the bans.
- Sign-up with a banned email or provider account fails (`users.createUser`). No email is sent to a banned address.
- **Rounds and crew:** every ban takes the account out of every open round, with its quick message and live surface, and closes the rounds it hosts (`removeUserRounds(…, 'round.closed')` in `banUser`). The people in a closed round get "Die Runde fällt aus · Wir haben sie geschlossen.", which names no person and no reason. A banned account is in nobody's crew (`crewOf`), and its crew link is dead. Its invitations leave Entdecken; by link they go on. Team invites it made are dead.
- **A banned device:** claims refuse it (`device banned`). An account that signs in on it is banned too and `ban.evaded` is logged, but that ban stays on the account: a friend who signs in on the banned person's phone doesn't lose their own phone and address. The admin alert follows; an admin confirms and bans in full, or unbans.

## Names

Every name a person types that others see goes through one rule-based check, `convex/lib/names.ts` (tests beside it; no network call): display names (`users.updateProfile`), a voter's and a plan's name (`checkName` in `convex/lib/plan.ts`, so plans, votes and evenings), list titles (`checkListTitle`). It refuses strong insults, slurs and sexual words in German and English (`'bad words'`), and phone numbers, links, mail addresses and handles (`'no contact'`). It reads through simple disguises: fullwidth letters, invisible characters, Cyrillic and Greek look-alikes, digits and signs for letters, `*` for a letter, stretched letters, letters spelled out with spaces or dots, a hyphen inside the word. Stems that innocent words and real surnames contain ("Fickert", "Schwarzenegger", "Cocktail", "Retardant") are refused only as a word of their own with its usual forms, and a short allowlist (`INNOCENT`) names surnames and words that pass in any case. Mild swearing, words that name a group without insulting it and words that name a topic ("Vergewaltigung Prävention" as a list title) pass on purpose. On an account only the first name is checked (`checkPersonName`), because only it is ever shown. A link is a scheme, "www." or a host with a path, not a bare dot-word ("Brunch.at"); a handle is an "@" inside a word or before a word with a digit, "_" or "." ("@lena_04"), so "@home" passes and so does a plain "@lena". The reviewer's cases are in `convex/lib/names.test.ts`. The app runs the same check before sending where a name is typed (`src/utils/names.ts`: profile name, setup, the planner's name, the vote page, list titles) and shows one friendly line (`social.names`). Names given before the check are not re-checked, and a name from Apple or Google that fails the check is dropped, so setup asks for one (Apple's comes from the client, so it is anyone's text). It stops the obvious; "Melden" and bans do the rest.

## Sign-in emails

Convex Auth limits starting a sign-in link to 5/h per address and 20/h per IP. On top, in `email:send`: 10 mails a day per address, about 580 throwaway domains refused (`convex/lib/disposable.ts`, "Bitte nutze eine echte E-Mail-Adresse"). [AUTH.md](AUTH.md#email-limits).

## Deals

[MANAGE.md "Redemption"](MANAGE.md#redemption-claim-then-activate-in-front-of-staff). The hold to activate in front of staff, the sign of the night and the live code stay the main check.

- **Per device:** the per-guest limit (`perGuest`, default once a night) counts the device as well as the account, so extra accounts on one phone don't get a deal twice.
- **Fake location** at activation (`locationVerdict` in `convex/lib/redeem.ts`; coordinates are compared, never stored):

| Signal | What happens | Event |
|---|---|---|
| The OS says the position is simulated (`mocked`, Android mock provider / iOS software simulation) | blocked; the guest is told to turn off fake GPS | `location.mocked` |
| Near-certain fake: exactly the venue's stored pin, no accuracy on a phone, a fix over 2 min off server time | blocked; neutral notice | `location.suspect` |
| Weak: any web activation, whole-number accuracy on Android | allowed; staff see "Standort unsicher" | `location.web` / `location.weak` |

Known gaps: browsers can't detect spoofing; a mock app hidden by root only meets the heuristics.

## Age pools

The first birth date given is kept (`users.birthLocked`): a later one must land in the same pool (under 18 / 18+), so an adult can't step into the minors' rounds (`age locked`). Typos across the line: support. [AGE.md](AGE.md).

## Rate limits

Fixed-window counters, `hit` / `tryHit` in `convex/lib/rateLimit.ts`; the nightly clean-up takes a counter once its own window is over (`until`, `convex/retention.ts`), never earlier. An account's limits hold across its sessions: `caller()` asks `getAuthUserId`, never the token (its subject is the session id). Guests count per device and per IP (`countersOf`): the device's `guestToken` (salted hash, like the IP) gets the account's limit, and the IP a much bigger cap, so a crowd behind one IP (festival Wi-Fi, eduroam, a mobile carrier's NAT) doesn't share one small limit while a script minting tokens still meets the IP cap. Calls without a token (older builds) count against the IP cap only. Per device / per IP: plans 20 / 300 and saved evenings 20 / 1000 an hour, votes 20 / 200 per plan in 10 min, way home 100 / 1500 and stop search 60 / 1000 per 10 min, legs 150 / 2000, night reminders 20 / 300 a day. Waitlist 50/h and funnel counts 600 / 10 min per IP (no token there). Besides the old ones (votes, reports, claims, rounds, invites, links, uploads): plans 20/h per account or 60/h per IP; crew pushes 5/day per sender; way home 100 / 300 per 10 min, stop search 60 / 200 per 10 min; reminders 20 / 60 a day, at most 14 days ahead; hype opens 300 / 1000 an hour (published items only); report confirmation mails 3/day per address. A planner or host gets at most as many "answered" pushes a day as a plan or invitation takes people, and one first-answer mail a day per plan. Guest plans and votes no longer count as people for "Beliebt" ([HYPE.md](HYPE.md)).

## Fraud alerts (admins only)

`convex/alerts.ts`, rules in `convex/lib/alerts.ts`, hourly at :10 UTC. One bundled push per run to users with `isAdmin`, never to venue staff. Each alert key pushes at most once per 6 h. Push text holds no personal data (a place name at most); ids go to the Convex logs.

- a place's activations in the last hour > max(8, 3× its usual for that weekday-hour over 4 weeks)
- one account activating at ≥ 3 places within 30 min
- one device with ≥ 3 accounts in 30 days
- any `location.mocked`; ≥ 2 `location.suspect` by one user in 24 h; ≥ 3 suspect/weak fixes at one place in 12 h
- `attest.failed` ≥ 3 per device or account, or ≥ 10 in total, per hour; every `ban.evaded`
- the day's mails past the share kept for sign-in codes ([MAIL.md](MAIL.md#the-daily-limit)): a script on a public form, or a real rush
- the deal rate limits (`redeem:` 10/h, `activate:` 20/h, both in `convex/lib/redeem.ts`) at their cap

Tapping opens the admin place page, the user list or the admin home. `securityEvents` are deleted after 90 days.

## Server

- **Reverse proxy:** must **overwrite** `X-Forwarded-For` with the peer address, not append to it (nginx: `proxy_set_header X-Forwarded-For $remote_addr; proxy_set_header X-Real-IP $remote_addr;`; Caddy does it by default). The backend's `getRequestMetadata().ip` (Convex Auth's limits, `caller()`) reads the first entry, our `clientIp` the last one; overwritten, both are the real IP. **Our proxy is Traefik (Coolify); nothing runs through Cloudflare** (owner, 2026-11-30: it is our DNS provider only), so Traefik's peer is the client. Traefik overwrites the header as long as `forwardedHeaders.insecure` is off and the entrypoint has no trusted IPs (its default, [SHARING.md](SHARING.md)); keep it that way. If anything ever moves behind Cloudflare's proxy, the peer becomes a Cloudflare edge: then set both headers from `CF-Connecting-IP` and accept 80/443 only from Cloudflare's ranges, or every guest shares a few IPs and the same rate limits.
- **Ports:** backend (3210, 3211) and dashboard (6791) listen on `127.0.0.1` only (`docker-compose.yml`); the public reaches the backend through the proxy, and the dashboard only through its gate (next point).
- **The database dashboard** (`dashboard.serve.mitda.de`, since 1.125.1) opens only with a one-time link. Admin area → Einrichtung → "Datenbank öffnen" (`database.open`, noted in the audit log) makes a link that works once within 60 seconds; the browser that opens it gets a session cookie for an hour. Traefik asks `/database-gate` (`convex/http.ts`, `convex/database.ts`) before every request, and anything but a 200 closes the door: also when the backend is down, or the account is no longer an admin. Only hashes are stored.
  - **On the server:** one label on the service `dashboard` in Coolify (`convex-prod`), `traefik.http.middlewares.mitda-database-gate.forwardauth.address=http://backend-<service uuid>:3211/database-gate`; Coolify puts it on the router itself. After any change there, open the address without a link: it must not answer 200. A restart of the container alone does not apply a changed label, a deploy of the service does.
  - **What it does not do:** the admin key opens the backend from any copy of the dashboard, so the key stays the real lock. It is never part of the link.
  - **Without the gate** (sign-in broken): `docker run --rm -p 127.0.0.1:6791:6791 -e NEXT_PUBLIC_DEPLOYMENT_URL=https://serve.mitda.de ghcr.io/convex/convex-dashboard:latest`, then http://127.0.0.1:6791 and the admin key.
- `REDACT_LOGS_TO_CLIENT=true` in production. HTTPS only. Backups: nightly, encrypted, on the other server ([BACKUP.md](BACKUP.md)); that server holds the admin key for it.
- **Web headers:** set by our own web server on every response of mitda.de, files, pages and the error page alike (`SECURITY_HEADERS` in `scripts/lib/serve.mjs`, sent by `scripts/web-server.mjs`, tested in `serve.test.mjs`), not at the proxy, so they live in the repo: `Strict-Transport-Security: max-age=31536000` (no `includeSubDomains`: this server speaks for its own host), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` (a vote link's token never leaves in a referrer), `Permissions-Policy: geolocation=(self), camera=(), microphone=(), payment=(), usb=(), browsing-topics=()`, `Content-Security-Policy: frame-ancestors 'none'` plus `X-Frame-Options: DENY` (no page can be framed, the vote page and link previews included). The policy names no sources on purpose: a source list would have to carry every tile, font, backend and error-report host and breaks the site when one is missed; add it only together with a look at the live site. The backend's own hosts (API, HTTP actions) are not behind this server and send none of these.
- **Dependencies:** Dependabot weekly (`.github/dependabot.yml`); every pull request and every push to `main` runs the type check, lint, all tests and the rule checks (`.github/workflows/ci.yml`). `npm audit` on 2026-11-28: 6 moderate, all in Expo's build tooling (minimatch via `@expo/fingerprint`), none in shipped code.

## Red team, blue team

Set up on 2026-12-25. Run it before a release and after a larger change to sign-in, roles, deals, uploads, mail or public functions.

1. **Red** (`.claude/agents/red-team.md`): one agent per area, in parallel, read-only, nothing sent to a live host. Areas: identity; people's data and social; venues, admin and deals; injection, fetches, AI and mail; server, CI, updates and client.
2. **Blue** (`.claude/agents/blue-team.md`): checks each claim, fixes the root cause, adds the test and, where we would not have noticed, the alert.
3. **Red again** on the diff of the fixes.

This repo is public: findings that are still open are told to the owner, never written here or into a commit message. A fix is pushed when it is deployed, not days before.

**Always on:** `convex/gates.test.ts` (in `npm test`, so in CI) fails when a public function neither looks at its caller nor is on its list of open ones, when an `admin…` function does not ask for an admin, and when code reads the account out of the token. The hourly alerts above.

**When something happens:**

1. *Stop it.* The switch for the feature in the admin (Schalter, [FLAGS.md](FLAGS.md)), a full ban for an account, suspending a venue on its account page.
2. *Keep the trail.* `securityEvents` (90 days), the audit log and the server logs (7 days): copy what matters before it is gone.
3. *Change what leaked.* The Convex admin key first (a new `INSTANCE_SECRET` ends every old key; then `.env.local`, the GitHub secret and `CONVEX_LOG_KEY`), then Resend, Anthropic, APNs, FCM, Google, Apple. `IP_HASH_SALT` only when it leaked: a new one forgets every device and mail ban.
4. *Fix, test, deploy*, then look for others who used the same hole.
5. *Personal data involved?* The supervisory authority must hear within 72 hours of us knowing (GDPR Art. 33), the people concerned without delay when the risk for them is high (Art. 34).

## Open

- Link previews / image copies check the host name, not the resolved IP (`convex/lib/images.ts` shortcut; only https:443).
- An uploaded image id is only bound to its venue by age (24 h, `convex/manage.ts`); an `uploads` table would bind it fully.
- `changes.audience` scans the newest 1000 plans; a `plan_events` table would index it.
- CAPTCHA on the vote and report pages: only if abuse shows up.
- An admin screen for security events and single users (alerts open the user list today).
