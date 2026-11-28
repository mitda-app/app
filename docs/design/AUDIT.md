# UI consistency: what is still open (2026-11-26)

> The audit of 2026-11-26 found the same elements rebuilt per screen. The shared layer ([COMPONENTS.md](COMPONENTS.md)) now exists and every screen was migrated onto it. This file lists what is left. Delete a row when it is done; delete the file when it is empty.
> Nothing below was seen on a device. The first section is the device pass.

## Needs a look on a real device (iOS 26, an older iOS, Android, web; light and dark)

| What | Check |
|---|---|
| Tab root header (`TitledScreen`, 2026-11-27) | iOS 26: the title scrolling away and fading, the pinned glass capsules (`DayBar`, the map's locate button and hint pills), content passing behind the status bar once the title is gone, scroll-linked lag on fast flings. Older iOS: the solid capsules. Android: the solid bar and status bar. Web: the frosted bar and the CSS edge mask. Suche: the empty native bar above the title. Plans' scroll-to-focus still landing right. Feed pull-to-refresh spinner under the title. Content start under the title on feed, plans, account, search. |
| Map under the title | Attribution and controls on Android and web (`EventMap topInset`), Apple Maps compass and camera centre on iOS. |
| Glass sheets (iOS 26+) | All nine sheets on glass: text contrast, the age poster card, native wheels, `Section` surfaces. iOS below 26 must show the normal opaque sheet. |
| `Appear` inside fit-to-content sheets | Interests chips, redeem tier / warning / hold bar: the sheet height should follow without a jump. |
| Feed → detail zoom (`Link.AppleZoom`) | Card layout unchanged by the wrapper; 2:1 card to 16:9 hero; together with `Link.Preview`; swipe-down dismiss against the detail scroll; iOS below 18. |
| Tab bar minimise on scroll | With the pinned title on feed and plans. |
| Toasts | Hidden behind an open native sheet (vote toast followed by the nudge; age-remove toast as the sheet closes). Position over the dashboard's submit bar. |
| Admin sheets | `Sheet` body inside `@expo/ui` `BottomSheet`, keyboard over the reason field. |
| Large text and long German | Steppers as row trailing (new round, surprise), invite sentence and Drop blurbs in the display font, round rows with a trailing button. |
| Double haptic on Android | `Chip` and `Segmented` add ours on top of the native Compose control; role change fires select then success. |
| Dashboard | List pages without display titles in the wide layout; home length with the extra switch rows; `Pop` on a new redemption. |

## Look or behaviour that changed as a side effect (decide: keep or restore)

- Rows that were links are now `ListRow` with `router.push`: on web, place rows, plan rows, `CompactRow` and `MyRounds` are no longer `<a>` elements (no open-in-new-tab, weaker SEO on shared pages).
- Row titles are no longer clamped to one or two lines (`CompactRow`, plans, `MyRounds`).
- The "closed" badge on plans and the status badge on round rows sit under the title, not trailing.
- Unfit-age rows dim as a whole, not only their text.
- The vote name field lost focus-on-missing-name, `given-name` autofill and the brand font on web (it is a plain `Field` now).
- "Voted" is a 4 s toast instead of a persistent line.
- A dashboard deal that is in review shows no switch on home (`SwitchRow` has no disabled state).
- Editing a draft or resubmitting a rejected item toasts and goes back instead of showing the Done page.
- Dashboard thumbnails are one size (`control.lg`); events used a larger one.
- Read activity rows keep the headline weight; only the dot marks unread.
- Admin list pages lost their display title; their "Neu" button is the first content row.

## Shared layer: gaps found during migration

| Component | Missing | Workaround in place |
|---|---|---|
| `ListRow` | `href` (real link on web), `numberOfLines`, checkbox mode, an expand chevron, a dimmed state, a read/unread weight | `router.push`; save-sheet check rows and `ExpandRow` (dashboard) are still hand-built |
| `IconButton` | `onLongPress`, hint, accessibility actions, a selected-state transition | `SaveButton` is still its own pressable; the plan "+" snaps |
| `Button` / `Icon` | A transition when icon or label changes (save, follow) | Snaps |
| `useRun` | Custom error mapper, intercepting an error before the haptic, error-as-toast mode | `useListRun` (list), `useRowAction` (dashboard, should move to `src/hooks`), `round/action.ts` and `redeem/pick.tsx` keep their own |
| `Field` | `ref`, `autoComplete`, `returnKeyType`, `style` | See vote name field above |
| `SwitchRow` | `disabled`, badge | — |
| `Message` | A compact variant for use inside a `Section` | Tall empty states on place and home |
| `Page` | A slot above the title (media hero, web wordmark), a scroll ref | Event, place, list and surprise compose `pageContent` + `PageTitle` by hand |
| `StaggerIn` | An expressive variant (the Drop), `style` | The Drop uses the standard spring |
| `Section` | Per-row exit animation | Removed crew members disappear without one |
| Detail hero, FloatingBar | No shared component | Event / place heroes and the plan tray / shuffle button are still separate |
| Interest pill | Three looks (account sticker, setup sticker, chips) | Not unified |

## Tokens still missing

Brand mark and hand sizes (28, 40, 56, 64, 72, 88, 112, 160); skeleton line and block heights; a dashboard thumbnail size; a hairline width (`borderWidth: 1` inline); alpha tints (`+ '33'`, `+ 'CC'`); the hold veil opacity; redeem live's `DISC` / `ORBIT_MS` / `WAVE_MS` / `FRESH_MS`; the deck riffle factors; press values in `touchable.tsx` (0.97, 0.7, 16). Unused and removable: `spring.slow`, `spring.effects`, `colors.groupedBackground`, icons `qr`, `pause`, `list`, the two large-title keys in `stackScreenOptions`, i18n keys `account.deleting`, `redeem.busy`, `auth.sending`, `manage.team.accepting`, `manage.shell.saving`.

## Spec still ahead of the code

- Skeleton → content crossfade (MOTION §3).
- iOS SF Symbol effects on save / copy (MOTION "Symbol effects").
- `FloatingControl`, `Stack.SearchBar`, the deal burst shape (marked "not built yet" in the docs).
- The toast uses `shadow.floating` on Android (M3 rule 2 says tonal elevation) and reads its undo label from `manage.shell.undo`.
- Two link-validation rules for image links (`manage/image.tsx` regex vs `manage/admin/place.tsx` `startsWith`): needs a decision.
- `e/[id]` and `p/[id]` have no route error boundary.
- "First event published" cannot be detected without a new query, so the dashboard `Pop` plays on every published create.

## Layering

`components/deal-box.tsx` → `screens/redeem/offer`, `hooks/use-me.ts` → `screens/feed/filters`, and the feed card (used by 7 files) still lives in `screens/feed`. The four tab `_layout.tsx` files are identical.
