# Venue dashboard screens ("Mein Place")
Spec: `docs/tech/MANAGE.md`. Read this instead of the shell's code.

## Routes (`src/app/manage/**` = thin files, screens live here)

| Route | Screen |
|---|---|
| `/manage` | `index.tsx`: venue list / redirect / empty state, activity row (unread count), Admin row, "Meine Anfragen" |
| `/manage/[org]` (tabs Heute, Programm, Nachrichten, Place: `venue/shell.tsx`, MANAGE.md "Rework v4") | `home.tsx`: "Heute" (hero + status line, the status card and "Dein Start" (`convex/lib/journey.ts`, MANAGE.md "Rework v3"), rejected / waiting items, tonight, week, deal switches, redemptions live, numbers, quick actions, places, team). Staff: redemptions only |
| `/manage/[org]/activity` | `activity.tsx`: notifications, newest first; a tap opens the item and marks it read. `org` = `all` (linked from `/manage`) lists every venue |
| `/manage/[org]/redemptions` | `redemptions.tsx`: numbers, today's full list, each deal's last 30 days. Staff may open it |
| `/manage/[org]/costs` | `costs.tsx`: "Was kostet mitda?", the founding certificate, promises, what stays free. The month card on "Heute" is `recap.tsx` |
| `/manage/[org]/place`, `…/place/[id]` | `place.tsx`: the place as a tile of fact cells (no form), rejected change with its reason, public page / share / copy link, links, reports, team, guide |
| `/manage/join` | `join.tsx`: a waiting request as a card on top (ask for an answer, change, withdraw), else "So geht's weiter" + the join form (`AddressField`, contact from the account); decided requests below |
| `/manage/[org]/guide` | `guide.tsx`: "So funktioniert mitda", static copy (`i18n/manage/guide.ts`) |
| `/manage/[org]/messages`, `/manage/join/messages` | `messages.tsx`: the conversation with us (shared bubbles and composer: `thread/view.tsx`) |
| `/manage/admin/**` | admin area v4, spec [ADMIN.md](../../../docs/tech/ADMIN.md) "Rework v4" (route table there): Heute (`admin/today.tsx`), Eingang (`admin/index.tsx`, `admin/inbox/`), Programm (`admin/program/`), Venues (`admin/organizers.tsx`, `admin/venues/`, `admin/place.tsx`), Zahlen, Mehr (`admin/more.tsx`, `admin/sources.tsx`, users, drop, links, replies, log); the frame is `admin/panes.tsx` (`AdminScreen`, `AdminStack`, `DESTINATIONS`, `useSelection`) |
| `/manage/[org]/event/new`, `event/[id]`, `events`, `series` | events and series (`content/`) |
| `/manage/[org]/deal/new` (`?preset=tonight`), `deal/[id]` | deals (`content/`). A deal with `campaignId` (a brand's round) opens read-only: preview, pause switch, delete (`CampaignDeal`) |
| no route: a `RouteSheet` over "Heute" | `campaign-join.tsx`: joining a brand's campaign (`api.campaigns.offers` / `join`), one sheet in steps with dots. "Heute" shows the offer as a `StoryCard` and a joined round as its deal row (logo, rounds given, goods there) |
| no route: `suggest/` (MANAGE.md "What we suggest") | `draft.tsx`: the page from the Place's own website, one sheet from "Heute" and the Place tab (its facts open `/fact?kind=draft`, `draft-fact.tsx`). `tip.tsx`: the deal tip on "Heute" and first in the deal form (`deal/new?tip=…`). `post.tsx`, `post-cards.tsx`: "Text zum Posten" on the event page. `know.tsx`: "So kennen wir dich" on the Place tab |
| `/manage/[org]/team` | members and invites |
| `/manage/[org]/bin` | `bin.tsx`: the team's Papierkorb (its events, series, deals; 30 days); a row opens one sheet: "Wiederherstellen", one step further "Endgültig löschen". Linked from the Programm tab. `useBinned` (the toast with "Rückgängig" after every delete), `askBin` (the ask that names the 30 days) and `BinButton` ("Löschen" straight into the bin) serve every delete of the dashboard and the admin. The admin's page is `admin/bin.tsx` (`/manage/admin/bin`) |

`manage/_layout.tsx` gates on sign-in, owns the nested Stack (no `Stack.Screen` registration needed) and exports the `ErrorBoundary`: a query that throws (forbidden, bad id) shows an error page with retry, so screens only handle `undefined` (loading) and `null` (not found): `<PageState title loading back onBack />`.

The shared UI rules are in `docs/design/COMPONENTS.md`; this file only lists what is the dashboard's own.

## Screen pattern

Route file: `const { org } = useLocalSearchParams<{ org: string }>(); return <Screen org={org} />;`. Pass `organizerId: org` to every `api.manage.*` call (ids are plain strings). Link with `router.push(\`/manage/${org}/…\` as Href)`. Forms: `FormScreen`, mounted in an inner component after the data has loaded so `useState(initial)` works (see `content/event.tsx`).

Titles: the native bar title only. The three overview pages (`/manage`, `/manage/[org]`, admin overview) show a display `Hero` instead (`<Page title="">`, `AdminScreen hero`). Never both, never none.

## Feedback

- **A form** (it has a submit button): `const { busy, error, run, fail } = useRun()` from `@/hooks/use-run`. `busy` → the Button's `busy`, `error` → `FormScreen error` / `Submit error` / a `StatusLine` directly above the button. `run(() => mutate(), done)`: `done` is the toast text, or a function of the result that navigates and returns the text.
- **A row action in a list without a form** (approve, skip a date, remove a member): `const act = useRowAction()` from `@/hooks/use-row-action`: same call, but the error is a toast too.
- Saved / copied / removed: always a toast. A form that creates or saves an event, deal or series toasts what became of it (`savedText` in `content/shared.tsx`) and goes back; there is no closing page.
- Ask before every destructive action with `confirm()` from `@/utils/confirm` (`destructive: false` for approve, publish, un-cancel, make admin). Destructive inline actions are a red plain `Button` (`Danger` in a form); a `ListRow` is navigation.

## Page kit (`./page`)

- `Page({ title, children, wide? })`: Stack title + scrolling column with the app's `pageContent`. With `wide` it grows to `MaxWideWidth` on wide web.
- `PageSkeleton()` / `ListSkeleton({ rows?, thumb? })`: the one page skeleton and the one list skeleton. `PageState` / `NotFound({ back, onBack })`: the one not-found.
- `Hero({ title, line?, children? })`: display title of an overview page, one status line, then a row of controls.
- `Block({ title, hint?, children })`: a titled part of an overview page (`SectionHeader` editorial). Rows, settings and forms use `Section` (group level).
- `Actions({ children })`: a wrapping row of buttons.
- `Submit({ error?, busyLabel?, children?, ...button })`: the error line + the one action of a form without `FormScreen` (a pane, a section's own button). `DangerButton({ icon?, label, onPress })`: a destructive action set apart in its row. `SegmentedRow(props)`: `Segmented` as a padded `Section` row. `countText(n)`: an unread count, "99+" past 99.
- Admin quick event form (`./admin/quick-event`): `AdminNewEvent` (Eingang, Programm; `start` presets the day). `PlacePicker` (`./place-picker`) is the one search over all places of a city. `PinField({ address })` (`./pin`) offers "Pin auf die Adresse"; `AddressField({ onPick })` sets a pin from a picked suggestion. Templates: `EventPresets` (`content/shared.tsx`), the deal form's quick starts and the ones in a place's or an event's category editor (`facts/controls.tsx`), data in `src/utils/presets.ts`.
- Admin lists (`./admin/list`): `ItemList` is every list of the admin area (table at the desk, rows on the phone; search, filters, sorting, what needs somebody first; always the same four columns). What a thing hangs together with is `with` on its row, `thing` on `AdminScreen` and a case in `convex/relations.ts`; open one from anywhere with `useOpenThing` (`./admin/thing`), its panel is listed in `./admin/things.tsx` (ADMIN.md "Rework v6"). A new page goes into `./admin/pages.ts`, new trouble into `./admin/signals.ts`. From `./admin/panes`: `ListOrDetail` is the route of a list with a detail (pushed on the phone, beside the list on wide web), `VenueFilter` is the one venue pill, `dots(...)` joins a row's facts.
- Rows are `ListRow`. `StubRow({ time, day?, title, subtitle?, badge?, marked?, onPress? })` puts the feed's ticket stub in front; `Thumb` / `ThumbIcon` are the one thumbnail; `ExpandRow({ open, onToggle, ...row })` is the one expander (`chevronDown`, never the navigation chevron).
- `StatTile({ value, label, onPress? })` in `StatTiles` (`@/components/stat-tile`): the one number tile (rolls). `InfoCard({ icon, title, body?, hint?, alert?, action? })`: the one info card; `alert` is "rejected, here is why".
- Tiles (`./tile`, ADMIN.md "Rework v4"): `Tile({ leading, title, subtitle?, kind? })` is a thing, `Facts` + `Fact({ label, value, state: 'ok' | 'missing' | 'guess', open?, onPress? })` are its facts as cells (a tap edits that fact in the tile), `Diff({ rows })` is a change as before / after. `Stub({ time, day? })` is the ticket stub on its own. New admin and venue screens show things as tiles, not as rows with joined text lines.
- What the KI thinks (`./admin/inbox/verdict.tsx`): `Verdict({ say, sure, why, rule })` is the one block for it on every card (answer, "Sicher" / "Ziemlich sicher" / "Unsicher", the reason, the rule); `CategoryPick` with `useSort` are two guesses as big choices, one tap. Never a percentage, never a model's or provider's name.
- Facts (`./facts`, ADMIN.md "The fact contract"): `PlaceTile({ placeId, kind?, children? })` / `EventTile({ eventId, … })` are a whole tile with every fact as a cell, each edited in place and saved on its own; `PlaceFacts` / `EventFacts` are the cells alone. `children` may be a function of `{ card, missing }`: name `missing` before approving. `Fact` also takes `state: 'waiting'`, `origin` and `wide`. A new fact is one spec in `facts/place.tsx` or `facts/event.tsx`; the save is `useFactEdit` (`facts/kit.tsx`). A cell only shows: its editor is the route `/fact` (`facts/editor.tsx`), `factHref(kind, id, fact)` opens one directly.
- Two rules for every dashboard screen (ADMIN.md "Two rules for every screen"): input never sits inside a tile, row or read page (sheet for short, page for long), and a long list mounts its first rows only (`useShown` / `MoreRow` from `./rows`; render `MoreRow` only when `rest > 0`; `StaggerRow` there staggers only the first ones, `SearchField` is the search over a list).
- `Columns({ left, right })` and `useWide()`: the wide pattern. From `WideBreakpoint` on, `left` and `right` sit side by side (3:2); on a phone `left` comes first, then `right`, so order the blocks for the phone and every feature is on both.

Motion (COMPONENTS.md "Motion vocabulary"): `StaggerIn` on the first rows of a list page, `Appear` for reveals and rows that come and go, `RollingNumber` via `StatTile`, `Swap` for text and blocks that change in place (`Hero` line, `Block` hint, the program's week and day). `PageSkeleton`/`ListSkeleton` fade out over the content (`skeletonOut`); a search or filter keeps its rows with `useKept` instead of going back to the skeleton. `Pop` only at: a redemption arriving, the admin queue cleared.

No layout shift (MOTION.md "Like a set of gears"): a `Block` glides by itself when something above it comes, goes or grows; a `Section` or `Message` placed directly on a page does not, so below a block that changes while the page shows it sits in `Appear` or an `Animated.View layout={slide}` (activity list, the program's list, the join form). A block with its own late query waits with the page's skeleton instead of pushing content down (`useRedemptions` waits for the signs, the admin queue for the reports). Another tab of a list is a fade-through (`useFadeThrough`, admin content); rows ↔ "nothing found" is a `Swap` around the list (admin lists).

## Form kit (`@/components/form`)

Every piece pads itself and belongs inside a `Section`; wrap anything else in `<View style={{ padding: space.lg }}>` (`Segmented`: `SegmentedRow`).

- `FormScreen({ title, children, submitLabel, onSubmit, busy?, disabled?, error?, secondary?, aside?, asideTitle? })`
- `Section({ title?, footer?, children })`: one grouped surface, hairlines between children
- `Field({ label, value, onChangeText, placeholder?, error?, hint?, multiline?, keyboardType?, autoCapitalize?, maxLength? })`
- `MoneyField({ label, cents, onChange })`: `cents`/`onChange` are `number | undefined` (euro cents); seeded once on mount
- `SwitchRow({ label, hint?, value, onValueChange })`
- `ListRow({ title, subtitle?, meta?, badge?, badges?, icon?, leading?, onPress?, trailing?, selected? })`: `badge` is `BadgeSpec = { label, tone: 'default' | 'muted' }`, `icon` a key of `icons` in the theme
- `ChoiceChips<T extends string | number>({ options: { value: T; label }[], value: T[], onChange, single? })`
- `DateTimeField({ label, value, onChange, mode: 'date' | 'time' | 'datetime', error? })`: epoch ms in device-local time; `value` may be `undefined`, `onChange` always gets a number (`'date'` = local midnight). No clear action: put an optional date behind a `SwitchRow`.
- Opening hours (`./hours`, the editor of a place's fact): `const hours = useHours(place.hours)` gives `section`, `value` (mutation arg; undefined = untouched) and `bad` (don't send). Profile gaps in words: `gapLabel` (`./gaps`)
- Picture group for a place or an event (`./image`): `<ImageSection org image set />` with state from `imageOf(source)` and mutation args from `imageArgs(image)`; block the submit while `image.uploading`
- `reviewBadge(review, status)` → `BadgeSpec | undefined` for pending, rejected, draft, paused, cancelled, hidden
- `useLeaveGuard(dirty)`: asks before a form with unsaved changes is left

## Strings and errors

- One i18n file per area in `src/i18n/manage/`: `requests.ts`, `admin.ts`, `content.ts` (events, deals, series), `team.ts`. `shell.ts` holds the shell's own screens (home, activity, redemptions, place, toast). Edit only your own; never `de.ts` / `en.ts` / `shell.ts` / `error.ts`. Each exports `de` and `en: typeof de`; keys are `t('manage.<area>.<key>')`. Reusable shell keys: `manage.shell.save`, and the states `manage.shell.state.*` (`pending`, `rejected`, `draft`, `paused`, `cancelled`, `hidden`, `live`).
- In a browser these texts are a file of their own, loaded with the manage area (`src/i18n/manage-texts.tsx`: `withManageTexts` around `/manage`'s layout and around the area's sheets with a route of their own, `/fact`, `/flag-edit` …). What a guest page reads too is in `src/i18n/manage/base.ts`, and no text is read while a module loads (`const options = () => …`). `src/i18n/manage.test.ts` checks both.
- `errorText(e)` from `@/utils/manage-error` turns any thrown `ConvexError` code into `manage.error.*` copy (generic fallback). All backend codes are already covered. Money: `parseEuro` / `formatEuro` in `@/utils/money`.
