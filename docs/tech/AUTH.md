# Auth & Accounts

Product context: [../PRODUCT.md §3 P2](../PRODUCT.md#p2--sharing-link-first-whatsapp-native-as-fallback) (sign-up after voting). Guests never need an account; it is a soft offer after voting ([SHARING.md](SHARING.md)).

## Stack

**Convex Auth v2** (`@convex-dev/auth`), component-based. Methods: **email magic link** (sent via Resend), **Sign in with Apple**, **Google**.

| File | Role |
|---|---|
| `convex/convex.config.ts` | Mounts `auth`, `authEmail`, `authApple`, `authGoogle`; declares the app env vars |
| `convex/auth.config.ts` | Accepts Convex Auth access tokens |
| `convex/auth.ts` | Sets up the three methods; all use `users.createUser`. Also `signInWithAppleNative` and `refreshAppleKeys` (native Apple sheet) |
| `convex/lib/appleToken.ts` | Checks the native sheet's Apple identity token (signature against Apple's keys in `appleKeys`, issuer, audience, expiry) |
| `convex/email.ts` | Our email sender (German copy, retries) in place of `@convex-dev/resend`, whose nested components our self-hosted backend rejected at push |
| `convex/users.ts` | `createUser` (stores only an optional display name), `me`, `claimGuestVotes`, `deleteAccount` |
| `src/components/sign-in.tsx` | Provider buttons (Apple, Google) and the quiet email-link form |
| `src/app/welcome.tsx` | Full-screen sign-in poster |
| `src/app/nudge.tsx`, `src/hooks/use-nudge.ts`, `src/utils/nudge.ts` | Sign-in nudge sheet and when it may show |
| `src/app/setup.tsx`, `src/components/setup-gate.tsx` | Setup after the first sign-in, and the gate that opens it |
| `src/screens/account` | Account tab. Signed out: the sign-in poster card, then Alter and Einstellungen, "Für dich" (account-only rows open the sign-in sheet) and the venue row. Signed in: poster card with name and interests, one group with name, interests (plain forms, `src/screens/account/edit.tsx`), age and Einstellungen (`/settings`: appearance, language and haptics kept on the device in `src/utils/prefs.ts`; the Drop switch and the phone's notification settings; crew visibility; Impressum, Datenschutz, Kontakt, version), "Für dich", sign out, then the venue row on its own; delete account below, a sheet (`/delete-account`) with the notice and a hold-to-confirm button like redeeming a deal |
| `src/app/auth/link.tsx` | Landing page of the emailed link |
| `convex/http.ts` `/auth/app`, `convex/lib/authReturn.ts` | OAuth return for the native app: 302 to the app (`mitda://auth/app`, or Expo Go's `exp://` in dev) |
| `src/app/auth/app.tsx` | Where Android's return deep link lands; steps straight back |

## Backend requirement

Convex Auth v2 needs a **current self-hosted backend** (system env vars in components, `getRequestMetadata`). Before its upgrade on 2026-11-26 the remote test backend was too old: sign-in fails there with "CONVEX_SITE_URL is not visible inside the oauth component" / "Unknown async operation getRequestMetadata". A fresh `ghcr.io/convex/convex-backend:latest` works (verified: magic link send + Google start). Everything else (feed, vote, share card, rate limit) runs on the old one.

The backend's `CONVEX_SITE_ORIGIN` must be the public origin where HTTP actions are served: OAuth callbacks are built from it (`<origin>/oauth/apple/callback`). If a proxy serves them under a path (the test backend uses `<backend>/http`), set `CONVEX_SITE_ORIGIN` to that, and set `EXPO_PUBLIC_CONVEX_HTTP_URL` in `.env.local` for the app (`npx convex dev` rewrites `EXPO_PUBLIC_CONVEX_SITE_URL` from what the backend reports).

## Deployment env vars (`npx convex env set …`)

| Var | Value |
|---|---|
| `SITE_URL` | Public web origin: `https://mitda.de` (dev: `http://localhost:8081`). Magic links point at `<SITE_URL>/auth/link`; OAuth may only return to this origin |
| `RESEND_API_KEY` | Resend API key (EU region). Domain `mitda.de` must be verified in Resend |
| `AUTH_EMAIL_FROM` | Optional, default `mitda <hallo@mitda.de>` |
| `AUTH_APPLE_CLIENT_ID` | Apple **Services ID** (e.g. `de.mitda.web`), with `<site-origin>/oauth/apple/callback` as return URL |
| `AUTH_APPLE_TEAM_ID`, `AUTH_APPLE_KEY_ID`, `AUTH_APPLE_PRIVATE_KEY` | Team ID, Sign in with Apple key ID, contents of `AuthKey_<KEY_ID>.p8` |
| `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET` | Google OAuth web client; redirect URI `<site-origin>/oauth/google/callback` |
| `IP_HASH_SALT` | Random secret for the vote rate limit (IPs are only stored salted + hashed) |

All are required at push time. In dev, placeholders (`not-configured`) let the backend deploy; the matching method then fails at sign-in.

## Flows

- **Email link:** form → `sendEmailMagicLink` → email with `<SITE_URL>/auth/link?code=…` → that page (web, or the app via universal link) finishes sign-in. A link works once, 10 minutes, **only on the device that asked** (it holds a secret). A phone's browser without the secret (the mail app's in-app browser skipped the universal link) offers "In der App öffnen": `mitda://auth/link?code=…` finishes it in the app; a missing secret burns no code. In dev on a phone the link opens `localhost` in the browser and fails; test email sign-in on web.
- **Email code:** the same email carries a 6-digit code (also in the subject), for when the link opens elsewhere (the laptop, a mail app's browser). The library only mints long link codes, so `email:send` (`convex/email.ts`) makes the code and stores it with that link's code in `loginCodes` (one row per address, the newest). The "check your inbox" view has a code field: `email:redeemCode({ email, code })` hands back the link code, which is redeemed in place with `useSignInWithEmailMagicLink`, exactly as the landing page would. So the code too works only on the device that asked: who requests a code for someone else's address holds the device secret, which is why a code dies after 5 wrong tries (`convex/lib/loginCode.ts`) and after 10 minutes.
- **Apple / Google, web:** the library redirects to the provider and finishes on return.
- **Apple, iOS build:** Apple's own sheet (`expo-apple-authentication`), no website. The app sends the identity token (and the name, which Apple gives on the first sign-in only) to `auth.signInWithAppleNative`. It checks the token against Apple's public keys, stored in `appleKeys`; audience `de.mitda.app`, the bundle id, not the Services ID. When the token names a key we don't have (Apple rotated them, or the table is still empty), it answers `KEYS`; the app calls `auth.refreshAppleKeys` (fetches `https://appleid.apple.com/auth/keys`, at most once a minute) and tries again. Apple's `sub` is the same for the app and the Services ID (one team), so the account is the one the web flow finds: same `authApple` component, `getUserIdByAccount` / `_internal_dangerous_createAccount`. The method is bound as `appleNative` through the library's not-yet-public `bindMethod`; `users.ts` files its bans under `apple`. **Check this on every `@convex-dev/auth` upgrade**, and switch to the library's own id-token flow once it has one. Expo Go keeps the browser flow (its tokens are for Expo's app id).
- **Apple / Google, native (browser):** Google on iOS and Android, Apple in Expo Go. Google gets `prompt=select_account` (added in the app; the library has no option for it), so its account chooser always shows instead of reusing the browser session. Web still reuses it: the library navigates there itself. The library only returns to http(s), so `redirectTo` is the HTTP action `<convex site>/auth/app?to=<app url>` (allowed via the backend's `CONVEX_SITE_URL`). It answers with a 302 to `<app url>?convexAuthCode=…`, which `openAuthSessionAsync` catches; the app then redeems the code. `<app url>` is `Linking.createURL('auth/app')`: `mitda://auth/app` in a build, `exp://…/--/auth/app` in Expo Go. The server accepts `mitda://` always and `exp://` only while `SITE_URL` isn't https (in production any Expo project could catch the code). Without the right scheme the Android browser hangs on the provider's page. Android delivers the return as a deep link, so the router also lands on `/auth/app`, which steps back. No web page loads, and it works without the web app.
- **Guest votes → account:** after every sign-in, `ClaimGuestVotes` (root layout) attaches the device's guest votes to the user.
- **Device:** after every sign-in, `DeviceSync` (root layout) registers the device for device bans ("Bans" below).
- **Sessions** are stored in the keychain/keystore on native (`expo-secure-store`), localStorage on web.

## Buttons per platform

iOS: Apple, then Google. Android: Google only. Web: Google, then Apple (iPhones open the vote page too). The email link is a grey text link that opens its own view (`/welcome?email=1`): one field and one button at the top of the poster, clear of the keyboard. `/welcome?from=<trigger>&name=<name>` is how an action that needs an account sends someone here: the line under the title says what it was (`from`: a `NUDGE_TRIGGERS` value, `name`: what was tapped, for example the place being followed) and what the account gets. Without `from` the line is general.

## Nudge

A native sheet offering Apple/Google in one tap, after a vote (in-app vote page), a deal shown (`DealBox`, after 1.5 s) and a saved plan (when the share sheet closes). Signed-out only, at most once per app session; closing it snoozes that trigger 7 days; two closes in a row pause all triggers 30 days (`src/utils/nudge.ts`, state on the device). Web keeps the inline prompt on the vote page. Actions that need an account open the same sheet through `useGate` instead (never snoozed): join a round, save, follow, claim a deal. On the web `useGate` opens the page `/welcome?from=…` instead of the sheet, on purpose: the passive nudge does not exist there. It stores the path that asked (the pending-path store that invites use), and `ResumeInvite` leads back to it after sign-in. The Pläne tab's *Deine Crew* and *Folge ich* rows show signed out too and open their page without a gate. A page that needs an account does not use the gate: it shows the `SignIn` block ([COMPONENTS.md](../design/COMPONENTS.md#asking-for-sign-in)).

## Setup

After every sign-in, `SetupGate` (root layout) checks `users.setupDoneAt`: missing → `/setup` (replacing the sign-in screen), else it closes the sign-in screen. Not on the web vote page, the emailed link's landing page and `/get` ([CONVERSION.md](CONVERSION.md) "No setup on the way"). Steps, each saved by `users.updateProfile`: **name** (only when Apple/Google gave none, i.e. email sign-in), **interests** (category keys, `users.interests`; "Mich holt alles raus", or picking every sticker by hand, saves `users.allInterests` instead of a list, so categories added later are included; the stickers are the keys of the i18n `category` map, see `src/screens/feed/filters.ts`), **Wochenend-Drop** (preview of the notification, then the OS permission; `users.dropOptIn`). A session whose `users` row is gone (data reset) is signed out by `SetupGate`, so no screen waits on `me` forever; first `users.forgetOrphan` unlinks its email/Apple/Google identities from the dead id, or the next sign-in would land on it again. Setup runs once; later changes use the account tab's own forms (name, interests) and the Drop switch under Einstellungen. Sending the Drop push is not built yet: no push tokens are stored.

## Email limits

On top of Convex Auth's own limits on starting a magic link (5/h per address, 20/h per IP), our sender `email:send` refuses, before anything is stored or sent:

- **Throwaway addresses:** `isDisposable` (`convex/lib/disposable.ts`, a static list of ~580 common throwaway domains, subdomains included) → `ConvexError('disposable email')` → "Bitte nutze eine echte E-Mail-Adresse …". Also hits accounts that already signed up with such an address.
- **More than 10 emails a day per address:** counter `mail:<salted hash>` in `rateLimits` → `'rate limited'` → the "too many" line.
- **Banned addresses** (below): `'banned'` → "Dieses Konto ist gesperrt …". No mail reaches a banned address, so it can't sign in or sign up by link.

The sender throws, so the challenge and the library's counters roll back with it. The thrown `ConvexError` reaches the client as the `cause` of the hook's `OTHER_ERROR`; `EmailSignIn` (`src/components/sign-in.tsx`) maps it to the line.

## Bans

An admin ban ([MANAGE.md](MANAGE.md#admin-screens), [SECURITY.md](SECURITY.md)) sets `users.bannedAt` and writes `bans` rows: the account, its devices, its verified emails (salted hash) and, at its next Apple/Google sign-in, that provider account (`users.onSignIn`; the auth components can't list a user's OAuth accounts). Two levels, chosen by the admin:

- **Account ban** (default): the account stays signed in, its account functions are off. `requireUser` refuses every call with `'banned'`, `authUserId` treats it as a guest. `users.me` still returns the row (with `bannedAt`), so `SetupGate` opens the `/banned` popup ("Dein Konto ist gesperrt", Verstanden / Schreib uns) once per app start; it can be closed. Its emails still get sign-in links (an existing account may sign in and see why); new accounts with them are refused.
- **Full ban** (`users.banFull`, `bans.full`): all sessions are revoked, its emails get no sign-in link, and `SetupGate` holds `/blocked` ("Du denkst, wir haben einen Fehler gemacht?", contact only) open while `devices:blocked` says this device is fully banned or `me.banFull` is set, signed in or not. Banning an account-banned account again makes it full.
- **Sign-up:** `users.createUser` throws `'banned'` for a banned Apple/Google account (`identity` = hash of `<method>:<sub>`) or a verified provider email that is banned; the provider buttons say so. Magic-link sign-ups never get the email (above).
- **Devices:** `DeviceSync` (root layout) calls `devices:register` once per sign-in and app start. A banned device bans the account on it (`ban.evaded` security event); a banned account bans every new device it shows up on.
- Signing in to an account-banned account still works (to see why, and to delete it): deleting it keeps the device, email and identity bans. A fully banned person deletes by writing to us (GDPR art. 17 by request).
- A ban caught from a banned device is always an account ban on the new account; the device's own (full) ban still blocks the app on it.

## Account deletion

`users.deleteAccount` deletes the email/Apple/Google identities, the user row and their votes, and revokes all sessions. Reachable in the account sheet (App Store requirement, GDPR art. 17).

## Open

- Google on Android/iOS still runs in an in-app browser (no native Credential Manager / Google Sign-In flow).
- The magic-link email copy is ours (German); the library's English copy is discarded.
