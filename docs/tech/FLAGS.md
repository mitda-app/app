# Flags: switches, rollouts, schedules and experiments

Brainstormed with the owner on 2026-12-02, build started the same day (§11). Decided: built in-house on our own backend (no third-party flag service), for everything (kill switches, staged rollouts, A/B experiments), run by the admin team (`users.isAdmin`), targeting by account, platform, app or web, version, city and percentage, flips on a schedule. The four open points were decided the same day ([§10](#10-decided)).

The admin area calls them **Schalter**.

## 1. Rules

1. **Never break, never block.** Every flag has a default built into each app build. Backend down, row missing, rule broken: the build uses its default. Flags never hold up startup (one exception, §5.3).
2. **Nothing moves under someone's thumb.** Release flags and experiments are fixed for an app session; only kill switches act live.
3. **The server enforces.** Hiding a button is a suggestion. A flag that guards a feature is checked again in the server function that does the work.
4. **Every change is seen, logged and can be undone.** Preview of who it hits before saving, a log entry after, one tap back.
5. **Flags die.** Every flag has an expiry; the check fails the deploy once it is past.
6. **The tracker promise holds.** Experiments count per day, like [NUMBERS.md](NUMBERS.md): no record of what one device saw or did.

## 2. Kinds

| Kind | Value | When it applies | For |
|---|---|---|---|
| `release` | on / off | Fixed at app start for the session | New features, staged rollouts |
| `kill` | on / off | Live, within a second | Turning something off now (a broken feature, a load problem, a legal stop) |
| `experiment` | one of its variants (`a`, `b`, …) | Fixed at app start for the session | A/B tests (§7) |

A kill switch is "on" when the feature works; off is the emergency. Its off path is written and tested with the feature, not on the night it is needed.

## 3. The registry: flags live in code

`convex/lib/flags.ts`, pure (no server imports), read by the app as `@convex/lib/flags`, like `convex/lib/compat.ts`:

```ts
export const FLAGS = {
  heimwegLive: { kind: 'release', default: false, owner: 'felix', expires: '2027-02-01', about: 'Heimweg als Live-Aktivität' },
  dealClaims: { kind: 'kill', default: true, owner: 'felix', expires: 'never', about: 'Deals einlösen, überhaupt' },
  storyButton: { kind: 'experiment', variants: ['a', 'b'], default: 'a', goals: ['shareStory'], owner: 'felix', expires: '2027-01-15', about: 'Story-Knopf: Symbol oder Text' },
} as const satisfies Record<string, FlagSpec>;
```

The first real flag is `dealClaims`, checked in `redemptions.claim` and `redemptions.activate`: off, both throw `deal unavailable`, which every build already shows. `googleSheet` (release, off) is Android's Google account sheet ([AUTH.md](AUTH.md) "Google, Android build"): read by the sign-in buttons and by `auth.startGoogleNative`, which answers `null` instead of throwing, because off means "use the browser", not an error.

- `useFlag('heimwegLive')` and `flagOn(ctx, 'dealClaims')` take only keys from this list: a typo does not compile.
- **A key is never renamed or reused.** Builds out there hold the old name forever ([RELEASE.md](RELEASE.md)). A removed key moves to `RETIRED` in the same file.
- The database only holds the rule for a key. A row whose key is not in the registry is ignored by the evaluator and listed as "unknown" in the admin area.
- Only kill switches may say `expires: 'never'`.

## 4. The rule and how it is evaluated

One row per flag in `flags` (`key`, `rule`, `updatedBy`, `updatedAt`); no row = the build's default. The rule (`FlagRule`; validator `flagRuleV` in convex/schema.ts):

| Field | |
|---|---|
| `state` | `default` (everyone gets the build's default), `targeted` (the audience and its percent get the value), `everyone` (everyone gets the value, the audience is ignored) |
| `value` | release/kill: `true`/`false`. Experiment with `everyone`: the winning variant |
| `weights` | Experiment with `targeted`: variant → weight, summing to 100 (`{ a: 50, b: 50 }`) |
| `audience` | All optional, AND-ed: `account` (`yes` / `no`), `surfaces` (`ios` / `android` / `web`), `cities` (slugs), `minVersion`, `maxVersion`, `admins` (only the team) |
| `percent` | 0–100 of the audience |

`ruleProblem` checks a rule against its flag; the mutations refuse an invalid one, and `resolve` treats one as missing.

**Evaluation** is one pure function, `resolve(key, rule, who)`, in `convex/lib/flags.ts`, unit-tested like `beatCounts`. `who` = account or not, surface, version, city, bucket unit. Anything invalid (unknown surface, broken version, weights not summing to 100) gives the default, never an error.

**Percent buckets** are `bucketOf(key + ':' + unit)`, 0–9999 (FNV-1a with murmur's final mix: synchronous, the same everywhere). Each flag hashes separately, so being in the first 10 % of one flag says nothing about another. Raising the percentage only adds people, nobody drops out. The unit is the account when signed in, otherwise the install id (`deviceId()`, the same one [NUMBERS.md](NUMBERS.md) sends). Signing in can therefore move someone into or out of a bucket once, at their next app start (§10). An experiment's variant uses its own hash (`key:variant:unit`), so inside a 20 % rollout the split still follows the weights.

**Admins** see every flag's resolved value and can force any flag on their own device (§6), without touching anyone else.

**Trust.** Account and admin come from the session and are trusted. Surface, version and city are what the app says about itself: good for targeting, not a security boundary. The server check (§5.4) is therefore lenient: what it cannot know (surface, version, city, a guest's install) passes, so it refuses only who it knows to be outside. A kill switch that must hold against anyone uses `everyone` with `false`, which needs no claims.

## 5. In the app and on the web

### 5.1 One query

`flags.mine({ installId, surface, version, city })` returns `{ values, experiments }`: the resolved value of every flag for this caller and the experiments it is in, never the rules (unreleased audiences and cities stay on the server). It is a live query, so a change reaches every open app at once; what the app does with it is §2. Every build calls it: like `compat.check`, it only ever gains optional args and new keys.

### 5.2 The snapshot

`<Flags>` in the root layout, next to `<UpdateGate>`:

- On start: the last answer saved on the device (next to the install id) → release flags and experiments are fixed from it for this session.
- When the live answer comes in: saved for next start; kill switches apply now, the rest wait for the next start.
- No saved answer and no live one: the registry defaults.

`useFlag(key)` reads from that snapshot. No loading state, no layout shift.

### 5.3 The very first start

No saved answer exists yet: the splash stays up until the answer arrives, at most 800 ms, then defaults (decided). Otherwise a new install would see a feature rolled out to everyone only from its second start.

### 5.4 On the server

`flagOn(ctx, key)` / `variantOf(ctx, key)` (convex/flags.ts) read the same row through the same `resolve`, lenient (§4 "Trust"). A server function guarded by a flag throws a `ConvexError('off')` when it is off; the app shows its usual error state. Old builds that know nothing of a flag only meet it here.

### 5.5 Web

The web app and the public site use the same query and snapshot (saved in `localStorage`). Pages that search engines read (`/p/…`, `/e/…`, the site) are not flagged: a crawler must see one page.

## 6. Control: the admin page

`/manage/admin/flags` (Schalter), admin only. Mock-up first, as for every new screen.

- **One tile per flag:** name, kind, state in words ("An für 20 % der Android-App in Chemnitz, ab 1.8.0"), next scheduled flip, expiry. Kill switches first, then by last change.
- **Editing** in a sheet. Before saving: what changes (before → after) and the **reach**, counted from `installs` (platform, version, city and account are already there, [NUMBERS.md](NUMBERS.md)): "trifft etwa 340 Installationen, 12 % der aktiven". Then save.
- **Log:** every change to `auditLog` (`action: 'flag.set'`, `target: 'flag:<key>'`, `detail`: JSON of before and after). The tile shows the last five; "Rückgängig" (`flags.undo`) sets the before again (itself logged). Planning and cancelling a flip log `flag.schedule` / `flag.unschedule`.
- **Notice:** a change to a kill switch, or into or out of `everyone`, pushes to the other admins (to all of them for a scheduled flip). No second approval (decided): the notice and undo are enough, and a kill switch must be instant.
- **Without the app:** whoever holds the deploy key runs `npx convex run flags:cliList` (rules and admin ids) and `flags:cliSet` (same validation, log and push, in an admin's name). The emergency way when no admin's phone is at hand.
- **On my device:** per flag force on, off or a variant, only on this device, shown with a badge on the tile, cleared with one tap. Stored on the device; the server ignores it (an admin testing a server-guarded flag uses the `admins` audience instead).

## 7. Experiments

A flag of kind `experiment` with weights per variant and a goal.

- **Assignment** is the percent bucket (§4), split by the weights. Same person, same variant, every session.
- **Exposure** is counted when the code that shows the difference first renders (`useVariant(key)` marks it), at most once a day per install, decided on the device. It bumps a `funnel` counter `x:<key>:<variant>:seen`.
- **Goals** are existing actions (`trackUse` steps, `src/utils/funnel.ts`): the experiment names its goal steps, and a goal reached by an exposed install also bumps `x:<key>:<variant>:<goal>`, once a day.
- **Result** in the admin tile: per variant exposures, goals, rate, and the difference with a two-proportion test. Below a minimum sample (set per experiment, default 300 exposures per variant) it says "noch zu wenig Daten" and shows no winner.
- **Ending:** pick the winner → the flag becomes `everyone` with that variant, the experiment closes, and the expiry reminds to remove the losing code.

Only day counts per variant, no row per device: same promise as [NUMBERS.md](NUMBERS.md). Counting is per install and day, so one person on two days counts twice; good enough for "which is better", not for exact uniques.

## 8. Schedules

A flag can hold future flips: "on for everyone, Fr 18:00", "back off, So 06:00". Rows in `flagSchedules` (`key`, `at`, the row to set, `by`).

- A cron every minute applies all flips that are due, oldest first, each logged like a hand change (as its author, `via: 'schedule'`). One minute late at most, and nothing is lost if a run fails: the next run picks it up. A flip whose author is no longer an admin is dropped.
- A hand change to a flag asks whether its pending flips should stay.
- Times are Europe/Berlin in the admin area, stored as UTC.

## 9. Quality: the checks

**`npm run flags:check`**, part of `deploy:backend` like `api:check`. Fails when:

- a registry entry lacks `owner`, `about` or `expires`, or a non-kill flag says `never`;
- a flag is past its expiry (the reminder to remove it, with a grace of 14 days);
- the code reads a key that is not in the registry, or the registry has a key the code never reads;
- a key in the registry differs from one in the previous release (renamed or removed while builds still read it, see below);
- the registry has a key the saved baseline lacks: run `npm run flags:save` after adding a flag, before `deploy:backend`.

**Removing a flag:** remove the reads and the registry entry, set the row to its final value as `everyone`, and keep the row until `installs` shows no active build below the version that stopped reading it. The check knows those versions.

**Tests:** `evaluate` and the bucketing (same input, same bucket; raising percent only adds), schedule ordering, experiment counting. A kill switch's off path is covered by the feature's own test.

**No broken rows:** the mutations validate every rule (`ruleProblem`) before writing, and the admin page lists rows whose key the code no longer knows.

## 10. Decided

Owner, 2026-12-02:

1. **No second approval.** The push notice plus "Rückgängig" is enough.
2. **The first start waits** up to 800 ms behind the splash (§5.3).
3. **Bucket unit: the account when signed in**, the install otherwise.
4. **The privacy page says so**: § 2 "Neue Funktionen und Varianten", § 3 the saved answer ([LEGAL.md](LEGAL.md)).

## 11. Build order

1. Registry, `evaluate` with tests, `flags` table, `flags.mine`, `<Flags>` + `useFlag`, `flagOn` on the server, `flags:check`.
2. Admin page (after the mock-up): tiles, edit sheet with reach, log, undo, push notice, on-my-device overrides.
3. Schedules.
4. Experiments: variants, exposure and goal counts, result tile.

Each step ships on its own (MINOR bump: the admin page is something new to use).

### As built (2026-12-02)

- Backend: registry and `resolve` with tests (`node --test convex/lib/flags.test.ts`), tables `flags` and `flagSchedules`, `flags.mine`, `flagOn` / `variantOf`, admin functions `list`, `set`, `undo`, `schedule`, `unschedule`, `reach`, `results`, `cliSet` / `cliList`, the minute cron, experiment steps on `POST /funnel` (own rate window `x`), the `dealClaims` kill switch.
- Admin page (mock-up [flags.html](../design/mockups/flags.html), agreed): `/manage/admin/flags` under Mehr, `AdminFlags` in `src/screens/manage/admin/flags/` (tiles, kill switch with confirm and undo toast; menu, Verlauf and result as sheets in the screen, each mounted on its own and never swapped for another; "Auf diesem Gerät" is a row of chips in the menu sheet; the Verlauf sheet shows the newest three with "Rückgängig", the rest is in the admin log, because a sheet does not scroll on iOS); the editor is the route `/flag-edit` (`edit.tsx`: edit → review → "Später umschalten", a modal page in the app, the dialog on the web); the words of a rule are `model.ts`, its logic without words `rule.ts` (`node --test src/screens/manage/admin/flags/rule.test.ts`). Every step of the editor is the same surface (`Frame`'s `step`): each row of the audience (Konto, Plattform, Städte, Version) opens a list of rows to pick from and "Fertig" goes back, since a menu cannot open over the web dialog; the reach is the line above "Weiter". Differs from the mock-up: the tile's ··· is our sheet of rows (the admin pattern), not a native menu; a kill switch has one too (edit, plan, history); variants show only their letter (the registry has no names); "von <Name>" on a planned flip and "gerade: …" in the device sheet are left out (`list` does not return them); day and time are one picker; the audience is rows that open lists, not inline chips and menus; the admins audience is called "Nur Admins" ("Team" is a venue's team in the admin area) and installs are "Geräte", as on Zahlen.
