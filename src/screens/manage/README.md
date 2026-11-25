# Venue dashboard screens ("Mein Laden")
Spec: `docs/tech/MANAGE.md`. Read this instead of the shell's code.

## Routes (`src/app/manage/**` = thin files, screens live here)

| Route | Screen | State |
|---|---|---|
| `/manage` | `index.tsx`: venue list / redirect / empty state, Admin row, "Meine Anfragen" | built |
| `/manage/[org]` | `home.tsx`: "Heute" (events, deal switches, places, action rows) | built |
| `/manage/[org]/place/[id]` | `place.tsx`: edit form | built |
| `/manage/join` | join form + the user's requests | to build |
| `/manage/admin/**` | admin queue, organizers | to build |
| `/manage/[org]/event/new`, `event/[id]`, `events`, `series` | events and series | to build |
| `/manage/[org]/deal/new` (`?preset=tonight`), `deal/[id]` | deals | to build |
| `/manage/[org]/team` | members and invites (owner only) | to build |

`manage/_layout.tsx` gates on sign-in, owns the nested Stack (no `Stack.Screen` registration needed) and exports the `ErrorBoundary`: a query that throws (forbidden, bad id) shows an error page with retry, so screens only handle `undefined` (loading) and `null` (not found).

## Screen pattern

Route file: `const { org } = useLocalSearchParams<{ org: string }>(); return <Screen org={org} />;`. Pass `organizerId: org` to every `api.manage.*` call (ids are plain strings). Link with `router.push(\`/manage/${org}/…\` as Href)`. Lists: `<Page title>` + `<PageSkeleton />` from `./page`. Forms: `FormScreen`, mounted in an inner component after the data has loaded so `useState(initial)` works (see `place.tsx`). Submit: `try { await mutate(); haptic.success(); router.back(); } catch (e) { haptic.error(); setError(errorText(e)); }`.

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
- `reviewBadge(review, status)` → `BadgeSpec | undefined` for pending, rejected, draft, paused, cancelled, hidden

## Strings and errors

- One i18n file per area in `src/i18n/manage/`: `requests.ts`, `admin.ts`, `content.ts` (events, deals, series), `team.ts`. Edit only your own; never `de.ts` / `en.ts` / `shell.ts` / `error.ts`. Each exports `de` and `en: typeof de`; keys are `t('manage.<area>.<key>')`. Reusable shell keys: `manage.shell.save`, `pending`, `rejected`, `draft`, `paused`, `cancelled`, `hidden`.
- `errorText(e)` from `@/utils/manage-error` turns any thrown `ConvexError` code into `manage.error.*` copy (generic fallback). All backend codes are already covered. Money: `parseEuro` / `formatEuro` in `@/utils/money`.
