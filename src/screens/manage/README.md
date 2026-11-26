# Venue dashboard screens ("Mein Laden")
Spec: `docs/tech/MANAGE.md`. Read this instead of the shell's code.

## Routes (`src/app/manage/**` = thin files, screens live here)

| Route | Screen |
|---|---|
| `/manage` | `index.tsx`: venue list / redirect / empty state, activity row (unread count), Admin row, "Meine Anfragen" |
| `/manage/[org]` | `home.tsx`: "Heute" (hero + status line, setup checklist, rejected / waiting items, tonight, week, deal switches, redemptions live, numbers, quick actions, places, team). Staff: redemptions only |
| `/manage/[org]/activity` | `activity.tsx`: notifications, newest first; a tap opens the item and marks it read. `org` = `all` (linked from `/manage`) lists every venue |
| `/manage/[org]/redemptions` | `redemptions.tsx`: numbers, today's full list, each deal's last 30 days. Staff may open it |
| `/manage/[org]/place/[id]` | `place.tsx`: edit form, rejected change with its reason, public page / share / copy link |
| `/manage/join` | join form + the user's requests |
| `/manage/admin/**` | admin area |
| `/manage/[org]/event/new`, `event/[id]`, `events`, `series` | events and series (`content/`) |
| `/manage/[org]/deal/new` (`?preset=tonight`), `deal/[id]` | deals (`content/`) |
| `/manage/[org]/team` | members and invites |

`manage/_layout.tsx` gates on sign-in, owns the nested Stack (no `Stack.Screen` registration needed) and exports the `ErrorBoundary`: a query that throws (forbidden, bad id) shows an error page with retry, so screens only handle `undefined` (loading) and `null` (not found).

## Screen pattern

Route file: `const { org } = useLocalSearchParams<{ org: string }>(); return <Screen org={org} />;`. Pass `organizerId: org` to every `api.manage.*` call (ids are plain strings). Link with `router.push(\`/manage/${org}/…\` as Href)`. Forms: `FormScreen`, mounted in an inner component after the data has loaded so `useState(initial)` works (see `place.tsx`). Submit: `try { await mutate(); haptic.success(); router.back(); } catch (e) { haptic.error(); setError(errorText(e)); }`.

## Page kit (`./page`)

- `Page({ title, children, wide? })`: Stack title + scrolling column, capped at `MaxContentWidth`. With `wide` it grows to `MaxWideWidth` on wide web.
- `PageSkeleton()`: loading state shaped like a titled section of rows.
- `Hero({ title, line?, children? })`: the page's display title (`ScreenTitle`), one status line, then a row of controls. Use it as the first child of `<Page title="">` on root-like screens (home, index, activity); pushed forms keep the plain Stack title.
- `Block({ title, hint?, children })`: a titled part of a page, heading in the display font. Put a `Section` (grouped rows) or content inside.
- `StubRow({ time, day?, title, subtitle?, badge?, marked?, onPress? })`: a row with the feed's ticket stub (time, weekday) on the left; sits in a `Section`.
- `Columns({ left, right })` and `useWide()`: the wide pattern. From `WideBreakpoint` on, `left` and `right` sit side by side (3:2); on a phone `left` comes first, then `right`, so order the blocks for the phone and every feature is on both.

## Toast (`./toast`)

`const toast = useToast(); toast.show(text, { undo? })`. One line at the bottom, gone after 4 s (8 s with an undo), announced to screen readers, no motion under Reduce Motion. `ToastProvider` is mounted in `ManageLayout`, so a toast survives `router.back()`. Use it for things that can be taken back (pause a deal) and for quiet confirmations ("Link kopiert", "Gespeichert"); keep `Alert` for what can't be undone. Errors of a form stay inline in the form.

## Form kit (`@/components/form`)

Every piece pads itself and belongs inside a `Section`; wrap anything else (e.g. `Segmented`) in `<View style={{ padding: space.lg }}>`.

- `FormScreen({ title, children, submitLabel, onSubmit, busy?, error? })`
- `Section({ title?, footer?, children })`: one grouped surface, hairlines between children
- `Field({ label, value, onChangeText, placeholder?, error?, hint?, multiline?, keyboardType?, autoCapitalize?, maxLength? })`
- `MoneyField({ label, cents, onChange })`: `cents`/`onChange` are `number | undefined` (euro cents); seeded once on mount
- `SwitchRow({ label, hint?, value, onValueChange })`
- `ListRow({ title, subtitle?, badge?, icon?, onPress?, trailing? })`: `badge` is `BadgeSpec = { label, tone: 'default' | 'muted' }`, `icon` a key of `icons` in the theme
- `ChoiceChips<T extends string | number>({ options: { value: T; label }[], value: T[], onChange, single? })`
- `DateTimeField({ label, value, onChange, mode: 'date' | 'time' | 'datetime', error? })`: epoch ms in device-local time; `value` may be `undefined`, `onChange` always gets a number (`'date'` = local midnight). No clear action: put an optional date behind a `SwitchRow`.
- Picture group for a place / event form (`./image`): `<ImageSection org image set />` with state from `imageOf(source)` and mutation args from `imageArgs(image)`; block the submit while `image.uploading`
- `reviewBadge(review, status)` → `BadgeSpec | undefined` for pending, rejected, draft, paused, cancelled, hidden

## Strings and errors

- One i18n file per area in `src/i18n/manage/`: `requests.ts`, `admin.ts`, `content.ts` (events, deals, series), `team.ts`. `shell.ts` holds the shell's own screens (home, activity, redemptions, place, toast). Edit only your own; never `de.ts` / `en.ts` / `shell.ts` / `error.ts`. Each exports `de` and `en: typeof de`; keys are `t('manage.<area>.<key>')`. Reusable shell keys: `manage.shell.save`, `pending`, `rejected`, `draft`, `paused`, `cancelled`, `hidden`.
- `errorText(e)` from `@/utils/manage-error` turns any thrown `ConvexError` code into `manage.error.*` copy (generic fallback). All backend codes are already covered. Money: `parseEuro` / `formatEuro` in `@/utils/money`.
