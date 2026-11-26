# Components — one of each

> Part of the [design system](README.md). The rule: **a thing that appears twice is one shared component.** A screen composes these; it does not rebuild them. If a screen needs a variant that isn't here, extend the component (and this doc), don't fork it.
> Owner decisions of 2026-11-26. Open migration work: [AUDIT.md](AUDIT.md).

## Screens

| Kind | Component | Rule |
|---|---|---|
| **Tab root** (Entdecken, Karte, Pläne, Konto) | `TitledScreen` (`screen-title.tsx`) | The display title is **pinned** at the top in each platform's own bar: a floating Liquid Glass panel on iOS (`GlassView`; a solid raised panel before iOS 26), the M3 top app bar on Android (solid surface), a frosted bar on web. Content (list, map) runs full-bleed underneath and takes its top room from the `inset` it is handed. Controls that belong to the tab sit next to the title as `accessory`. A fading blur was tried and dropped: iOS can fade a material's tint but not its blur, which leaves a hard edge. |
| **Search tab** | native bar + `Stack.SearchBar` (`screens/search`) | The one tab root with a native bar instead of `TitledScreen`: the search field is the system's (iOS 26: the tab bar's own search button, `role="search"`; Android: the app bar's search action; web: the header's). Category `Chip`s on top, results as the feed's cards under editorial headers (Events, Orte), arriving with `StaggerIn`; idle, loading and empty swap with `Appear`. |
| **Pushed page**, consumer app | `Page` (`page.tsx`) with `title` | Native bar with only the back button; the title is `PageTitle` (display font) in the content. Never both a bar title and a display title. iOS draws its own scroll-edge blur under the bar. |
| **Pushed page**, dashboard | `Page` in `screens/manage/page.tsx` | Native bar title only (a work tool: dense, no hero), except the dashboard's own overview pages. |
| **Sheet** | `Sheet` (`sheet.tsx`) in a route with `sheetScreenOptions` | See below. |
| **Full-screen brand moment** (welcome, setup, redeem live) | `Poster` | Unchanged. |

All pages share `pageContent`: side padding `lg`, section gap `xl`, max width, bottom room `pageBottom`. Route error boundaries render `RouteError`.

## Sheet

The OS owns the sheet: transition, detents, grabber, and on iOS 26+ the glass (our body has no background there). We own what is inside, and it always has the same slots in the same order:

**hero → title + one line → the one main thing → status → actions → fine print**

| Kind | When | Look |
|---|---|---|
| `ask` (default) | We need something from you: age, name, interests, group size, a round, a list, a reason | Left-aligned, `display` title, no hero |
| `moment` | Something just happened: plan created, the sign-in nudge | Centred, hero on top (hand, logo), `displaySmall` title |
| Confirm | Delete, remove, cancel | Not a sheet: `confirm()` (`utils/confirm.ts`), the native alert. `destructive: false` for approve / publish |

- **Actions:** one filled primary, at most one quiet alternative, destructive last as red plain text. Never two equal buttons side by side.
- **No Cancel, no "Später":** swiping down is cancel. Web has no swipe and gets the close button (built in).
- **Status** is passed as `status`; its line is always reserved, so a fit-to-content sheet never changes height when an error appears.
- **Primary not ready:** `disabled` on the Button (one disabled look, from `Touchable`). No variant swaps.
- Sheets inside a screen (admin row actions) use `@expo/ui` `BottomSheet` with the same `Sheet` body.

## Building blocks

| Need | Use | Notes |
|---|---|---|
| Grouped rows | `Section` + `ListRow` (`form.tsx`) | `ListRow` takes `leading` (avatar, thumbnail, time stub, check), `meta` (quiet line above the title), `badges`, `trailing`, `selected`. Never hand-build a row. Min height is the touch target. |
| Pick a day | `DayStrip` (`day-strip.tsx`, `.android.tsx`) | One scrolling single-choice row in a tab root's `below` (Entdecken and the map share the day). iOS/web: one neutral highlight slides to the pick; Android: M3 filter chips. Owns its haptic. No brand fill: it sits on the bar. |
| Shelf of cards | `Rail` (`rail.tsx`) | Horizontal, bleeds to the screen edges, snaps card by card (`railCard` wide). Not virtualized: cap what goes in. |
| Feed shapes | `LeadCard`, `PickCard`, `FeedRow`, `PlanToggle` (`screens/feed/event-card.tsx`) | Two shapes only: the poster (lead, rails) and the uniform timeline row (time, thumbnail, title, the +). `EventCard` / `PlaceCard` remain for search, the Drop and lists. |
| Plan shapes | `NextCard`, `VoteCard`, `RailPoster` (`screens/plans/cards.tsx`) | The hero of "Als Nächstes", an open vote, a saved thing. |
| Keep the last answer | `useKept()` (`hooks/use-kept.ts`) | Around a query whose arguments hold the clock, so a refresh never blinks back to the skeleton. |
| Padded surface | `Card` / `cardSurface` (`card.tsx`) | Info box, prompt, result. One radius (`xl`), one padding (`lg`). |
| Label above a group | `SectionHeader` | Two levels only: `editorial` (display font: sections of a content page) and `group` (headline: rows, settings, forms; `Section` renders it). |
| Icon-only button | `IconButton` | `fill` (grey disc: close, stepper) or `plain`. Always a full touch target, always labelled. |
| − value + | `Stepper` | `hero` (the number is the point) or `row`. Number rolls, one selection haptic per step. |
| Changing number | `RollingNumber` | Every number the user changes rolls. |
| Error or note | `StatusLine` | Directly **above** the action it belongs to. Fades in. |
| "Saved", "Link kopiert" | `useToast()` (`toast.tsx`, mounted at the root) | Success only. Optional undo. |
| Run a mutation | `useRun()` (`hooks/use-run.ts`) | Gives `busy` (→ Button `busy`), `error` (→ `StatusLine`), fires the haptics, shows the toast. |
| Empty / not found / error | `Message` (`screen-state.tsx`) | Icon, one line, one next step. Never bare grey text, never a row used as text. |
| Loading | `Skeleton` shaped like the content | Never `null`, never "Loading" text. |
| Legal footnote, "Inhalt melden" | `LegalNote` / `ReportLink` (`legal.tsx`) | A muted caption with inline links to `/legal/*` under sign-in, guest and request forms; a quiet mail link at the bottom of event and place pages. |
| Control heights | `control.sm / md / lg` (theme) | Chips and pills `sm` (+ `control.slop` hitSlop), buttons `md`, brand-screen buttons and inputs `lg`. No arithmetic on `touchTarget` in components. |

## Feedback: one rule per outcome

| Outcome | Feedback |
|---|---|
| Error | `StatusLine` above the action + `haptic.error`. Row actions in a list with no form: a toast. |
| Saved, copied, sent, removed (you stay on the page) | Toast + `haptic.success` |
| A flow ends (wizard, redeem, setup) | Its own closing screen or moment; no toast |
| Toggle, step, pick, select | The control's own change + `haptic.select` (`haptic.toggle` for on/off) |
| Close, cancel, back, navigate | Nothing |

One haptic per action, never two, never without something visible. `useRun`, `Stepper`, `Chip`, `MenuPill` and `Segmented` own theirs: callers don't add another. Native `@expo/ui` controls fire the system's.

## Motion vocabulary

The same six moves everywhere, consumer app and dashboard alike. Values come from the theme ([MOTION.md](MOTION.md)).

| Move | When | How |
|---|---|---|
| **Arrive** | A list or page appears | `StaggerIn` on the first rows (`spring.default`). Not on scroll, not on live updates. |
| **Roll** | A number changes | `RollingNumber` |
| **Select** | A chip, check, save, follow, vote option changes state | Colour/icon change over `duration.small` (the shared controls do it) |
| **Appear** | A block is only sometimes there (expander, tier card, hint, status) | `Appear`: fade + neighbours slide |
| **Ready** | The primary action becomes available | Button goes from disabled to filled |
| **Commit** | The action worked | Haptic, sheet closes or toast shows |
| **Slide** | One of several places is picked (the day) | `DayStrip`: one highlight moves there, `spring.fast` |
| **Drift** | The lead picture while the page scrolls | Parallax by `parallax.factor`, UI thread; still under Reduce Motion |

**Delight** on top, only at the rare moments: `Pop` (text and cards settle at 100 %, never past it; only brand art (`art`) overshoots) with the expressive springs. Consumer: deal redeemed, plan shared, vote result, the Drop, setup done. Dashboard: first event published, a submission approved, the first redemption of a deal.

## Native adoptions (iOS)

- Glass sheets: `sheetScreenOptions` (transparent content on iOS 26+).
- Feed card → detail: `Link.AppleZoom` on the card's picture, `Link.AppleZoomTarget` on the detail hero.
- Tab bar minimises on scroll: `minimizeBehavior="onScrollDown"`.
- Reduce Motion: `useStackScreenOptions()` cross-fades pushes.
- Rows stay our own `Section` / `ListRow` (identical on every platform), not `@expo/ui` `List`.
