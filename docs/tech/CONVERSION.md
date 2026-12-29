# Conversion: from the vote link to the app

Product context: [../PRODUCT.md §3 P2](../PRODUCT.md#p2--sharing-link-first-whatsapp-native-as-fallback). The vote page (`/v/<token>`, [SHARING.md](SHARING.md)) is where friends meet mitda for the first time, mostly on mobile web, without an account or the app. This page says what it offers them after the vote and how we count it.

## The bridge is the account

A link cannot carry "this plan" through the App Store into a fresh install (Apple strips it; the paid services that fake it fingerprint the device). So the account carries it. Play can: see "Android: the plan rides through Play" below. Whoever signs in on the vote page has their votes and the plan attached to the account ([AUTH.md](AUTH.md) "Guest votes → account"), and the same sign-in in the app shows that plan in the Pläne tab. Order of the offer: vote → account → app.

With the app already installed, universal links / App Links open `/v/<token>` in it directly ([SHARING.md](SHARING.md) "Deep links"), and Safari's smart banner (below) offers the same.

## Store links: two env vars

| Var | Value |
|---|---|
| `EXPO_PUBLIC_IOS_STORE_URL` | App Store link, e.g. `https://apps.apple.com/de/app/mitda/id1234567890` |
| `EXPO_PUBLIC_ANDROID_STORE_URL` | Play link, e.g. `https://play.google.com/store/apps/details?id=de.mitda.app` |

Both are empty until the app is listed. `src/utils/app-links.ts` is the only reader; setting them (and rebuilding the web app) switches everything below, with no code change.

## `/get`: the smart link

One URL for flyers, bios and buttons (`src/app/get.tsx`).

- iPhone with the iOS URL set → App Store. Android with the Play URL set → Play. Counted as `store`.
- Desktop, or the visitor's store not set: a small page with the stores that are set, or "Bald im App Store und bei Google Play" and the way to the web app (`/`). A desktop with a listing gets a QR code of this same link first (`QrCode`, `src/components/qr-code.tsx`): the phone's camera does the rest.
- `/get?t=<share token>` is the link the vote page uses: the plan the visitor came from rides along (below).
- The redirect runs in the browser (user agent). A server redirect on the same path is not possible with a page there: expo-server matches pages before API routes.

## Android: the plan rides through Play

`storeUrlFor('android', token)` (`src/utils/app-links.ts`) appends `referrer=v%3D<token>` to the Play link. Play hands that string to the app after the install (Play Install Referrer, read with `expo-application`). `InstallReferrer` (`src/components/install-referrer.tsx`, root layout) reads it once on the first launch, remembers the plan on the device and opens `/v/<token>`: the plan is there without an account. Only a string that looks like a share token is ever put in or opened (`planToken`). It needs nothing but `EXPO_PUBLIC_ANDROID_STORE_URL`, and a build that contains `expo-application`. iOS has no counterpart; there the account and Safari's banner do it.

## Link einfügen (1.45)

For someone who voted in the browser without an account and then got the app, on any platform: the link from the chat is the bridge.

- `/get?t=<token>` shows one line under the store buttons, "Tipp den Link im Chat nach dem Installieren noch mal an, dann hast du die Abstimmung in der App." The tab stays open behind the store, so it is read after the install too. With the app installed the link opens the vote page there, which remembers the plan.
- The Pläne tab's starter (nothing planned yet) ends with a row **"Link einfügen"** (native app only: on the web the person is in the browser), which opens the sheet `/plan-link` (`src/screens/plans/link.tsx`): one field, one button. `linkToken` (`src/utils/plans-tab.ts`, tested) takes the plan's share token or short code out of what was pasted: a vote link of ours (`mitda.de` or the build's web origin, never another site's `/v/…`) with the chat message around it, the planner's own link (the key behind `#` is ignored), `/get?t=…`, or the bare token or code. A bare token must have the share token's shape (22 characters of base64url ending as 16 bytes do) and not read as hyphenated words; a bare code is 8 of the short code's alphabet, which an eight-letter lowercase word without i, l or o also is: that one gets "gibt es nicht mehr" from the lookup. The plan is looked up once (`plans.get`), the device remembers it (`rememberPlan`, as the vote page does) and the tab shows it under "Braucht dich". Honest errors: "Das ist kein Link zu einer Abstimmung.", "Diese Abstimmung gibt es nicht mehr.", and the load error without a network.
- Known limit: the answer given in the browser belongs to that browser's guest token, so the app shows the vote as unanswered ("Du bist dran"); answering again under the same name adds a second voter. Signing in on both sides is what joins them (`users.claimGuestVotes`).

## After the answer: the offer

`src/screens/vote/next-step.tsx`, web only (the app has the nudge sheet, [AUTH.md](AUTH.md) "Nudge"). One step per state:

| State | Shown |
|---|---|
| Not answered, plan open | nothing |
| Answered (any visit), signed out | the offer as a card under the plan; nothing is pinned |
| Signed in | "Hol dir mitda aufs Handy. Dein Plan wartet dort schon." A phone: button → `/get?t=<token>`. A desktop: the QR code of that link. No store for this phone yet: "Bald im App Store und bei Google Play", no button |
| Plan fixed | the same, plus "In den Kalender" for the winner (an .ics file on the web). Without an answer and an account: only that button |
| Evening past | nothing ([SHARING.md](SHARING.md#past-and-refused)) |

The offer (`Offer`), in the order of what it says:

- **What you get.** A deal on something you picked (fixed: on the winner): "Euer Deal: Runde aufs Haus" / "Einlösen geht nur mit Account." That is the one thing a friend can't get from the WhatsApp group (`redemptions` need a user). Else the result: "Wir sagen dir, wenn’s feststeht." "Ich kann diesmal nicht": "Schade. Sollen wir dir sagen, was es wird?" Fixed: "Nimm den Plan mit."
- **Where it stands, live.** "Gerade vorn: Kneipenquiz." (a tie: "Gerade gleichauf: A und B.") from the same query as the options, so it moves while the offer is open. In words, never a count. Only with votes.
- **Email first.** One field and "Schick’s mir", in place: no redirect, no other page. Email is the channel the web can keep its promise on (no push there; `plans.lock` mails the result to voters with an address, via `pushTo(…, mail)`). Then the page says "Check dein Postfach." and shows the code field for the 6-digit code from the same mail (`CodeEntry`, the sign-in poster's), with "Noch mal senden" and "Andere Adresse nehmen" under it (1.45). Apple and Google both always show under the form.
- **Trust.** "Kostenlos, kein Abo. Account jederzeit löschbar." and the sign-in legal note.

**No setup on the way.** On the web, `SetupGate` does not open `/setup` on `/v/…`, `/auth/link` or `/get`: who signed in for a result is not asked for interests and a push permission the web can't give. Setup comes with the feed or the app's first sign-in.

Known limits: the emailed link only works in the browser that asked (the library keeps a secret there), so a mail app's own browser fails; `linkfail` counts how often. The email's code is the way around it ([AUTH.md](AUTH.md) "Email code"); since 1.45 the offer has the field for it. On a phone the bar relies on the browser bringing the focused field above the keyboard, as the name bar does.

`AboutMitda` (`src/screens/vote/about.tsx`) sits below: what mitda is in three lines and a link to the feed. Web only.

## App banner: the rest of the web app

`AppBanner` (`src/components/app-banner.tsx`) offers the app everywhere else on the web: feed, map, event and place pages, lists. A strip at the top of the page, in the layout: it pushes the page down and covers nothing. `TitledScreen`, `Page` and `DetailPage` mount it through `WithAppBanner`. It shows at once, and not on windows shorter than 560 px (a laptop with a short browser, a phone in landscape).

- **Phone:** app icon, "mitda als App", the two things only the app does ("Push, sobald euer Plan steht. Deals direkt einlösen."), "Kostenlos im App Store" / "bei Google Play", a filled "Laden". The whole strip is the link, to `/get` (which counts `store` and redirects).
- **Desktop:** the same strip, one row: the QR code of `/get`, "Hol dir mitda aufs Handy", close.
- **A page opened cold from a friend's link** (`/e`, `/p`, `/v`, `/l`, `/a`, `/g`, `/c`, `/r`, `/invite`, the page the browser load began on; `useLinkFrame`, `coldAt` in `src/utils/start.ts`) has no strip: `LinkTop` (`src/components/link-frame.tsx`) takes its place, with the wordmark and one button to `/get` ("App holen"; before the listing "Bald als App", and `/get` then takes an address for the one mail). Its tap counts as `appBannerTap` once listed. As soon as anything else is opened in the app, pages wear the normal bar and the strip again.
- **Before the listing:** while this visitor's store link is not set (`hasStore`), the same strip says "Bald kostenlos im App Store" (desktop: "mitda kommt aufs Handy"), with no button, no QR code and no count. Setting the env vars swaps in the real strip; the placeholder rests under its own key (`mitda.appBanner.soon`), so closing it doesn't hide the real one.
- **Never shown** on pages with their own offer or no room for one: `/v`, `/get`, sign-in, setup, the site, the dashboard, redeeming, legal (`QUIET`; the site's own pages included).
- **Rest:** closing it, or tapping it, keeps it away for 14 days on this browser (`mitda.appBanner` in localStorage).

## Link preview and smart banner

`generateMetadata` in `src/app/v/[token].tsx` runs on the server. It asks Convex for the planner's first name (1.5 s at most) for the title "Lena fragt: Wer ist mitda?", and falls back to "Wer ist mitda? Stimm ab". With `EXPO_PUBLIC_IOS_STORE_URL` set it also emits `<meta name="apple-itunes-app" content="app-id=…, app-argument=<page url>">`: Safari's banner, which installs the app or opens this plan in it.

## Funnel

`track(step)` (`src/utils/funnel.ts`) posts one anonymous count to `POST <convex-site>/funnel` (`convex/funnel.ts`): per day and step, no token, no user, rate-limited per salted IP hash. Fire and forget. The steps are `FUNNEL_STEPS` in `convex/lib/plan.ts`; the voting flow counts its own (`src/screens/vote/index.tsx`, `options.tsx`), the rest are counted here.

| Step | Counted when |
|---|---|
| `open` | the vote page shows a plan to somebody who is not its planner |
| `tap` | first tap on an option |
| `name` | a name is entered |
| `voted` | a vote is saved |
| `out` | "Ich kann diesmal nicht" |
| `details` | an option's details are opened |
| `share` | the link is shared on from the page |
| `offer` | the sign-in offer shows (once per browser and plan) |
| `signin` | a sign-in is started from the offer: the email is sent, or Apple / Google is tapped |
| `linkfail` | an emailed link is opened in another browser than the one that asked |
| `account` | someone who was offered the sign-in on the vote page comes back signed in |
| `store` | `/get` sends someone to a store, or a store button there is tapped |
| `start` | the start page (`/hello`) is shown ([SITE.md](SITE.md)) |
| `startGo` | its button "Was geht heute?" is tapped (hero or closing) |
| `venueJoin` | a Place's request is stored, from `/for-places/start` or `/claim/<code>` |
| `organizerJoin` | an organizer's request is stored (`/for-organizers`) |
| `brandJoin` | a brand's enquiry is stored (`/for-brands`) |
| `appBanner` | the web app's app strip shows ("App banner" above) |
| `appBannerTap` | it is tapped, on to `/get` |
| `planLink` | a plan's link went out through the system's share: from the share sheet, or from the vote page (its own share button, "Leute dazuholen") ([SHARING.md](SHARING.md#measuring)) |
| `planImage` | a plan's picture and text went out through the system's share ("Als Bild & Text teilen") |

Read it on the admins' Zahlen page, "Teilen und abstimmen" (`pulse.adminPast` and `adminStats`: each step over 7 and 30 days with its share of the step before, and link against picture; [NUMBERS.md](NUMBERS.md#the-page)), or per day with `npx convex run funnel:report` (last 30 days, one row per day and step). Read down the list: `open → voted` is the page doing its job; `voted → offer` should be near 1 (lower: the offer is not seen); `offer → signin` is the promise, `signin → account` the sign-in itself (email: the link has to be opened; `linkfail` is one reason it isn't); `account → store` the bridge.

The emailed sign-in link finishes on `/auth/link`, which goes back to the vote page that asked (`ASKED` in `next-step.tsx`), so it counts as `account` too. Known limits: Counts are taps, not people.

## Pick counts

The same counter (same table, same route) also counts the "Für dich" picks of the feed, so the ranking weights can be tuned on what gets opened. A pick has a reason kind (`Reason` in `convex/lib/rank.ts`): `follow`, `interest`, `hype`, `tier`, `explore`, or `none` for a pick without a reason. Per kind there are two steps (`PICK_STEPS` in `convex/lib/picks.ts`, part of `FUNNEL_STEPS`):

| Step | Counted when |
|---|---|
| `pick_shown_<kind>` | the rail shows at least one pick of this kind: once per kind and app session (a page load on web), however many picks of the kind there are and however often the rail shows (`trackPicksShown`) |
| `pick_open_<kind>` | a pick of this kind is opened: every open, 12 per session at most (`trackPickOpen`) |

Anonymous like the rest: a row is day, step and count. No user, no event or venue id, and the IP only as the salted hash of the rate limit. A kind the server does not know is not counted.

Read it with `npx convex run funnel:picks`: one row per kind for the last 30 days, `{ kind, shown, opened, rate }`. `shown` is sessions that saw the kind, `opened` is opens, so `rate` (opened / shown, two decimals) is opens per session that saw the kind; it can be above 1, and it is `null` when the kind was never shown. Compare kinds with each other, not against a fixed target: a kind that fills more of the rail gets more opens per session for that alone. `funnel:report` lists the same steps per day.

Limits: pick counts have their own rate-limit window (60 per 10 minutes and IP hash), apart from the vote page's, so neither takes counts from the other. Many phones behind one IP share that window, and counts over it are dropped.
