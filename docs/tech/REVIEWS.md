# Store reviews

> Decided with the owner 2026-12-01; v1 built in 1.39.0. Code: `src/utils/review.ts` (rules, tested), `src/utils/store-review.ts` (storage and the sheet).

Good ratings come from asking people who just had a good time with mitda, at a calm moment. There is no "Do you like mitda?" step in front of the store: Google Play forbids any question before its review card, and Apple wants the system sheet only. That is why the feedback row is separate and never on the way to the store.

## The system sheet only

`expo-store-review`: `SKStoreReviewController` on iOS (at most 3 a year, Apple decides), the Play In-App Review API on Android (a quota it doesn't name). Neither says whether the sheet showed or what was rated. Nothing happens on the web, on the sideloaded beta APK, or before the app is listed (`EXPO_PUBLIC_IOS_STORE_URL` / `EXPO_PUBLIC_ANDROID_STORE_URL` empty).

## Points per install

Kept on the device (`mitda.review` in the app store, gone on reinstall). Moments add or take points (`POINTS`):

| Moment | Points | Where |
|---|---|---|
| "Wie war's?" → "War super" | +3 | `screens/plans/visit-card.tsx` |
| Group deal activated | +3 | `screens/redeem/live.tsx` (counts only: no sheet at the bar) |
| "Gerne wieder" made someone crew | +2 | `screens/plans/mates.tsx` |
| Plan fixed with ≥2 voters | +2 | `screens/plans/actions.ts` |
| "Bin daheim" sent | +1 | `hooks/use-say-home.ts` (counts only: late at night) |
| "Nicht meins" / "Fand nicht statt" | −2 | visit card |
| "Stimmt was nicht?" sent | −3 | `components/report-sheet.tsx` |
| The app's error screen | −5 | `app/_layout.tsx` `ErrorBoundary` |

The score never goes below −5. A bad moment also rests the ask for 3 days.

## When the sheet is asked for

Only at calm moments right after a good one: when a "Wie war's?" card has left (after "Noch mal?" or "Gerne wieder?" closed, if they came) and after "Festmachen". Then, if all hold (`canAsk`):

- score ≥ 5
- the app was used on at least two days (not the first day; days come from the pulse, `components/pulse.tsx`)
- 10:00 to 22:00 local time
- no bad moment in the last 3 days
- 120 days since the last ask, and a version that wasn't asked in yet
- not yet asked this app session

The sheet comes 1.2 s later, so the card's leave animation is done. Asking resets the score. Each ask counts `use_reviewAsk` on the Numbers page.

## Konto

Two rows above the settings, signed in and out:

- **mitda bewerten**: the store's write-review page (`?action=write-review` on iOS, the listing on Play). Native only. iOS: once the build has `EXPO_PUBLIC_IOS_STORE_URL`. Android: always, since Play opens a listing by package id (`knownStoreUrl`), so a build from before the listing shows the row too and Play answers "not found" until the app is listed. Doesn't use up the sheet's quota.
- **Feedback an uns**: a mail to hallo@mitda.de with version and platform in the subject. shortcut: mail, not an in-app form into the admin inbox; build that if mails pile up or people don't write.

## Replying to reviews

A weekly job drafts replies to new App Store and Play reviews in the brand voice (BRAND.md) for the owner to approve. It needs the apps published and the store credentials set in EAS; until then it finds nothing.

## Not built

- Excluding admins and venue staff from the ask.
- A minus for the "event changed or cancelled" push (it is shown by the system, the app doesn't see it arrive).
