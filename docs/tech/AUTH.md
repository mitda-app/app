# Auth & Accounts

Product context: [../PRODUCT.md §3 P2](../PRODUCT.md#p2--sharing-link-first-whatsapp-native-as-fallback) (sign-up after voting). Guests never need an account; it is a soft offer after voting ([SHARING.md](SHARING.md)).

## Stack

**Convex Auth v2** (`@convex-dev/auth`), component-based. Methods: **email magic link** (sent via Resend), **Sign in with Apple**, **Google**.

| File | Role |
|---|---|
| `convex/convex.config.ts` | Mounts `auth`, `authEmail`, `authApple`, `authGoogle`; declares the app env vars |
| `convex/auth.config.ts` | Accepts Convex Auth access tokens |
| `convex/auth.ts` | Sets up the three methods; all use `users.createUser` |
| `convex/email.ts` | Our email sender (German copy, retries) in place of `@convex-dev/resend`, whose nested components our self-hosted backend rejected at push |
| `convex/users.ts` | `createUser` (stores only an optional display name), `me`, `claimGuestVotes`, `deleteAccount` |
| `src/components/sign-in.tsx` | The sign-in form (Apple, Google, email link) |
| `src/app/account.tsx` | Account sheet: sign in, sign out, delete account |
| `src/app/auth/link.tsx` | Landing page of the emailed link |
| `src/app/auth/app.tsx` | OAuth return page for the native app (bounces to `mitda://auth/app`) |

## Backend requirement

Convex Auth v2 needs a **current self-hosted backend** (system env vars in components, `getRequestMetadata`). The remote test backend in use on 2026-11-25 is too old: sign-in fails there with "CONVEX_SITE_URL is not visible inside the oauth component" / "Unknown async operation getRequestMetadata". A fresh `ghcr.io/convex/convex-backend:latest` works (verified: magic link send + Google start). **Upgrade the backend before testing sign-in.** Everything else (feed, vote, share card, rate limit) runs on the old one.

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

- **Email link:** form → `sendEmailMagicLink` → email with `<SITE_URL>/auth/link?code=…` → that page (web, or the app via universal link) finishes sign-in. A link works once, 10 minutes, **only on the device that asked** (it holds a secret). In dev on a phone the link opens `localhost` in the browser and fails; test email sign-in on web.
- **Apple / Google, web:** the library redirects to the provider and finishes on return.
- **Apple / Google, native:** the library only returns to http(s), so `redirectTo` is `<EXPO_PUBLIC_WEB_URL>/auth/app`. That page forwards to `mitda://auth/app?convexAuthCode=…`, which `openAuthSessionAsync` catches; the app then redeems the code. On a phone in dev, set `EXPO_PUBLIC_WEB_URL` to `http://<LAN IP>:8081` and `SITE_URL` to the same.
- **Guest votes → account:** after every sign-in, `ClaimGuestVotes` (root layout) attaches the device's guest votes to the user.
- **Sessions** are stored in the keychain/keystore on native (`expo-secure-store`), localStorage on web.

## Account deletion

`users.deleteAccount` deletes the email/Apple/Google identities, the user row and their votes, and revokes all sessions. Reachable in the account sheet (App Store requirement, GDPR art. 17).

## Open

- Native Sign in with Apple sheet (`expo-apple-authentication`): Convex Auth v2 has no id-token flow yet; the web flow in an in-app browser is used.
- The magic-link email copy is ours (German); the library's English copy is discarded.
