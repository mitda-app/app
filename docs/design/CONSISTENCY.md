# UI and UX consistency audit (2026-12-07)

> Where two screens solve the same thing in different ways. 423 findings from a read of the code at version 1.44.0: 16 high, 136 medium, 271 low. Nothing was run or seen on a device, so each finding is a statement about the code; the ones that need a look on screen say so.
> [AUDIT.md](AUDIT.md) lists what is left of the component migration and [UI_REVIEW.md](UI_REVIEW.md) is the screenshot review of iOS. This file does not repeat them.
> Delete a finding when it is fixed. Delete the file when it is empty.
> **Open: 308 of 423.** Fixed and removed so far (version 1.44.2): changes 1 to 3, 5, 14 and 15 of the plan below (the rules in the docs, one word per thing, one format per value, web titles, asking for sign-in, pages opened from a shared link). Not seen on iOS or Android.

Each finding names both sides with `file:line`, the rule it touches (or "none written"), the variant to standardise on, and a severity. Seven parts:

1. [Navigation, titles and presentation](#navigation-titles-and-presentation) (57, with a table of every route)
2. [Sheets, editors, forms and confirmations](#sheets-editors-forms-and-confirmations) (57, with tables of every sheet and every destructive action)
3. [States, feedback, haptics and motion](#states-feedback-haptics-and-motion) (54)
4. [Building blocks and layout (consumer app)](#building-blocks-and-layout-consumer-app) (68)
5. [Copy, terminology and formatting](#copy-terminology-and-formatting) (61, with a glossary)
6. [Venue dashboard](#venue-dashboard) (56)
7. [Admin, entry and account flows, public web, platform parity](#admin-entry-and-account-flows-public-web-platform-parity) (70)

Some findings appear in two parts, seen from two sides (the forms inside `SheetHost`, for one). They are kept, as each names different files.

## The twelve patterns behind most findings

| # | Pattern | Example |
|---|---|---|
| 1 | **Titles.** Tab roots are titled three ways, and one page shows a bar title and a display title together. | The venue's "Heute": name in the bar, "Heute" in the content (`src/screens/manage/home.tsx:529`). Admin tabs: display title on two, bar title on three. |
| 2 | **Sheet, page or modal.** The same kind of task lands on different surfaces. | `SheetHost` holds forms although its usage card forbids it (`src/screens/manage/links.tsx:96`, seven admin sheets); team sheets are routes. A long form is a push for guests (`/report`) and a modal in the dashboard (`/fact`, `/flag-edit`). Full-screen modals close four ways. |
| 3 | **Saving.** One form mixes instant save and a Save button; the button's state, place and what follows differ per form. | The deal's "Aktiv" switch saves at once beside fields that wait. Save is disabled until dirty, always enabled, or only rendered when dirty. New event, deal, series end on a Done page; edits toast and go back. The leave guard is on half the forms. |
| 4 | **Editors in place.** Some edits unfold inside the page, against "editors on their own surface". | List rename with a Cancel button (`src/screens/list/index.tsx:378`), acts, opening hours, the cancel reason. |
| 5 | **Removing and confirming.** Undo toast, confirm sheet, or neither, with no rule for which. | Removing a list entry has five looks; the saved list has swipe only, so web and screen readers cannot remove. Leaving a round, removing age or home: no ask, no undo. Sign-out and team-member removal build their own confirm. |
| 6 | **Loading, error, not found.** Only four screens notice being offline; "not there any more" has six variants. | Feed, map, Pläne and vote offer a retry after 8 s; every other screen shows its skeleton forever. Dead crew and team invite links have no button (`src/screens/crew/link.tsx:73`). |
| 7 | **Failed and busy actions.** Some mutations fail without a word; some buttons have no busy state. | Follow, unfollow, the crew visibility switch, "mark all read", leaving a team. No double-tap guard on about seven actions. |
| 8 | **Asking for sign-in.** Four ways, two of them hand-built. | `useGate` sheet, inline `SignIn`, full-screen message, own gates in `deal-box.tsx:75` and `redeem/pick.tsx:65`. `/crew` signed out opens the sheet with the "plan" copy (`src/screens/crew/index.tsx:123`). |
| 9 | **One entity, several shapes.** The same event, place or action looks different per screen. | An event row has four shapes. A place card reads "Bar · Offen bis 2 · €€€" on the feed and "Ort" on Pläne. "Wer ist mitda?" is pinned on Entdecken and scrolls on Pläne. "Neu" sits in five places in the dashboard. |
| 10 | **Words.** One thing under several names, and three forms of address for venues. | "Sie" on the site and in mails, "du" in the dashboard, "ihr" in the terms gate; one mail mixes Sie and du (`convex/lib/mail.ts:77`). "Mein Place" vs "Dashboard", "Konto" vs "Account", "Entdecken" vs "Feed". "21 Uhr" vs "20:00" vs "17:00–19:00 Uhr". Buttons like "Schließen" exist as six copies. |
| 11 | **Icons and controls.** Outline icons where filled is the rule; one glyph for several meanings; one choice shown with different controls. | Card long-press menus pass outline SF Symbols (`src/screens/feed/event-card.tsx:108`). Admin "···" menus are sheets of rows, elsewhere native menus. View switches: chips in five places, `Segmented` in one. |
| 12 | **Platform and web.** Behaviour that exists on one tab or one platform only. | Re-tap to top and pull-to-refresh only on Entdecken. Shared web pages: vote, list and evening hide the app bar, invite, crew link and round keep it. Switch haptics in three variants. |

Two of the high findings are gaps more than inconsistencies: a series in review or rejected never appears on the venue's "Heute" (`src/screens/manage/home.tsx:309`), and "Abgelehnt" and "In Prüfung" share one badge tone.

## Proposed changes (2026-12-07, not agreed yet)

Every finding below already carries its own fix in its **Suggest** line. This section turns them into 21 changes, each made once in the shared layer so that many findings close together. Where two findings suggested different fixes, the pick is listed under "Conflicts settled". Nothing here is built. Changes marked *mock-up first* alter how a screen looks and get an HTML mock-up before code.

### Decisions, each with a recommendation

| # | Question | Recommendation | Why |
|---|---|---|---|
| D1 | How are venues addressed? | **Sie until the account exists** (site, request and invite mails), **du from the first sign-in** (dashboard, pushes, later mails). Never ihr. | It is what most text does today. The mail frame gets formal lines for Sie mails. |
| D2 | Titles on dashboard and admin tab roots | **Tab root: display title in the content, empty bar. Pushed page: bar title, no display title.** | One rule for all three tab sets, and it settles "Heute" (the venue's name becomes the hero line). |
| D3 | After creating an event, deal or series | **Toast and go back to the list**, as edits do. No Done page, also not after a claim (it goes to the join page, whose card shows the wait). | The rule already says so; the Done pages are leftovers. |
| D4 | Removing | **Undo toast when it can be put back. Confirm when other people are told or it is gone for good. Hold only for deleting an account.** | Gives every removal exactly one answer, and removes the cases with neither. |
| D5 | Admin "···" menus | **Native menus** for lists of actions. A sheet only when it also holds a control. | The platform doc says so, and the venue shell already does it. |
| D6 | Switches inside forms | **A control that saves at once leaves the form**: it gets its own row above the form or on the list, with a toast and undo. Inside a form everything waits for Save. | One form, one save model. |
| D7 | Long forms (report, fact, flag) | **A modal page with one close button** on every platform, for guests and dashboard alike. | A task with a clear end. Today the same reason gives a push in one place and a modal in another. |
| D8 | Leaving the dashboard or admin area | **A close X**, top leading, as the bar's own button. The arrow stays for one step back. | It closes an area, it does not step back. The venue shell already has the X. |
| D9 | Display titles: sentence or label | **Tab roots and brand moments: a sentence with a full stop. Pushed utility pages: a label.** | Matches the majority. |
| D10 | Do pushed pages stagger in? | **Yes, all of them**, by building every pushed page on `Page`. | Removes the split without a new rule. |
| D11 | Arrival pop on redemptions | **Each new redemption while the list is open**, and change the rule to say so. | Staff want to see each one land. |
| D12 | Short weekdays, gendering | **"Sa." with the full stop; the colon for roles, neutral words where they exist.** | Both are the majority. |

### The changes

Order: rules and words first (cheap, visible everywhere), then the shared layer, then the screens that need mock-ups. Each code change bumps the version. Changes 1 to 3 touch strings in the backend too, which is deployed before the app; no function changes its arguments.

| # | Change | What is done | Closes |
|---|---|---|---|
| 1 | **Write the missing rules** | D1 to D12 into README, COMPONENTS, PLATFORMS and BRAND. Add the glossary from part 5 to BRAND. Fix the doc slips (BRAND kind pill, "Venues" tab name, location askers, stale comments). | Every "none written" finding gets a rule to point at |
| 2 | **One word per thing** | `common.*` keys for cancel, close, save, back, delete, remove, retry, done, the generic error and offline. The glossary terms everywhere: Place, Mein Place, Konto, Entdecken, Gruppen-Deal, Serie, Merken, Folge ich, Mitteilung, live, Bus & Bahn, Staffel, Handy. Speichern writes, Fertig closes a flow, Übernehmen takes a suggestion; Löschen destroys, Entfernen takes off a list, Verwerfen drops edits; "Nicht jetzt" for a soft offer. One label for the way to Entdecken ("Was geht heute?"), "Noch mal versuchen", "noch mal". One text per error code, same text in a push and in the activity list. Full stop on toasts and sentence titles, no exclamation marks, closed en dash, no "Bitte". Venue address per D1. | Part 5 F1 to F48, F58 to F61; part 1 "Wording"; part 2 "Feedback wording", "The Save label"; part 4 labels |
| 3 | **One format per value** | In `format.ts`: "20:00" without "Uhr", "Min." and "Std.", "Sa.", "5.12.", long day, date and time, day and month, one `ago`, "ab 6 €", one price-level helper, one capped count for badges and chips, "4+" on cards and "ab 4 Personen" in sentences, the app's locale for numbers. Delete the local formatters in screens, admin and the backend. | Part 5 F49 to F57; part 4 "Typography and formatting"; part 6 dates; part 7 #10, #17, #64 |
| 4 | **Titles and page scaffold** | `Page` takes a bar title apart from its display title, a scroll ref and a background, so every pushed page is built on it. `noBarTitle` is the only way to blank a bar. The web header fix moves into the shared stack options. `modalScreenOptions` and `posterScreenOptions` join `sheetScreenOptions`. `Sheet` names its route from its own title. Layout names the route, scaffold blanks the bar; the missing routes are registered. Tab roots per D2. | Part 1 "Titles", "Presentation" (options), "Header items" (web); part 4 "Screen containers"; part 6 "Titles and page scaffold"; part 7 #1, #6, #55 |
| 5 | **Web tab titles and metadata** | The seven routes without a title get one. Server and client title agree. `appMeta` on the three hand-built ones. `noindex` once for the dashboard. | Part 1 "Web document title" |
| 6 | **Leaving and closing** | Full-screen modals close with one control in one place in every state (redeem too, through `Stack.Screen`). Leaving an area per D8. Leading buttons are the bar's own on iOS. `useGoBack` wherever a back call can strand a deep link. | Part 1 "Header items", "Back and dead ends"; part 4 "Closing the redeem flow"; part 6 leading button; part 7 #70 |
| 7 | **Sheets** | Anything with a field is a sheet route: the seven admin sheets become one "ask for words" route, the link sheets two routes. `SheetHost` keeps button-only row actions. Admin menus per D5. No button that only closes. At most a filled button and one alternative; rarer actions become rows. A lone destructive button is tonal red, the last of several is red text. Errors through `status`. A toast only once the sheet has closed. A list too long for a sheet is a page. `moment` always has a hero. One shared "gone" body. Long forms per D7. | Part 2 "Sheet mechanism and frame"; part 1 "Presentation"; part 6 "Sheets and confirms"; part 7 #33 to #38, #66 |
| 8 | **Forms and saving** | Every whole-page form is a `FormScreen` with the pinned bar. Save is off until something changed and the required fields are filled; a note names what is missing. `useLeaveGuard` in every form with typed text. No Cancel button on a page with a back button. After saving per D3. Instant controls per D6: one deal-switch hook with undo for Heute and the form; ranking and "Fällt aus" leave the form. A series gets a draft like event and deal. Same section order in the three forms, `DescriptionField` in the deal form. The busy button keeps its label. | Part 2 "Saving"; part 6 "Editors", "Status" (switch), "Place tile vs forms"; part 7 #28 to #32; part 1 submit placement |
| 9 | **Editors on their own surface** | Sheets for: renaming a list, an act, a special day, moving a conversation, the cancel reason, picking a venue, tier and hype. | Part 2 "Editors: where and with what"; part 4 list rename; part 6 acts and cancel reason |
| 10 | **One control per kind of choice** | Up to three fixed options: `Segmented`. More, or filters that add up: chips. A list filter: `MenuPill`. Small counts: `Stepper`. Yes or no: a switch. Check rows as a mode of `ListRow`. One expander with the turning chevron. The scroll hint on every sideways row. Category chips coloured everywhere. | Part 2 pickers; part 4 "Chips, pickers and other controls"; part 6 filter, week strip, expander; part 7 #8, #9, #35 |
| 11 | **Removing and confirming** *(mock-up first)* | Per D4. One way to remove an entry from a list: a quiet trailing icon, plus swipe and long-press, undo by toast. `confirm()` everywhere, also for sign-out and team members; its title is a short question, the body the consequence. Delete is red text with a trash, at the end of the page in `Danger`. Leaving is grey. Trash destroys, minus takes out of a set. | Part 2 "Confirmations and destructive actions", "Menus, long-press and swipe"; part 3 removals; part 4 remove affordances, destructive buttons; part 7 #57, #58 |
| 12 | **Loading, error, not found** | The offline answer after 8 s moves into the shared skeletons, so every screen has it. `DetailMissing` (dashboard: `NotFound`) on every page and sheet whose entry can be gone, always with a way on that names its target. An error boundary on every data route. Neutral error text per tab. Skeletons built from `Skeleton`, with a shared row shape, leaving through one fade. A state known late shows as not known, never as "off". Search idle and bare grey lines become a compact `Message`. Every empty state has a next step. A failed way-home search is an error with retry. | Part 3 "Loading", "Empty states", "Error and not-found states"; part 1 "Back and dead ends"; part 6 not-found, empties; part 7 #12, #15, #16, #46, #47 |
| 13 | **Actions: one runner** | `useRun` closes its gaps and replaces the four copies; `useRowAction` moves to the shared hooks. Every tapped action that fails says so. The pressed button is busy, its neighbours are off. `SwitchRow` owns the Android haptic. An undoable removal is a pick, a final one a success; an optimistic tap never fires success. One `copyText`. The tray swipe, segmented control and menus get the haptic their twins have. | Part 3 "Busy state", "Haptics", swallowed errors, "Success feedback"; part 6 "Feedback"; part 4 platform haptics |
| 14 | **Asking for sign-in** | A page that needs an account opens and explains itself with the `SignIn` block. An action opens the `useGate` sheet. The two hand-built gates go. `/crew` uses its own copy. The web gate keeps the asking path for every entry. The signed-out redeem page opens the gate. | Part 7 #39 to #45, #69; part 3 signed-out state |
| 15 | **Pages opened from a shared link (web)** | All of them hide the app bar and carry the wordmark as the eyebrow, which leads to one home. Loading and error states keep the banner and wordmark. One skeleton for both invite pages. | Part 1 shared-link pages; part 4 wordmark; part 7 #48 to #56 |
| 16 | **One entity, one shape** *(mock-up first)* | One compact event row wherever a row stands for an event. One line builder for rail cards. One fact order (price, age, distance), dropped from the end. Price is a badge on cards and a trailing value on rows. One thumbnail size. Card titles clamp at three lines. The plan tray's action is pinned on both tabs. Sharing a page is `ShareButton`. Icon toggles show "on" as the filled glyph in the picked colour and announce `checked`. | Part 4 "Cards", "Rows and lists", "Buttons and actions"; part 6 row shapes |
| 17 | **Rows, headers and small parts** | `ListRow` gains a slot below and the check mode, so hand-built rows go. Chevron only on rows that navigate. An icon on every settings row, one leading kind per group. `SectionHeader` owns its trailing link. One eyebrow style. A link form of `Button`. One glyph size in `IconButton`. One bottom-room formula. | Part 4 "Section headers", "Rows and lists", buttons; part 6 rows without icon, rows as text |
| 18 | **Icons** | Card menus take their icons from the `icons` map, so they are filled. One meaning per glyph: `directions` for the maps app and `map` for our map; a birthday and an event glyph beside `calendar`; `minus` only for "out of the plan"; `store` for organizers and `group` for a head count. One illustration per meaning. One glyph for "opens a sheet". Tab icons from the theme in all three tab sets. | Part 4 "Icons"; part 7 #38, #63; part 1 tab icons |
| 19 | **Dashboard lists and status** *(mock-up first for "Neu")* | "Neu" is the first row on iOS and web and a `Fab` on Android, with a named label, also in the admin inbox. One add-row look. Paging in the Programm filter. A row's second action opens a sheet; invites open the invite sheet. Rows that navigate are links. People get a face. A series in review or rejected shows on Heute. A third badge tone for "needs you". "In Prüfung" as the one state word. Hide what a role never gets, explain what is blocked now. Not-found leads back to its own list. One cross-tab `go()` helper. | Part 6 "Lists", "Status, review and gated UI", "Against the consumer app"; part 7 #3, #4 |
| 20 | **Admin area** | One list-to-detail pattern, flags included. Search first, then views, then filters; a reset whenever a filter is on. Rows on `ListRow`, `PageSkeleton` for details. `Decide` for every decision; red only when something is removed or a venue is told no. The words a venue reads are asked in one sheet and are required. `DangerButton` and the leave guard in every editor. "Neue Mail" joins the inbox section. A three-column mode for Talk. The bar names the kind. | Part 7 #2, #5 to #7, #11 to #14, #18 to #27; part 1 "Neue Mail", titles |
| 21 | **Tabs, keyboard, permissions, account** | The venue tab bar minimises on scroll. One inset mechanism under web tab bars. Re-tap to top on every tab root; pull-to-refresh on Pläne. Keyboard dismissal and the Android keyboard room set once in the scaffolds. One `askForPush()` and one line for a refused permission. Sign-out and delete account as one last section; settings sections titled; one contact constant. The four "you cannot go on" screens on `ScreenMessage`. Card menu icons on Android. Vote's main button filled on every platform. The web appearance switch is written down as left out. | Part 1 "Tabs"; part 3 "Refresh, scroll and keyboard", "Permission prompts", "Motion"; part 7 #57 to #68; part 4 "Platform splits" |

### Conflicts settled

| Topic | The two suggestions | Pick |
|---|---|---|
| "Heute" | Blank the bar, or drop the display title | Blank the bar (D2) |
| Leaving an area | The arrow in both, or an own close glyph | Close X (D8) |
| After a claim | Keep the closing page, or toast and go to the join page | Toast and go (D3) |
| Removing a team member | `confirm()` after closing, or ask inside the sheet | `confirm()` after closing |
| Fact and flag editors | A sheet for short ones, or the modal page for all | Modal page for all (D7); the flag editor is also shown beside the list on the desk |
| Sign-out | `confirm()`, or its own sheet for the busy state | `confirm()`, which gains a busy and error state |
| Sheet save with a visible result | Toast, or close silently | Close silently; a toast only when nothing visible changed |
| Confirm button in a sheet | Tonal red, or red text | Tonal red when it is the only button |
| "Passt" on the age sheet | "Speichern", or keep it | Keep it, as the one named exception |

### What is left out

- Findings whose fix is "check on a device" (Reduce Motion in the stagger, toast under a sheet, the iOS segmented haptic) stay open until someone looks.
- The wide web layout of venue pages needs its own decision once Programm and Place are tried with it.
- The tech stack named in the legal texts stays; it is a legal duty and gets noted as the exception.

## Not checked

- No device, simulator or browser: layout, glass, motion feel and haptics are read from code only.
- English strings (`en.ts`) were checked for missing keys, not for wording.
- Read by search only, not line by line: most of `src/screens/site/**`, the admin screens `event-rank`, `stale`, `content`, `queue` and `numbers`, and `surprise`, `setup`, `welcome`, `nudge`.
- Six of the top findings were checked again by hand against the code and hold. The other findings are as the audit read them; treat a line number as a pointer.

---

## Navigation, titles and presentation

Read-only audit. Sources: every file in `src/app` (incl. all `_layout.tsx`), the scaffolds in `src/components` (`page.tsx`, `detail.tsx`, `screen-title.tsx`, `sheet.tsx`, `document-title.tsx`, `form.tsx`, `screen-state.tsx`) and the screens they render. Rules: `docs/design/README.md` ("Titles", "Sheets: two kinds"), `docs/design/PLATFORMS.md` ("Navigation structure", component map), `docs/design/COMPONENTS.md` ("Screens", "Sheet"). German strings were resolved from `src/i18n/de.ts`.

Everything below was read in the code. Nothing was run, so anything about the rendered result (what the web tab title shows at a given moment, spacing on screen) is marked **unverified at runtime**.

### Inventory

Root options live in `src/app/_layout.tsx` (line in brackets). "screen" = options set by `<Stack.Screen>` inside the screen. `nBT` = `headerTitle: noBarTitle`.

| Route | Presentation | Bar title | Content title | Notes |
|---|---|---|---|---|
| `(tabs)` [114] | NativeTabs / WebTabs, `headerShown: false` | none | – | `minimizeBehavior="onScrollDown"` (`(tabs)/_layout.tsx:31`) |
| `(tabs)/(feed)/index` | tab root, no bar (`(feed)/_layout.tsx:11`) | none | `TitledScreen` "Heute Abend." etc. | route ErrorBoundary |
| `(tabs)/(map)/map` | tab root, no bar (`(map)/_layout.tsx:11`) | none | none (by rule) | route ErrorBoundary |
| `(tabs)/(plans)/plans` | tab root, no bar (`(plans)/_layout.tsx:11`) | none | `TitledScreen` "Heute Abend steht." etc. | route ErrorBoundary |
| `(tabs)/(account)/account` | tab root, no bar (`(account)/_layout.tsx:13`) | none | `TitledScreen` "Dein Konto." / "Konto" | no route ErrorBoundary |
| `(tabs)/(account)/profile-name`, `profile-interests`, `sign-out`, `delete-account` | sheet (`sheetScreenOptions`), in the **tab's** stack (`(account)/_layout.tsx:15-18`) | – | `Sheet` title | web title = row label |
| `(tabs)/(search)/search` | tab root; bar on iOS only, `nBT` (`(search)/_layout.tsx:13`) | none | iOS `ScreenTitle` in list header; else `TitledScreen` "Wohin geht’s?" | `Stack.SearchBar` on iOS |
| `share/[token]` [115], `nudge` [124], `age` [131], `region` [136], `home` [149], `filter` [151], `place` [153], `why` [155], `facts` [157], `hours-thanks` [159], `redeem/index` [161], `round/new` [170], `round/edit` [174], `save` [176], `follow` [180], `crew-link` [182], `team-invite` [142], `team-member` [143] | sheet (`sheetScreenOptions`) with `title` | – | `Sheet` title | swipe / web close button |
| `banned` [130], `confirm` [138], `chat-sheet` [140] | sheet, **no `title`** | – | `Sheet` title | |
| `fact` [145] | native `presentation: 'modal'`, web sheet; no `title` in layout | fact label (manage `Page`) | none | iOS close = `headerLeft` IconButton |
| `flag-edit` [147] | same as `fact`, `title` "Schalter" in layout | flag key (manage `Page`) | none | multi-step in one modal |
| `welcome` [122] | `fullScreenModal`, no header, no `title` | – | `Poster` | own close IconButton |
| `setup` [123] | `fullScreenModal`, `gestureEnabled: false`, no `title` | – | `Poster` | cannot be left |
| `blocked` [129] | `fullScreenModal`, `gestureEnabled: false`, `animation: 'fade'`, no `title` | – | `ScreenMessage` | cannot be left |
| `redeem/[id]` [165] + `redeem/[id]/_layout.tsx` | `fullScreenModal`, own nested Stack | claimed: place name (`navigation.setOptions`); else hidden | own top row | close: toolbar / headerLeft / content |
| `auth/link` [119] | push | "Konto" | none | |
| `auth/app` [120] | push, no header, `animation: 'none'` | – | – | steps back at once |
| `report` [158] | push | blank (`Page` sets `nBT`) | `PageTitle` "Was stimmt nicht?" | component is named `ReportSheet` |
| `drop` [167], `surprise` [168], `crew` [181], `c/[token]` [183], `following` [184], `saved` [185], `settings` [186], `l/[token]` [202], `invite/[token]` [203] | push, `nBT` in layout **and** again in the screen | blank | `PageTitle` | `l/[token]`: header hidden on web |
| `r/[id]` [175] | push, `title` only | blank (`DetailPage`) | `PageTitle` in `head` | |
| `e/[id]`, `p/[id]`, `v/[token]`, `a/[token]` | push, **not registered** in the layout | blank (screen) | `PageTitle` | `v`, `a`: header hidden on web |
| `legal/*` [188-192] | push; header hidden on web | blank (`Page`) | `PageTitle`; web `SitePage` + `SiteNav` | |
| `hallo`, `hallo/creator`, `hallo/testflight`, `about`, `for-places`, `get`, `warteliste`, `+not-found` [194-201] | push, `nBT`; header hidden on web | blank | `SitePage` hero; `+not-found` native: `ScreenMessage` | `get` redirects to `/` in the app |
| `manage` [205] + `manage/_layout.tsx` | nested Stack (`screens/manage/layout.tsx:36`); signed out: root header + manage `Page` | – | – | ErrorBoundary `ManageError` |
| `manage/index` | push in manage stack | `''` | `Hero` "Mein Place" | leading: back arrow |
| `manage/join/index`, `manage/join/messages`, `manage/claim/[place]` | push in manage stack | "Place eintragen" / chat title / "Das ist mein Place" | none | |
| `manage/[org]` (`shell.tsx` `VenueTabs`) | NativeTabs / WebTabs; `Slot` for staff and `all` | – | – | no `minimizeBehavior` |
| `manage/[org]/(today)/index` | tab root in `VenueStack` | venue name (or `''` in setup) | `Hero` "Heute" (or venue name) | leading: close X |
| `manage/[org]/(today)/activity`, `redemptions` | push in tab | bar title | none | |
| `manage/[org]/(program)/events` | tab root | "Programm" | none | |
| `manage/[org]/(program)/event/*`, `deal/*`, `series/*` | push in tab, `FormScreen` / manage `Page` | bar title | none | pinned submit bar |
| `manage/[org]/(messages)/messages` | tab root | custom `headerTitle` (`ChatTitle`) | none | |
| `manage/[org]/(place)/place/index` | tab root | "Place" | none | |
| `manage/[org]/(place)/place/[id]`, `team`, `costs`, `guide` | push in tab | bar title | none | |
| `manage/admin` (`admin/_layout.tsx`) | NativeTabs / WebTabs with sidebar on wide web | – | – | `AdminStack` hides the header on wide web |
| `manage/admin/(inbox)/index` | tab root, `AdminScreen hero` | blank | `ScreenTitle` "Eingang" | leading: back arrow "Zur Übersicht" |
| `manage/admin/(inbox)/item`, `thread`, `accept`, `talk`, `mail` | push in tab | bar title | none | `mail` has no `section` |
| `manage/admin/(inbox)/finds`, `queue`; `(program)/content`, `stale` | `<Redirect>` | – | – | old links |
| `manage/admin/(program)/program` | tab root | "Programm" | none | |
| `manage/admin/(program)/event/[id]`, `event-rank/[id]` | push in tab | bar title | none | |
| `manage/admin/(venues)/organizers` | tab root | "Place-Konten" | none | |
| `manage/admin/(venues)/organizer/[id]`, `place/[id]`, `place-site/[id]` | push in tab | bar title | none | |
| `manage/admin/(numbers)/numbers` | tab root, `AdminScreen hero` | blank | `ScreenTitle` "Zahlen" | |
| `manage/admin/(more)/more` | tab root | "Mehr" | none | |
| `manage/admin/(more)/drop/*`, `flags`, `links`, `log`, `replies`, `search`, `source/[id]`, `sources`, `users` | push in tab | bar title | none | `search` has no `section` |
| `+html.tsx`, `+middleware.ts` | – | – | – | not screens |

---

### Titles: bar or content

#### "Heute" shows a bar title and a display title at the same time
- **A:** `src/screens/manage/home.tsx:529-530`: `<Page title={setup ? '' : organizer.name}>` plus `<Hero title={… 'Heute'}>`. Once a venue is set up the bar says the venue's name and the content says "Heute" in the display font.
- **B:** The other overview pages blank the bar: `src/screens/manage/index.tsx:39-41`, `src/screens/manage/home.tsx:253-254` (staff), `src/screens/manage/admin/panes.tsx:202` (`hero`).
- **Rule:** PLATFORMS.md "Never both"; `ScreenTitle` usage card "never next to a native bar title" (`src/components/screen-title.tsx:25`).
- **Suggest:** Blank the bar on "Heute" too, or drop the display title and keep the bar title.
- **Severity:** medium

#### The three tab sets title their roots three different ways
- **A:** Consumer tabs: no bar, display title in content (`src/app/(tabs)/(feed)/_layout.tsx:11`, `src/components/screen-title.tsx:89`).
- **B:** Venue tabs: Heute = display title plus bar title (`src/screens/manage/home.tsx:529-530`); Programm = bar title (`src/screens/manage/content/events.tsx:142`); Nachrichten = custom `headerTitle` component (`src/screens/manage/messages.tsx:112`); Place = bar title (`src/screens/manage/place.tsx:118`).
- **C:** Admin tabs: Eingang and Zahlen = display title, blank bar (`src/screens/manage/admin/index.tsx:252`, `src/screens/manage/admin/numbers.tsx:237`); Programm, Place-Konten, Mehr = bar title (`src/screens/manage/admin/program/index.tsx:98`, `src/screens/manage/admin/organizers.tsx:76`, `src/screens/manage/admin/more.tsx:57`).
- **Rule:** PLATFORMS.md: dashboard pages "native bar title only … except the dashboard's own overview pages". Which pages count as overview pages is not written.
- **Suggest:** Decide per tab set: all tab roots of the dashboard get the same treatment (bar title everywhere, or display title on every tab root).
- **Severity:** medium

#### `AdminScreen`'s own doc says only the inbox uses `hero`, Zahlen uses it too
- **A:** `src/screens/manage/admin/panes.tsx:133`: "`hero`: the inbox shows its title in the display font instead of the bar; every other screen keeps the bar title."
- **B:** `src/screens/manage/admin/numbers.tsx:237` passes `hero`.
- **Rule:** none written beyond that comment.
- **Suggest:** Follow the comment (drop `hero` on Zahlen) or widen the rule to all admin tab roots.
- **Severity:** low

#### Two ways to make a dashboard overview page with a display title
- **A:** `<Page title="">` plus `<Hero>`: `src/screens/manage/index.tsx:26-28,39-41`, `src/screens/manage/home.tsx:47,253`. The screen's `title` is the empty string.
- **B:** `AdminScreen hero`: keeps `title` and sets `headerTitle: noBarTitle` (`src/screens/manage/admin/panes.tsx:202`, with the comment "`title` still names the browser tab and the back entry").
- **Rule:** PLATFORMS.md: "`title` is still set (back labels, web tab) with `headerTitle: ''`".
- **Suggest:** B. Give manage `Page` a way to keep `title` while blanking the bar.
- **Severity:** medium (web tab title and the iOS back menu lose the page's name on A; unverified at runtime)

#### Three ways to blank a bar title
- **A (majority):** keep `title`, set `headerTitle: noBarTitle`: `src/components/page.tsx:109`, `src/components/detail.tsx:151-152`, `src/app/_layout.tsx:167-203`.
- **B:** `title: ''`: `src/components/screen-state.tsx:180` (`DetailState`), `src/screens/round/page.tsx:63,73`, `src/screens/list/index.tsx:306` (`Frame title=""`), plus the dashboard cases above.
- **C:** hide the whole header: `src/screens/legal/index.tsx:79`, `src/screens/vote/index.tsx:122`.
- **Rule:** `noBarTitle` comment (`src/constants/theme.ts:604-608`): on web an untitled JS header renders an empty `<h1>` beside the page's own, which is why `noBarTitle` exists.
- **Suggest:** A everywhere a bar is shown. B leaves the web header's title element in place and gives `DocumentTitle` nothing to show (unverified at runtime).
- **Severity:** medium

#### Consumer pages built without `Page`
- **A:** `src/screens/surprise/index.tsx:258-270` (own `Animated.ScrollView` plus `PageTitle`), `src/screens/vote/index.tsx:117-136` (own `ScrollView`), `src/app/auth/link.tsx:47`.
- **B:** `Page`: `src/screens/account/mine.tsx:27,33,70`, `src/screens/drop/index.tsx:155`, `src/screens/crew/index.tsx:108`.
- **Rule:** COMPONENTS.md "Pushed page, consumer app: `Page`". Both hand-built screens say why in a comment (scroll offset, poster background).
- **Suggest:** Let `Page` take a scroll ref / background so they can use it. Today they miss what `Page` adds: `useColumnHeader` (web back label "Zurück", header in the column) and `WithAppBanner` (`src/components/page.tsx:103,110`).
- **Severity:** low (web only; unverified at runtime)

#### `Page title=` versus `Page` + `Stack.Screen` + `PageTitle` by hand
- **A:** `<Page title=…>`: `src/screens/account/mine.tsx:27,33,70`, `src/screens/legal/index.tsx:90`, `src/components/report-sheet.tsx:71`.
- **B:** bare `<Page>`, its own `<Stack.Screen>` and a `PageTitle`: `src/screens/crew/index.tsx:108-110`, `src/screens/crew/link.tsx:100-106`, `src/screens/invite/index.tsx:96-98`, `src/screens/evening/index.tsx:158-167`, `src/screens/list/index.tsx:273-274`.
- **Rule:** `PageTitle` usage card: "A page built on `Page` with `title`: that renders this already."
- **Suggest:** Give `Page` a separate `barTitle`/`eyebrow` prop for the cases where the route name ("Crew") and the display title ("Deine Crew.") differ, then use A.
- **Severity:** low

#### Options are set in the layout, in the screen, or in both
- **A (both):** `drop` (`src/app/_layout.tsx:167`, `src/screens/drop/index.tsx:139,157`, and again inside `Page`), `surprise` (`_layout.tsx:168`, `src/screens/surprise/index.tsx:260`), `crew` (`_layout.tsx:181`, `src/screens/crew/index.tsx:109`), `c/[token]` (`_layout.tsx:183`, `src/screens/crew/link.tsx:71`), `invite/[token]` (`_layout.tsx:203`, `src/screens/invite/index.tsx:46`), `l/[token]` (`_layout.tsx:202`, `src/screens/list/index.tsx:274`), `settings`/`saved`/`following` (`_layout.tsx:184-186`, `src/screens/account/mine.tsx:27,33,70`).
- **B (screen only):** `e/[id]`, `p/[id]`, `v/[token]`, `a/[token]` have no `<Stack.Screen name>` in `src/app/_layout.tsx`; options come from `src/components/detail.tsx:149`, `src/screens/vote/index.tsx:122`, `src/screens/evening/index.tsx:160`.
- **C (layout only):** `auth/link` (`_layout.tsx:119`), every sheet route.
- **Rule:** none written.
- **Suggest:** One place per concern: the layout names the route (title for the first frame and the web), the scaffold blanks the bar. Register the four missing routes.
- **Severity:** low

#### Dashboard routes are never registered, consumer routes all are
- **A:** `src/app/_layout.tsx:114-205` lists nearly every root route by hand.
- **B:** `src/screens/manage/layout.tsx:36-51`, `src/screens/manage/venue/shell.tsx:120-127`, `src/screens/manage/admin/panes.tsx:92` register none (the README says so: `src/screens/manage/README.md:22`); titles come from the screens.
- **Rule:** none written.
- **Suggest:** Keep B's pattern (screen owns its title) as the target for consumer pages too, or accept the split and document it.
- **Severity:** low

#### Guest's Konto title has no full stop, every other tab title has one
- **A:** `src/screens/account/index.tsx:175`: signed out the title is `account.title` = "Konto".
- **B:** "Dein Konto." (`account.hero`), "Heute Abend." (`feed.hero.*`), "Heute Abend steht." (`plans.hero.*`).
- **Rule:** PLATFORMS.md lists the tab titles, all with a full stop.
- **Suggest:** A guest title in the same voice.
- **Severity:** low

#### Suche on iOS is the one tab root not built on `TitledScreen`
- **A:** `src/screens/search/index.tsx:236-250`: `ThemedView` + `Stack.SearchBar`, the title is a `ScreenTitle` in the list header (`:161`).
- **B:** Android/web Suche and every other tab: `TitledScreen` (`src/screens/search/index.tsx:252`).
- **Rule:** Documented (COMPONENTS.md "Search tab"; PLATFORMS.md rule 14 notes the tab bar "most likely stays full size" there). Listed because the iOS screen also skips what `TitledScreen` mounts: `useToastClearance`, `WithAppBanner`, `ScrollEdge` (`src/components/screen-title.tsx:107,146,172`).
- **Suggest:** none needed beyond the open note in PLATFORMS.md.
- **Severity:** low

---

### Wording: the same thing under different names

#### A sheet's route title and its heading match on some sheets and differ on most
- **A (same):** `age` (`src/app/_layout.tsx:133`, `src/screens/age/index.tsx:105`), `home` (`_layout.tsx:149`, `src/screens/home/index.tsx:109`), `save` (`_layout.tsx:178`, `src/screens/list/index.tsx:175`), `follow` (`_layout.tsx:180`, `src/screens/crew/follow.tsx:150`), `team-invite` (`_layout.tsx:142`, `src/screens/manage/team-sheets.tsx:41`).
- **B (different):** `region` "Region" vs "Wo bist du unterwegs?" (`_layout.tsx:136`, `src/screens/account/region.tsx:14`); `filter` "Filter" vs "Was soll’s sein?" (`_layout.tsx:151`, `src/screens/feed/filter-sheet.tsx:58`); `place` "Ort" vs "Wo soll’s sein?" (`_layout.tsx:153`, `src/screens/feed/place-sheet.tsx:84`); `crew-link` (`_layout.tsx:182`, `src/screens/crew/link.tsx:39`); `redeem/index` "Deal sichern" vs "Wie viele seid ihr?" (`_layout.tsx:163`, `src/screens/redeem/pick.tsx:82`); `round/new` (`_layout.tsx:172`, `src/screens/round/new.tsx:80`); `share` "Teilen" vs "Dein Plan steht." (`_layout.tsx:117`, `src/screens/share/index.tsx:229`); `nudge` "Konto" (`_layout.tsx:126`, `src/screens/nudge/index.tsx:37`); `sign-out`, `delete-account` (`src/app/(tabs)/(account)/_layout.tsx:17-18`, `src/screens/account/edit.tsx:111,136`).
- **Rule:** none written. The route title only shows as the web tab title.
- **Suggest:** Pick one: the route title is the short noun of the row that opens the sheet (B), everywhere.
- **Severity:** low

#### Three sheets have a fixed route title that is wrong for part of their content
- **A:** `facts`: always "Awareness" (`src/app/_layout.tsx:157`), but the sheet also explains a tag under that tag's label (`src/components/facts.tsx:209`).
- **A2:** `team-member`: "Team" (`_layout.tsx:143`), the sheet's title is the member's name or "Entfernen" (`src/screens/manage/team-sheets.tsx:78,96`). `round/edit`: "Treffpunkt" (`_layout.tsx:174`), the sheet's title depends on `what` (`src/screens/round/edit.tsx:57,62`).
- **B:** Pages with changing content set `title` from the screen (`src/components/detail.tsx:151`, `src/screens/evening/index.tsx:162`).
- **Rule:** none written.
- **Suggest:** Let `Sheet` set the screen's `title` from its own `title` on web.
- **Severity:** low

### Presentation: sheet, page or modal

#### A long form is a pushed page for guests and a modal page in the dashboard
- **A:** Report: pushed page (`src/app/_layout.tsx:158`; "A page, not a sheet" `src/components/report-sheet.tsx:70`).
- **B:** Fact and Schalter editors: `presentation: 'modal'` on native, the sheet dialog on web (`src/app/_layout.tsx:145,147`, `src/screens/manage/facts/editor.tsx:40-66`).
- **Rule:** `Sheet` usage card: "A long form with a keyboard (a pushed `Page`)". COMPONENTS.md "Dashboard tile" documents the modal for `/fact`.
- **Suggest:** Keep both but name the rule: when is it a modal, when a push. Today the same reason ("a sheet cannot scroll") gives two answers.
- **Severity:** medium

#### `fact` and `flag-edit` are the same surface, registered differently
- **A:** `fact`: no `title` (`src/app/_layout.tsx:145`).
- **B:** `flag-edit`: `title: 'Schalter'` (`src/app/_layout.tsx:147`).
- **Rule:** none written.
- **Suggest:** Same options object for both; both titles come from the screen anyway (`src/screens/manage/facts/editor.tsx:51`).
- **Severity:** low

#### The modal options are written out by hand; sheets have a helper
- **A:** `sheetScreenOptions` (`src/constants/theme.ts:647`) for every sheet.
- **B:** `{ presentation: 'modal' }` twice (`src/app/_layout.tsx:145,147`) and `{ headerShown: false, presentation: 'fullScreenModal', … }` four times, each a little different (`src/app/_layout.tsx:122,123,129,165`).
- **Rule:** none written.
- **Suggest:** `modalScreenOptions` and `posterScreenOptions` in the theme.
- **Severity:** low

#### The four full-screen modals differ in how they can be left
- **A:** `setup` and `blocked`: `gestureEnabled: false` (`src/app/_layout.tsx:123,129`); `blocked` alone fades (`:129`).
- **B:** `welcome` and `redeem/[id]`: no `gestureEnabled` (`src/app/_layout.tsx:122,165`). Welcome closes with an `IconButton` in the content (`src/screens/welcome/index.tsx:40`). Redeem closes with a native bar button while claimed (`src/screens/redeem/live.tsx:274-276,369`), an `IconButton` in its own top row while live (`:155`), and a text button "Schließen" while loading (`:391`).
- **Rule:** none written (COMPONENTS.md: "Full-screen brand moment: `Poster`, unchanged").
- **Suggest:** One close affordance for a full-screen modal: same place, same control, in every state.
- **Severity:** medium

#### Redeem is the only screen that sets options with `navigation.setOptions`
- **A:** `src/screens/redeem/live.tsx:365-371`.
- **B:** Everything else uses `<Stack.Screen options>` (for example `src/components/page.tsx:109`, `src/screens/manage/page.tsx:42`).
- **Rule:** none written.
- **Suggest:** `<Stack.Screen>`; the nested layout (`src/app/redeem/[id]/_layout.tsx:12`) already exists to allow toggling the bar.
- **Severity:** low

#### Renaming a list happens inline in the page with "Abbrechen"; renaming yourself happens in a sheet
- **A:** `src/screens/list/index.tsx:381-387`: a `Field` opens inside the list page, with "Speichern" and a plain "Abbrechen".
- **B:** `src/screens/account/edit.tsx:34,47`: the name is edited in a sheet route, no cancel button.
- **Rule:** Owner memory "Editors on their own surface"; README "No Cancel … buttons on native".
- **Suggest:** A rename sheet for lists.
- **Severity:** medium

#### Sheets opened from the same Konto list live in two different stacks
- **A:** Name, Interessen, Abmelden, Konto löschen: registered in the tab's stack (`src/app/(tabs)/(account)/_layout.tsx:15-18`).
- **B:** Alter, Zuhause, Region: registered in the root stack (`src/app/_layout.tsx:131-136,149`). The rows sit next to each other (`src/screens/account/index.tsx:215-232`).
- **Rule:** none written. The layout comment claims "Same sheet as the age question" (`(account)/_layout.tsx:14`).
- **Suggest:** Move the four into the root stack.
- **Severity:** low (a sheet inside the tab's stack sits under the tab bar's navigator; whether that shows is unverified at runtime)

#### Dashboard sheets and editors live at the root, outside `/manage`
- **A:** `chat-sheet`, `team-invite`, `team-member`, `fact`, `flag-edit` are root routes (`src/app/_layout.tsx:140-147`), so they are not under the dashboard's sign-in gate or its `ErrorBoundary` (`src/screens/manage/layout.tsx:32-52,75`).
- **B:** Every dashboard page is under `/manage` (`src/app/manage/**`).
- **Rule:** none written.
- **Suggest:** Register the sheets in the manage stack, or note why not.
- **Severity:** low

#### Dashboard forms sit in three kinds of surface
- **A:** In-screen `SheetHost` (`@expo/ui` BottomSheet) with text fields: `src/screens/manage/links.tsx:96-107` (URL field `:104`), `src/screens/manage/admin/actions.tsx:61-72`, `src/screens/manage/admin/inbox/kit.tsx:169-184`, `src/screens/manage/admin/drop.tsx:53-73`, `src/screens/manage/admin/venues/intern.tsx:75-85`.
- **B:** Sheet routes: `src/screens/manage/team-sheets.tsx:40`, `src/screens/manage/admin/chat-sheet.tsx:55`. Modal page: `src/screens/manage/facts/editor.tsx:51`.
- **Rule:** `SheetHost` usage card: "@not … A sheet with a form: its drag gesture is jumpy with a form inside" (`src/components/sheet.tsx:184`).
- **Suggest:** Forms move to sheet routes; `SheetHost` keeps the button-only row actions.
- **Severity:** medium

#### Sheets that only inform: some have a button that closes, some have none
- **A:** A filled button that only closes: `src/app/banned.tsx:25` ("Verstanden"), `src/app/hours-thanks.tsx:22` ("Gern"), `src/screens/feed/filter-sheet.tsx:61` ("… zeigen").
- **B:** No button, swipe only: `src/screens/account/region.tsx:14`, `src/components/facts.tsx:209-212`, `src/screens/round/edit.tsx:68`.
- **Rule:** README "No Cancel or 'Später' buttons on native (swiping down is cancel)". An "OK" is not named.
- **Suggest:** Say in COMPONENTS.md whether a `moment` sheet gets an acknowledging button; then apply it to both groups.
- **Severity:** low

#### "It worked" is a toast, a sheet, a full page or an in-page message
- **A:** Report sent: a whole-screen message with a button (`src/components/report-sheet.tsx:68`). Hours looked up: a `moment` sheet "Danke!" (`src/app/hours-thanks.tsx:17-23`). Claim/join request sent: a message inside the page with "Fertig" (`src/screens/manage/join.tsx:44-56`, `src/screens/manage/claim.tsx:30-35`).
- **B:** Everything else: a toast (for example `src/screens/evening/index.tsx:135`, `src/screens/list/index.tsx:327`). The create flow's `Done` page is the documented exception (`src/screens/manage/content/shared.tsx:89-92`).
- **Rule:** README "Feedback": "No Done pages, except at the end of a multi-step flow."
- **Suggest:** Toast and go back for the report; keep the request's status page only if it is the request's lasting state.
- **Severity:** medium

#### A component named `ReportSheet` is a page
- **A:** `src/components/report-sheet.tsx:34`, registered as a plain push (`src/app/_layout.tsx:158`); its card says "A pushed page despite its name" (`:32`).
- **B:** Every other `*Sheet` export is a sheet route (`src/app/_layout.tsx:115-182`).
- **Rule:** none written.
- **Suggest:** Rename to `ReportPage`.
- **Severity:** low

---

### Header items

#### On iOS a leading button is sometimes the bar's own button and sometimes a JS button
- **A (native, `Stack.Toolbar`):** venue tab roots and `/manage` (`src/screens/manage/venue/shell.tsx:30-34`, `src/screens/manage/index.tsx:23`), admin (`src/screens/manage/admin/search/bar.ios.tsx:14-16`), redeem claimed (`src/screens/redeem/live.tsx:273-277`).
- **B (JS `IconButton` in `headerLeft`, also on iOS):** fact and Schalter editor (`src/screens/manage/facts/editor.tsx:53`); the first page of the manage stack when it is not the list, e.g. `/manage/join` or `/manage/claim/…` (`src/screens/manage/layout.tsx:39-44`); a venue page opened from outside its tab (`src/screens/manage/venue/shell.tsx:124-125,137`).
- **Rule:** PLATFORMS.md "Header actions: `Stack.Toolbar` buttons (grouped on glass automatically)".
- **Suggest:** A everywhere on iOS.
- **Severity:** medium (on iOS 26 one is on glass, the other is not; unverified at runtime)

#### Leaving a dashboard area is a back arrow in one place and an X in another
- **A:** Admin tab roots: back arrow, label "Zur Übersicht" (`src/screens/manage/admin/panes.tsx:180-181`, `src/screens/manage/admin/search/bar.tsx:18`, `bar.ios.tsx:15`). `/manage` list: back arrow, "Zurück" (`src/screens/manage/index.tsx:23`).
- **B:** Venue tab roots: close X, "Zu allen Places" / "Zurück zur App" (`src/screens/manage/venue/shell.tsx:138,147,158`).
- **Rule:** none written.
- **Suggest:** One icon for "leave this area". Both pop to where the dashboard was opened (`router.dismissTo`), so the arrow fits both.
- **Severity:** medium

#### A page opened from outside its tab: the way up is labelled differently
- **A:** Admin: the tab's name, e.g. "Eingang" (`src/screens/manage/admin/panes.tsx:182-183`).
- **B:** Venue: "Zurück" (`src/screens/manage/venue/shell.tsx:137`).
- **Rule:** none written.
- **Suggest:** A (it says where it goes; it is a `replace`, not a back).
- **Severity:** low

#### "Neue Mail" is the one admin page without the search button, and its way up leads to the wrong tab
- **A:** `src/screens/manage/admin/new-mail.tsx:42`: `AdminScreen` without `section`. So `search` is off (`src/screens/manage/admin/panes.tsx:203`) and `home` falls back to Mehr (`panes.tsx:175`), though the route is in the Eingang tab (`src/app/manage/admin/(inbox)/mail.tsx`).
- **B:** Its siblings pass `section="inbox"` (`src/screens/manage/admin/inbox/pages.tsx:69,109,122`, `src/screens/manage/admin/talk.tsx:269`).
- **Rule:** `AdminScreen` doc: "`section` … (none: the search page)" (`panes.tsx:132`).
- **Suggest:** `section="inbox"`.
- **Severity:** medium (looks like a bug)

#### The chat screen has a custom header on the venue's side and a plain title on ours
- **A:** `src/screens/manage/messages.tsx:112`: `headerTitle: () => <ChatTitle …/>` (faces, two lines).
- **B:** `src/screens/manage/admin/inbox/pages.tsx:109`: plain bar title "Antworten".
- **Rule:** none written. README rule 1: chrome is native, custom components are for content.
- **Suggest:** Decide whether a chat header is a documented exception; then both sides use it.
- **Severity:** low

#### Web: only consumer `Page` and `DetailPage` fix the stack header
- **A:** `useColumnHeader` (back button says "Zurück", header keeps to the column): `src/components/page.tsx:35-46,109`, `src/components/detail.tsx:105,153`.
- **B:** Not applied: dashboard `Page` (`src/screens/manage/page.tsx:42`), `FormScreen` (`src/components/form.tsx:780`), `AdminScreen` (`src/screens/manage/admin/panes.tsx:202`), Überrasch mich (`src/screens/surprise/index.tsx:260`), `ScreenMessage` states (`src/screens/crew/link.tsx:79-82`).
- **Rule:** `useColumnHeader` comment: without it the web back button is named after the previous route ("(tabs), back").
- **Suggest:** Move it into the shared stack options for web.
- **Severity:** medium (web; unverified at runtime)

#### iOS search: the system field in the app, our own field in the admin area
- **A:** `Stack.SearchBar` (`src/screens/search/index.tsx:238-248`).
- **B:** A `SearchField` in the content, auto-focused, on every platform (`src/screens/manage/admin/search.tsx:17`). It is also a second component of that name (`src/screens/manage/admin/panes.tsx:310` vs `src/screens/search/field.tsx:17`).
- **Rule:** PLATFORMS.md "Search: iOS `Stack.SearchBar`".
- **Suggest:** `Stack.SearchBar` on the admin search page on iOS; rename one of the two components.
- **Severity:** low

#### The submit button is pinned on some dashboard forms and inline on others
- **A:** `FormScreen`, pinned bottom bar: `src/screens/manage/claim.tsx:43`, `src/screens/manage/content/event.tsx:196`, `deal.tsx:244`, `series.tsx:189`.
- **B:** Inline `Submit` at the end of the page: `src/screens/manage/join.tsx:208` (the sibling of the claim form), `src/screens/manage/admin/place.tsx:231`, `src/screens/manage/admin/sources.tsx:317`, `src/screens/manage/admin/quick-event.tsx:162`, `src/screens/manage/admin/new-mail.tsx:51`.
- **Rule:** `FormScreen` usage card: "A whole form page of the dashboard (an event, a deal, a place, a claim)".
- **Suggest:** `FormScreen` for whole-page forms (join, admin place, source, new mail); `Submit` stays for panes.
- **Severity:** medium

---

### Back and dead ends

#### Some "back" calls are guarded for deep links, others are not
- **A:** `useGoBack` (back, or home when there is nothing to go back to): `src/components/sheet.tsx:18-22`; guarded by hand: `src/screens/manage/admin/inbox/pages.tsx:34`, `src/screens/manage/admin/place.tsx:268,280`.
- **B:** Bare `router.back()`: `src/screens/welcome/index.tsx:40`, `src/screens/round/page.tsx:130`, `src/screens/manage/content/event.tsx:151`, `deal.tsx:140`, `series.tsx:147`, `src/screens/manage/content/shared.tsx:102`, `src/screens/manage/join.tsx:53`, `src/screens/manage/admin/sources.tsx:204,206`, `src/screens/manage/admin/new-mail.tsx:58`.
- **Rule:** README checklist "Back works everywhere".
- **Suggest:** `useGoBack` (or a dashboard twin with its own fallback) everywhere. The root's `anchor: '(tabs)'` covers most consumer cases; whether B ever strands someone is unverified at runtime.
- **Severity:** low

#### Only seven routes have their own error boundary
- **A:** `src/app/(tabs)/(feed)/index.tsx:24`, `(map)/map.tsx:17`, `(plans)/plans.tsx:17`, `(search)/search.tsx:17`, `src/app/drop.tsx:15`, `src/app/surprise.tsx:15`, `src/app/redeem/[id]/index.tsx:15`; the dashboard has one for all (`src/app/manage/_layout.tsx:1`).
- **B:** None: the Konto tab (`src/app/(tabs)/(account)/account.tsx`), `e/[id]`, `p/[id]`, `v/[token]`, `a/[token]`, `l/[token]`, `c/[token]`, `r/[id]`, `crew`, `saved`, `settings`. They fall through to the root boundary (`src/app/_layout.tsx:59`). Map, Pläne and Suche reuse the feed's sentence (`feed.error`).
- **Rule:** COMPONENTS.md: "Route error boundaries render `RouteError`."
- **Suggest:** Add it to the Konto tab and the detail routes.
- **Severity:** low

---

### Tabs

#### The venue's tab bar does not minimise on scroll, the other two do
- **A:** `src/app/(tabs)/_layout.tsx:31`, `src/app/manage/admin/_layout.tsx:37`: `minimizeBehavior="onScrollDown"`.
- **B:** `src/screens/manage/venue/shell.tsx:86`: not set, though its comment says "Same bar as the app's own tabs".
- **Rule:** README owner decision 7 (native adoptions); COMPONENTS.md "Dashboard tabs: built like the app's".
- **Suggest:** Add it.
- **Severity:** low

#### Tab icons: theme tokens in the admin tabs, literal names in the other two
- **A:** `src/app/manage/admin/_layout.tsx:39,45,49,53,57`: `icons.inbox.ios` / `.android`.
- **B:** `src/app/(tabs)/_layout.tsx:33,37,42,48,53`, `src/screens/manage/venue/shell.tsx:88,92,96,102`: `sf="…" md="…"` strings.
- **Rule:** README rule 11 (one icon map).
- **Suggest:** A.
- **Severity:** low

#### Web tab bars: two pass a screen-reader label for the badge, one relies on the default
- **A:** `badgeLabel` passed: `src/app/manage/admin/_layout.tsx:31`, `src/screens/manage/venue/shell.tsx:78`.
- **B:** Not passed: `src/app/(tabs)/_layout.tsx:22`; `WebTabs` falls back to "the plan's wording" (`src/components/web-tabs.tsx:12`). All three bars also share one `aria-label` (`common.mainNav`, `web-tabs.tsx:42`).
- **Rule:** none written.
- **Suggest:** Make `badgeLabel` required with a badge; give the dashboard bars their own nav label.
- **Severity:** low

#### Each tab set builds its per-tab stack differently
- **A:** Consumer: one hand-written layout per tab with static options and named screens (`src/app/(tabs)/(feed)/_layout.tsx:8-13`). Detail pages push on the **root** stack, so the tab bar goes away (`src/app/_layout.tsx:41-42`).
- **B:** Venue: `VenueStack` with a `screenOptions` function that adds a leading button (`src/screens/manage/venue/shell.tsx:114-131`). Admin: `AdminStack` with static options, the leading button comes from each screen (`src/screens/manage/admin/panes.tsx:89-93,203`). Both push **inside** the tab, so the bar stays.
- **Rule:** PLATFORMS.md documents the consumer half ("Event/place pages are pushed on the root stack, over the tabs").
- **Suggest:** One way to add the leading button for venue and admin (both in the stack, or both in the screen).
- **Severity:** low

#### Venue pages get the web tab bar's room twice, admin pages once
- **A:** `src/screens/manage/venue/shell.tsx:130`: the whole stack is wrapped in `paddingBottom: tabBarInset`.
- **B:** `src/screens/manage/admin/panes.tsx:92`: no wrapper; pages already end with `pageBottom`, which includes `tabBarInset` (`src/components/page.tsx:19`).
- **Rule:** none written.
- **Suggest:** One mechanism. The wrapper exists for `FormScreen`'s pinned bar; then page content should not add the inset again.
- **Severity:** low (web; unverified at runtime)

---

### Web document title

## Sheets, editors, forms and confirmations

Read-only audit of the code, 2026-12-07. Nothing was run or seen on a device. Every reference was read in the source. Paths are relative to the repo root; `manage/` means `src/screens/manage/`.

Rules used: `docs/design/README.md` (owner decisions 2026-11-26 no. 2 and 5, golden rule 1), `docs/design/COMPONENTS.md` ("Sheet", usage cards, "Feedback"), `docs/design/PLATFORMS.md` (component map: Confirm, Menu, Toast).

### Inventory: sheets

| Sheet | Mechanism | Kind | Title | Buttons | Closes after success |
|---|---|---|---|---|---|
| Age `src/screens/age/index.tsx:104` | route, `sheetScreenOptions` | ask | label | filled "Passt" (off until valid), red plain "Angabe löschen" | closes, toast only on refusal or remove |
| Name, interests `src/screens/account/edit.tsx:34` | route | ask | label | filled "Speichern", always on | closes, no toast |
| Sign out `src/screens/account/edit.tsx:110` | route | ask | question | filled "Abmelden" | closes |
| Delete account `src/screens/account/edit.tsx:135` | route | ask | question | `HoldToConfirm`, red | closes |
| Region `src/screens/account/region.tsx:14` | route | ask | label | none, chip picks | closes on pick |
| Home `src/screens/home/index.tsx:108` | route | ask | label | only red plain "Zuhause entfernen" | closes on pick |
| Filter `src/screens/feed/filter-sheet.tsx:57` | route | ask | label | filled "N anzeigen" (just closes), plain reset | stays, applies live |
| Place `src/screens/feed/place-sheet.tsx:84` | route | ask | label | none | closes on pick |
| Why `src/screens/feed/why-sheet.tsx:91` | route | ask | label | none, rows | closes, toast with undo |
| Facts `src/components/facts.tsx:209` | route | ask | label | none | swipe |
| Follow `src/screens/crew/follow.tsx:150` | route | ask | label | none, switches | stays |
| Crew link `src/screens/crew/link.tsx:38` | route | ask | label | filled share | stays |
| Save to list `src/screens/list/index.tsx:174` | route | ask | label | filled "Liste anlegen" (off until text) | check rows stay, create closes |
| Redeem pick `src/screens/redeem/pick.tsx:80` | route | ask | label | filled "Deal sichern" | `router.replace` to the live screen |
| New round `src/screens/round/new.tsx:79` | route | ask | label | filled | closes, then pushes the round page |
| Round edit `src/screens/round/edit.tsx:84,108` | route | ask | label | tags: filled "Speichern" (off until changed); others none | closes, toast |
| Share `src/screens/share/index.tsx:226` | route | moment, logo hero | headline | up to five | stays, note in `status` |
| Nudge `src/screens/nudge/index.tsx:34` | route | moment, hand hero | headline | provider buttons, plain email | replace or dismiss |
| Hours thanks `src/app/hours-thanks.tsx:17` | route | moment, hand hero | headline | filled "Gern" (just closes) | closes |
| Banned `src/app/banned.tsx:19` | route | moment, no hero | headline | filled "Verstanden" (just closes), plain mail | closes |
| Confirm `src/screens/confirm/index.tsx:23` | route | ask | varies | one: tonal red or filled | closes, then runs |
| Team invite, team member `manage/team-sheets.tsx:40,50,77,95` | route | ask | label / name | filled, or red plain | invite: stays on step 2; role: stays, toast |
| Chat sheet `manage/admin/chat-sheet.tsx:55,121` | route | ask | label | filled / plain | closes |
| Fact editor `manage/facts/editor.tsx:42,51` | web: route sheet; native: `presentation: 'modal'` page (`src/app/_layout.tsx:145`) | ask | fact label | filled "Speichern" (off until touched), plain "Stimmt so" | closes, toast with undo |
| Flag editor `manage/admin/flags/edit.tsx:155` | same as fact editor (`src/app/_layout.tsx:147`) | ask | step name | filled + plain | closes, toast |
| Reason / words `manage/admin/actions.tsx:58`, `manage/admin/inbox/kit.tsx:170` | `SheetHost` (`@expo/ui` BottomSheet) | ask | label | one red plain | closes, then runs |
| Link, add link `manage/links.tsx:55,97` | `SheetHost` | ask | link title / label | up to three / one | link: stays, toast; add: closes |
| Drop pick `manage/admin/drop.tsx:54` | `SheetHost` | ask | pick title | filled "Fertig" (just closes), red plain | closes |
| Trust, text `manage/admin/venues/intern.tsx:48,76` | `SheetHost` | ask | label | filled (off until changed) | closes, toast |
| Venue ···, flag ···, row ···, "Neu" `manage/admin/venues/venue.tsx:66`, `manage/admin/flags/index.tsx:299`, `manage/admin/program/lists.tsx:83`, `manage/admin/program/index.tsx:140` | `SheetHost` | ask | name / kind | none, rows | closes, navigates |
| Flag log, flag result `manage/admin/flags/index.tsx:336,439` | `SheetHost` | ask | label | none / one | closes |
| Choice (tier, hype) `manage/admin/place.tsx:104` | `SheetHost` | ask | label | none, chip picks | closes, toast |
| Draft text, attach mail `manage/admin/inbox/finds.tsx:121`, `manage/admin/inbox/cards.tsx:570` | `SheetHost` | ask | label | filled | closes |

### Inventory: destructive actions

| Action | Pattern |
|---|---|
| Delete own account `src/screens/account/edit.tsx:140` | own sheet + `HoldToConfirm` |
| Sign out `src/screens/account/edit.tsx:110` | own sheet, filled button, not `confirm()` |
| Admin deletes a user `manage/admin/users.tsx:114` | `confirm()` |
| Redeem a deal `src/screens/redeem/live.tsx:307` | `HoldToConfirm` |
| Give a claimed deal back `src/screens/redeem/live.tsx:317` | nothing, grey plain button |
| Remove age, remove home `src/screens/age/index.tsx:120`, `src/screens/home/index.tsx:113` | nothing, toast without undo |
| Remove from plan tray `src/screens/plans/tray.tsx:40` | toast with undo |
| Take entry off own list `src/screens/list/index.tsx:341` | swipe, toast with undo |
| Unfollow organizer `src/screens/crew/follow.tsx:207` | toast with undo |
| Delete list `src/screens/list/index.tsx:451` | `confirm()` |
| Delete evening `src/screens/evening/index.tsx:229` | `confirm()` |
| Delete / leave plan `src/screens/plans/actions.ts:46` | `confirm()` |
| Remove crew member `src/screens/crew/index.tsx:157` | `confirm()` |
| Cancel round `src/screens/round/page.tsx:123` | `confirm()` |
| Report `src/components/report-sheet.tsx:34` | pushed page, no confirm |
| Delete event / deal, cancel event, end series `manage/content/event.tsx:324,328`, `manage/content/deal.tsx:457`, `manage/content/series.tsx:289` | "Vorsicht" section + `confirm()` |
| Remove act, tier, time span, special day `manage/content/lineup.tsx:87`, `manage/content/deal.tsx:343`, `manage/hours.tsx:61,156` | nothing (draft until the form saves) |
| Remove team member `manage/team-sheets.tsx:75` | second step in the same sheet |
| Leave team, revoke invite `manage/team.tsx:63,116` | `confirm()` |
| Remove link `manage/links.tsx:71` | sheet closes, then `confirm()` |
| Reject, hide, ban, discard `manage/admin/actions.tsx:55`, `manage/admin/inbox/kit.tsx:143` | reason sheet, red plain button, no second ask |
| Pause a deal `manage/home.tsx:366` | switch, toast with undo |

### Sheet mechanism and frame

#### Dashboard sheets use two mechanisms
- **A:** Route sheets: `manage/team-sheets.tsx:30,62`, `manage/admin/chat-sheet.tsx:157` (routes at `src/app/_layout.tsx:140-143`). The file comment at `manage/team-sheets.tsx:1` says a route sheet sizes better.
- **B:** `SheetHost` inside the screen: `manage/links.tsx:54,96`, `manage/admin/drop.tsx:53`, `manage/admin/venues/intern.tsx:47,75`, `manage/admin/place.tsx:103`, `manage/admin/flags/index.tsx:297,335,438`, `manage/admin/inbox/kit.tsx:169`, `manage/admin/inbox/finds.tsx:120`, `manage/admin/inbox/cards.tsx:569`.
- **Rule:** COMPONENTS "Sheet": `SheetHost` only for short admin sheets without a form.
- **Suggest:** Route sheets for anything with a field. Keep `SheetHost` for row actions only.
- **Severity:** medium

#### `SheetHost` holds forms, which its usage card forbids
- **A:** Text fields inside a `SheetHost`: `manage/admin/actions.tsx:58-62` (reason), `manage/admin/inbox/kit.tsx:170-182` (words), `manage/admin/venues/intern.tsx:76-84` (name, note, contact), `manage/links.tsx:77` (title), `manage/links.tsx:103-105` (URL), `manage/admin/drop.tsx:64-66` (blurb), `manage/admin/inbox/finds.tsx:134-136` (description).
- **B:** Forms on a route sheet or page: `src/screens/account/edit.tsx:47-58`, `manage/facts/editor.tsx:48-66`, `src/components/report-sheet.tsx:71`.
- **Rule:** `src/components/sheet.tsx:184` ("A sheet with a form: its drag gesture is jumpy").
- **Suggest:** Move these seven to route sheets (the team sheets already made that move).
- **Severity:** high

#### Menus are built as sheets of rows in the admin area
- **A:** A ··· `IconButton` opens a `SheetHost` with `ListRow`s: `manage/admin/venues/venue.tsx:58-76` (trigger `:97`), `manage/admin/flags/index.tsx:297-304` (trigger `:200`), `manage/admin/program/lists.tsx:83-87` (trigger `:129`), "Neu" at `manage/admin/program/index.tsx:139-148`.
- **B:** Native menu through `PageMenu`: `manage/venue/shell.tsx:163`, `src/screens/event/index.tsx:186`, `src/screens/place/index.tsx:159`, `src/screens/round/page.tsx:181`.
- **Rule:** PLATFORMS component map "Menu / overflow" (native menu); README golden rule 1.
- **Suggest:** `PageMenu` / `ButtonMenu` for pure navigation lists. A sheet only where it also holds a control (the flag sheet's device choice).
- **Severity:** medium

#### Fact and flag editors are a modal page with a close button on native, every other short editor is a sheet
- **A:** `src/app/_layout.tsx:145,147` (`presentation: 'modal'` on native), close X on iOS at `manage/facts/editor.tsx:53`.
- **B:** `formSheet` routes for comparable one-field edits: `src/screens/account/edit.tsx:41`, `src/screens/round/edit.tsx:46`.
- **Rule:** README 2026-11-26 no. 2 (no cancel on native). COMPONENTS "Dashboard tile" documents the modal page.
- **Suggest:** Keep the documented page for long facts. Short single-choice facts could be a sheet. Decide and write it down.
- **Severity:** low

#### `moment` sheet without a hero
- **A:** `src/app/banned.tsx:19-21`: `kind="moment"`, no `hero`.
- **B:** Other moments bring one: `src/app/hours-thanks.tsx:19`, `src/screens/nudge/index.tsx:36`, `src/screens/share/index.tsx:228`.
- **Rule:** COMPONENTS "Sheet" table: `moment` = centred, hero on top.
- **Suggest:** Give it a hero or make it `ask`.
- **Severity:** low

#### A step that "just happened" is an `ask` in the team invite
- **A:** "Link ist fertig" with QR: `manage/team-sheets.tsx:50-57`, default kind `ask`.
- **B:** Plan created: `src/screens/share/index.tsx:227` is `moment`.
- **Rule:** COMPONENTS "Sheet" table.
- **Suggest:** Decide whether dashboard sheets ever use `moment`; today none does.
- **Severity:** low

#### Some sheets end in a button that only closes, others have none
- **A:** A filled primary that just closes: `src/app/banned.tsx:25` ("Verstanden"), `src/app/hours-thanks.tsx:22` ("Gern"), `manage/admin/drop.tsx:60` ("Fertig"), `src/screens/feed/filter-sheet.tsx:61` ("N anzeigen").
- **B:** Info or instant-apply sheets with no button: `src/components/facts.tsx:209-212`, `src/screens/account/region.tsx:14`, `src/screens/crew/follow.tsx:150`, `src/screens/feed/place-sheet.tsx:84`.
- **Rule:** README 2026-11-26 no. 2 (swiping down closes; no Cancel / "Später").
- **Suggest:** No close-only button (majority). The filter's count can be a status line.
- **Severity:** medium

#### A sheet opened without its data answers in five ways
- **A:** Title, line and a filled way on: `src/screens/crew/follow.tsx:142-147`, `src/screens/list/index.tsx:166-170`, `src/screens/round/new.tsx:45-49`, `src/screens/redeem/pick.tsx:43-47`.
- **B:** Title only, no way on: `src/screens/round/edit.tsx:68`. Closes itself silently: `src/screens/confirm/index.tsx:13`, `src/screens/feed/why-sheet.tsx:57`, `manage/admin/chat-sheet.tsx:162`. Renders nothing: `manage/team-sheets.tsx:73`.
- **Rule:** none written
- **Suggest:** One shared "gone" body. The button label also differs: "Zum Feed" (`src/i18n/social/lists.ts:41`) vs "Zu Entdecken" (`src/i18n/de.ts:707`).
- **Severity:** medium

#### Share sheet and link sheet carry more actions than a sheet may
- **A:** `src/screens/share/index.tsx:236-243`: filled, tonal, crew notify, notify me, plain. `manage/links.tsx:61-73`: filled, tonal, red plain.
- **B:** One primary and at most one quiet alternative: `src/screens/age/index.tsx:109-130`, `src/screens/feed/filter-sheet.tsx:61-71`.
- **Rule:** COMPONENTS "Sheet" Actions; `src/components/sheet.tsx:50`.
- **Suggest:** Move the rarer share actions into rows in the body.
- **Severity:** medium

#### The destructive button of a sheet has three looks
- **A:** Red plain text: `manage/admin/actions.tsx:58`, `manage/admin/inbox/kit.tsx:170`, `src/screens/age/index.tsx:120-124`, `src/screens/home/index.tsx:113-116`.
- **B:** Tonal red: `src/screens/confirm/index.tsx:26`, `manage/team-sheets.tsx:81-83`. Red hold bar: `src/screens/account/edit.tsx:140`.
- **Rule:** COMPONENTS "Sheet": "destructive last as red plain text". The confirm sheet itself does not follow it.
- **Suggest:** Tonal red when the destructive action is the sheet's only button, red plain when it is the last of several. Write that into the rule.
- **Severity:** medium

#### An error line of the sheet's own instead of `status`
- **A:** `src/screens/home/index.tsx:138` renders a `StatusLine` in the body.
- **B:** `status` prop: `src/screens/account/edit.tsx:34`, `src/screens/redeem/pick.tsx:85`, `src/screens/list/index.tsx:176`.
- **Rule:** `src/components/sheet.tsx:50` ("Errors go in `status`").
- **Suggest:** `status`.
- **Severity:** low

#### `Segmented` with up to seven segments
- **A:** `manage/admin/drop.tsx:69` builds one segment per pick; `MAX_PICKS = 7` (`manage/admin/drop.tsx:33`).
- **B:** Three at most elsewhere: `manage/team-sheets.tsx:45`, `manage/place.tsx:85,88`.
- **Rule:** `Segmented` usage card: at most 3 segments.
- **Suggest:** `Stepper` for the position.
- **Severity:** medium

#### Long lists in a sheet that cannot scroll: three answers
- **A:** Cut with a "shortcut" note: `src/screens/feed/why-sheet.tsx:111-112` (8, every platform), `manage/admin/chat-sheet.tsx:117-118` (iOS only, footer says how many are left).
- **B:** Not cut, known to overflow: `src/screens/list/index.tsx:178`. Moved to a page: `src/components/report-sheet.tsx:70`.
- **Rule:** COMPONENTS "Sheet" (no `ScrollView` on iOS).
- **Suggest:** One rule: over N rows it is a page.
- **Severity:** low

#### Chips in a sheet sit bare in some and in a `Section` card in others
- **A:** Bare: `src/screens/account/region.tsx:16-17`, `src/screens/round/edit.tsx:98-102`, `src/screens/feed/filter-sheet.tsx:78-82`.
- **B:** Inside a `Section`: `manage/admin/place.tsx:105-115`, `manage/admin/venues/intern.tsx:59-61`, `manage/admin/flags/index.tsx:306-316`, `manage/admin/actions.tsx:59-62`.
- **Rule:** none written
- **Suggest:** Bare (the consumer variant, and its comment says why).
- **Severity:** low

#### Toast behind a sheet that stays open
- **A:** Saves toast while the sheet stays: `manage/team-sheets.tsx:99` (role), `manage/links.tsx:61,79,80`.
- **B:** `src/screens/share/index.tsx:231-232` uses the status note for that reason ("the sheet stays open and would cover one").
- **Rule:** AUDIT "Toasts hidden behind an open native sheet" (open device check).
- **Suggest:** Status note while a sheet stays open, toast only when it closes.
- **Severity:** medium

### Saving

#### Mixed instant-save and Save button on one surface
- **A:** Deal form: the "Aktiv" switch saves at once (`manage/content/deal.tsx:220-231,278`), every other field waits for the pinned button (`manage/content/deal.tsx:244-248`). Source form: "Aktiv" waits for Save (`manage/admin/sources.tsx:296`), the switch under it saves at once (`manage/admin/sources.tsx:298-314`). Link sheet: title needs Save (`manage/links.tsx:61,77`), switches save at once (`manage/links.tsx:79-80`). Event form embeds a block with its own save (`manage/content/rank.tsx:60`, mounted at `manage/content/event.tsx:301`).
- **B:** One model per surface: fact editor (`manage/facts/editor.tsx:93-94`), `manage/team-sheets.tsx:99` (all instant).
- **Rule:** none written
- **Suggest:** Instant controls live outside the form (their own section above or a row on the list).
- **Severity:** high

#### Save button: disabled until changed, always enabled, or only there when changed
- **A:** Off until dirty: `manage/facts/editor.tsx:94`, `manage/admin/place.tsx:231`, `manage/admin/venues/intern.tsx:55,80`, `src/screens/round/edit.tsx:92`.
- **B:** Always on: `src/components/form.tsx:770` (event, deal, series, claim), `src/screens/account/edit.tsx:34`. Rendered only when dirty: `manage/links.tsx:61`.
- **Rule:** COMPONENTS "Sheet": not ready is `disabled`, never a swap.
- **Suggest:** Off until dirty everywhere on edit.
- **Severity:** medium

#### Validation: on press with an error line, or button off until valid
- **A:** Press, then error: `manage/content/event.tsx:159-170`, `src/screens/account/edit.tsx:47`.
- **B:** Button off until valid: `manage/admin/replies.tsx:105`, `manage/admin/new-mail.tsx:51`, `manage/admin/sources.tsx:317`, `manage/admin/quick-event.tsx:162`, `src/components/report-sheet.tsx:91`, `src/screens/list/index.tsx:177`.
- **Rule:** none written (errors go above the action; both do that)
- **Suggest:** Off until the required fields are filled; errors only for what the button cannot know.
- **Severity:** medium

#### Where the Save button sits
- **A:** Pinned bottom bar: `src/components/form.tsx:755-774` (`manage/content/event.tsx:196`, `manage/content/deal.tsx:244`, `manage/content/series.tsx:189`, `manage/claim.tsx:43`).
- **B:** Inline after the last field (`Submit`, `manage/page.tsx:157`): `manage/admin/place.tsx:91,231`, `manage/admin/sources.tsx:317`, `manage/admin/replies.tsx:105`, `manage/admin/new-mail.tsx:51`, `manage/join.tsx:208`, `manage/admin/venues/create.tsx:78`, `manage/admin/quick-event.tsx:162`. Same in `manage/facts/editor.tsx:57-63` and `src/components/report-sheet.tsx:88-92`.
- **Rule:** `FormScreen` usage card ("a whole form page of the dashboard").
- **Suggest:** Pinned bar for every full form page; inline only inside panes that cannot pin.
- **Severity:** medium

#### Unsaved-changes guard only on some forms
- **A:** Guarded: `manage/content/event.tsx:148`, `manage/content/deal.tsx:137`, `manage/content/series.tsx:144`, `manage/facts/kit.tsx:94`, `manage/admin/place.tsx:216`, `manage/admin/replies.tsx:66`, `manage/admin/new-mail.tsx:29`.
- **B:** Not guarded: `manage/claim.tsx:43`, `manage/join.tsx:191-217`, `manage/admin/sources.tsx:264-317`, `manage/admin/place.tsx:74-97` (create), `manage/admin/venues/create.tsx:74-78`, `manage/admin/quick-event.tsx:120-167`, `manage/content/rank.tsx:42-60`, `src/components/report-sheet.tsx:76-92`.
- **Rule:** none written
- **Suggest:** `useLeaveGuard` in every form with typed text.
- **Severity:** medium

#### Some pages have a Cancel button, and it skips the guard
- **A:** "Abbrechen" / "Verwerfen" / "Schließen" on a page: `manage/admin/replies.tsx:107`, `manage/admin/new-mail.tsx:53-60`, `manage/join.tsx:215`, `manage/admin/quick-event.tsx:167`, `src/screens/list/index.tsx:387`, `manage/hours.tsx:194`. Two of them drop typed text without asking (`manage/admin/replies.tsx:68-71`, `manage/admin/new-mail.tsx:56-58`), while the back button asks.
- **B:** No cancel button, back + guard: `src/components/form.tsx:692` forms, `manage/facts/editor.tsx:48-66`.
- **Rule:** README 2026-11-26 no. 2 covers sheets only.
- **Suggest:** No cancel button on native pages; where one stays (desk panes), it goes through the guard.
- **Severity:** medium

#### What happens after a save differs per form
- **A:** Done page with "Fertig": new event, deal, series (`manage/content/shared.tsx:92-107`, `manage/content/event.tsx:176`, `manage/content/deal.tsx:214`, `manage/content/series.tsx:177`); claim (`manage/claim.tsx:30-35`, `manage/join.tsx:44-56`); report (`src/components/report-sheet.tsx:68`).
- **B:** Toast and back: edits (`manage/content/event.tsx:177-178`), join request (`manage/join.tsx:186-188`). Toast and replace to the new thing: `manage/admin/place.tsx:67-70`, `manage/admin/new-mail.tsx:38`. Toast and stay: an edited reply (`manage/admin/replies.tsx:74-75`). Result card in place: `manage/admin/venues/create.tsx:49-67`.
- **Rule:** README 2026-11-26 no. 5: no Done pages except at the end of a multi-step flow. These are one-step forms. AUDIT lists the edit case as a side effect.
- **Suggest:** Toast + back to the list (or on to the created thing) for all. Keep a closing page only for the claim (it explains a wait).
- **Severity:** high

#### Create and edit of the same object differ: series has no draft
- **A:** New event and deal: "Veröffentlichen" + "Als Entwurf speichern" (`manage/content/event.tsx:198-200`, `manage/content/deal.tsx:246-248`).
- **B:** New series: "Serie anlegen", no draft (`manage/content/series.tsx:191`).
- **Rule:** none written
- **Suggest:** Same pair on all three, or say why a series cannot be a draft.
- **Severity:** low

#### The busy label changes in the dashboard, not in sheets
- **A:** Label swaps to "Wird gespeichert …": `src/components/form.tsx:770`, `manage/page.tsx:163`, `manage/facts/editor.tsx:94`, `manage/admin/venues/intern.tsx:80`.
- **B:** Label stays, `busy` only: `src/screens/account/edit.tsx:34`, `src/screens/round/edit.tsx:89-91`, `manage/links.tsx:102`.
- **Rule:** COMPONENTS "Sheet": `busy` keeps its own look. AUDIT lists `manage.shell.saving` as unused, but it is used.
- **Suggest:** `busy` alone; drop the label swap.
- **Severity:** low

#### The deal's on/off switch behaves in three ways
- **A:** Toast with undo: `manage/home.tsx:366-390`.
- **B:** Toast without undo: `manage/admin/program/lists.tsx:94-111`. No toast, error into the form's line: `manage/content/deal.tsx:220-231`.
- **Rule:** COMPONENTS "Feedback" (toggle: the control's own change).
- **Suggest:** One hook for the switch, with the undo.
- **Severity:** medium

### Editors: where and with what

#### Editors appended in place instead of on their own surface
- **A:** In the page or card: list rename (`src/screens/list/index.tsx:378-390`), acts (`manage/content/lineup.tsx:59-99`), special opening day (`manage/hours.tsx:168-197`), weekday hours (`manage/hours.tsx:126-144`), move a conversation (`manage/admin/thread.tsx:52-77`).
- **B:** Own sheet or page: account name (`src/screens/account/edit.tsx:41-61`), fact cells (`manage/facts/kit.tsx:177-181`), venue texts (`manage/admin/venues/intern.tsx:108,179`), links (`manage/links.tsx:125-130`), attach a mail (`manage/admin/inbox/cards.tsx:565-590`).
- **Rule:** COMPONENTS "Dashboard tile": input never sits between information. Owner preference on record.
- **Suggest:** Rename and "move conversation" become sheets; acts and special days a sheet per entry.
- **Severity:** high

#### Picking a venue: sheet in one place, inline in another
- **A:** `manage/admin/inbox/cards.tsx:565-590`: sheet with `VenueFilter` and a filled button.
- **B:** `manage/admin/thread.tsx:57-74`: `VenueFilter` and a tonal button in the page, then `confirm()`.
- **Rule:** none written
- **Suggest:** The sheet.
- **Severity:** medium

#### Your name is asked in three ways
- **A:** Sheet with Save: `src/screens/account/edit.tsx:47-58`.
- **B:** Saves on return or blur, no button: `src/screens/share/index.tsx:257`. Field plus "Fertig" in a pinned bar: `src/screens/vote/name-bar.tsx:29-40`.
- **Rule:** COMPONENTS "Ask after the tap" documents the bar only.
- **Suggest:** Keep the bar for guests; give the share sheet's field a visible save state.
- **Severity:** low

#### Tier and hype: two pickers for the same value
- **A:** `MenuPill` plus a tonal save button: `manage/content/rank.tsx:46-52,60,70`.
- **B:** Chips in a sheet, a tap saves and closes: `manage/admin/place.tsx:173-200` with `manage/admin/place.tsx:101-119`.
- **Rule:** none written
- **Suggest:** The choice sheet.
- **Severity:** medium

#### One of a few options: Segmented, chips, check rows or a menu
- **A:** `Segmented`: `manage/team-sheets.tsx:45,99`, `manage/content/shared.tsx:230`, `manage/content/series.tsx:260`.
- **B:** `ChoiceChips single` for two or three options: `manage/admin/replies.tsx:90`, `manage/hours.tsx:130-138`, `manage/admin/venues/intern.tsx:60`. Check rows: `manage/admin/flags/edit.tsx:248-250`. Menu: `manage/content/rank.tsx:46`.
- **Rule:** `Segmented` card (2 or 3 views or modes) vs `ChoiceChips` card (a few short options): they overlap.
- **Suggest:** Up to three fixed options: `Segmented`. More, or wrapping labels: chips.
- **Severity:** low

#### A yes/no is chips in the hours editor, a switch elsewhere
- **A:** "Geöffnet / Geschlossen" as two chips: `manage/hours.tsx:130-138,173-182`.
- **B:** `SwitchRow`: `manage/content/event.tsx:249`, `manage/content/lineup.tsx:77`, `manage/content/shared.tsx:233`.
- **Rule:** `SwitchRow` card (on/off).
- **Suggest:** Keep chips only because "not set" is a third state; say so in a comment, or use a switch.
- **Severity:** low

#### Numbers: stepper, chips or a typed field
- **A:** `Stepper`: `manage/content/deal.tsx:418`, `src/screens/redeem/pick.tsx:93`, `src/screens/round/new.tsx:66-76`.
- **B:** Chips of sizes: `manage/content/deal.tsx:305`. Typed number pad: `manage/content/deal.tsx:430`, `manage/content/rank.tsx:56-57`, `manage/admin/place.tsx:228`. Ages are chips in `manage/content/shared.tsx:240-245` and typed in `manage/content/rank.tsx:56-57`.
- **Rule:** `Stepper` card (small whole number).
- **Suggest:** Small counts: stepper. Ages: the chips. Typed only for large ranges (cap, metres).
- **Severity:** medium

#### Three hand-built check rows
- **A:** `Touchable` with a trailing check in the brand colour: `src/screens/list/index.tsx:188-206`, `manage/admin/chat-sheet.tsx:73-92`.
- **B:** `ListRow` with a leading check in the label colour: `manage/admin/flags/edit.tsx:88-96`.
- **Rule:** AUDIT "Shared layer gaps" already lists the missing `ListRow` checkbox mode for the first two.
- **Suggest:** Build the checkbox mode once; trailing check.
- **Severity:** low

#### Search field in a sheet: label hidden or shown
- **A:** `hideLabel` with a magnifier: `src/screens/feed/place-sheet.tsx:85`.
- **B:** Visible label, no icon: `src/screens/home/index.tsx:128-137`.
- **Rule:** `Field` card: `hideLabel` only where the title above names the field. Both titles do.
- **Suggest:** The place sheet's variant for both.
- **Severity:** low

#### Bare `TextInput` outside the shared fields
- **A:** `manage/admin/panes.tsx:351`, `src/screens/site/venue-form.tsx:199 (removed 2026-12-09, replaced by the search-first flow in venue-start.tsx)`, `src/screens/site/waitlist.tsx:56`.
- **B:** `Field` / `SearchField` / `BrandInput` everywhere else (`manage/admin/search.tsx:17`, `src/screens/setup/index.tsx:88`).
- **Rule:** `Field` card ("A bare `TextInput` in a screen: extend this instead").
- **Suggest:** `SearchField` in the admin pane; `BrandInput` on the site posters.
- **Severity:** low

#### "New" is offered in four shapes
- **A:** The list's `add` (tonal button, FAB on Android): `manage/admin/replies.tsx:132`, `manage/admin/sources.tsx:162`, `manage/admin/organizers.tsx:79`, `manage/admin/drop.tsx:302`.
- **B:** Row with a plus icon and a plus accessory: `manage/links.tsx:127`, `manage/team.tsx:99`. Row with the accessory only: `manage/content/lineup.tsx:101`. Row with the icon only: `manage/content/events.tsx:256,263,273`. Tonal buttons: `manage/home.tsx:519-520`.
- **Rule:** PLATFORMS "Primary action"; AUDIT notes the admin lists.
- **Suggest:** List pages: `add`. Inside a section: one row style (icon, no accessory).
- **Severity:** low

### Confirmations and destructive actions

#### A confirm step built by hand instead of `confirm()`
- **A:** `src/screens/account/edit.tsx:96-117` (sign out, own route and sheet), `manage/team-sheets.tsx:75-92` (remove member, second step in the sheet).
- **B:** `confirm()`: `src/screens/crew/index.tsx:157`, `manage/team.tsx:63,116`, `manage/links.tsx:71`.
- **Rule:** `Sheet` card (@not a confirm); PLATFORMS "Confirm: always through `confirm()`".
- **Suggest:** `confirm()` for both.
- **Severity:** medium

#### Deleting an account: hold for yourself, a plain confirm for an admin
- **A:** `src/screens/account/edit.tsx:140-147`: `HoldToConfirm`.
- **B:** `manage/admin/users.tsx:114-129`: `confirm()`.
- **Rule:** `HoldToConfirm` card names "deleting the account".
- **Suggest:** Hold in both, or record why the admin's is lighter.
- **Severity:** low

#### Removing stored data with no ask and no undo
- **A:** `src/screens/age/index.tsx:120-130`, `src/screens/home/index.tsx:113-123`: toast only.
- **B:** Undo toast: `src/screens/plans/tray.tsx:40-43`, `src/screens/list/index.tsx:341-352`, `src/screens/crew/follow.tsx:207-213`. Ask: `src/screens/list/index.tsx:451`.
- **Rule:** `HoldToConfirm` card: with an undo, do it and toast with undo; otherwise `confirm()`.
- **Suggest:** Undo in both toasts (the old value is in hand).
- **Severity:** medium

#### Comparable removals: undo here, confirm there
- **A:** Undo: unfollow (`src/screens/crew/follow.tsx:207-213`), list entry (`src/screens/list/index.tsx:347`), tray (`src/screens/plans/tray.tsx:42`), pause deal (`manage/home.tsx:382-388`).
- **B:** Confirm: crew member (`src/screens/crew/index.tsx:157`), link (`manage/links.tsx:71`), invite (`manage/team.tsx:116`), skip a date (`manage/content/shared.tsx:75`) though unskip exists (`manage/content/shared.tsx:70`).
- **Rule:** as above
- **Suggest:** Undo wherever the server can put it back (link, skipped date, invite). Confirm where others are told (crew).
- **Severity:** medium

#### Rejecting, hiding and banning run from the reason sheet's red text button
- **A:** `manage/admin/actions.tsx:58`, `manage/admin/inbox/kit.tsx:170`: one red plain button, no filled or tonal primary.
- **B:** Every other sheet has a filled or tonal main action: `src/screens/confirm/index.tsx:26`, `manage/admin/venues/intern.tsx:55`.
- **Rule:** COMPONENTS "Sheet" Actions (one filled primary).
- **Suggest:** Tonal red, as the confirm sheet.
- **Severity:** low

#### The look of a destructive control
- **A:** Red plain with trash: `src/screens/list/index.tsx:445-449`, `src/screens/evening/index.tsx:222-227`, `src/screens/vote/index.tsx:217`, `manage/team.tsx:110-114`, `manage/admin/drop.tsx:241-245`, `manage/admin/replies.tsx:108`.
- **B:** Red plain without icon: `src/screens/crew/index.tsx:151-154`, `src/screens/age/index.tsx:120-124`, `manage/admin/venues/intern.tsx:159-162`, `manage/admin/inbox/cards.tsx:610-613`. Grey icon only: `src/screens/plans/cards.tsx:280`. Red icon only: `manage/content/lineup.tsx:87-91`, `manage/hours.tsx:156-159`. Row with a trash accessory: `manage/admin/flags/edit.tsx:224`. Grey plain text: `src/screens/vote/index.tsx:222`, `src/screens/redeem/live.tsx:317`.
- **Rule:** `Button` card: `plain` for a destructive action. Icon not ruled.
- **Suggest:** Red plain with its icon for delete; icon-only only inside a row.
- **Severity:** medium

#### The same plan action looks different on its two screens
- **A:** Vote page: red labelled "Plan löschen" (`src/screens/vote/index.tsx:217`), grey labelled "Aus meinen Plänen entfernen" (`src/screens/vote/index.tsx:222`).
- **B:** Pläne card: one grey trash icon for both (`src/screens/plans/cards.tsx:280`); the swipe behind it is red (`src/screens/plans/cards.tsx:244`).
- **Rule:** none written
- **Suggest:** Same tone on both; leaving is not destructive, deleting is.
- **Severity:** low

#### Where the destructive action sits in a form
- **A:** Own "Vorsicht" section at the end: `manage/content/shared.tsx:55-61` (`manage/content/event.tsx:321,328`, `manage/content/deal.tsx:457`, `manage/content/series.tsx:286`).
- **B:** Inside the members section: `manage/team.tsx:92-94`. Next to "Abbrechen": `manage/admin/replies.tsx:106-109`. Under Save, no section: `manage/admin/sources.tsx:320-324`. In a row of mixed actions: `manage/admin/users.tsx:108-129`, `manage/admin/drop.tsx:224-258`.
- **Rule:** none written (the `Danger` comment states the intent)
- **Suggest:** `Danger` for every form page.
- **Severity:** medium

#### Confirm titles: a question, the button's label again, or the whole warning
- **A:** Question, consequence in the body: "Abend löschen?" (`src/i18n/de.ts:140`, `src/screens/evening/index.tsx:229`), "Link entfernen?" (`src/i18n/links.ts:26`).
- **B:** Title equals the button label: `src/screens/list/index.tsx:451`, `manage/team.tsx:64-66,117-119`, `src/screens/round/page.tsx:124-126`, `src/screens/plans/actions.ts:47-49`. Two sentences as the display title, no body: `src/i18n/manage/content.ts:34,81,190` (`manage/content/event.tsx:324,328`, `manage/content/deal.tsx:457`, `manage/content/series.tsx:290`).
- **Rule:** `src/utils/confirm.ts:25` (`body` = the consequence in one line).
- **Suggest:** Short question as title, consequence as body.
- **Severity:** medium

#### `confirm()` gets a `cancel` label that nothing shows
- **A:** Passed: `src/screens/crew/index.tsx:161`, `src/screens/list/index.tsx:451`, `src/screens/round/page.tsx:127`, `src/components/form.tsx:671`, `src/screens/account/edit.tsx:144`.
- **B:** Not passed: `manage/content/event.tsx:328`, `src/screens/evening/index.tsx:229`. The field is unused (`src/utils/confirm.ts:9`).
- **Rule:** README 2026-11-26 no. 2
- **Suggest:** Remove the parameter and its strings.
- **Severity:** low

#### Asking before a harmless or positive action is uneven
- **A:** Asks: fix a plan (`src/screens/plans/actions.ts:31`), "Stimmt noch" (`manage/admin/place.tsx:146-153`), auto on (`manage/admin/sources.tsx:303-311`), reactivate (`manage/admin/venues/intern.tsx:148`), uncancel (`manage/content/event.tsx:309`).
- **B:** Does not ask: "Stimmt so" (`manage/facts/kit.tsx:129-136`), unskip (`manage/content/shared.tsx:70`), approve without gaps (`manage/admin/inbox/kit.tsx:112-115`), deal on (`manage/home.tsx:366`).
- **Rule:** COMPONENTS "Confirm": `destructive: false` for approve / publish, no rule on when.
- **Suggest:** Ask only when others are notified or it cannot be undone.
- **Severity:** low

#### From a sheet into a confirm: three hand-offs
- **A:** Close the sheet, then `confirm()`: `manage/links.tsx:70-71`, `manage/admin/flags/index.tsx:458-459`.
- **B:** Swap the body in the same sheet: `manage/team-sheets.tsx:75,98`, `manage/admin/program/lists.tsx:74-81`.
- **Rule:** none written
- **Suggest:** Close, then `confirm()`.
- **Severity:** low

#### Thank-you after sending: a full page or a sheet
- **A:** Page-filling message with "Zurück": `src/components/report-sheet.tsx:68`.
- **B:** `moment` sheet: `src/app/hours-thanks.tsx:17-23`.
- **Rule:** README 2026-11-26 no. 5; COMPONENTS feedback map (sent: toast).
- **Suggest:** Go back and toast for the report.
- **Severity:** medium

### Menus, long-press and swipe

#### Long-press menu on feed cards, not on the plan card
- **A:** Both platforms: `src/screens/feed/event-card.tsx:185,223-224,250,286-287`, `src/components/rail-card.tsx:67,97-98`.
- **B:** `src/screens/plans/cards.tsx:201-205`: iOS `Link.Menu` only, no `useCardMenu`, so Android has none. Its two items repeat the buttons right under the card (`src/screens/plans/cards.tsx:207-208`). The vote card has none (`src/screens/plans/cards.tsx:244`).
- **Rule:** PLATFORMS "Peek + quick actions" (every feed card; Android gets the same actions).
- **Suggest:** `linkMenu` + `useCardMenu` on the plan card too.
- **Severity:** low

#### Menu items: order and wording
- **A:** Event page: share appears only while a deal takes the bar (`src/screens/event/index.tsx:187-191`). Place page: share always first (`src/screens/place/index.tsx:161-164`).
- **B:** Card menu: why, plan, share, maps (`src/screens/feed/event-card.tsx:108-112`). The same sheet is "Warum sehe ich das?" on the card (`less.title`, `src/screens/feed/event-card.tsx:108`) and `less.mine` on the pages (`src/screens/event/index.tsx:190`).
- **Rule:** none written
- **Suggest:** One order: share, map, less, report.
- **Severity:** low

#### Report is reachable only where a ··· exists
- **A:** `src/screens/event/index.tsx:191`, `src/screens/place/index.tsx:164`, `src/screens/round/page.tsx:117-120`.
- **B:** Shared list, shared evening and vote pages have no ··· and no report (their actions are buttons: `src/screens/list/index.tsx:444-453`, `src/screens/evening/index.tsx:222-236`, `src/screens/vote/index.tsx:215-223`).
- **Rule:** none written
- **Suggest:** A ··· with report and delete on those three; it also clears the loose buttons at the page end.
- **Severity:** medium

#### Remove swipe: cross or trash
- **A:** `icon="close"`: `src/screens/plans/tray.tsx:75`.
- **B:** `icon="trash"`: `src/screens/list/index.tsx:354`, `src/screens/plans/cards.tsx:244`.
- **Rule:** none written
- **Suggest:** Trash deletes a thing, cross or minus takes it out of a set; then the list entry should match the tray.
- **Severity:** low

#### Second action on a row: long-press in one list only
- **A:** `manage/admin/talk.tsx:115` (long-press plus swipe both ways, `:119,123`).
- **B:** Inbox rows: swipe only (`manage/admin/inbox/row.tsx:124`). Other dashboard lists: neither.
- **Rule:** `ListRow` card (a rarer second action goes in `longPress`).
- **Suggest:** Every swipe gets the matching `longPress`.
- **Severity:** low

### Feedback wording

## States, feedback, haptics and motion

Read-only audit of `src/screens/*`, `src/app/*`, `src/screens/manage/**` against `docs/design/README.md` (rules 7, 9, 12; owner decisions Feedback, Motion, Haptics), `COMPONENTS.md`, `MOTION.md`. Every reference below was opened and read. Items that `docs/design/AUDIT.md` already lists are marked "known" and kept short.

### Inventory

| Screen | Loading | Empty | Error / offline | Not found | Refresh / re-tap |
|---|---|---|---|---|---|
| Entdecken (`feed/index.tsx`) | `FeedSkeleton` overlay, `useFadeThrough` | `Message` + illustration, action only for "tonight"/filtered | `useOffline` + `OfflineMessage`, route `ErrorBoundary` | n/a | pull-to-refresh, re-tap to top |
| Karte (`map/index.tsx`) | none (pins kept) | glass hint pill | `useOffline` hint pill, route boundary | n/a | none |
| Pläne (`plans/index.tsx`) | `PlansSkeleton` (raw `View`s) | starter `StoryCard` | `useOffline`, route boundary | n/a | none |
| Suche (`search/index.tsx`) | row skeleton in `Appear` | idle: bare grey text; none: `Message` + illustration | no offline state, route boundary | n/a | none |
| Konto (`account/index.tsx`) | 2 blocks, literal heights, `Swap` | n/a | none, no route boundary | n/a | none |
| Event / Place (`event`, `place`) | `DetailSkeleton` in `Swap` | per block | none while loading, no route boundary (known) | `DetailMissing` | none |
| Round (`round/page.tsx`) | `DetailSkeleton` in `Swap` | n/a | toast via `useEffect` | `ScreenMessage` (own) | none |
| Vote (`vote/index.tsx`) | `DetailMissing loading` (has offline) | n/a | `StatusLine` above options | `DetailMissing` | none |
| List (`list/index.tsx`) | title + card skeleton in `Swap` | `Message` + action | none | `DetailMissing` | none |
| Evening (`evening/index.tsx`) | card skeleton in `Swap` | n/a | `SaveShareRow` error | `DetailMissing` | none |
| Drop (`drop/index.tsx`) | title + cards, `skeletonOut` | `ScreenMessage` / `DropSoon` | route boundary | n/a | none |
| Crew, Folge ich, Gemerkt | generic blocks (`touchTarget * n`) | `Message` + illustration + action | none | n/a | none |
| Redeem live (`redeem/live.tsx`) | own skeleton, literal heights | n/a | route boundary, inline | `Message` (own) | none |
| Team invite / crew join | `PageSkeleton` / blocks | n/a | `StatusLine` | `ScreenMessage`, no action | none |
| Dashboard pages | `PageSkeleton` / `ListSkeleton` (consistent) | `Message`, action on about half | one `ManageError` boundary, no offline state | `NotFound` (most), bare `Message` (facts, flags) | none |

### Loading

#### Offline-after-8-s state exists on four screens only
- **A:** Feed, map, Pläne and the vote page swap the skeleton for `OfflineMessage` with a retry: `src/screens/feed/index.tsx:304`, `src/screens/map/index.tsx:106`, `src/screens/plans/index.tsx:164`, `src/components/screen-state.tsx:177` (through `DetailMissing loading`, `src/screens/vote/index.tsx:68`).
- **B:** Every other data screen shows its skeleton forever without a connection: event `src/screens/event/index.tsx:76-77` and place `src/screens/place/index.tsx:98` (they render `DetailSkeleton`, `src/components/detail.tsx:325`, which has no `useOffline`), round `src/screens/round/page.tsx:54`, list `src/screens/list/index.tsx:304`, evening `src/screens/evening/index.tsx:176`, crew `src/screens/crew/index.tsx:112`, following `src/screens/crew/follow.tsx:179`, saved `src/screens/list/index.tsx:238`, search `src/screens/search/index.tsx:201`, account `src/screens/account/index.tsx:190`, drop `src/screens/drop/index.tsx:158`, redeem `src/screens/redeem/live.tsx:380`, and all dashboard screens (e.g. `src/screens/manage/team.tsx:46`).
- **Rule:** Golden rule 12 (error with retry); COMPONENTS "After 8 s of loading while offline a screen shows `OfflineMessage`". The `OfflineMessage` card claims "A page for one entry (`DetailMissing` has it built in)", which is not true for event, place and round.
- **Suggest:** Put `useOffline` into `DetailSkeleton` and into one shared list/page loading wrapper, so every skeleton gets it.
- **Severity:** high

#### Four different ways to go from skeleton to content
- **A:** `exiting={skeletonOut}` on the skeleton: `src/screens/crew/index.tsx:113`, `src/screens/crew/follow.tsx:157,181`, `src/screens/drop/index.tsx:159`, `src/screens/plans/index.tsx:75,80`, `src/screens/round/index.tsx:110`, `src/screens/manage/page.tsx:59,73`.
- **B:** `Swap` keyed by state: `src/screens/account/index.tsx:189`, `src/screens/list/index.tsx:233,276`, `src/screens/evening/index.tsx:175`, `src/screens/event/index.tsx:75`, `src/screens/round/page.tsx:53`, `src/screens/home/index.tsx:142`, `src/app/auth/link.tsx:49`.
- **C:** `Appear key={state}`: `src/screens/search/index.tsx:195`. `useFadeThrough` overlay: `src/screens/feed/index.tsx:286,626`.
- **D:** Nothing, the skeleton is simply replaced: `src/screens/round/edit.tsx:63`, `src/screens/manage/messages.tsx:126-133`, `src/screens/manage/admin/thread.tsx:164-167`, `src/screens/redeem/live.tsx:381` (own `Step`).
- **Rule:** MOTION §3 "Loading → content: the skeleton fades out on `spring.effects` (`skeletonOut`)".
- **Suggest:** `skeletonOut` for a skeleton with content arriving under it, `Swap` only where the whole screen changes state. Fix group D.
- **Severity:** medium

#### Skeleton shape: layout-shaped on some screens, a generic block on others
- **A:** Shaped like the content: feed and cards `src/screens/feed/event-card.tsx:557-603`, Pläne `src/screens/plans/index.tsx:73-96`, list `src/screens/list/index.tsx:306-318`, way home `src/screens/home/index.tsx:259-264`, chat `src/screens/manage/messages.tsx:128-132`, dashboard lists `src/screens/manage/page.tsx:71-85`.
- **B:** One or two anonymous blocks: account `src/screens/account/index.tsx:192-193`, crew `src/screens/crew/index.tsx:114-115`, following `src/screens/crew/follow.tsx:182`, saved `src/screens/list/index.tsx:239`, crew join `src/screens/crew/link.tsx:88-89`, magic link `src/app/auth/link.tsx:62`.
- **Rule:** Golden rule 12 "skeleton matching the layout"; MOTION "No layout shift".
- **Suggest:** Rows of a `Section` get a shared row skeleton (the dashboard's `ListSkeleton` is the model; the consumer app has none).
- **Severity:** medium

#### Skeleton built from raw views on Pläne, from `Skeleton` everywhere else
- **A:** `View` with `backgroundColor: colors.fill`: `src/screens/plans/index.tsx:76-77,84,93`.
- **B:** `Skeleton` component: every other screen, e.g. `src/screens/drop/index.tsx:162-163`.
- **Rule:** COMPONENTS `Skeleton` card ("The loading state of a data screen").
- **Suggest:** `Skeleton` (extend it with an aspect-ratio or card variant).
- **Severity:** low

#### Skeleton sizes come from five sources
- **A:** Type line heights: `src/screens/plans/index.tsx:82-92`, `src/screens/home/index.tsx:261-264`, `src/screens/list/index.tsx:309-310`.
- **B:** Spacing tokens `src/screens/drop/index.tsx:162-163`, `src/screens/search/index.tsx:59-60,204`; touch-target multiples `src/screens/crew/index.tsx:114-115`; `manageLayout.skeleton.*` `src/screens/manage/page.tsx:60,79-80`; bare numbers `src/screens/account/index.tsx:192-193` (220, 160), `src/screens/redeem/live.tsx:384-389` (16, 28), `src/components/screen-state.tsx:185-187` (16, 36, 96).
- **Rule:** Golden rule 4. Partly known (AUDIT "Tokens still missing: skeleton line and block heights").
- **Suggest:** Line heights of the text the block stands for (variant A).
- **Severity:** low

#### State known late is shown as "off" first (flash of the wrong state)
- **A:** Follow button reads "Folgen" until the query answers: `useQuery(api.follows.state) ?? false`, `src/screens/crew/follow.tsx:32`. The bookmark shows "not saved" while loading and ignores taps: `src/screens/list/index.tsx:105,111`. The plan tray's header counts all items while rows that still load are left out: `src/screens/plans/tray.tsx:47,50`.
- **B:** Other late blocks keep their room or fade in: round section `src/screens/round/index.tsx:107-116`, way home `src/screens/home/index.tsx:257-265`, `CrewNotifyButton` in `Appear` `src/screens/crew/index.tsx:205`.
- **Rule:** Golden rule 12 "Never flash empty during the first load"; MOTION "what loads late has its room kept".
- **Suggest:** Variant B: a disabled or skeleton state until known.
- **Severity:** medium

#### A reload fades through on two lists, snaps or keeps old rows on the rest
- **A:** `useFadeThrough`: feed `src/screens/feed/index.tsx:286`, admin talk `src/screens/manage/admin/talk.tsx:227`.
- **B:** `useKept` only (old rows stay, then swap without a fade): search `src/screens/search/index.tsx:105`, admin lists `src/screens/manage/admin/program/lists.tsx:166-180`, venues `src/screens/manage/admin/organizers.tsx:65`, users `src/screens/manage/admin/users.tsx:159`, log `src/screens/manage/admin/log.tsx:116`, venue events filter `src/screens/manage/content/events.tsx:89`.
- **Rule:** COMPONENTS motion vocabulary "Reload: a whole list is asked again (another day, filter, segment) → `useFadeThrough`".
- **Suggest:** Decide per kind: filter and segment changes fade through; typed search keeps rows (document that exception).
- **Severity:** low

#### A late cell is left out instead of keeping its room
- **A:** `return null` while loading: `src/screens/manage/admin/users.tsx:36`, `src/screens/manage/admin/flags/index.tsx:427`, `src/screens/manage/admin/inbox/cards.tsx:363`, `src/screens/manage/admin/thread.tsx:209` (unless `wait`).
- **B:** Dashboard elsewhere: `PageSkeleton` / `ListSkeleton` / `CellsSkeleton` (`src/screens/manage/facts/kit.tsx:204`).
- **Rule:** COMPONENTS "Loading: never `null`".
- **Suggest:** Variant B, or wrap the late cell in `Appear` so it fades in.
- **Severity:** low

### Empty states

#### Search idle is bare grey text; every other idle or empty state is a `Message`
- **A:** `ThemedText tone="secondaryLabel"`: `src/screens/search/index.tsx:196-200`. Also `src/screens/plans/index.tsx:586-588` (sign-in hint) and the "gone" stop of an evening as grey text in a `Card`, `src/screens/evening/index.tsx:210-212`.
- **B:** `Message` with icon: admin search idle `src/screens/manage/admin/search/results.tsx:54`, place sheet `src/screens/feed/place-sheet.tsx:89`, crew `src/screens/crew/index.tsx:119`.
- **Rule:** COMPONENTS "Empty / not found / error … Never bare grey text".
- **Suggest:** `Message` (a compact variant is a known gap in AUDIT).
- **Severity:** low

#### Empty states with a next step vs without
- **A:** With an action: search `src/screens/search/index.tsx:210-218`, crew `src/screens/crew/index.tsx:134-139`, lists `src/screens/list/index.tsx:242-247,399-404`, surprise `src/screens/surprise/index.tsx:327-336`, dashboard activity `src/screens/manage/activity.tsx:154`, replies `src/screens/manage/admin/replies.tsx:137`.
- **B:** No action: feed for weekend and other days `src/screens/feed/index.tsx:532-541`, map for the same `src/screens/map/index.tsx:110`, way-home search `src/screens/home/index.tsx:149`, place sheet `src/screens/feed/place-sheet.tsx:89`, dashboard redemptions `src/screens/manage/redemptions.tsx:187,220`, drop editor `src/screens/manage/admin/drop.tsx:98,173`, venue program `src/screens/manage/admin/venues/program.tsx:63,82`, users `src/screens/manage/admin/users.tsx:187`, lane `src/screens/manage/admin/index.tsx:235`.
- **Rule:** Golden rule 12 "empty (with a next step)".
- **Suggest:** Variant A. Where there is truly nothing to do (a lane that is done), say so in the rule.
- **Severity:** medium

#### Friendly illustration on consumer empties, plain icon on the way-home and dashboard ones
- **A:** Illustration names: `src/screens/feed/index.tsx:529`, `src/screens/search/index.tsx:211`, `src/screens/crew/index.tsx:120`, `src/screens/crew/follow.tsx:198`, `src/screens/list/index.tsx:243`, `src/screens/surprise/index.tsx:328`, and one dashboard screen `src/screens/manage/venue/terms.tsx:40`.
- **B:** Glyph icons: `src/screens/home/index.tsx:149` (`empty`), `src/screens/drop/index.tsx:111,143` (`clock`), all other dashboard empties, e.g. `src/screens/manage/index.tsx:43`.
- **Rule:** COMPONENTS "Icon (or the hand / an illustration on friendly empties)". No rule on which side the dashboard is on.
- **Suggest:** Consumer friendly empties: illustration. Dashboard: icon. Fix the three outliers.
- **Severity:** low

#### A failed way-home search shows "no results"
- **A:** `search(...).catch(() => [])`, then the empty `Message`: `src/screens/home/index.tsx:69-71,148-149`.
- **B:** In the same sheet a failed location lookup gets an error line: `src/screens/home/index.tsx:95-97,138`.
- **Rule:** Golden rule 12 (error and empty are different states).
- **Suggest:** Error line with retry for the failed search.
- **Severity:** medium

### Error and not-found states

#### Not-found for one entry is solved six ways
- **A:** `DetailMissing` (icon, line, "Zurück zum Feed" → `/`): event `src/screens/event/index.tsx:79`, place `src/screens/place/index.tsx:100`, list `src/screens/list/index.tsx:323`, evening `src/screens/evening/index.tsx:109`, vote `src/screens/vote/index.tsx:68`.
- **B:** Own `ScreenMessage` with body and a back action: round `src/screens/round/page.tsx:69-81`. `ScreenMessage` with no action at all: crew link `src/screens/crew/link.tsx:73`, team invite `src/screens/invite/index.tsx:48,53`. `Message` in a custom frame: redeem `src/screens/redeem/live.tsx:398-403`.
- **C:** Dashboard: `NotFound` with a back action `src/screens/manage/page.tsx:89-91` (e.g. `src/screens/manage/admin/place.tsx:260`), but a bare `Message` without action in the fact editor `src/screens/manage/facts/editor.tsx:118-123`, `src/screens/manage/facts/kit.tsx:205` and the flag editor `src/screens/manage/admin/flags/edit.tsx:53-58`.
- **Rule:** COMPONENTS `DetailMissing` card ("an event, a place, a list, an evening, a plan to vote on"); golden rule 12 (next step).
- **Suggest:** `DetailMissing` for round, crew link, invite and redeem; `NotFound` for the two dashboard editors.
- **Severity:** medium

#### "Gone" inside a sheet: three sheets give a way on, one gives nothing
- **A:** Title, body and a button: follow `src/screens/crew/follow.tsx:140-147`, save `src/screens/list/index.tsx:164-171`, redeem `src/screens/redeem/pick.tsx:39-48`, new round `src/screens/round/new.tsx:48`.
- **B:** Title only, no body, no action: `src/screens/round/edit.tsx:68`.
- **Rule:** none written.
- **Suggest:** Variant A.
- **Severity:** low

#### Route error boundaries: some routes have one, comparable ones do not
- **A:** `RouteError`: feed, map, plans, search, drop, surprise, redeem (`src/app/(tabs)/(feed)/index.tsx:25`, `src/app/(tabs)/(map)/map.tsx:18`, `src/app/(tabs)/(plans)/plans.tsx:18`, `src/app/(tabs)/(search)/search.tsx:18`, `src/app/drop.tsx:16`, `src/app/surprise.tsx:16`, `src/app/redeem/[id]/index.tsx:16`); dashboard `src/screens/manage/layout.tsx:75`.
- **B:** None: the account tab `src/app/(tabs)/(account)/account.tsx`, and the token pages `src/app/v/[token].tsx`, `src/app/l/[token].tsx`, `src/app/a/[token].tsx`, `src/app/r/[id].tsx`, `src/app/c/[token].tsx`, `src/app/invite/[token].tsx`, `src/app/crew.tsx`, `src/app/following.tsx`, `src/app/saved.tsx`. (`e/[id]`, `p/[id]`: known in AUDIT.)
- **Rule:** COMPONENTS "Route error boundaries render `RouteError`".
- **Suggest:** Every route with a query that can throw exports the boundary.
- **Severity:** medium

#### Consumer and dashboard error screens differ in title, body and retry label
- **A:** Consumer: "Verbindung weg" + fixed friendly body + "Noch mal versuchen" (`src/components/page.tsx:130`, `src/i18n/de.ts:51,53`).
- **B:** Dashboard: "Das hat nicht geklappt" + the raw backend reason (`errorText(error)`) + "Nochmal versuchen" (`src/screens/manage/layout.tsx:80`, `src/i18n/manage/shell.ts:235-236`). Both use the `offline` icon, also for a forbidden or bad id.
- **Rule:** none written.
- **Suggest:** One spelling of the retry label; the offline icon only for a missing connection.
- **Severity:** low

#### Failed mutations that are swallowed with no feedback
- **A:** Silent: follow toggle `src/screens/crew/follow.tsx:39`, unfollow and its undo `src/screens/crew/follow.tsx:211-212`, crew visibility switch `src/screens/crew/index.tsx:72`, Drop switch in settings `src/screens/account/mine.tsx:60`, `CrewNotifyButton` for every error but "rate limited" `src/screens/crew/index.tsx:198-201`, "mark all read" `src/screens/manage/activity.tsx:137`, leaving a team `src/screens/manage/team.tsx:70`, "weniger davon" undo `src/screens/feed/why-sheet.tsx:87`.
- **B:** Comparable actions say so: save toggle `src/screens/list/index.tsx:116-119` (error haptic + toast), "Ich bin unterwegs" switch `src/screens/crew/tonight.tsx:59-62,113`, deal switch `src/screens/manage/home.tsx:369-373`, list-entry undo `src/screens/list/index.tsx:347`.
- **Rule:** COMPONENTS Feedback "Error: `StatusLine` above the action + `haptic.error`. Row actions in a list with no form: a toast."
- **Suggest:** Variant B everywhere a person tapped something (background calls such as `markRead` may stay silent).
- **Severity:** high

#### Error-as-toast is wired four different ways
- **A:** `useRun` plus a `useEffect` that copies `error` into a toast: `src/screens/crew/index.tsx:103-105`, `src/screens/plans/mates.tsx:30-32`, `src/screens/plans/visit-card.tsx:153-155`, `src/screens/round/index.tsx:103-105`, `src/screens/round/page.tsx:95-97`.
- **B:** Hand-written `fail` (haptic + toast): `src/screens/crew/tonight.tsx:59-62`, `src/screens/plans/actions.ts:24-27`, `src/screens/manage/home.tsx:369-373`. `useRowAction`: 24 dashboard files, `src/screens/manage/admin/actions.tsx:20`. Inline in the screen: `src/screens/manage/admin/flags/index.tsx:81-85`.
- **Rule:** Known in AUDIT ("`useRun`: error-as-toast mode" missing). Listed for the count: nine call sites outside the dashboard.
- **Suggest:** Move `useRowAction` to `src/hooks` and use it for A and B.
- **Severity:** medium

#### An error line placed by hand in a sheet instead of the sheet's `status`
- **A:** `StatusLine` inside the sheet body, between the field and the results: `src/screens/home/index.tsx:138`.
- **B:** `status={{ text: error, error: true }}`: `src/screens/account/edit.tsx:34`, `src/screens/list/index.tsx:176`, `src/screens/redeem/pick.tsx:85`, `src/screens/round/edit.tsx:87`, `src/screens/crew/link.tsx:41`.
- **Rule:** `Sheet` card: "Errors go in `status`, not in a `StatusLine` of your own."
- **Suggest:** Variant B.
- **Severity:** low

#### "Leaving" a deleted entry: skeleton on two pages, old content on a third
- **A:** Skeleton while the screen closes: list `src/screens/list/index.tsx:303-304`, evening `src/screens/evening/index.tsx:107-108,155`. The dashboard does the same (`src/screens/manage/content/deal.tsx:72`).
- **B:** The old content stays: round `src/screens/round/page.tsx:44-48`.
- **Rule:** none written.
- **Suggest:** Variant B (nothing changes under the finger before the pop).
- **Severity:** low

### Success feedback

#### Saving in a sheet: some confirm with a toast, some only close
- **A:** Close with haptic, no toast: profile name and interests `src/screens/account/edit.tsx:24`, age `src/screens/age/index.tsx:112-116`, home stop `src/screens/home/index.tsx:79-83`, new list `src/screens/list/index.tsx:161`.
- **B:** Close with a toast: round edits `src/screens/round/edit.tsx:74,94` ("Gespeichert."), dashboard fact editor `src/screens/manage/facts/kit.tsx:106`, "weniger davon" `src/screens/feed/why-sheet.tsx:85-87`.
- **Rule:** MOTION "Commit: haptic, then the sheet closes **or** a toast shows". Both are allowed, so the rule does not decide.
- **Suggest:** Decide once: a sheet whose result is visible on the page under it closes silently (A); a toast only when nothing visible changed.
- **Severity:** medium

#### Done page after a one-step form
- **A:** Closing page: new event, deal or series in the venue dashboard `src/screens/manage/content/shared.tsx:92-107` (from `src/screens/manage/content/deal.tsx:214`, `event.tsx:176`, `series.tsx:177`); report form `src/components/report-sheet.tsx:68`.
- **B:** Toast and back, or straight to the new item: edits `src/screens/manage/content/deal.tsx:215-216`, admin quick event `src/screens/manage/admin/quick-event.tsx:183`, admin house `src/screens/manage/admin/more.tsx:120`, list rename `src/screens/list/index.tsx:327`.
- **Rule:** Owner decision "Feedback": "No Done pages, except at the end of a multi-step flow." (The report page is documented in COMPONENTS; the create flow's page is not.)
- **Suggest:** Toast and back for the create forms too, or name them as exceptions in the rule.
- **Severity:** medium

#### "Copied" as a toast everywhere, as a sheet note in one sheet, and a toast under another sheet
- **A:** Sheet status note, with the reason "the sheet stays open and would cover one": `src/screens/share/index.tsx:202,231-232`.
- **B:** A toast while a sheet is open: crew link sheet `src/screens/crew/link.tsx:42` and team invite sheet `src/screens/manage/team-sheets.tsx:53` (both through `useShareLink`, `src/hooks/use-share-link.ts:13`).
- **Rule:** COMPONENTS "copied → toast"; AUDIT device check "Toasts hidden behind an open native sheet".
- **Suggest:** Inside a sheet, the note (A). Needs the device check.
- **Severity:** medium

#### Removals: confirm, undo, or neither, without a pattern
- **A:** Undo toast, no question: plan tray item `src/screens/plans/tray.tsx:39-43`, list entry `src/screens/list/index.tsx:344-347`, unfollow an organizer `src/screens/crew/follow.tsx:207-212`, "weniger davon" `src/screens/feed/why-sheet.tsx:87`, forget an evening `src/screens/evening/index.tsx:139-144`, deal switch `src/screens/manage/home.tsx:388`.
- **B:** Confirm sheet, no undo: crew member `src/screens/crew/index.tsx:157-163`, list `src/screens/list/index.tsx:451`, evening `src/screens/evening/index.tsx:229-234`, plan delete or leave `src/screens/plans/actions.ts:45-59`, cancel a round `src/screens/round/page.tsx:122-133`.
- **C:** Neither: leave a round or withdraw a request `src/screens/round/page.tsx:291-296`, decline a join request `src/screens/round/page.tsx:210`, remove the age `src/screens/age/index.tsx:124-129`, remove home `src/screens/home/index.tsx:117-122`.
- **Rule:** `HoldToConfirm` card: "Anything with an undo: do it, then a toast with undo." No rule says which removals can be undone.
- **Suggest:** Undo for everything that can be put back (crew member, leaving a round, age, home); confirm only for what is gone for others too (delete a plan or list, cancel a round).
- **Severity:** medium

#### Leaving a plan asks, leaving a round does not
- **A:** `confirm` first: `src/screens/plans/actions.ts:45-49` (also from `src/screens/vote/index.tsx:222`).
- **B:** Runs at once: `src/screens/round/page.tsx:291-296`.
- **Rule:** none written.
- **Suggest:** Same as above; both the same way.
- **Severity:** low

#### Accepting an invite: toast on one page, none on the other
- **A:** Crew link: toast "joined" then navigate, `src/screens/crew/link.tsx:92-97`.
- **B:** Team invite: navigate only, `src/screens/invite/index.tsx:39-44`.
- **Rule:** Feedback map "A flow ends: its own closing screen or moment; no toast" vs "saved … toast".
- **Suggest:** Navigation only (the destination shows the result).
- **Severity:** low

#### A declined join request gets no feedback, an accepted one a toast
- **A:** `run(() => answer({ accept: false }))`, no `done`: `src/screens/round/page.tsx:210`.
- **B:** `done: accepted`: `src/screens/round/page.tsx:216`.
- **Rule:** Feedback map "removed → toast + success haptic".
- **Suggest:** Either both rely on the row leaving, or both toast.
- **Severity:** low

### Busy state and double-tap protection

#### While a mutation runs: `busy`, plain `disabled`, or nothing
- **A:** `busy={busy}` on the button: `src/screens/invite/index.tsx:85`, `src/screens/account/edit.tsx:34`, `src/screens/round/page.tsx:146`, `src/screens/evening/index.tsx:227`.
- **B:** `disabled={busy}` (the button looks "not ready", no busy state for screen readers): `src/screens/round/index.tsx:79`, `src/screens/round/page.tsx:210,215,284,289,294`, `src/screens/manage/admin/drop.tsx:210,219,228,246`, `src/screens/redeem/live.tsx:317`.
- **C:** No state at all, and no guard against a second tap: share-as-image `src/screens/share/index.tsx:210-222,243`, "notify me" `src/screens/share/index.tsx:82-93`, age save `src/screens/age/index.tsx:109-117`, fix or delete a plan `src/screens/vote/index.tsx:194,217`, "mark all read" `src/screens/manage/activity.tsx:131-146`, release a claim `src/screens/redeem/live.tsx:260-268`, copy buttons `src/screens/manage/place.tsx:154-157`.
- **Rule:** `Button` card: "Not ready is `disabled` … `busy` comes from `useRun`".
- **Suggest:** `busy` on the button that was pressed, `disabled` on its neighbours; every mutation through a runner.
- **Severity:** medium

#### Busy label: dashboard forms change the words, the consumer app does not
- **A:** Label swaps to "Wird gespeichert …" or a `busyLabel`: `src/components/form.tsx:770`, `src/screens/manage/page.tsx:163`, `src/screens/manage/admin/venues/intern.tsx:80`, `src/screens/manage/admin/new-mail.tsx:51`, `src/screens/manage/join.tsx:210`.
- **B:** Label stays, `busy` only: consumer buttons, e.g. `src/screens/list/index.tsx:386`, `src/screens/drop/index.tsx:122`. One consumer exception swaps: "Meinen Standort" → locating, `src/screens/home/index.tsx:145`.
- **Rule:** none written. AUDIT lists `manage.shell.saving` as "unused and removable", but `form.tsx:770` uses it.
- **Suggest:** Label stays (no layout shift from a longer word); fix the AUDIT line either way.
- **Severity:** low

#### Five mutation runners
- **A:** `useRun` (`src/hooks/use-run.ts:15`), 38 files.
- **B:** `useRowAction` `src/screens/manage/admin/actions.tsx:20`, `useRoundAction` `src/screens/round/action.ts:15`, `useListRun` (`src/screens/list/index.tsx:301`), own `busy`/`error` state in `src/screens/redeem/pick.tsx:32-70`, `src/screens/redeem/live.tsx:219-259`, `src/screens/crew/index.tsx:189-202`, `src/screens/home/index.tsx:185-213`, `src/screens/share/index.tsx:197-209`, `src/screens/setup/index.tsx:347-356`.
- **Rule:** Known in AUDIT (`useRun` gaps). New here: crew notify, companion, share sheet and setup are not on that list.
- **Suggest:** Close the `useRun` gaps (error mapper, redirect before the haptic, toast mode), then delete the copies.
- **Severity:** medium

### Haptics

#### A switch: no caller haptic, a non-iOS haptic, or always a haptic
- **A:** None ("the native switch owns its haptic"): `src/screens/crew/tonight.tsx:112-113`, `src/screens/crew/index.tsx:67-73`, `src/screens/account/mine.tsx:108,118-128`, `src/screens/crew/follow.tsx:165-168`, `src/screens/account/edit.tsx:79`.
- **B:** `if (EXPO_OS !== 'ios') haptic.toggle(on)`: `src/screens/manage/home.tsx:368`, `src/screens/manage/content/deal.tsx:223`.
- **C:** Always, and a different one per direction (`select` off, `success` on): `src/screens/home/index.tsx:199-201`.
- **Rule:** `SwitchRow` card: "The native switch brings the system's haptic: callers add none." B's comment implies the Android switch has none, so group A is silent on Android.
- **Suggest:** Put the Android-only `haptic.toggle` inside `SwitchRow` and remove B and C.
- **Severity:** medium

#### "Removed" fires `select` in some places and `success` in others
- **A:** `haptic.select()`: tray `src/screens/plans/tray.tsx:67`, list entry `src/screens/list/index.tsx:345`, unfollow `src/screens/crew/follow.tsx:209`, forget an evening `src/screens/evening/index.tsx:131`.
- **B:** `haptic.success()`: home `src/screens/home/index.tsx:119`, age `src/screens/age/index.tsx:126`, plan `src/screens/plans/actions.ts:55`, crew member, list and evening through `useRun` (`src/screens/crew/index.tsx:162`, `src/screens/list/index.tsx:331`, `src/screens/evening/index.tsx:148`).
- **Rule:** Feedback map: "Saved, copied, sent, removed (you stay on the page): toast + `haptic.success`".
- **Suggest:** Follow the map, or change the map: an undoable removal is a toggle (`select`), a final one is `success`.
- **Severity:** low

#### Swiping a tray row off gives no haptic, its button and every other swipe do
- **A:** `onAction={() => remove(id)}` with no haptic: `src/screens/plans/tray.tsx:75`; the button for the same action fires one at `:67`.
- **B:** `src/screens/list/index.tsx:344-345,354` (`haptic.select` inside `off`).
- **Rule:** `SwipeAction` card: "`onAction` brings its own haptic and toast"; golden rule 9.
- **Suggest:** Move the haptic into `remove`.
- **Severity:** low

#### Success haptic fired before the outcome is known
- **A:** Before the call: age save `src/screens/age/index.tsx:113-114` (a refusal then only toasts, no error haptic), "Bin daheim" `src/screens/crew/tonight.tsx:105-106` (a failure adds an error haptic: two for one tap), home pick `src/screens/home/index.tsx:80`.
- **B:** After the call resolves: `src/hooks/use-run.ts:26-27`, `src/screens/plans/actions.ts:51-56`, `src/screens/manage/activity.tsx:132-135`.
- **Rule:** Golden rule 9 "one per user action"; Feedback map (error → `haptic.error`).
- **Suggest:** `select` on an optimistic tap, `success` only on the result.
- **Severity:** low

#### Copy without a haptic in one place
- **A:** Clipboard + toast only: `src/screens/manage/admin/venues/venue.tsx:115-118`.
- **B:** `copyLink` fires `haptic.success` (`src/utils/share.ts:80`): `src/screens/manage/place.tsx:154-157`, `src/screens/manage/admin/venues/create.tsx:60-63`.
- **Rule:** Feedback map "copied → toast + `haptic.success`"; toast card "Always paired with a haptic by the caller".
- **Suggest:** A `copyText` helper next to `copyLink`.
- **Severity:** low

#### A row that only switches the view fires a haptic; rows that navigate do not
- **A:** `haptic.select()` on "Alle Orte" `src/screens/feed/index.tsx:495-498` and on the filter reset `src/screens/feed/index.tsx:148-151`.
- **B:** Other `ListRow`s: none (e.g. `src/screens/plans/index.tsx:471-485`).
- **Rule:** Feedback map: "Close, cancel, back, navigate: nothing"; "pick, select: `haptic.select`". Borderline, the row changes a filter.
- **Suggest:** Keep, but note in the map that a row which changes a filter counts as a pick.
- **Severity:** low

### Motion

#### Arrive: Konto's stagger ignores tab focus and covers only two blocks
- **A:** `StaggerIn` without `play`, on the first two blocks only; the four `Section`s after them are simply there: `src/screens/account/index.tsx:198,213,237-246,266,276`.
- **B:** `play={tabFocused}` on every head block: feed `src/screens/feed/index.tsx:551`, Pläne `src/screens/plans/index.tsx:576`, search `src/screens/search/index.tsx:140,163,194`.
- **Rule:** `StaggerIn` card: "Pass `play` false while the row's tab is in the background."
- **Suggest:** Variant B.
- **Severity:** low

#### Lists of rows that arrive vs comparable ones that do not
- **A:** `StaggerIn` on rows: crew members `src/screens/crew/index.tsx:146`, following `src/screens/crew/follow.tsx:217`, lists `src/screens/list/index.tsx:252`, list entries `:413,419`, evening stops `src/screens/evening/index.tsx:188`, Drop picks `src/screens/drop/index.tsx:171`, all dashboard lists through `StaggerRow` (`src/screens/manage/admin/panes.tsx:459`).
- **B:** No arrival: the round page's requests and people `src/screens/round/page.tsx:202,249`, the vote page `src/screens/vote/index.tsx:177-180`, settings `src/screens/account/mine.tsx:72` (entering switched off on purpose), way-home search results `src/screens/home/index.tsx:152`, plan tray rows `src/screens/plans/tray.tsx:48`.
- **Rule:** Motion vocabulary "Arrive: a list or page appears → `StaggerIn` on the first rows".
- **Suggest:** Decide whether pushed pages stagger at all. Today pages built on `Page` do and pages built on `DetailPage` or a custom scroll view do not.
- **Severity:** low

#### `Pop` plays on every redemption and every published create, not only the first
- **A:** `src/screens/manage/redemptions.tsx:113-116,144` (each new redemption, with a success haptic), `src/screens/manage/content/shared.tsx:97` (every published create; known in AUDIT).
- **B:** Consumer: once per plan `src/screens/plans/index.tsx:222-225`, once per visit `src/screens/redeem/live.tsx:376-377,433`.
- **Rule:** MOTION "Delight moments" 6: "the first event published … the first redemption of a deal".
- **Suggest:** Follow the rule, or change it to "each redemption while the list is open" (the owner may prefer that for staff).
- **Severity:** low

#### Reduce Motion is branched in some custom animations and left to the default in others
- **A:** `useReducedMotion()` branch: `src/screens/account/index.tsx:43`, `src/screens/feed/plan-bar.tsx:35`, `src/screens/plans/cards.tsx:78`, `src/screens/redeem/live.tsx:169`, `src/screens/setup/index.tsx:114`, `src/screens/surprise/deck.tsx:73,132`.
- **B:** No branch, relies on Reanimated's system default: vote bar `src/screens/vote/options.tsx:209` (a width/scale spring), `StaggerIn` `src/components/stagger-in.tsx:15-25` (the rise is skipped by the default, the row then appears at once after its delay). Unverified on a device.
- **Rule:** Golden rule 7 "Reduce Motion is handled in the same change"; MOTION §6 "Keep opacity, drop translation".
- **Suggest:** Check both on a device with Reduce Motion on; add an explicit fade for `StaggerIn` if rows pop.
- **Severity:** low (unverified)

### Refresh, scroll and keyboard

#### Pull-to-refresh on Entdecken only
- **A:** `RefreshControl`: `src/screens/feed/index.tsx:604-613`.
- **B:** None on Pläne `src/screens/plans/index.tsx:549-559`, Suche `src/screens/search/index.tsx:124`, Konto `src/screens/account/index.tsx:177`, lists, crew, or any dashboard list.
- **Rule:** none written. Data is live, so a pull only moves the clock; but Pläne also has clock-based queries (`src/screens/plans/index.tsx:138-147`).
- **Suggest:** Either add it to Pläne (same reason as the feed) or state that only the feed has it.
- **Severity:** low

#### Tab re-tap scrolls to the top on Entdecken only (Android, web)
- **A:** `tabPress` listener: `src/screens/feed/index.tsx:315-323`.
- **B:** None on Pläne, Suche, Konto (no `tabPress` anywhere else in `src/screens`).
- **Rule:** none written. iOS does it natively; the comment at `:315` says Android and web need it.
- **Suggest:** Move the listener into `TitledScreen` / `useTitleScroll` so every tab root has it.
- **Severity:** medium

#### Keyboard dismissal on drag differs between forms
- **A:** `keyboardDismissMode="on-drag"`: search `src/screens/search/index.tsx:227`, sheets on Android and web `src/components/sheet.tsx:169`. `interactive` on iOS: report `src/components/report-sheet.tsx:75`, chat `src/screens/manage/thread/view.tsx:580`.
- **B:** Not set (the keyboard stays while scrolling): consumer `Page` `src/components/page.tsx:111-115` (list rename, crew), dashboard `Page` `src/screens/manage/page.tsx:44-48`, `FormScreen` `src/components/form.tsx:738-739`, vote page `src/screens/vote/index.tsx:125-127`, admin panes `src/screens/manage/admin/panes.tsx:208,221`.
- **Rule:** none written.
- **Suggest:** `interactive` on iOS and `on-drag` elsewhere, set once in `Page`, `FormScreen` and the dashboard `Page`.
- **Severity:** low

#### Four ways to keep a field above the Android keyboard
- **A:** `useAnimatedKeyboard` padding: `src/screens/manage/page.tsx:38-39`, `src/components/form.tsx:720`, `src/screens/manage/thread/view.tsx:534`, `src/screens/vote/name-bar.tsx:22`, `src/screens/setup/index.tsx:72`.
- **B:** `KeyboardAvoidingView behavior="padding"` with the header height: `src/screens/list/index.tsx:272`, `src/components/report-sheet.tsx:98`. Own height hook: `src/components/sheet.tsx:25,84`. Nothing: consumer `Page` without the prop (`src/components/page.tsx:111`).
- **Rule:** none written.
- **Suggest:** Variant A inside the consumer `Page`, so screens stop wrapping it.
- **Severity:** low

### Permission prompts

#### A refused notification permission is answered five ways
- **A:** Error line above the action: Drop page `src/screens/drop/index.tsx:99,103,115`. Section footer under the switch: settings `src/screens/account/mine.tsx:105`. Toast with error haptic: way-home companion `src/screens/home/index.tsx:203-205`.
- **B:** Nothing: after a follow `src/screens/crew/follow.tsx:43` (on purpose, per the comment), share sheet "notify me" (the button just disappears) `src/screens/share/index.tsx:83-85`, setup `src/screens/setup/index.tsx:240`.
- **Rule:** none written.
- **Suggest:** Asked by an explicit button or switch: one line with the way to the system settings (the settings screen already has that row, `src/screens/account/mine.tsx:112`). Asked as a side effect: silent.
- **Severity:** medium

#### Only one entry point checks whether the system can still ask
- **A:** `getPermissionsAsync` + `canAskAgain` before offering the button: `src/screens/share/index.tsx:79`.
- **B:** Ask straight away, even when the system will no longer show a prompt: `src/hooks/use-drop-opt-in.ts:19`, `src/screens/crew/follow.tsx:43`, `src/screens/setup/index.tsx:240`, `src/utils/push.ts:56`.
- **Rule:** none written.
- **Suggest:** One `askForPush()` helper with the pre-check and a result of `granted | denied | blocked`.
- **Severity:** low

#### Location is asked from four places; the docs say two
- **A:** `PlacesHeader` and `LocateButton` through `src/hooks/use-near.ts:55`; a "no" gets `NearHint`.
- **B:** Way-home sheet `src/screens/home/index.tsx:89` (a "no" is an error line with error haptic, `:95-97`), redeem `src/screens/redeem/live.tsx:225` (a "no" is a status with error haptic, `:231-232`).
- **Rule:** COMPONENTS `NearHint` / `PlacesHeader` cards: "only `PlacesHeader` and `LocateButton` ask".
- **Suggest:** Correct the doc to the four askers and give the two extra ones the same "no" treatment (not an error haptic: a refusal is a choice).
- **Severity:** low
## Building blocks and layout (consumer app)

Read-only audit of `src/screens/*` (without `manage`, `site`), `src/components/*` and the consumer routes. Every finding was read in the code. Paths are relative to the repo root. "Known" means `docs/design/AUDIT.md` already lists the cause; those are only kept where the visible difference is new. Nothing was seen on a device.

### Screen containers and page layout

#### The same primary action is pinned on one tab and in the scroll on another
- **A:** Entdecken pins "Wer ist mitda?" in a floating bar over the list: `src/screens/feed/plan-bar.tsx:66-72`, `:79-83`.
- **B:** Pläne puts the same button at the end of the tray section, in the scroll: `src/screens/plans/tray.tsx:85-90`. Report, crew join and invite also leave their one filled button in the scroll: `src/components/report-sheet.tsx:88-91`, `src/screens/crew/link.tsx:113-115`, `src/screens/invite/index.tsx:84-86`.
- **Rule:** COMPONENTS.md "Event or place page": the one filled action is pinned. No rule for other pages.
- **Suggest:** Decide per page kind. For the plan tray: pinned on both tabs, since it is the same action on the same data.
- **Severity:** medium

#### Floating primary on the surprise page is not the platform's floating control
- **A:** Plan bar and detail pages: `Fab` + `FloatingToolbar` on Android, capsule elsewhere: `src/screens/feed/plan-bar.tsx:68-72`, `src/components/detail.tsx:274-283`.
- **B:** "Neu mischen": a filled `Button` with `shadow.fab` on every platform, also on Android: `src/screens/surprise/index.tsx:424-430`.
- **Rule:** COMPONENTS.md usage card `Fab`: "Android only: the one main action of a screen that floats over its content". AUDIT.md lists the missing shared FloatingBar; the Android difference is not listed.
- **Suggest:** `Fab` on Android, one shared floating bar on iOS and web.
- **Severity:** medium

#### Pushed pages are built three ways
- **A:** `Page` with `title` (and `subtitle`): `src/screens/account/mine.tsx:27`, `:33`, `:70`, `src/screens/drop/index.tsx:155`, `src/screens/legal/index.tsx:90`, `src/components/report-sheet.tsx:71-73`.
- **B:** `Page` without `title`, plus a hand-set `Stack.Screen` and a `PageTitle`, although no slot above the title is needed: `src/screens/crew/index.tsx:108-110`, `src/screens/crew/link.tsx:100-106`, `src/screens/invite/index.tsx:74-77`, `:96-100`. A raw scroll view with `pageContent`: `src/screens/surprise/index.tsx:258-270`, `src/screens/vote/index.tsx:117-136`.
- **Rule:** COMPONENTS.md "Pushed page, consumer app": `Page` with `title`. AUDIT.md knows the missing slot and scroll ref (surprise, vote, list); the crew, crew-join and invite pages need neither.
- **Suggest:** `Page title subtitle` wherever nothing sits above the title.
- **Severity:** low

#### Bottom room under the last row has three formulas
- **A:** `Page`: `pageBottom` plus the safe-area bottom on Android and web: `src/components/page.tsx:106`, `:115`.
- **B:** Vote: the safe-area bottom on Android only: `src/screens/vote/index.tsx:128-131`. Surprise: the safe-area bottom only while the floating button shows; with "wenig los" (`single`) none on Android: `src/screens/surprise/index.tsx:265-269`.
- **Rule:** COMPONENTS.md: "All pages share `pageContent` … bottom room `pageBottom`".
- **Suggest:** `Page`'s formula everywhere (export it as a helper).
- **Severity:** low

#### Side padding of full-screen canvas pages differs from every other page
- **A:** All pages: `space.lg`: `src/components/page.tsx:22-23`.
- **B:** The redeem screens on the plain canvas (receipt, expired, claimed): `space.xl`: `src/screens/redeem/live.tsx:103`, `:135`, `:383`.
- **Rule:** COMPONENTS.md: "All pages share `pageContent`: side padding `lg`".
- **Suggest:** `lg` on the canvas states; keep `xl` only on the plum poster.
- **Severity:** low

#### Gap between stacked event cards differs per page
- **A:** Drop: the page gap `space.xl` between cards: `src/screens/drop/index.tsx:155`, `:168-177` (cards are direct children of `Page`).
- **B:** List and evening: `space.lg`: `src/screens/list/index.tsx:408`, `src/screens/evening/index.tsx:176`. Surprise: `space.md` or `space.lg`: `src/screens/surprise/index.tsx:324`.
- **Rule:** none written (the feed has its own `ABOVE` map: `src/screens/feed/index.tsx:93-109`).
- **Suggest:** `space.lg` between full cards.
- **Severity:** low

#### Two ways to blank the bar title on a message screen
- **A:** Real title plus `headerTitle: noBarTitle`: `src/screens/crew/link.tsx:71`, `src/screens/invite/index.tsx:46`, `src/screens/drop/index.tsx:139`.
- **B:** `title: ''`, which also empties the web tab title: `src/screens/round/page.tsx:63`, `:73`.
- **Rule:** COMPONENTS.md "Pushed page": the bar only carries the back button; `Page` uses `noBarTitle`.
- **Suggest:** A.
- **Severity:** low

### Section headers

#### Trailing link in a section header ends at three different edges
- **A:** "Alle" keeps the button's own padding (`space.xl`), so the word ends 24 pt inside the content edge: `src/screens/plans/index.tsx:302`, `:397`, `src/screens/feed/index.tsx:441`.
- **B:** The home button is flush (`paddingHorizontal: 0`): `src/screens/home/index.tsx:294-309`. "Zurücksetzen" in the feed is pulled out by `marginEnd: -space.xl`, but not on iOS: `src/screens/feed/index.tsx:363`.
- **Rule:** `SectionHeader` comment: "on the content's edge … an inset of its own read as a slip" (`src/components/card.tsx:48`).
- **Suggest:** Flush everywhere; build it into `SectionHeader`'s accessory.
- **Severity:** medium

#### Headings typed by hand next to the two allowed levels
- **A:** `SectionHeader` `editorial` / `group`: `src/components/card.tsx:42-63`.
- **B:** `title` variant as a third level on legal pages: `src/screens/legal/index.tsx:52-56`. Bold `headline` headers inside cards: `src/screens/vote/about.tsx:36`, `src/screens/vote/next-step.tsx:70`, `:201`. A `display` header on the canvas: `src/screens/redeem/live.tsx:437-440`.
- **Rule:** COMPONENTS.md usage card `SectionHeader`: "A header styled by hand from `ThemedText`, or a third level" is not allowed; `ScreenTitle`: no `display` typed in a screen.
- **Suggest:** `SectionHeader` (`editorial` on legal pages).
- **Severity:** low

#### An editorial header used as a sentence per card
- **A:** Editorial headers name a section: `src/screens/feed/index.tsx:389`, `:416`, `src/screens/place/index.tsx:197`.
- **B:** The Drop sets every pick's blurb as an editorial header, up to seven per page: `src/screens/drop/index.tsx:173`.
- **Rule:** COMPONENTS.md "Label above a group": two levels, labels. `DetailChapter`: "never a sentence".
- **Suggest:** Blurb as body text above the card.
- **Severity:** low

#### Small label above a title has three type styles
- **A:** `subhead`: `DetailEyebrow` (`src/components/detail.tsx:347`), `ListRow` `meta` (`src/components/form.tsx:473`).
- **B:** `label`: list page eyebrow (`src/screens/list/index.tsx:370-375`), `StoryCard` (`src/components/story-card.tsx:145`), `StopLabel` (`src/screens/surprise/timeline.tsx:63`). `captionStrong`: a card's reason line (`src/screens/feed/event-card.tsx:72`, `src/components/card-frame.tsx:171`).
- **Rule:** none written.
- **Suggest:** One eyebrow style (`label`, secondary) or a shared `Eyebrow`.
- **Severity:** low

#### Poster-card titles sit on different heading levels
- **A:** `aria-level={3}`: `src/components/story-card.tsx:149`.
- **B:** `aria-level={2}`: `src/screens/account/index.tsx:203`, `:269`, `src/screens/feed/age-card.tsx:39` (the same age card is level 3 in its full form, `src/screens/feed/age-card.tsx:23`).
- **Rule:** none written.
- **Suggest:** Level 2 under the page's h1.
- **Severity:** low

### Rows and lists

#### Chevron on rows that act in place
- **A:** In-place rows without a chevron: `src/screens/account/mine.tsx:133-143` (`accessory={null}`), `src/screens/feed/why-sheet.tsx:103` (`minus`), `src/screens/event/index.tsx:240` (`add`).
- **B:** In-place rows with the default chevron: share to WhatsApp (`src/screens/crew/tonight.tsx:115`), "Alle Orte" filter switch (`src/screens/feed/index.tsx:492-499`), cut or keep the evening (`src/screens/surprise/home-line.tsx:53`, `:55`), pick a home stop (`src/screens/home/index.tsx:153`).
- **Rule:** `ListRow` doc (`src/components/form.tsx:410-411`): "`null` for a row that acts in place … the chevron promises a page".
- **Suggest:** `accessory={null}` (or `external` / `add`) on those rows.
- **Severity:** medium

#### Rows with two or three actions
- **A:** One action per row: `src/screens/event/index.tsx:233-276`.
- **B:** Row opens the event and carries a "Bin dabei" button: `src/screens/crew/tonight.tsx:123-144`. Tray row opens the page and carries a remove button: `src/screens/plans/tray.tsx:55-72`. Request row with two buttons side by side: `src/screens/round/page.tsx:203-220`.
- **Rule:** COMPONENTS.md usage card `ListRow`: "One action per row; a rarer second one goes in `longPress`".
- **Suggest:** Keep the button, drop the row press where the button is the point; move "Nein" to a long press or the round's ··· menu.
- **Severity:** medium

#### Settings-style rows and switches without an icon
- **A:** With icon: `src/screens/account/index.tsx:152-171`, `:215-245`, `src/screens/account/mine.tsx:108-162`, `src/screens/crew/index.tsx:67-73`.
- **B:** Without: "Ich bin heute unterwegs" (`src/screens/crew/tonight.tsx:113`, same page as the crew switch that has one), follow switches (`src/screens/crew/follow.tsx:168`), way-home reminder (`src/screens/home/index.tsx:214`), "Mich holt alles raus" (`src/screens/account/edit.tsx:79`), the rows of your lists (`src/screens/list/index.tsx:253`).
- **Rule:** owner rule: every settings row has an icon.
- **Suggest:** Add icons.
- **Severity:** medium

#### Mixed leading inside one group shifts the text column
- **A:** All rows of a group lead the same way: `src/screens/crew/follow.tsx:219-223`.
- **B:** Plan tray: place rows have an icon, event rows have none: `src/screens/plans/tray.tsx:59`. Pläne: rounds lead with an avatar (`src/screens/plans/index.tsx:380`), deal codes with an icon (`:456`), fixed, asking, waiting and past rows with nothing (`:248-264`, `:312-323`, `:349-359`, `:505-512`).
- **Rule:** none written.
- **Suggest:** One leading per group; an icon for events in the tray.
- **Severity:** low

#### An event as a list row has four shapes
- **A:** Feed and search: `FeedRow` (time in display font, thumbnail, title, where, facts): `src/screens/feed/event-card.tsx:478-523`, `src/screens/search/index.tsx:142`.
- **B:** Place page: `ListRow` with a date tile, time as meta, price trailing: `src/screens/place/index.tsx:208-231`. Pläne: `ListRow` with only "Fr., 20:00 · Place" as meta: `src/screens/plans/index.tsx:67`, `:248-264`. Crew plans: avatar stack, meta, title, who: `src/screens/crew/tonight.tsx:153-165`. Vote option: thumbnail, meta, title, badges: `src/screens/vote/options.tsx:290-311`.
- **Rule:** COMPONENTS.md "Feed shapes": "Two shapes only: the poster and the uniform timeline row"; place page rows "like the feed timeline".
- **Suggest:** `FeedRow` (or one compact event row) wherever the row stands for an event.
- **Severity:** medium

#### Thumbnails of the same content have two sizes and radii
- **A:** Feed row: 52 pt, `radius.sm`: `src/screens/feed/event-card.tsx:498`, `src/constants/theme.ts:560`.
- **B:** Vote option: 56 pt, `radius.md`: `src/screens/vote/options.tsx:290`, `src/constants/theme.ts:588`.
- **Rule:** none written.
- **Suggest:** One thumbnail token.
- **Severity:** low

#### Hand-built rows where `ListRow` is the rule
- **A:** `ListRow`: `src/components/form.tsx:417`.
- **B:** The vote card's header row with its own chevron: `src/screens/plans/cards.tsx:246-261`. The round row's deal line and join button appended under a `ListRow`: `src/screens/round/index.tsx:61-84`. (The save sheet's check rows are known in AUDIT.md.)
- **Rule:** COMPONENTS.md "Grouped rows": "Never hand-build a row."
- **Suggest:** Extend `ListRow` (a `below` slot, a checkbox mode).
- **Severity:** low

#### "Open a round" is a row in one state and a text button in the next
- **A:** `ListRow` with `accessory="add"`: `src/screens/round/index.tsx:136`.
- **B:** Plain `Button` with a plus in a padded view inside the same section: `src/screens/round/index.tsx:144-148`.
- **Rule:** COMPONENTS.md usage card `Button`: not for "a line in a group that leads somewhere (`ListRow`)".
- **Suggest:** The row in both states.
- **Severity:** low

#### Removing an entry from your own list has five affordances
- **A:** Swipe plus toast with undo, no visible button: saved entries, `src/screens/list/index.tsx:341-357` (swipe icon `trash`).
- **B:** Tray: grey disc `IconButton` with `close`, swipe icon `close`, undo: `src/screens/plans/tray.tsx:39-43`, `:62-75`. Vote card: plain grey `trash` icon button, swipe `trash`, asks first: `src/screens/plans/cards.tsx:244`, `:280`. Crew member: red text button, asks first: `src/screens/crew/index.tsx:151-165`. Followed organizer: accent text button, undo: `src/screens/crew/follow.tsx:207-227`. Followed place: no way to remove in the list: `src/screens/crew/follow.tsx:219`.
- **Rule:** COMPONENTS.md "Swipe a row": a shortcut "for a button that is already there". The saved list has no button, so web (no swipe) and screen readers cannot remove an entry there.
- **Suggest:** One pattern: a quiet trailing remove icon plus swipe, undo by toast; confirm only where it cannot be undone.
- **Severity:** high

#### Sibling pages load and fade differently
- **A:** `Swap` keyed by state: `src/screens/list/index.tsx:233-258`, `src/screens/account/index.tsx:189`.
- **B:** `Animated.View exiting={skeletonOut}` and early returns: `src/screens/crew/follow.tsx:179-185`, `src/screens/crew/index.tsx:112-116`.
- **Rule:** none written.
- **Suggest:** One of the two for list pages.
- **Severity:** low

### Cards

#### The same rail card says different things about the same entity
- **A:** Feed pick, place: "Bar · Offen bis 2 · €€€ · town · distance": `src/screens/feed/event-card.tsx:335-339`.
- **B:** Pläne's saved rail, place: only the word "Ort": `src/screens/plans/cards.tsx:307`. Events there show no town: `src/screens/plans/cards.tsx:295`, `:307`.
- **Rule:** COMPONENTS.md "Opening hours": "'Offen bis 2' in the meta line of every place card and row".
- **Suggest:** Share one `line` builder for `RailCard`.
- **Severity:** medium

#### Which facts an event shows depends on the card shape
- **A:** `EventCard` (Drop, lists, evening): price, age, solo, awareness, weather as badges; distance in the meta line: `src/screens/feed/event-card.tsx:207-217`, `:232-240`.
- **B:** `FeedRow`: price and distance as plain text, age only when it does not fit, no solo, awareness or weather: `:462-475`. `PickCard`: no price, no distance for events: `:336-337`. `LeadCard`: no price, no badges: `:411-421`.
- **Rule:** none written (COMPONENTS.md only fixes the one live label).
- **Suggest:** One fact order (price, age, distance) shared by all shapes; drop what a shape has no room for from the end.
- **Severity:** medium

#### Price of an event is a badge, a text in the facts line, or a trailing value
- **A:** Badge: `src/screens/feed/event-card.tsx:211`, `src/screens/vote/options.tsx:309`.
- **B:** Text in the caption line: `src/screens/feed/event-card.tsx:467`, `:514-516`. Trailing `subhead` text: `src/screens/place/index.tsx:223-228`. Subtitle of the ticket row: `src/screens/event/index.tsx:269`.
- **Rule:** COMPONENTS.md usage card `Badge`: price is a badge on a card or row.
- **Suggest:** Badge on cards, trailing value on rows; never in the caption line.
- **Severity:** low

#### A place's price level is shown on its page but hidden on its card
- **A:** Cards and rows leave out the usual level (2): `src/screens/feed/event-card.tsx:87-95`.
- **B:** The place page and vote options always print it: `src/screens/place/index.tsx:171`, `src/screens/vote/options.tsx:40`. Four copies of `'€'.repeat(...)`: also `src/components/preview.tsx:162`.
- **Rule:** COMPONENTS.md: the deciding line carries the "price level"; nothing on the usual level.
- **Suggest:** One `formatPriceLevel` helper with one rule.
- **Severity:** low

#### A rail card rebuilt by hand
- **A:** `RailCard` (link, zoom, long-press actions, large-text handling): `src/components/rail-card.tsx:63-90`, used by `src/screens/plans/cards.tsx:297-312`.
- **B:** `EveningCard`: `Touchable` + `Media` + two texts, `router.push`, no actions: `src/screens/plans/evening-card.tsx:20-38`.
- **Rule:** COMPONENTS.md usage card `RailCard`: "A poster rebuilt from `Media` and `Touchable`: extend this instead."
- **Suggest:** `RailCard` with an evening line.
- **Severity:** low

#### Title clamp of the big card differs
- **A:** `LeadCard`: three lines: `src/screens/feed/event-card.tsx:414`.
- **B:** `CardFrame` and `NextCard`: no clamp: `src/components/card-frame.tsx:176`, `src/screens/plans/cards.tsx:165-167`.
- **Rule:** none written (AUDIT.md notes that row titles lost their clamp).
- **Suggest:** Three lines on every `title` in a card.
- **Severity:** low

#### The close × of a brand card has two looks
- **A:** `StoryCard`: small filled disc in the card colour: `src/components/story-card.tsx:139`.
- **B:** The compact age card: plain × in the muted colour, pulled into the padding: `src/screens/feed/age-card.tsx:42-50`. `StoryCard` also allows an empty label (`closeLabel ?? ''`): `src/components/story-card.tsx:139`.
- **Rule:** COMPONENTS.md usage card `IconButton`: "`label` is required".
- **Suggest:** The disc on both; make `closeLabel` required with `onClose`.
- **Severity:** low

### Buttons and actions

#### The vote page swaps its primary variant by platform
- **A:** Everywhere else the main action is `filled` on all platforms: `src/screens/list/index.tsx:393`, `src/screens/plans/tray.tsx:88`, `src/screens/event/index.tsx:169-175`.
- **B:** Vote: `tonal` on iOS, `filled` on Android and web, and the share button turns `plain` off iOS: `src/screens/vote/index.tsx:101-103`, `:194`, `:200`.
- **Rule:** COMPONENTS.md usage card `Button`: "`filled` for the screen's one main action". No platform split written (the comment cites a section "Actions" that does not exist).
- **Suggest:** `filled` + `tonal` on all platforms.
- **Severity:** medium

#### Destructive actions differ in variant, icon, alignment and colour
- **A:** Red plain text with a trash icon: account, full width (`src/screens/account/index.tsx:260`); vote, full width (`src/screens/vote/index.tsx:217`); list and evening, centred (`src/screens/list/index.tsx:443-453`, `src/screens/evening/index.tsx:221-235`).
- **B:** Red plain text without icon, left: cancel a round (`src/screens/round/page.tsx:278`, `:289`), remove a crew member (`src/screens/crew/index.tsx:151-154`), remove age or home in sheets (`src/screens/age/index.tsx:120-124`, `src/screens/home/index.tsx:113-116`). Grey trash icon: vote card (`src/screens/plans/cards.tsx:280`). Tonal red in the confirm sheet: `src/screens/confirm/index.tsx:26`.
- **Rule:** COMPONENTS.md "Sheet": "destructive last as red plain text". The confirm sheet's tonal red departs from it.
- **Suggest:** Red plain text, trash icon only for "delete", left-aligned at the page end; confirm button plain red or documented as the exception.
- **Severity:** medium

#### Leaving something is accent, grey or red
- **A:** Leave a round: plain button in the accent colour: `src/screens/round/page.tsx:291-296`.
- **B:** Leave a plan: grey text on the vote page (`src/screens/vote/index.tsx:222`), a grey trash icon and a red swipe on the vote card (`src/screens/plans/cards.tsx:244`, `:280`). Unfollow: accent (`src/screens/crew/follow.tsx:226`). Release a claim: grey (`src/screens/redeem/live.tsx:317`).
- **Rule:** COMPONENTS.md usage card `Button`: "`plain` for a quiet or destructive one".
- **Suggest:** Grey (`secondaryLabel`) for "leave / let go", red for "delete".
- **Severity:** low

#### Sharing a page link uses four controls
- **A:** `ShareButton` (owns toast, haptic, story menu): `src/screens/event/index.tsx:178`, `:181`, `src/screens/round/page.tsx:173`.
- **B:** A tonal `Button` built from `useShareLink` with the same icon and label: `src/screens/plans/cards.tsx:132`, `:208`. A filled full-width button: `src/screens/list/index.tsx:338`, `:393`. `SaveShareRow`: `src/screens/evening/index.tsx:219`. A menu item: `src/screens/place/index.tsx:161`.
- **Rule:** COMPONENTS.md usage card `ShareButton`: "Sharing a page's link by its `path` and `title`"; hand-built only for "a share with its own flow or wording".
- **Suggest:** `ShareButton` on the next-up card and the list page (the list keeps `filled` only if sharing really is that page's main action).
- **Severity:** medium

#### The share sheet has five actions
- **A:** Other sheets: one filled, at most one quiet: `src/screens/age/index.tsx:107-132`, `src/screens/list/index.tsx:177`.
- **B:** Share: filled, tonal, tonal (crew), tonal (notify), plain: `src/screens/share/index.tsx:234-245`, `:93`, `src/screens/crew/index.tsx:206-213`.
- **Rule:** COMPONENTS.md "Sheet": "one filled primary, at most one quiet alternative".
- **Suggest:** Keep filled + one alternative; move the rest into rows of the body.
- **Severity:** medium

#### On/off toggles show "on" in four ways
- **A:** Glyph turns filled and brand-coloured: plan `+` (`src/screens/feed/event-card.tsx:156-159`), save (`src/screens/list/index.tsx:141-142`), plan icon in the bar (`src/screens/event/index.tsx:159-165`).
- **B:** A grey disc appears and the colour stays neutral: "Behalten" (`src/screens/surprise/timeline.tsx:72-78`). Only the icon swaps on a tonal button: follow, "Bin dabei", save evening (`src/screens/crew/follow.tsx:75-83`, `src/screens/crew/tonight.tsx:131-137`, `src/components/save-share-row.tsx:36-44`). The day bar's filter: a brand disc (`src/screens/feed/day-bar.tsx:35-44`).
- **Rule:** COMPONENTS.md "Motion vocabulary → Select": "Colour/icon change"; picked is `selected` / `onSelected`.
- **Suggest:** Filled glyph in `brand.selected` for every icon toggle.
- **Severity:** medium

#### Toggle state is announced as `selected` once, `checked` everywhere else
- **A:** `checked`: `src/screens/event/index.tsx:164`, `src/screens/feed/event-card.tsx:140`, `src/screens/crew/follow.tsx:79`, `src/components/save-share-row.tsx:41`, `src/screens/surprise/timeline.tsx:80`.
- **B:** `selected`: the save bookmark, `src/screens/list/index.tsx:136`.
- **Rule:** none written.
- **Suggest:** `checked`.
- **Severity:** low

#### The plan toggle is labelled by action on cards and by state on pages
- **A:** Card `+`: "Zum Plan" / "Aus dem Plan nehmen": `src/screens/feed/event-card.tsx:139`.
- **B:** Page bar: "Zum Plan" / "Im Plan": `src/screens/event/index.tsx:161`, `:171`, `src/screens/place/index.tsx:148`.
- **Rule:** none written (the card's comment says: "the label says what a press does").
- **Suggest:** One of the two for both.
- **Severity:** low

#### Icon-only buttons draw their glyph at two sizes
- **A:** 20 pt (`body`): bar icons, day bar, round ···: `src/screens/event/index.tsx:162`, `src/components/share-button.tsx:25`, `src/screens/feed/day-bar.tsx:39`, `src/screens/round/page.tsx:156`, `:169`.
- **B:** 16 pt (the default `inline`): the page's ··· (`src/components/page-menu.tsx:34`, `src/components/page-menu.android.tsx:56`), close buttons (`src/screens/plans/tray.tsx:62-65`, `src/screens/feed/plan-bar.tsx:49-53`, `src/screens/redeem/live.tsx:155`, `src/screens/welcome/index.tsx:40`), trash (`src/screens/plans/cards.tsx:280`). Default: `src/components/icon-button.tsx:22`.
- **Rule:** COMPONENTS.md usage card `Icon`: sizes are the `iconSize` tokens (no size per role).
- **Suggest:** `body` as the default of `IconButton`; `inline` only for `sm`.
- **Severity:** low

#### Text links are built three ways
- **A:** `Button variant="plain"`: `src/screens/plans/index.tsx:302`, `src/components/about-text.tsx:93`.
- **B:** `RowAction`: bold label with the icon after it: `src/screens/vote/options.tsx:169-198`, `:352-372`. A bare `Touchable` around text: `src/components/about-text.tsx:102-108`. Plain buttons with their padding removed by the caller: `src/screens/plans/index.tsx:426`, `src/screens/plans/mates.tsx:84`.
- **Rule:** COMPONENTS.md usage card `Button`: "A capsule hand-built from `Touchable`: extend this instead."
- **Suggest:** A `link` form of `Button` (no side padding, optional trailing icon).
- **Severity:** low

#### "Wer ist mitda?" has an icon in two places and none in the third
- **A:** With the share icon: `src/screens/feed/plan-bar.tsx:69-71`, `src/screens/plans/tray.tsx:88`.
- **B:** Label only: `src/screens/plans/again.tsx:66`.
- **Rule:** none written.
- **Suggest:** With icon.
- **Severity:** low

#### The same error is shown in three ways
- **A:** `StatusLine` above the action: `src/screens/plans/tray.tsx:84`, `src/screens/crew/link.tsx:111`.
- **B:** Inside the floating bar as red count text: `src/screens/feed/plan-bar.tsx:39-45`, `:100-104`. A hand-built red `ThemedText`: `src/screens/redeem/live.tsx:296-300`. A `StatusLine` of its own inside a `Sheet`: `src/screens/home/index.tsx:138`.
- **Rule:** COMPONENTS.md usage card `StatusLine`: not "an error line hand-built from `ThemedText`"; `Sheet`: "Errors go in `status`, not in a `StatusLine` of your own."
- **Suggest:** `StatusLine` / `Sheet` `status`.
- **Severity:** low

#### Closing the redeem flow looks different in every state
- **A:** Claimed: the bar's close button (iOS toolbar button; a plain `IconButton` on Android and web): `src/screens/redeem/live.tsx:274-278`, `:369`.
- **B:** Live: a filled-disc `IconButton` in our own top row: `:155`. Loading: a plain text button "Schließen": `:391`. Receipt: a tonal "Fertig": `:449`. Expired and missing: a filled message button: `:398-403`, `:417`.
- **Rule:** none written.
- **Suggest:** One close in the top-leading corner in every state; the receipt keeps "Fertig".
- **Severity:** low

#### Editing in place on the list page, on its own surface everywhere else
- **A:** Name, interests, age, home, round facts: a sheet each: `src/screens/account/index.tsx:215-231`, `src/screens/round/page.tsx:106`, `:235-242`.
- **B:** Renaming a list: a field, "Speichern" and "Abbrechen" appear inside the page: `src/screens/list/index.tsx:378-390`, `:444`.
- **Rule:** owner rule: input in a sheet or page, never appended into a card or page. COMPONENTS.md "Sheet": "No Cancel".
- **Suggest:** An `ask` sheet for the name.
- **Severity:** medium

### Chips, pickers and other controls

#### Group size is a stepper in two places and a menu pill in the third
- **A:** `Stepper`: `src/screens/redeem/pick.tsx:90-93`, `src/screens/round/new.tsx:67`, `:90`.
- **B:** `MenuPill` with a list of sizes: `src/screens/surprise/index.tsx:274-280`.
- **Rule:** COMPONENTS.md usage card `Stepper`: "Picking a small whole number … like a group size".
- **Suggest:** Keep the pill row on the surprise page only if all four choices must look alike; otherwise the stepper.
- **Severity:** low

#### Picking one of a list in a sheet: chips in most, rows in some
- **A:** Chips: region (`src/screens/account/region.tsx:20-23`), place (`src/screens/feed/place-sheet.tsx:102-111`), round edit (`src/screens/round/edit.tsx:113-156`), report reason (`src/components/report-sheet.tsx:77`).
- **B:** Rows: home stop (`src/screens/home/index.tsx:151-155`), "Weniger davon" choices (`src/screens/feed/why-sheet.tsx:103`), lists as check rows (`src/screens/list/index.tsx:186-207`).
- **Rule:** COMPONENTS.md usage card `Segmented`: more than three options are "`ChoiceChips`, or `ListRow`s with `selected`". Both allowed, no rule when.
- **Suggest:** Chips for short labels, rows for entries with a second line; write it down.
- **Severity:** low

#### A scrolling control row without the "more this way" hint
- **A:** Search chips: `EdgeMask` + `ScrollHint`: `src/screens/search/index.tsx:166-187`.
- **B:** Surprise pills: a bare horizontal `ScrollView`: `src/screens/surprise/index.tsx:273-316`.
- **Rule:** COMPONENTS.md "More this way": for every horizontal control row that scrolls.
- **Suggest:** Add the mask and hints.
- **Severity:** low

#### Expanding more content has three patterns
- **A:** A row whose chevron turns: `src/components/hours.tsx:128-146`.
- **B:** A grey text button whose icon swaps from a clock to a chevron: `src/screens/plans/index.tsx:491-498`. "Mehr" / "Weniger" as a plain button: `src/components/about-text.tsx:93`.
- **Rule:** none written.
- **Suggest:** The turning chevron for lists; "Mehr" stays for running text.
- **Severity:** low

#### Category chips are coloured in filters, plain in the profile
- **A:** `Chip` with `category`: `src/screens/feed/filter-sheet.tsx:80`, `src/screens/search/index.tsx:181`.
- **B:** `ChoiceChips` without it: `src/screens/account/edit.tsx:84` (`src/components/form.tsx:545-550` passes no `category`).
- **Rule:** COMPONENTS.md "Filter toggle": a chip that stands for a category takes `category`. AUDIT.md lists the interest pill's three looks; this fourth one is not in it.
- **Suggest:** `ChoiceChips` passes `category` when its values are categories.
- **Severity:** low

### Icons

#### Raw outline SF Symbols in card menus
- **A:** Page menu and share menu take names from the `icons` map (filled): `src/components/page-menu.ios.tsx:15`, `src/screens/event/index.tsx:187-190`.
- **B:** Card long-press menus pass raw outline names: `questionmark.circle`, `plus.circle`, `minus.circle`, `square.and.arrow.up`, `map`: `src/screens/feed/event-card.tsx:108-116`, `src/screens/plans/cards.tsx:203-204`, `:309-310`. The map has filled twins (`src/constants/theme.ts:777`, `:780`).
- **Rule:** owner rule: filled icons everywhere; COMPONENTS.md usage card `Icon`: every glyph "by its name in the theme's `icons` map".
- **Suggest:** `CardAction.icon` as a key of `icons`.
- **Severity:** medium

#### "Open in the maps app" has three glyphs, and `map` means two things
- **A:** `directions`: `src/screens/place/index.tsx:142`, `src/screens/event/index.tsx:256`, `src/screens/plans/cards.tsx:209` (label "In Karten öffnen").
- **B:** `place`: the address row, `src/screens/place/index.tsx:63`. `map`: card menus and the hours row, `src/screens/feed/event-card.tsx:111`, `src/components/hours.tsx:174`. `map` is also "Auf Karte zeigen" (the in-app map): `src/screens/event/index.tsx:189`.
- **Rule:** none written.
- **Suggest:** `directions` for the maps app, `map` for the in-app map only.
- **Severity:** medium

#### `calendar` stands for three things
- **A:** "In den Kalender": `src/screens/event/index.tsx:236`, `src/components/add-to-calendar.tsx:58`.
- **B:** Your age: `src/screens/account/index.tsx:152`. "Zum Event": `src/screens/round/page.tsx:118`.
- **Rule:** none written.
- **Suggest:** A birthday glyph for age; `tickets` or a new `event` glyph for "Zum Event".
- **Severity:** low

#### "Remove from the plan" has four glyphs
- **A:** `close`: `src/screens/plans/tray.tsx:63`, `:75`, `src/screens/feed/plan-bar.tsx:51`.
- **B:** `minus` on the feed row's swipe: `src/screens/feed/event-card.tsx:535`. `minus.circle` in the card menu: `:109`. The filled check as a toggle: `:156`. `minus` is also "Weniger davon": `src/screens/event/index.tsx:190`, `src/screens/feed/why-sheet.tsx:103`.
- **Rule:** none written.
- **Suggest:** `minus` for "out of the plan" everywhere; another glyph for "Weniger davon".
- **Severity:** low

#### The same sheet is reached through two glyphs and two names
- **A:** Card menu: "Warum sehe ich das?" with `questionmark.circle`: `src/screens/feed/event-card.tsx:108`.
- **B:** Page menu: "Weniger davon" with `minus`: `src/screens/event/index.tsx:190`, `src/screens/place/index.tsx:163`.
- **Rule:** COMPONENTS.md "Feed shapes": pages "open the same sheet, without the why sentence".
- **Suggest:** One glyph; the two names can stay since the content differs.
- **Severity:** low

#### `crew` is used for the crew, an organizer and a head count
- **A:** The crew: `src/screens/crew/index.tsx:68`, `src/screens/account/index.tsx:238`.
- **B:** An organizer: `src/screens/event/index.tsx:275`, `src/screens/crew/follow.tsx:222`. "4 Personen" on the receipt: `src/screens/redeem/live.tsx:446`. Rounds use `group`: `src/screens/plans/index.tsx:371`.
- **Rule:** none written.
- **Suggest:** `store` or `person` for organizers, `group` for a head count.
- **Severity:** low

#### One illustration for two unrelated states
- **A:** `message-bottle` for "you follow nobody": `src/screens/crew/follow.tsx:190`, `:198`.
- **B:** `message-bottle` for "thanks for the report": `src/components/report-sheet.tsx:68`. `clock` for the empty Drop and the update gate: `src/screens/drop/index.tsx:111`, `src/components/update-gate.tsx:72`.
- **Rule:** none written.
- **Suggest:** One illustration per meaning.
- **Severity:** low

### Typography and formatting

#### Small print is `secondaryLabel` everywhere but one line
- **A:** `caption` + `secondaryLabel`: `src/components/form.tsx:386`, `src/screens/event/index.tsx:306-317`, `src/screens/plans/index.tsx:586`.
- **B:** `caption` + `tertiaryLabel`: the weather source under the feed, `src/screens/feed/index.tsx:588`.
- **Rule:** none written.
- **Suggest:** `secondaryLabel`.
- **Severity:** low

#### Bare grey text where a message is the rule
- **A:** `Message`: `src/screens/home/index.tsx:149`, `src/screens/feed/index.tsx:528`.
- **B:** One grey centred line as the search tab's idle state: `src/screens/search/index.tsx:198-200`. A grey line in a `Card` for a stop that is gone: `src/screens/evening/index.tsx:213-215`.
- **Rule:** COMPONENTS.md "Empty / not found / error": "Never bare grey text".
- **Suggest:** `Message` (AUDIT.md asks for a compact variant).
- **Severity:** low

### Platform splits

#### Card long-press menu: icons on iOS, none on Android, no menu on web
- **A:** iOS: native menu with an icon per action: `src/components/card-menu.tsx:9-16`. Android's page menu and share menu do show leading icons: `src/components/page-menu.android.tsx:41-45`, `src/components/share-menu.android.tsx:39-43`.
- **B:** Android card menu: text only, and no haptic on a pick: `src/components/card-menu.android.tsx:45-55`. Web: no menu at all (`src/components/card-menu.tsx:23-25`), so "Warum sehe ich das?" with its reason sentence cannot be reached from a pick there: `src/screens/feed/event-card.tsx:107-108`, `:346`.
- **Rule:** COMPONENTS.md usage card `ButtonMenu`: items "each with an icon"; "Feed shapes" names the long-press as the way to the why sheet.
- **Suggest:** Icons on Android; a ··· or right-click entry on web, or accept and document it.
- **Severity:** medium

#### Segmented control: our haptic on Android and web, none of ours on iOS
- **A:** `haptic.select()` on a change: `src/components/segmented.tsx:28`, `src/components/segmented.android.tsx:24`.
- **B:** iOS passes `onChange` straight through: `src/components/segmented.ios.tsx:14`.
- **Rule:** COMPONENTS.md usage card `Segmented`: "Owns its haptic". Unverified whether the SwiftUI picker fires one itself.
- **Suggest:** Check on a device; add `haptic.select()` if it is silent.
- **Severity:** low (unverified)

#### Menus fire a pick haptic on Android only
- **A:** Android page menu and share menu: `haptic.select()` on a pick: `src/components/page-menu.android.tsx:37`, `src/components/share-menu.android.tsx:35`. Web page menu too: `src/components/page-menu.tsx:48`.
- **B:** Android card menu: on the long press only, none on the pick: `src/components/card-menu.android.tsx:27`, `:47-50`.
- **Rule:** COMPONENTS.md "Feedback": one haptic per action; `Dropdown`: the caller "fires the selection haptic of a pick".
- **Suggest:** Same as the page menu.
- **Severity:** low
## Copy, terminology and formatting

Scope read: `src/i18n/**` (German halves in full for the consumer files, by search for `manage/*` and `site.ts`), hard-coded text in `src/**`, push and mail copy in `convex/**`, the shared format helpers. Rules read: `docs/design/BRAND.md`, `docs/design/README.md`, `docs/design/COMPONENTS.md` (wording rows), `docs/PRODUCT.md` (vocabulary), `docs/tech/MAIL.md`, `docs/tech/ERRORS.md`, `.agents/product-marketing.md` line 93.

How strings are organised: `src/i18n/de.ts` is the source type (`Strings = typeof de`), `en.ts` and every sub-file's `en` are typed `typeof de`, so no key can be missing in one locale. JSX holds no hard-coded sentences (one exception, F40). There is no `common` namespace for shared buttons, which is the root of several findings below. Backend text is German only (`convex/lib/notify.ts:49`, `Lang = 'de'`).

All paths are relative to the repo root. `de.ts` means `src/i18n/de.ts`; other i18n files are named from `src/i18n/`.

### Glossary

| Concept | Variants found | Suggested single term |
|---|---|---|
| A venue | **Place** (`de.ts:218`, majority) · **Laden** (`manage/shell.ts:262`, `manage/content.ts:17`, `convex/waitlist.ts:52`) · **Kulturort / Lieblingsort** (`site.ts:12`, `:104`, `:112`, `:282`) · **Veranstaltungsort** (`src/screens/legal/index.tsx:235`) · **Ort** in the report reason (`report.ts:11`) · "Event / Ort" pill in `docs/design/BRAND.md:92` | Place (BRAND.md:12) |
| The venue's account | **Place-Konto** (`manage/admin.ts:114`, majority) · **Profil** (`manage/shell.ts:45-50`, `manage/admin.ts:344`) for its data | Place-Konto for the account, Profil only for the place's facts |
| The venue area of the app | **Mein Place** (`manage/shell.ts:3`, `convex/threads.ts:485`) · **Dashboard** (`convex/lib/notify.ts:58,74,82,119`, `convex/notify.ts:211`, `manage/shell.ts:222`, `manage/admin.ts:345`) | Mein Place |
| The person's account | **Konto** (`de.ts:436`, majority, 114 hits) · **Account** (`de.ts:378,408,417,854,861,864`, `social/lists.ts:53`) · **Profil** (`src/screens/legal/index.tsx:177`, "Fake-Profil" `social/rounds.ts:124`) | Konto |
| Sign in | **anmelden / Anmelden** (`de.ts:507`, majority) · **Login-Link** (`de.ts:509,511,515`) · **Anmeldelink** (`manage/admin.ts:473`) · "anmelden" also for registering a place (`convex/admin.ts:460`) | anmelden, Anmeldelink |
| The home feed | **Entdecken** (tab, `de.ts:24`; `de.ts:707`, `links.ts:24`, `manage/content.ts:84`) · **Feed** (`de.ts:52,234,712,716`, `social/lists.ts:40,41`, `manage/content.ts:194`, `manage/shell.ts:209`, `convex/lib/notify.ts:61`) | Entdecken |
| Group deal | **Gruppen-Deal** (`de.ts:275`, `tips.ts:15`, `manage/content.ts:131`, `site.ts:8`) · **Gruppendeal** (`de.ts:34`, `widgets.ts:7`) · **Deal** (short form, majority) | Gruppen-Deal (hyphen, like Wochenend-Drop), Deal as the short form |
| A deal's levels | **Staffel** (`manage/content.ts:110,111,238`, `manage/error.ts:41`) · **Stufen** (`site.ts:187`) · "Stufe" is also the venue's trust level (`manage/inbox.ts:62`, `manage/venues.ts:129`) | Staffel for deals, Stufe for trust only |
| Claiming a deal | **sichern / Gesichert** (`de.ts:285,693,733`) · **Reservierung** (`de.ts:729,774`) · **Einlösung / einlösen** (`de.ts:777,854,884`) · **Deal-Codes** (`de.ts:708`) | sichern → aktivieren → eingelöst; "Reservierung" only for a table |
| The redeem sign | **Zeichen von heute** (`manage/shell.ts:178`, `de.ts:768`) · **Zeichen des Tages** (`site.ts:210`) · **Code / Live-Code** (`de.ts:767`, `manage/shell.ts:181`) | Zeichen von heute; Live-Code for the number |
| Editorial picks | **Tipps** (`de.ts:446,678`, `de.ts:70`) · **Picks** (`de.ts:786,788`, `manage/error.ts:73`) · **Empfohlen / Empfehlungen** (`de.ts:33`, `less.ts:19`) | Tipps for guests; "Tipps" then must not also mean onboarding hints (`de.ts:494`) |
| A repeating event | **Serie** (`manage/content.ts:77`, 38 hits) · **Reihe** (`less.ts:18`) | Serie |
| Save an item | **Merken / Gemerkt** (`de.ts:114`, `social/lists.ts:3`, majority) · **Speichern** (`de.ts:559`) · **Liste** (`social/lists.ts:24`) | Merken |
| Following | **Folge ich** (`de.ts:70,196`, `social/crew.ts:25,48`) · **Gefolgt** (`de.ts:365`) · **Folgst du** (`de.ts:95`) | Folge ich |
| The people you go with | **Crew** (kept) · **Runde** (open round) · **Gruppe** (`de.ts:700`, `social/home.ts:20`) · **deine Leute** (`de.ts:335`) · **Freunde** (`social/crew.ts:51`, `site.ts:8`) · "Runde" also means a pub tour (`de.ts:75`) and a round of drinks (`manage/content.ts:129`) | Crew = your people, Runde = the open round, Gruppe = head count at a deal; no "Freunde" |
| The phone | **Handy** (28 hits) · **Gerät** (29 hits), in the same sentence pattern (`de.ts:373` vs `de.ts:550`) | Handy for guests |
| Notifications | **Mitteilungen** (`de.ts:447,489,614`) · **Push** (`de.ts:884`, `manage/admin.ts:518,519`) · **Benachrichtigung** (`manage/admin.ts:518`) · **Nachricht** (`de.ts:373`) | Mitteilungen (the iOS word) |
| Public state of an entry | **live** (`manage/admin.ts:368`, 99 hits) · **online** (`manage/content.ts:43`) · **sichtbar** (`manage/venues.ts:64`) · **veröffentlicht** (`manage/admin.ts:519`) · **öffentlich** (`manage/shell.ts:253`) | live |
| Hidden state | **Ausgeblendet** (`manage/admin.ts:371`) · **versteckt** (`manage/venues.ts:164`) · **rausgenommen** (`manage/shell.ts:209`) | ausgeblendet |
| Picture | **Bild** (55 hits) · **Foto** (14 hits), both in one sentence in `manage/error.ts:90` | Bild in forms, "Foto:" only for the credit |
| Mail | **Mail** (majority) · **E-Mail** (field labels, `de.ts:513`) · **Mail-Adresse** (`manage/error.ts:28`) vs **E-Mail-Adresse** (`de.ts:525`) | E-Mail for the field and the address, Mail in running text |
| Public transport | **Bus & Bahn** (`de.ts:101,112`) · **ÖPNV** (`de.ts:113`) | Bus & Bahn |
| Closed | **geschlossen** (`hours.ts:7,38`, `plan-place.ts:10`) · **zu** (`hours.ts:9,18,21`) | pick one per surface: "zu" in the short line, "geschlossen" in the table |
| Free of charge | **Kostenlos** (`de.ts:54`) · **kostenlos** lower case from the server (`convex/lib/euro.ts:11`) · **Eintritt frei** (`facts.ts:19`) · **Kostenloser Eintritt** (`de.ts:804`) · **gratis** (`awareness.ts:31`) | Kostenlos |
| No alcohol | **Alkoholfrei** (`de.ts:192`) · **ohne Promille** (`de.ts:283,770`) · **ohne Alkohol** (`de.ts:716`) | Alkoholfrei as the label, "ohne Promille" as the one witty line |

### Terminology

### Address and gendering

#### F21. Venues are addressed as Sie, du and ihr
- **A:** Sie: the public site (`site.ts:12,104,182-212`), the onboarding mails (`convex/admin.ts:454-460,503-510`, `convex/requests.ts:122-129`).
- **B:** du: the whole dashboard (`manage/shell.ts:4,10`, `manage/guide.ts:8`), the venue activity mail "weil du ein Place bei mitda verwaltest" (`convex/notify.ts:212`), all venue pushes (`convex/lib/notify.ts:55-102`). ihr: the terms gate "Wir machen euch sichtbar", "Ihr behaltet die Kontrolle" (`manage/shell.ts:31,32`), "für euren Place" (`de.ts:480`), next to "dein Okay" in the same card (`manage/shell.ts:26`).
- **Rule:** `.agents/product-marketing.md:93` and `site.ts:2`: venues are "Sie" in sales. Nothing says where the switch to du happens.
- **Suggest:** write the rule down: Sie until the account exists (site, request and invite mails), du from the first sign-in. Then make the terms gate du or ihr, not both.
- **Severity:** high

#### F23. Three gendering styles
- **A:** colon: "Inhaber:in", "Manager:in" (`manage/team.ts:7`, `manage/talk.ts:40`, `manage/guide.ts:115,119`, `manage/admin.ts:444`).
- **B:** pair: "die Inhaberin oder den Inhaber" (`manage/admin.ts:441`, `manage/error.ts:17`), "Nutzerinnen und Nutzer" (`src/screens/legal/index.tsx:107`). Generic masculine: "Inhaber-Rechten … Sag ihm Bescheid" (`manage/shell.ts:27`), "Nutzer" (`src/screens/legal/index.tsx:154`), "Veranstalter" (`social/crew.ts:31`), "jeder, der bei deinen Plänen abstimmt" (`de.ts:551`), "%{count} Freunde folgen" (`social/crew.ts:51`).
- **Rule:** none written.
- **Suggest:** decide once; the colon is the majority for roles. Neutral words where they exist ("alle, die abstimmen").
- **Severity:** medium

#### F24. Imperatives: short form and long form mixed
- **A:** short (majority): "Merk dir", "Folg", "Erlaub den Standort" (`de.ts:744,746`), "Aktivier" (`de.ts:722`), "Meld dich bei uns" (`manage/shell.ts:209`).
- **B:** long: "Erlaube sie in den Einstellungen" (`de.ts:614`), "Schalte …" (`de.ts:447,723,728,748`), "Melde dich an" (`de.ts:451,711,779`), "Öffne", "Fordere" (`de.ts:522,523`), "Beende erst eine alte" (`manage/error.ts:19`).
- **Rule:** BRAND.md:20, short and dry.
- **Suggest:** the short form where it is speakable ("Erlaub", "Meld dich", "Schalt"); keep "Öffne".
- **Severity:** low

### Buttons and repeated strings

#### F39. The contact address is typed in several places
- **A:** constant `CONTACT` twice (`src/screens/account/mine.tsx:39`, `src/screens/site/shell.tsx:47`), `%{contact}` in `de.ts:565`.
- **B:** typed into the string: "Schreib uns an hallo@mitda.de." (`de.ts:529`); "Schreib uns." without it (`de.ts:559`, `de.ts:658`).
- **Rule:** none written.
- **Suggest:** one constant, passed as `%{contact}`.
- **Severity:** low

### Language leaks

### Punctuation and typography

### Formatting of times, dates, numbers

Shared helpers: `src/utils/format.ts` (`formatTime` 35 users, `formatDate` 22, `formatDay` 16, `formatShort` 13, `formatPrice` 8, `formatLong`, `formatCents`, `formatDistance`, `weekdayName`, `formatWeekdays`), `src/utils/near.ts` (`kmText`, `near`), `src/utils/money.ts` (`parseEuro`, `formatEuro`), `src/components/hours.tsx` (`hoursLabel`); server: `convex/lib/time.ts` (`deTime`, `deDate`), `convex/lib/euro.ts` (`euroText`, `priceText`).

#### F49. Clock times: "21 Uhr", "20:00", "17:00–19:00 Uhr"
- **A:** short hour with "Uhr": "Heute ab 21 Uhr" (`tonight.ts:13` via `src/hooks/use-tonight.ts:55`), "Öffnet 18 Uhr" (`hours.ts:6`), "Ab 18 Uhr" (`de.ts:36`), "Donnerstags um 17 Uhr" (`de.ts:446`). Bare short hour: "Offen bis 2", "Schließt um 2" (`hours.ts:4`, `tonight.ts:8`).
- **B:** "HH:MM" without "Uhr": "ab 20:00" (`de.ts:90` with `formatTime`, `src/screens/surprise/index.tsx:290`), "Heute ab 20:00" (`de.ts:134`, `src/screens/evening/index.tsx:118`), "Do. 17:00" (`de.ts:682`), all pushes (`convex/lib/time.ts:93`). "HH:MM" with "Uhr": "17:00–19:00 Uhr" (`de.ts:280`, raw strings from `src/components/deal-box.tsx:126`).
- **Rule:** COMPONENTS.md:243 fixes the hours wording ("Offen bis 2") only.
- **Suggest:** "20:00" for an exact time, no "Uhr" after a colon time; the short hour only in the hours and live lines. So the deal line becomes "17:00–19:00".
- **Severity:** medium

### Tone

### Accessibility labels

#### F61. Action labels: verb last, noun, or sentence
- **A:** object + verb: "%{name} entfernen" (`social/crew.ts:16`), "%{name} entfolgen" (`:33`), "%{name} mitnehmen" (`social/rounds.ts:32`), "%{name} melden" (`:84`).
- **B:** no verb: "Bei %{name} dabei" (`social/crew.ts:78`), "Gerne wieder mit %{name}" (`visits.ts:32`), "Zuhause: %{name}, ändern" (`de.ts:601`); comma lists built in screens: `` `${t('plan.ask')}, ${lead.title}` `` (`src/screens/plans/again.tsx:66`).
- **Rule:** none written.
- **Suggest:** object + verb.
- **Severity:** low
## Venue dashboard

Scope: `src/app/manage/**` and `src/screens/manage/**` without `admin/`. Read from code only, nothing seen on a device. Paths are relative to the repo root; `manage/` below means `src/screens/manage/`.

What is consistent (checked, no finding): the four tab `_layout.tsx` files are the same call to `VenueStack` with their root and path (`src/app/manage/[org]/(today|program|messages|place)/_layout.tsx:4-8`); every tab root mounts `VenueMenu` in its route file; every date and time goes through `DateTimeField`; event, deal and series all show review state in the form through the one `ReviewNotice` (`manage/content/shared.tsx:40`); every delete, cancel, end and revoke asks through `confirm()`.

### Inventory

| Page | Scaffold | Title | Primary action | Save pattern |
|---|---|---|---|---|
| `/manage` (`index.tsx`) | `Page title=""` + `Hero` | display only | venue tile | none |
| Heute (`home.tsx`) | `Page wide` + `Hero` + `Columns` | setup: display only. running: bar title AND display | filled "Deal für heute" at the page end | deal switch saves at once, toast + undo |
| Heute, staff (`home.tsx:253`) | `Page title=""` + `Hero` | display only | none | none |
| Programm (`content/events.tsx`) | `Page` | bar | "Neues Event" row, last on the page | skip button in row, error line above list |
| Serien (`content/series.tsx:59`) | `Page` | bar | "Neue Serie" row, last in the list | none |
| Event form (`content/event.tsx`) | `FormScreen` + preview | bar ("Event bearbeiten") | pinned submit + "Als Entwurf speichern" | whole form; create ends on `Done`, edit toasts and goes back |
| Deal form (`content/deal.tsx`) | `FormScreen` + preview | bar | pinned submit + draft | same, plus a switch that saves at once |
| Series form (`content/series.tsx:119`) | `FormScreen` + preview | bar (the series' own name on edit) | pinned submit, no draft | same |
| Place (`place.tsx`) | `Page` + `PlaceTile` | bar | none | per fact, in `/fact` |
| Fact editor (`facts/editor.tsx`) | modal `Page` (native), `Sheet` (web) | bar = fact label | "Speichern" in the content flow, off until touched | one fact; toast + undo; closes |
| Team (`team.tsx`) | `Page` | bar | "Einladen" row in its own section | sheets (routes), toast |
| Activity (`activity.tsx`) | `Page` | bar | "Alle gelesen" tonal button | none |
| Redemptions (`redemptions.tsx:198`) | `Page` + `Block`s | bar + editorial blocks | none | none |
| Costs (`costs.tsx`) | `Page` | bar | none | none |
| Guide (`guide.tsx`) | `Page` + `Block`s | bar + editorial blocks | tonal links | none |
| Messages (`messages.tsx`) | `ChatFrame` | custom `headerTitle` view | `MessageBar` | send |
| Join (`join.tsx`) | `Page` + inline `Submit` | bar | filled submit in the content flow | toast, then the card |
| Claim (`claim.tsx`) | `FormScreen` | bar | pinned submit | closing page `Sent`, no toast |
| Terms gate (`venue/terms.tsx`) | `Page` + `VisibleCenter` | bar | inline `Submit` | none |

### Titles and page scaffold

#### "Heute" shows a bar title and a display title once the venue is running
- **A:** Setting up: `Page title=""` and the venue name as `Hero` (`manage/home.tsx:529-530`). `/manage` and the staff view do the same (`manage/index.tsx:39-41`, `manage/home.tsx:253-254`).
- **B:** Running: the bar carries the venue name and the `Hero` says "Heute" (`manage/home.tsx:528-530`, the comment says so).
- **Rule:** `manage/README.md:30` "Never both, never none"; `ScreenTitle` usage card "never next to a native bar title" (`docs/design/COMPONENTS.md:123`).
- **Suggest:** One state. Keep the display title, leave the bar empty; the venue name can be the `Hero` line.
- **Severity:** high

#### Editorial `Block` headers on pushed pages that already have a bar title
- **A:** Redemptions and guide build the page from `Block` (display-font header): `manage/redemptions.tsx:211,214,226`, `manage/guide.tsx:48,61,74,93,106,119`.
- **B:** Place, team, activity and costs use `Section title` or a group `SectionHeader`: `manage/team.tsx:80,104,131`, `manage/costs.tsx:52,67,86,89`, `manage/reports.tsx:133`.
- **Rule:** `manage/README.md:44` "`Block`: a titled part of an overview page. Rows, settings and forms use `Section`."
- **Suggest:** Group level on every pushed page; `Block` only on the three overview pages.
- **Severity:** medium

#### A whole-screen message is top-aligned `Message` in most places, centred in one
- **A:** Not found, error, done, sent, ended series and the empty venue list put `Message` at the top of a `Page`: `manage/page.tsx:89-95`, `manage/layout.tsx:79-81`, `manage/content/shared.tsx:95-104`, `manage/claim.tsx:32-34`, `manage/content/series.tsx:105-112`, `manage/index.tsx:43`.
- **B:** The terms gate centres it with `VisibleCenter` (`manage/venue/terms.tsx:37-40`). Consumer screens use `ScreenMessage` (`src/screens/round/page.tsx:64`, `src/screens/invite/index.tsx:59`).
- **Rule:** `ScreenMessage` usage card: "A screen that has nothing but its message" (`docs/design/COMPONENTS.md:122`); `Message` "not: the whole screen".
- **Suggest:** `ScreenMessage` inside `PageState`, `Done`, `Sent`, `ManageError`.
- **Severity:** medium

#### Three ways to draw the leading button of a first page
- **A:** Tab roots and `/manage` on iOS use the bar's own button (`Stack.Toolbar`): `manage/venue/shell.tsx:27-35`, `manage/index.tsx:23`.
- **B:** The fact editor on iOS sets `headerLeft` with our `IconButton` (`manage/facts/editor.tsx:53`). Android and web use `headerLeft` too (`manage/layout.tsx:41-44`, `manage/venue/shell.tsx:125`).
- **Rule:** `manage/venue/shell.tsx:24-25` (comment: on iOS the bar's own round button); `docs/design/PLATFORMS.md:28` "Header actions: `Stack.Toolbar` buttons".
- **Suggest:** `BarLeading` in the fact editor too.
- **Severity:** low

#### Wide web: three different layouts across venue pages
- **A:** Heute is two columns (`manage/home.tsx:538-552`); forms with a preview are form + preview (`src/components/form.tsx:717,781-788`).
- **B:** Every other page stays one phone-width column: `Page` without `wide` in `manage/content/events.tsx:142`, `manage/place.tsx:118`, `manage/redemptions.tsx:210`, `manage/team.tsx:79`, `manage/claim.tsx:43` (form without `aside`). No venue list has list + detail.
- **Rule:** `docs/tech/MANAGE.md:161` "wide web gets list + detail side by side" vs `docs/design/COMPONENTS.md:177` (side-by-side is the admin's). The two docs disagree for the venue.
- **Suggest:** Decide it in the docs; at least Programm (week + day list) and Place could take `wide`.
- **Severity:** low

#### Not-found goes to three different places under the same label
- **A:** Deal: label "Mein Place", goes to the venue's Heute (`manage/content/deal.tsx:73-74`).
- **B:** Guide and claim: the same label, goes to `/manage` (`manage/guide.tsx:36`, `manage/claim.tsx:28`). Event and series go to their list with the list's name (`manage/content/event.tsx:66-67`, `manage/content/series.tsx:97-98`).
- **Rule:** none written
- **Suggest:** Back to the list the item belongs to, named as that list.
- **Severity:** low

#### Cross-tab links: some land over the tab's root, some do not
- **A:** With `withAnchor`: `manage/home.tsx:108,227,296`, `manage/activity.tsx:128`, `manage/reports.tsx:142`, `manage/place.tsx:138` (costs, same tab).
- **B:** Without, although the target is in another tab: deal form to guide (`manage/content/deal.tsx:273`), costs to messages (`manage/costs.tsx:94`), place to messages (`manage/place.tsx:130`), guide's buttons to event/deal/redemptions/activity (`manage/guide.tsx:39`). There the page is the stack's first screen and gets the replace-style leading button (`manage/venue/shell.tsx:124-125,137`) instead of a real back.
- **Rule:** comment in `src/app/manage/[org]/(place)/_layout.tsx:3`
- **Suggest:** One `go()` helper for the venue that always passes `withAnchor`.
- **Severity:** medium

### Lists

#### Four row shapes for one event
- **A:** Programm: thumbnail, meta line, title, badges (`manage/content/events.tsx:52-59`).
- **B:** Heute: time stub (`manage/home.tsx:423,459`). Series form dates: title only (`manage/content/series.tsx:221-231`). "Aus früherem Event": title + subtitle, no leading (`manage/content/event.tsx:94`).
- **Rule:** `docs/design/README.md:28` "One of each"
- **Suggest:** The stub row where the time matters (today, a series' dates), the thumbnail row in lists and templates.
- **Severity:** medium

#### A deal row has no leading on Heute but an icon everywhere else
- **A:** Heute's deal list: `ListRow` without icon (`manage/home.tsx:480`).
- **B:** Waiting deals and the 30-day list: `icon="deal"` (`manage/home.tsx:426`, `manage/redemptions.tsx:231`). `ThumbIcon` is documented for "deals, series, people" (`manage/page.tsx:256`) but only the venue list uses it (`manage/index.tsx:51`); series use `icon="repeat"` (`manage/content/series.tsx:72`).
- **Rule:** `manage/README.md:49` "`Thumb` / `ThumbIcon` are the one thumbnail"; owner: every row has an icon.
- **Suggest:** `icon` on every picture-less row; drop `ThumbIcon` or use it for all three.
- **Severity:** low

#### Long lists: two are paged, the rest mount everything
- **A:** Activity and redemptions use `useShown` / `MoreRow` (`manage/activity.tsx:97,164`, `manage/redemptions.tsx:111,154`).
- **B:** The Programm's filter list (up to 100 upcoming, 50 past, see the comment at `manage/content/events.tsx:115`) mounts all rows with thumbnails (`manage/content/events.tsx:237-246`). Series, the deals on Heute and the per-deal list are unbounded too (`manage/content/series.tsx:69`, `manage/home.tsx:478`, `manage/redemptions.tsx:228`).
- **Rule:** `manage/README.md:53` "a long list mounts its first rows only"
- **Suggest:** `useShown` in the Programm's filter list first.
- **Severity:** medium

#### "Neu" sits in five different places, and never as a FAB
- **A:** Last row of the list's section: series, links (`manage/content/series.tsx:80`, `manage/links.tsx:127`). Own section under the list: Programm, team (`manage/content/events.tsx:271-275`, `manage/team.tsx:97-101`).
- **B:** Tonal buttons at the page end on Heute (`manage/home.tsx:518-521`); inside the day's section (`manage/content/events.tsx:256,263`). The admin lists put it first, and on Android phones as a `Fab` (`manage/admin/panes.tsx:231`); no venue list has one.
- **Rule:** `docs/design/PLATFORMS.md:42` "Dashboard lists: `AdminScreen` `add` (Android phone: a FAB; elsewhere the 'Neu' row)"; `docs/design/AUDIT.md:35`.
- **Suggest:** First row of the list on iOS and web, `Fab` on Android, for Programm, Serien and Team.
- **Severity:** medium

#### Three looks for an "add" row
- **A:** Plus as the leading icon, navigation chevron at the end: `manage/content/events.tsx:256,263,273`, `manage/content/series.tsx:80`.
- **B:** Plus at the end only: `manage/content/lineup.tsx:101`, `manage/hours.tsx:68,198`. Plus at both ends: `manage/team.tsx:99`, `manage/links.tsx:127`. The consumer app uses the thing's icon in front and the plus at the end (`src/screens/round/index.tsx:136`, `src/screens/round/page.tsx:242`), as `manage/join.tsx:277` does.
- **Rule:** `docs/design/COMPONENTS.md:208` (`accessory`: `add` for a row that doesn't open a page)
- **Suggest:** The consumer variant: the object's icon leading, `accessory="add"`.
- **Severity:** low

#### Empty lists: `Message` in some, a grey footnote in others
- **A:** `Message` with a next step: `manage/content/events.tsx:234,260`, `manage/home.tsx:463,487`, `manage/activity.tsx:154`.
- **B:** A `Section` footer as the empty state: series (`manage/content/series.tsx:68`), templates (`manage/content/event.tsx:84`). `Message` without a next step: `manage/redemptions.tsx:187,220`. A hand-built card (illustration, title, body, button): `manage/recap.tsx:159-180`.
- **Rule:** `docs/design/README.md:71` rule 12 (empty with a next step); `Message` card "never bare grey text" (`docs/design/COMPONENTS.md:238`).
- **Suggest:** `Message` with an action in the series list; give the redemption empties a step ("Deal anlegen" / the guide).
- **Severity:** medium

#### The second action of a row: three patterns
- **A:** A tonal button as the row's trailing, inside a row that is itself pressable: "Duplizieren" and "Fällt aus" (`manage/content/events.tsx:244,254`, `manage/content/series.tsx:226-229`).
- **B:** Buttons in a strip under the row: open invites (`manage/team.tsx:106-125`). A sheet that the row opens: members, links (`manage/team.tsx:88`, `manage/links.tsx:125`). The documented expander `ExpandRow` + `Tray` (`manage/page.tsx:269-286`) is used by none of them.
- **Rule:** `ListRow` card "One action per row" (`docs/design/COMPONENTS.md:88`); `manage/README.md:49` "`ExpandRow` + `Tray` is the one expander".
- **Suggest:** The row opens a sheet with its actions (as members do), for invites and for skip / duplicate.
- **Severity:** medium

#### Members open a sheet, invites on the same page carry inline buttons
- **A:** Member row opens `/team-member` (`manage/team.tsx:83-89`, comment "the list stays a list").
- **B:** Invite row is not pressable and has "Link teilen" and "Zurückziehen" under it (`manage/team.tsx:107-124`).
- **Rule:** none written (same page)
- **Suggest:** The invite row opens the invite sheet, which already shows the code; put "Zurückziehen" there.
- **Severity:** low

#### The Programm filter is form chips, not the filter control
- **A:** `PickOne` (`ChoiceChips`) inside a `Section` as the list filter (`manage/content/events.tsx:143-144`).
- **B:** The documented filter of dashboard lists is `MenuPill`; views of one list are `Segmented` (`docs/design/COMPONENTS.md:93,127`). `ChoiceChips` is "not: a filter over a list" (`docs/design/COMPONENTS.md:41`).
- **Rule:** the three usage cards above
- **Suggest:** `MenuPill` ("Alle / Live / In Prüfung / Entwürfe / Vergangene").
- **Severity:** low

#### The week strip is a local copy of the day picker
- **A:** Programm hand-builds seven `Touchable` day cells with its own highlight, its own `haptic.select()` and a mirrored chevron for "back" (`manage/content/events.tsx:147-150,166-210`).
- **B:** The app's day picker is `DayStrip`, which owns highlight and haptic (`docs/design/COMPONENTS.md:45,209`).
- **Rule:** `docs/design/README.md:116` "The Local Copy"; haptics owned by the control (`docs/design/README.md:36`).
- **Suggest:** Extend `DayStrip` with a count dot and a week step, or move this into a shared `WeekStrip`.
- **Severity:** low

#### Skipping a series date reports its error in two different places
- **A:** Programm: a `StatusLine` above the rows (`manage/content/events.tsx:224`).
- **B:** Series form: the same `SkipButton` uses the form's `run`, so the error shows above the pinned submit, far from the row (`manage/content/series.tsx:228` with `:124,194`).
- **Rule:** `manage/README.md:35` "A row action in a list without a form: `useRowAction`" (error as a toast).
- **Suggest:** `SkipButton` takes `useRowAction` itself.
- **Severity:** low

#### Rows used as plain text
- **A:** Role explanations, the "not public" note, the costs promises and the terms points are `ListRow`s without an action: `manage/team.tsx:131-135`, `manage/place.tsx:179`, `manage/costs.tsx:54-63`, `manage/venue/terms.tsx:43`.
- **B:** The same kind of explanation is an `InfoCard` elsewhere: `manage/guide.tsx:20`, `manage/redemptions.tsx:98`, `manage/content/deal.tsx:268`.
- **Rule:** `docs/design/COMPONENTS.md:238` "never a row used as text"
- **Suggest:** `InfoCard` (or a `Section` footer) for explanations.
- **Severity:** low

#### Rows without an icon
- **A:** With an icon: `manage/place.tsx:137-139,173-175`, `manage/index.tsx:62-69`, `manage/home.tsx:77,426,429`.
- **B:** Without: members, invites and roles (`manage/team.tsx:84,107,133`), deals on Heute (`manage/home.tsx:480`), "Wieder stattfinden lassen" (`manage/content/event.tsx:307`), series dates (`manage/content/series.tsx:221`), "Wie oft pro Gast" (`manage/content/deal.tsx:415`). Consumer settings rows all carry one (`src/screens/account/index.tsx:152-171`, `src/screens/account/mine.tsx:108-162`).
- **Rule:** owner preference "every settings row has an icon"
- **Suggest:** Add icons; people get `AvatarStack` (see below).
- **Severity:** low

#### Links as `href` in some rows, `router.push` in their neighbours
- **A:** `href`: `manage/index.tsx:68`, `manage/place.tsx:173`, `manage/content/event.tsx:305`, `manage/content/deal.tsx:452`, `manage/join.tsx:296`.
- **B:** `onPress` + `router.push` in the same sections: `manage/index.tsx:66,69`, `manage/place.tsx:137-139`, `manage/content/event.tsx:231`.
- **Rule:** already open in `docs/design/AUDIT.md:25`; listed here because the dashboard mixes both within one section.
- **Suggest:** `href` everywhere a row only navigates.
- **Severity:** low

### Editors: event, deal, series

#### Draft exists for events and deals, not for series
- **A:** "Veröffentlichen" + "Als Entwurf speichern": `manage/content/event.tsx:198-200`, `manage/content/deal.tsx:246-248`.
- **B:** Series: one button "Serie anlegen", no draft (`manage/content/series.tsx:189-194`).
- **Rule:** none written
- **Suggest:** Same pair on series, or say in the form why not.
- **Severity:** medium

#### Section order differs between the three forms
- **A:** Event and series: title, description, place, templates (`manage/content/event.tsx:236-275`, `manage/content/series.tsx:237-257`).
- **B:** Deal: templates first, then title and description, then place (`manage/content/deal.tsx:281-291`). The title group is "Das Wichtigste" on event and deal (`event.tsx:236`, `deal.tsx:287`) and untitled on series (`series.tsx:237`).
- **Rule:** none written
- **Suggest:** Templates first in all three (they fill what follows), then one titled basics group.
- **Severity:** low

#### The description is a different control in the deal form
- **A:** Event, series and place use `DescriptionField` (counter near the limit, "Entwurf schreiben"): `manage/content/event.tsx:256`, `manage/content/series.tsx:240`, `manage/facts/controls.tsx:87`.
- **B:** Deal: a plain multiline `Field` inside the basics group (`manage/content/deal.tsx:289`).
- **Rule:** `manage/description.tsx:1-2` "One component, so every form writes it the same way"
- **Suggest:** `DescriptionField` in the deal form (without the draft button if deals get none).
- **Severity:** low

#### Duplicate, delete and "more" differ per object
- **A:** Duplicate: a row in event and deal forms (`manage/content/event.tsx:305`, `manage/content/deal.tsx:452`), plus a button in the Programm only under the "Vergangene" filter (`manage/content/events.tsx:244`).
- **B:** Series: none. Delete: event only as a draft (`event.tsx:315,328`), deal only when not active and then simply absent (`deal.tsx:456`), series "beenden" (`series.tsx:286`). A cancelled event has no destructive action at all.
- **Rule:** none written
- **Suggest:** Where delete is not possible, keep the row and say why ("Erst pausieren"), as the switch's hint does.
- **Severity:** medium

#### The cancel reason is a field on the form, not asked with the action
- **A:** "Event absagen" reads its reason from a `Field` that always sits above the danger section (`manage/content/event.tsx:318-325`).
- **B:** Other reasons are asked on their own surface when the action is taken (`manage/admin/actions.tsx:55-60` `ReasonForm`; member removal asks in its sheet, `manage/team-sheets.tsx:75-92`).
- **Rule:** `manage/README.md:53` "input never sits inside a … read page (sheet for short)"; owner: editors on their own surface.
- **Suggest:** `ReasonForm` in a sheet from "Event absagen".
- **Severity:** medium

#### One form, three save models, no visible difference
- **A:** The form's fields save with the pinned submit (`manage/content/event.tsx:196-203`).
- **B:** Inside the same scroll: links save at once through sheets (`manage/content/event.tsx:302`, `manage/links.tsx:93,79`); the admin ranking has its own "Einordnung speichern" button (`manage/content/rank.tsx:60`); the deal's "Aktiv" switch saves on the tap (`manage/content/deal.tsx:276-280`); "Fällt aus" in the series form saves at once (`manage/content/series.tsx:228`).
- **Rule:** `FormScreen` card "One filled submit" (`docs/design/COMPONENTS.md:76`)
- **Suggest:** Things that save on their own leave the form: a row to their own page or sheet, as the place tile does.
- **Severity:** medium

#### A sub-item is edited in place in one section and in a sheet in the next
- **A:** Acts unfold their fields inside the list, closed with a plain "Fertig" (`manage/content/lineup.tsx:59-99`). Hours spans and special days too (`manage/hours.tsx:126-144,168-197`).
- **B:** A link in the same event form opens a sheet (`manage/links.tsx:125,129`).
- **Rule:** owner: editors on their own surface, never appended into a card; `manage/README.md:53`.
- **Suggest:** An act opens a sheet (name, time, stage), like a link.
- **Severity:** medium

#### "Mehr Angaben" is a button that cannot be closed; the other expander is a row
- **A:** Tonal button, one way: `manage/content/event.tsx:298`, `manage/content/deal.tsx:447`, `manage/content/series.tsx:277`. In the deal form it also adds price fields to tiers far above it (`deal.tsx:340-341`).
- **B:** "Aus früherem Event" and hours use `ExpandRow`, which toggles (`manage/content/event.tsx:85`, `manage/hours.tsx:117-124`).
- **Rule:** `manage/README.md:49` "the one expander"
- **Suggest:** `ExpandRow` for "Mehr Angaben".
- **Severity:** low

#### Removing a draft sub-item: a labelled red button or a bare trash icon
- **A:** `DangerButton` with words: tier, hours span, picture (`manage/content/deal.tsx:343`, `manage/hours.tsx:61`, `manage/image.tsx:93`).
- **B:** Icon-only red trash: act, special day (`manage/content/lineup.tsx:87-96`, `manage/hours.tsx:156-163`).
- **Rule:** none written (both skip `confirm()` on purpose, `lineup.tsx:85`)
- **Suggest:** `DangerButton` with its label everywhere.
- **Severity:** low

#### A section's own button with its error: helper in some, hand-built in one
- **A:** `Submit` (error line above, glide): picture upload, special day, ranking (`manage/image.tsx:74`, `manage/hours.tsx:185`, `manage/content/rank.tsx:60`).
- **B:** `DescriptionField` rebuilds it from `StatusLine` + `Animated.View` + `Button` (`manage/description.tsx:61-67`).
- **Rule:** `manage/README.md:46`
- **Suggest:** `Submit variant="tonal"` there too.
- **Severity:** low

#### When a save is not possible: four behaviours
- **A:** The button stays live and the reason shows on submit: event, deal, series, join (`manage/content/event.tsx:160-170`, `manage/content/deal.tsx:168-176`).
- **B:** The button is off with no reason: fact editor, e.g. a one-letter name (`manage/facts/editor.tsx:94` with `manage/facts/place.tsx:106`). Off with the reason above: special day (`manage/hours.tsx:188-189`). Hidden until changed: a link's title (`manage/links.tsx:61`). Field errors also appear at three moments: while typing (`manage/image.tsx:89`), at once for a doubled tier (`deal.tsx:300`), after the first try for an empty perk (`deal.tsx:313`).
- **Rule:** `docs/design/COMPONENTS.md:201` "Primary not ready: `disabled`"; none on telling why.
- **Suggest:** Disabled plus a `StatusLine` note that names what is missing.
- **Severity:** medium

#### Leave guard and "Verwerfen" exist only on some editors
- **A:** Asks before unsaved input is lost: event, deal, series, fact editor (`manage/content/event.tsx:148`, `deal.tsx:137`, `series.tsx:144`, `manage/facts/kit.tsx:94`).
- **B:** No guard: join form, claim form, a link's title (`manage/join.tsx:164-219`, `manage/claim.tsx:43`, `manage/links.tsx:51`). A visible "Verwerfen" button exists only in the join edit and the special day (`manage/join.tsx:215`, `manage/hours.tsx:194`).
- **Rule:** `manage/README.md:75` (`useLeaveGuard`)
- **Suggest:** `useLeaveGuard` in join and claim.
- **Severity:** low

#### The busy button: label swap or spinner only
- **A:** Label turns into "Wird gespeichert …": `src/components/form.tsx:770`, `manage/page.tsx:163`, `manage/facts/editor.tsx:94`.
- **B:** Label stays, only `busy`: sheet buttons and the draft button (`manage/team-sheets.tsx:44`, `manage/links.tsx:102`, `manage/description.tsx:65`).
- **Rule:** none written
- **Suggest:** `busy` alone; let `Button` own the look.
- **Severity:** low

#### Picking a number or one option: no single control
- **A:** Number: `Stepper` for "per guest" (`manage/content/deal.tsx:418`), a number-pad `Field` for the cap in the same section (`deal.tsx:430`), preset chips for group size, ages, duration (`deal.tsx:305`, `manage/content/shared.tsx:241`, `manage/content/series.tsx:272`).
- **B:** One of two or three: `Segmented` (`manage/content/shared.tsx:230`, `series.tsx:260`) vs single chips for open / closed where one is always picked (`manage/hours.tsx:173-182`). Templates: the event's chip cannot be unpicked (`shared.tsx:206-209`), the deal's can (`deal.tsx:283`).
- **Rule:** `Segmented` card (`docs/design/COMPONENTS.md:127`)
- **Suggest:** `Segmented` for the special day's closed / other times; `PickOne` for both template rows.
- **Severity:** low

### Status, review and gated UI

#### The "Aktiv" switch behaves differently on Heute and in the deal form
- **A:** Heute: optimistic, toast "… läuft / ist pausiert" with undo, error as a toast; hidden while the deal waits for review (`manage/home.tsx:366-390,482`).
- **B:** Deal form: no toast, no undo, error in the form's line above the submit; shown for a deal in review too (`manage/content/deal.tsx:220-231,276-280`).
- **Rule:** `docs/design/COMPONENTS.md:255` (saved while you stay: toast). `docs/design/AUDIT.md:31` knows only the hidden switch on home.
- **Suggest:** One `useDealSwitch` hook with home's behaviour, used by both.
- **Severity:** high

#### "Abgelehnt" and "In Prüfung" look the same in lists, and join inverts the emphasis
- **A:** `reviewBadge`: pending and rejected both `tone: 'default'` (`src/components/form.tsx:798`), used in `manage/content/events.tsx:49`, `manage/home.tsx:459,480`, `manage/content/series.tsx:75`.
- **B:** Join's decided requests: rejected is `muted`, approved `default` (`manage/join.tsx:291-294`). On Heute and in forms rejected is a red-bordered `InfoCard` (`manage/home.tsx:413`, `manage/content/shared.tsx:44-50`).
- **Rule:** none written
- **Suggest:** A third badge tone for "needs you" (rejected), used by both.
- **Severity:** medium

#### A series in review or rejected never shows on Heute
- **A:** "Braucht dich" and "Bei uns in Prüfung" list events, deals and place changes (`manage/home.tsx:309-339,422-430`).
- **B:** Series carry the same review state (`manage/content/series.tsx:75,212`) but are only visible in the Serien list, two taps from Programm.
- **Rule:** `docs/tech/MANAGE.md:28` (event, deal or series go to review alike)
- **Suggest:** Add series to both blocks.
- **Severity:** medium

#### A rejected item offers its fix differently per object
- **A:** Event and deal on Heute: card with the button "Anpassen und neu einreichen" (`manage/home.tsx:413`).
- **B:** Place: a card without a button, the hint points at the cells (`manage/place.tsx:161-168`). In a form: card without a button, the submit is the action (`manage/content/shared.tsx:37-50`).
- **Rule:** none written
- **Suggest:** The place card links to the rejected fact's editor (`factHref`), as the status card does (`manage/home.tsx:119`).
- **Severity:** low

#### What a viewer may not do: hidden, inert or explained
- **A:** Hidden: invite section and member sheets for non-owners (`manage/team.tsx:88,97`), guide buttons for staff (`manage/guide.tsx:70,85,116,127`), delete on an active deal (`manage/content/deal.tsx:456`), the tabs for staff (`manage/venue/shell.tsx:71`).
- **B:** Inert without a word: a locked fact cell, same look minus the chevron (`manage/facts/kit.tsx:213-215`, `manage/facts/place.tsx:119,170`). Explained: "Noch nicht öffentlich" with its hint, the "visible" step (`manage/place.tsx:179`, `manage/home.tsx:181-185`).
- **Rule:** `docs/tech/MANAGE.md:22` "The UI hides" (about protection, not about telling)
- **Suggest:** Hide what a role never gets; explain what is only blocked right now (delete, pin, website: "setzen wir").
- **Severity:** low

### Place tile vs forms

#### The same kind of edit has undo on the place, none on event, deal or series
- **A:** A fact save toasts with undo and closes (`manage/facts/kit.tsx:104-107`).
- **B:** A form save toasts without undo (`manage/content/event.tsx:176-178`, `manage/content/shared.tsx:86`); a create ends on the `Done` page (`shared.tsx:92-106`).
- **Rule:** documented split (`docs/tech/MANAGE.md:107-108`); the undo difference is not.
- **Suggest:** Accept, or move the event to fact cells as the admin already has (`manage/facts/event.tsx`).
- **Severity:** low

#### The fact editor's buttons scroll with the content; every other form pins them
- **A:** `FormScreen` pins the submit bar (`src/components/form.tsx:755-772`); the web fact editor pins too (`manage/facts/editor.tsx:40-46`).
- **B:** Native fact editor: status and buttons at the end of the scroll (`manage/facts/editor.tsx:57-63`), so the hours editor's "Speichern" is below seven weekdays and the special days. Join and the terms gate also keep the submit in the flow (`manage/join.tsx:208`, `manage/venue/terms.tsx:48`).
- **Rule:** `FormScreen` card "the one filled submit pinned at the bottom" (`docs/design/COMPONENTS.md:76`)
- **Suggest:** `Frame` pins its actions on native as `FormScreen` does.
- **Severity:** medium

#### Single-choice facts save on tap, the same choice in a form waits for submit
- **A:** Setting and price level close and save on the tap (`manage/facts/place.tsx:188,194`).
- **B:** The same `SegmentedRow` for an event's setting is part of the form (`manage/content/shared.tsx:230`). Other single choices in the fact editor (categories, tags) need "Speichern" (`manage/facts/place.tsx:126,133`).
- **Rule:** `docs/design/COMPONENTS.md:40` (chips that save on tap) vs form rules; none for the mix
- **Suggest:** Accept for forms; in the fact editor say "wird sofort gespeichert" under an instant control.
- **Severity:** low

### Sheets and confirms

#### Link sheets are `SheetHost` with a form inside
- **A:** Team sheets are sheet routes, with the reason written down (`manage/team-sheets.tsx:1-2`).
- **B:** "Link hinzufügen" and a link's settings are `SheetHost` with a `Field` (`manage/links.tsx:54-83,96-107`).
- **Rule:** `SheetHost` card "not: a sheet with a form: its drag gesture is jumpy" (`docs/design/COMPONENTS.md:132`)
- **Suggest:** Sheet routes (`/link-add`, `/link`), as team.
- **Severity:** medium

#### The link sheet has three actions and two save models
- **A:** Sheet rule: one filled primary, at most one quiet alternative, destructive last (`docs/design/COMPONENTS.md:197`); followed by `manage/team-sheets.tsx:44,98`.
- **B:** Link sheet: filled "Speichern" (only once the title changed) + tonal "Öffnen" + red "Entfernen", and its switches save at once with a toast while the title waits for the button (`manage/links.tsx:61-73,77-80`).
- **Rule:** as above
- **Suggest:** "Öffnen" becomes a row in the sheet's section; title saves on blur or gets its own sheet.
- **Severity:** low

#### Removing a member asks inside the sheet; everything else uses `confirm()`
- **A:** `confirm()`: revoke invite, leave team, remove link, delete, cancel (`manage/team.tsx:63,116`, `manage/links.tsx:71`, `manage/content/event.tsx:324,328`). The link sheet closes itself first to make room (`manage/links.tsx:69-71`).
- **B:** Member removal swaps the sheet's body for a second state with a `tonal` destructive button (`manage/team-sheets.tsx:75-92`). The consumer crew list removes a person with a red plain button and `confirm()` (`src/screens/crew/index.tsx:150-163`).
- **Rule:** `docs/design/COMPONENTS.md:195` (confirm is `confirm()`), `:197` (destructive as red plain text). `docs/tech/MANAGE.md:42` documents the exception.
- **Suggest:** `confirm()` after closing, as links do; or make "ask in place" the documented pattern for every sheet.
- **Severity:** low

### Feedback

#### Row actions hand-roll haptic and toast instead of `useRowAction`
- **A:** `useRowAction`: revoke invite, role change, links, nudge (`manage/team.tsx:120`, `manage/team-sheets.tsx:99`, `manage/links.tsx:79`, `manage/join.tsx:140`).
- **B:** By hand: "Alle gelesen" swallows its error (`manage/activity.tsx:131-139`), the deal switch on Heute (`manage/home.tsx:366-390`), the last-owner check (`manage/team.tsx:60-61`), copy link (`manage/place.tsx:154-157`), marking one notice read (`manage/activity.tsx:126`).
- **Rule:** `manage/README.md:35`
- **Suggest:** `useRowAction` in activity and place.
- **Severity:** low

#### Join ends with a toast, claim with a closing page
- **A:** Join: toast, then the request card; inline `Submit`, legal note under the button (`manage/join.tsx:184-188,208-216`).
- **B:** Claim: `FormScreen` with pinned submit, legal note in the form, then the `Sent` page with "Fertig" and no toast (`manage/claim.tsx:30-36,43-49`, `manage/join.tsx:44-57`).
- **Rule:** `docs/tech/MANAGE.md:140` "After sending there is no closing page: the toast, then the card"; `docs/design/README.md:32` "No Done pages".
- **Suggest:** Claim sends, toasts and goes to `/manage/join`, where the card already shows a waiting claim.
- **Severity:** medium

### Against the consumer app

#### People have a face in the app, none in the team list
- **A:** Crew members: `AvatarStack` as the row's leading (`src/screens/crew/index.tsx:147-149`). The dashboard does it for us (`manage/costs.tsx:91`, `manage/messages.tsx:23`).
- **B:** Team members: name and role only (`manage/team.tsx:84-89`).
- **Rule:** `AvatarStack` card (`docs/design/COMPONENTS.md:29`)
- **Suggest:** `AvatarStack names={[name]}` leading.
- **Severity:** low

#### Our two names are typed twice
- **A:** The chat uses the shared `TEAM` list (`manage/messages.tsx:18,23`).
- **B:** Costs types `['Felix', 'Leon']` (`manage/costs.tsx:91`).
- **Rule:** `docs/design/README.md:28` "One of each"
- **Suggest:** `ChatFaces` in costs.
- **Severity:** low

#### Sharing the place's page is two hand-wired rows
- **A:** The app shares through `ShareButton`, which owns sheet, copy toast and haptic (`docs/design/COMPONENTS.md:129`).
- **B:** Place tab: a "Teilen" row and a "Link kopieren" row with their own `useShareLink` / `copyLink` + toast (`manage/place.tsx:153-157,174-175`). The invite sheet uses a `Button` with `useShareLink` (`manage/team-sheets.tsx:53`).
- **Rule:** `ShareButton` card
- **Suggest:** One "Teilen" row; a desktop copies by itself (`docs/design/PLATFORMS.md:91`).
- **Severity:** low

#### The explanatory card grid on Costs is a local card
- **A:** A count with its label is `StatTile` in `StatTiles` (`manage/redemptions.tsx:189-193`, `manage/recap.tsx:172-175`); an explanation is `InfoCard` (`manage/guide.tsx:20`).
- **B:** "Was bleibt kostenlos" builds four cards with an icon disc, headline and caption by hand (`manage/costs.tsx:69-82`).
- **Rule:** `docs/design/README.md:116` "The Local Copy"; `manage/README.md:50`
- **Suggest:** `InfoCard` (or `StatTile` for the three counts).
- **Severity:** low

#### The expander's chevron turns in the app and stands still in the dashboard
- **A:** A place page's hours row: chevron turns on `spring.fast` (`docs/design/COMPONENTS.md:243`).
- **B:** `ExpandRow`: a fixed `chevronDown` (`manage/page.tsx:274`).
- **Rule:** already a known limit in `docs/tech/MANAGE.md:157`; listed for completeness.
- **Suggest:** Share the turning chevron.
- **Severity:** low

### Notes

- `usePlaceFields` in `manage/place.tsx:43-93` has no caller left (the long place form is gone); its comment at `:25` still names two place forms.
- The join steps are declared twice with the same content (`manage/layout.tsx:18-22`, `manage/join.tsx:37-41`).
- `VenueReports` is mounted on two tabs (`manage/activity.tsx:150`, `manage/place.tsx:135`).
- Unverified: the sort order of the "Vergangene" filter (server order of `api.manage.events` was not read); how any of this renders on a device.
## Admin, entry and account flows, public web, platform parity

Read-only audit, 2026-12-07. All paths are relative to the repo root. Every finding was read in the code unless marked "unverified". Items already listed in `docs/design/AUDIT.md` are only repeated where the code breaks a written rule (noted).

### Part 1 — Admin: frame, titles, tabs

#### 1. Two of five admin tab roots have a display title, three have a bar title
- **A:** Eingang and Zahlen pass `hero` (display title in the content, blank bar): `src/screens/manage/admin/index.tsx:249-252`, `src/screens/manage/admin/numbers.tsx:237`.
- **B:** Programm, Venues and Mehr keep the bar title: `src/screens/manage/admin/program/index.tsx:98-100`, `src/screens/manage/admin/organizers.tsx:76-78`, `src/screens/manage/admin/more.tsx:57`.
- **Rule:** `panes.tsx:133` says "the inbox shows its title in the display font; every other screen keeps the bar title". COMPONENTS.md "Pushed page, dashboard": bar title only, except overview pages.
- **Suggest:** bar title on all tab roots except Eingang, or `hero` on all five roots. Pick one.
- **Severity:** medium

#### 2. "Neue Mail" and the search page have no search button, the doc says every admin screen has one
- **A:** Every screen passes `section`, which turns the bar's search button on: `src/screens/manage/admin/panes.tsx:203`.
- **B:** `AdminNewMail` passes none: `src/screens/manage/admin/new-mail.tsx:42`. Side effect: its "up" target falls back to Mehr (`panes.tsx:175`, `HOME[section ?? 'more']`) though the route lives in the Eingang tab (`src/app/manage/admin/(inbox)/mail.tsx`).
- **Rule:** ADMIN.md "A search field … sits on every admin screen."
- **Suggest:** `section="inbox"` on new-mail.
- **Severity:** medium

#### 3. The inbox's "add" is not an `add`, so Android gets no FAB there
- **A:** Lists pass `add`, which is the extended FAB on an Android phone and a tonal button elsewhere: `panes.tsx:159,185`; used by `organizers.tsx:79`, `program/index.tsx:101`, `drop.tsx:302`, `replies.tsx:132`, `sources.tsx:162`, `talk.tsx:269`.
- **B:** Eingang passes "Event eintragen" as `accessory`, a tonal button on every platform: `src/screens/manage/admin/index.tsx:254`.
- **Rule:** PLATFORMS.md "Primary action on a screen": extended FAB on Android.
- **Suggest:** `add` on the inbox too.
- **Severity:** low

#### 5. Talk rebuilds the desk layout by hand
- **A:** Other lists let `AdminScreen` draw title, add button, list column and detail pane: `panes.tsx:186-216`.
- **B:** Talk passes `fill` and builds its own columns, divider, `ScreenTitle` and "Neue Mail" button: `src/screens/manage/admin/talk.tsx:41-43,275-303`.
- **Rule:** none written (comment at `talk.tsx:278` explains it).
- **Suggest:** a three-column mode in `AdminScreen`, so paddings and widths cannot drift.
- **Severity:** low

#### 6. A detail page's bar title: the kind in most places, the thing's name in sources
- **A:** Kind in the bar, name in the content (`DetailTitle`, `panes.tsx:299-302`): "Venue" `organizers.tsx:126`, "Event" `program/index.tsx:166`, "Antwort bearbeiten" `replies.tsx:171`, "Drop bearbeiten" `drop.tsx:338`, user `users.tsx:170`.
- **B:** The source's own name in the bar: `src/screens/manage/admin/sources.tsx:200-202`. Flag editor: the flag key as the content title of a modal (`flags/edit.tsx:48,287`).
- **Rule:** `panes.tsx:299` "the bar carries the screen's name".
- **Suggest:** kind in the bar everywhere.
- **Severity:** low

#### 7. Three routing patterns for "list → detail"
- **A:** `ListOrDetail` + `useSelection`: pane on the desk, `…/[id]` page on the phone: organizers, program, drop, replies (`panes.tsx:429-453`).
- **B:** Users: the same route with `?id=`, handled by hand: `src/screens/manage/admin/users.tsx:167-173`. Sources: always a pushed page, also on the desk, no pane: `sources.tsx:149,194-211`. Flags: a root-level modal route: `src/app/flag-edit.tsx`, `src/app/_layout.tsx:147`.
- **Rule:** ADMIN.md / `panes.tsx:96-99` describe A.
- **Suggest:** A for users and sources; see finding 14 for flags.
- **Severity:** medium

### Part 1 — Admin: lists, filters, search, paging, states

#### 8. "Choose a view" is chips in four places and a segmented control in one
- **A:** Chips: inbox lanes `index.tsx:275-279`, venue filters `organizers.tsx:83-84`, program views `program/index.tsx:104-107`, flag kinds `flags/index.tsx:124-128`, venue detail tabs `venues/venue.tsx:231`.
- **B:** `Segmented`: conversations `talk.tsx:246-250`.
- **Rule:** PLATFORMS.md "Segmented switch": dashboard forms; chips are "filter toggles". A single-choice view switch is a segmented switch by that table.
- **Suggest:** `Segmented` for exclusive views with few options (talk, program views, venue tabs); chips for filters that add up.
- **Severity:** medium

#### 9. Filter rows wrap in some screens and scroll sideways in others
- **A:** Wrap: `index.tsx:274`, `organizers.tsx:82` (`Actions`), `log.tsx:126`.
- **B:** Horizontal `ScrollView`: `program/index.tsx:104,110`, `flags/index.tsx:125`.
- **Rule:** COMPONENTS.md "More this way": a scrolling control row gets `ScrollHint` + `EdgeMask`. Neither scrolling row has them.
- **Suggest:** wrap everywhere, or add the scroll hint.
- **Severity:** low

#### 11. Search field position and presence
- **A:** First thing on the page: `organizers.tsx:81`, `users.tsx:180`.
- **B:** Between view chips and filter chips: `program/index.tsx:109`. Not there at all on log, links, sources, replies, flags, drop list (only the global search).
- **Rule:** none written.
- **Suggest:** search first, then views, then filters.
- **Severity:** low

#### 12. "Nothing found" has a reset action in some lists only
- **A:** With a way out: log "Filter zurücksetzen" `log.tsx:147-162`; venues "Alle zeigen" `organizers.tsx:104`; program `onReset` `program/index.tsx:133`.
- **B:** Without: users `users.tsx:187`; venues when a search or city narrows `organizers.tsx:106-111`.
- **Rule:** PLATFORMS.md "Empty state": "one next step".
- **Suggest:** always a reset when a filter or search is on.
- **Severity:** low

#### 13. Row count and "capped" footers
- **A:** Users shows the row count or "capped" as section footer: `users.tsx:189`. Log shows a footer only when capped: `log.tsx:165`. Links puts the count in the section title: `links.tsx:34`.
- **B:** Drop, venues, program, sources, replies show no count.
- **Rule:** none written.
- **Suggest:** footer only when capped (the log's way).
- **Severity:** low

#### 14. List rows: `ItemRow`, tiles, cards and one hand-built row
- **A:** `ItemRow`/`ListRow` in a `Section`: users `users.tsx:194-201`, drop `drop.tsx:312-320`, links `links.tsx:37`, program lists.
- **B:** Tiles: venues `organizers.tsx:42`, sources `sources.tsx:166-174`, flags `flags/index.tsx:194-200`. Cards with a "Bearbeiten" button: replies `replies.tsx:142-153`. Hand-built row from `View` + texts: log `log.tsx:81-102`.
- **Rule:** PLATFORMS.md "Settings / detail rows": "Never hand-build a row." COMPONENTS.md "Dashboard tile".
- **Suggest:** log rows on `ListRow` (`above`, `meta`); replies decided once (cards are argued for in `replies.tsx:162-163`).
- **Severity:** low

#### 15. Detail loading skeleton: `PageSkeleton` vs `ListSkeleton`
- **A:** `PageSkeleton`: place `place.tsx:259,283`, event pane `program/pane.tsx:127,167`, venue `venues/venue.tsx:258`, flag editor `flags/edit.tsx:49`.
- **B:** `ListSkeleton`: drop editor `drop.tsx:286`, reply editor `replies.tsx:119`, source form (with thumbnails) `sources.tsx:208`, user `users.tsx:171`, quick event `quick-event.tsx:183`.
- **Rule:** `src/screens/manage/page.tsx:56,93` "The dashboard's one page skeleton … a detail screen before its form can mount".
- **Suggest:** `PageSkeleton` for every detail.
- **Severity:** low

#### 16. Not-found: the label of the way back
- **A:** The list's name: `replies.tsx:121`, `users.tsx:171`, `sources.tsx:204`.
- **B:** Generic `manage.shell.notice.back`: `drop.tsx:287`, `place.tsx:283`. No action at all: flag gone `flags/edit.tsx:56`.
- **Rule:** `page.tsx:88` "the same message everywhere, with the way back".
- **Suggest:** one label; give the flag editor the action.
- **Severity:** low

#### 17. Date and time are formatted seven ways in the admin area
- **A:** `formatDate, formatTime` joined by hand: `log.tsx:88`, `program/lists.tsx:206`, `drop.tsx:42`.
- **B:** Weekday + date + time `whenText`: `flags/model.ts:110`; date only for "last changed" in the same screen `flags/index.tsx:244` while its log sheet uses `whenText` `flags/index.tsx:340`; `formatLong` `inbox/finds.tsx:37`; `formatShort` `sources.tsx:182`; date only on a report `inbox/cards.tsx:488`; own `Intl.DateTimeFormat` in `talk.tsx:40`, `numbers.tsx:27`, `program/days.tsx:228-231`.
- **Rule:** none written; `src/utils/format.ts` is the one formatter file.
- **Suggest:** one "stamp" helper (date, time) and one relative helper (`talk.tsx:46` `stamp`) in `utils/format.ts`.
- **Severity:** medium

#### 18. The empty state of Links repeats the page title
- **A:** Other empties say what is missing: `drop.tsx:307`, `replies.tsx:137`, `sources.tsx:164`.
- **B:** Links uses the page title as the message title: `links.tsx:27,32` (both `links.edit.admin`).
- **Rule:** PLATFORMS.md "Empty state": witty copy + one next step.
- **Suggest:** an own title and an action.
- **Severity:** low

#### 19. "Mehr": one section without a title
- **A:** Sections "Raus", "Rein", "Leute" have titles: `more.tsx:62,66,75`.
- **B:** The Schalter row sits in an untitled section: `more.tsx:80-82`. The Quellen row uses the `search` icon, the same as the search button: `more.tsx:68`.
- **Rule:** none written.
- **Suggest:** a title ("System"), an own icon for sources.
- **Severity:** low

### Part 1 — Admin: decisions, confirms, wording

#### 20. The same "Zurückgeben" asks for its reason in two different sheets
- **A:** Inbox: `WordsSheet` (saved replies as chips, field "Deine Nachricht", reason required): `inbox/cards.tsx:232-240`.
- **B:** Event pane: `ReasonSheet` (preset reasons, field "Grund", reason optional): `program/pane.tsx:79-89`.
- **Rule:** none written.
- **Suggest:** `WordsSheet` for everything a venue reads (return, hide, cancel, take down); `ReasonSheet` for internal reasons (ban).
- **Severity:** high

#### 21. A reason is required in some "no" sheets and optional in others
- **A:** Required: return in review `cards.tsx:237`, take down `cards.tsx:284`.
- **B:** Optional: return of an awareness claim `cards.tsx:341-348`, decline a request `cards.tsx:451-461`, hide `program/pane.tsx:91-101`, `program/lists.tsx:75-81`.
- **Rule:** none written.
- **Suggest:** required whenever the venue is told.
- **Severity:** medium

#### 22. Request and mail tiles build their buttons by hand instead of `Decide`
- **A:** `Decide` gives order, key hints, the dirty lock and `KeyLine`: `inbox/kit.tsx:91-137`; used by review, look, awareness, report.
- **B:** Request: own `Actions` row `cards.tsx:437-447`. Mail: own row, keys switched off `cards.tsx:599,607-627`. Finds: own `yes`/`no` builders `inbox/finds.tsx:160-161`.
- **Rule:** ADMIN.md "The fact contract" (decisions inside the tile, shared kit).
- **Suggest:** extend `Decide` (extra quiet actions) and use it everywhere.
- **Severity:** medium

#### 23. The "no" button: red in most tiles, grey in finds
- **A:** `variant="plain" tone="destructive"`: `kit.tsx:124`, `cards.tsx:446,610-613`, `program/pane.tsx:64-70`.
- **B:** Plain without tone: `inbox/finds.tsx:160`. In "sagt ab" the roles flip: tonal "Bleibt" and red "Absagen" `finds.tsx:193-194`.
- **Rule:** COMPONENTS.md "Sheet … destructive last as red plain text" (the only written order rule).
- **Suggest:** red only when something is removed or a venue is told no.
- **Severity:** low

#### 24. Icons on decision buttons
- **A:** The positive one has `check`: `kit.tsx:122`, `cards.tsx:441`, `program/pane.tsx:61`, `finds.tsx:161`. The negative one has none: `kit.tsx:124`, `cards.tsx:446`.
- **B:** Positive without icon: `finds.tsx:193`, `program/pane.tsx:69`. Negative with icon: `program/pane.tsx:68` (`cancelled`), `:70` (`eyeOff`), `users.tsx:110-111` (`shield`), `users.tsx:117` (`trash`).
- **Rule:** none written.
- **Suggest:** icon on both or on the positive only; one rule.
- **Severity:** low

#### 26. "Save first" is said three ways and shown two ways
- **A:** Caption text under the buttons: `inbox/kit.tsx:126-132` ("Erst speichern oder verwerfen, dann entscheiden.", `inbox.ts:126`).
- **B:** `StatusLine`: `program/pane.tsx:72-76` ("Speicher oder verwirf erst deine Änderung.", `program.ts:42`); venues "Speicher erst die offene Änderung." (`venues.ts:165`).
- **Rule:** COMPONENTS.md "Error or note: `StatusLine`, directly above the action".
- **Suggest:** one string, `StatusLine`.
- **Severity:** low

#### 28. Where "delete" sits in an editor
- **A:** Set apart with `DangerButton`: source `sources.tsx:321-324`; venue-side forms `src/screens/manage/content/shared.tsx:58`.
- **B:** In the same wrapping row as other actions: reply (next to "Abbrechen") `replies.tsx:106-109`; drop (next to "Planen" and "Jetzt senden", all `flexGrow`) `drop.tsx:205-258`; user (after tonal buttons) `users.tsx:114-129`.
- **Rule:** `page.tsx:170` "A destructive action of a form (remove, leave), set apart".
- **Suggest:** `DangerButton` in every editor.
- **Severity:** medium

#### 29. Some editors have "Abbrechen", most do not
- **A:** No cancel button, back is cancel: drop, source, place, quick event, flag editor.
- **B:** A plain "Abbrechen" (borrowing `account.cancel`): `replies.tsx:107`, `new-mail.tsx:53-60`.
- **Rule:** Sheet rule "No Cancel"; nothing for pages.
- **Suggest:** no cancel button on a page with a back button (the desk has "Zurück" from `panes.tsx:191`).
- **Severity:** low

#### 30. Leave guard on three admin forms only
- **A:** `useLeaveGuard`: place `place.tsx:216`, reply `replies.tsx:66`, new mail `new-mail.tsx:29`; every venue-side form (`content/event.tsx:148`, `deal.tsx:137`, `series.tsx:144`).
- **B:** None: drop editor (`drop.tsx`), source form (`sources.tsx:214-327`), quick event (`quick-event.tsx`), flag editor (`flags/edit.tsx`; its comment at `:169` says closing drops the draft).
- **Rule:** none written; PLATFORMS.md M3 rule 7 allows intercepting back for unsaved input.
- **Suggest:** guard every form.
- **Severity:** medium

#### 31. Admin forms do not use `FormScreen`
- **A:** Venue-side forms: `FormScreen` with its submit bar: `src/screens/manage/content/deal.tsx:244`, `event.tsx:196`, `series.tsx:189`, `claim.tsx:43`.
- **B:** Admin forms: fields in `AdminScreen` plus an inline `Submit`: `replies.tsx:105`, `drop.tsx:201`, `sources.tsx:317`, `new-mail.tsx:51`.
- **Rule:** `page.tsx:31` "Forms use `FormScreen`".
- **Suggest:** decide; if the pane layout forbids `FormScreen`, say so in MANAGE.md.
- **Severity:** low

#### 32. After "Speichern": the page closes, stays, or depends
- **A:** Closes: source `sources.tsx:234` (`onClose`), text sheets `venues/intern.tsx:71`.
- **B:** Stays open on the desk, goes back on the phone: reply `replies.tsx:75`. Stays: drop `drop.tsx:201`.
- **Rule:** AUDIT.md notes the venue side toasts and goes back.
- **Suggest:** toast and stay on the desk, toast and back on the phone (what `done()` in `panes.tsx:118` does); use it in sources too.
- **Severity:** low

### Part 1 — Admin: sheets, editors, menus

#### 33. Forms inside the in-screen `BottomSheet`, against its own usage card
- **A:** The chat's sheets moved to a sheet route because "the form in it drags and types smoothly": `src/screens/manage/admin/chat-sheet.tsx:33-37`, `src/app/_layout.tsx:140`. Confirms are a route too (`/confirm`).
- **B:** `SheetHost` with text fields: `ReasonSheet` `actions.tsx:55-74`, `WordsSheet` `inbox/kit.tsx:169-184`, drop pick `drop.tsx:53-73`, description draft `inbox/finds.tsx:120-138`, venue texts `venues/intern.tsx:75-85`, `LinkSheet` `src/screens/manage/links.tsx:54,96`.
- **Rule:** `src/components/sheet.tsx:184` "@not … A sheet with a form: its drag gesture is jumpy with a form inside." COMPONENTS.md "Only for short admin sheets". AUDIT.md lists this only as a device check.
- **Suggest:** one generic sheet route for "ask for words" (like `/chat-sheet`), `SheetHost` for menus and one-tap choices only.
- **Severity:** high

#### 34. The flag editor is the only editor on a root modal route
- **A:** Editors as pane/page inside the tab's stack: reply, drop, source, place, venue (`ListOrDetail`, `panes.tsx:429`).
- **B:** `/flag-edit`: a root route, `presentation: 'modal'` on native and a sheet on web, with its own `Frame` and a step wizard (edit → review → plan): `src/app/_layout.tsx:147`, `flags/edit.tsx:48,155-165,285`. On the desk there is no pane beside the list.
- **Rule:** owner preference "editors on their own surface" is met; FLAGS.md §6/§8 describe it. No rule says modal vs page.
- **Suggest:** keep the review step, but mount it as the list's detail (`ListOrDetail`) so the desk shows it beside the list.
- **Severity:** medium

#### 35. One-choice sheets: tap saves in one, a button saves in the other
- **A:** Place kind/visibility: a tap on a chip saves and closes: `place.tsx:103-117`.
- **B:** Trust level: pick a chip, then press "Ändern": `venues/intern.tsx:47-63`.
- **Rule:** none written.
- **Suggest:** tap-to-save for harmless choices, button when the choice has consequences; say which in COMPONENTS.md.
- **Severity:** low

#### 36. The primary button of an admin sheet: icon or not, own busy label or not
- **A:** With `check`: attach `inbox/cards.tsx:574-575`, draft `inbox/finds.tsx:125-127`.
- **B:** Without: drop pick `drop.tsx:60`, trust `venues/intern.tsx:55`, text `venues/intern.tsx:80` (which also swaps its label to "Speichert…" by hand, while `Submit` in `page.tsx:163` does that for forms).
- **Rule:** none written.
- **Suggest:** no icon on sheet primaries; busy label from one place.
- **Severity:** low

#### 37. "···" menus are bottom sheets with rows, not native menus
- **A:** Consumer pages: native menu per platform (`src/components/page-menu.ios.tsx`, `page-menu.android.tsx`).
- **B:** Admin: an `IconButton` "more" that opens a `SheetHost` with `ListRow`s: `program/lists.tsx:73-89,129`, `venues/venue.tsx:65-74,97`, `flags/index.tsx:162,200`.
- **Rule:** PLATFORMS.md "Menu / overflow": `Stack.Toolbar.Menu` / `@expo/ui` `Menu`, Compose `DropdownMenuPopup`, JS dropdown.
- **Suggest:** the shared page/button menu (`button-menu.*`) for row overflow.
- **Severity:** medium

#### 38. A row that opens a sheet ends in three different glyphs
- **A:** Navigation chevron: admin "Neu" sheet rows `program/index.tsx:142-145`; account rows that open sheets `src/screens/account/index.tsx:152,155,215,245`.
- **B:** `accessory="edit"`: drop pick row `drop.tsx:181`. None (`accessory={null}`): talk rows at the desk `talk.tsx:113`.
- **Rule:** COMPONENTS.md "Grouped rows": `accessory` is for a row that does not open a page.
- **Suggest:** decide whether a sheet counts as a page; one glyph for "opens a sheet".
- **Severity:** low

### Part 2 — Sign-in gate

#### 43. Return after sign-in: kept for invites and votes only
- **A:** Kept: invite and crew link save the pending path (`invite/index.tsx:36`, `crew/link.tsx:67`); vote page (`src/app/auth/link.tsx:32-33`, `ASKED`).
- **B:** Not kept: every `useGate` on web pushes `/welcome` and relies on `SetupGate` calling `router.back()` (`src/components/setup-gate.tsx:74-77`); the magic link from a list or event lands on `/` (`auth/link.tsx:33`). A failed link sends to `/account` (`auth/link.tsx:58`).
- **Rule:** AUTH.md "Setup" (SetupGate is the one place that moves on).
- **Suggest:** store the asking path for every web gate, as the vote page does.
- **Severity:** medium (web magic-link part unverified end to end)

### Part 2 — Public token pages, error states, web chrome

#### 50. The wordmark leads to two different homes on the web
- **A:** In-app web pages: `/` (the feed): `src/components/web-home-mark.tsx:13`.
- **B:** Site pages and legal pages: `START_PATH` = `/hallo`: `src/screens/site/shell.tsx:151-160`, `src/utils/start.ts:4`.
- **Rule:** SITE.md (unverified which is intended after launch).
- **Suggest:** one target per launch state.
- **Severity:** low

#### 53. Legal footnote on shared pages
- **A:** `LegalNote` at the end: vote `vote/index.tsx:227`, list `list/index.tsx:458`, evening `evening/index.tsx:242`.
- **B:** Invite, crew link, round: none once signed in (signed out it comes with `SignIn`, `sign-in.tsx:189`).
- **Rule:** COMPONENTS.md "Legal footnote … under sign-in, guest and request forms".
- **Suggest:** fine as is if the rule is "where data is entered"; else add.
- **Severity:** low

### Part 2 — Account, settings, gates

#### 57. Sign-out is a row, delete-account is a loose red button; both open sheets
- **A:** "Abmelden": a `ListRow` with chevron in a section with Einstellungen: `src/screens/account/index.tsx:243-246`.
- **B:** "Konto löschen": a plain destructive `Button` under the sections: `account/index.tsx:260`.
- **Rule:** none written for pages (sheets: destructive last as red text).
- **Suggest:** both as one last section, or both as buttons.
- **Severity:** low

#### 58. Sign-out has its own confirm sheet instead of `confirm()`
- **A:** Every other "are you sure" goes through `confirm()` → `/confirm`.
- **B:** `/sign-out` is a sheet route with title, one line, one button: `src/screens/account/edit.tsx:96-118`, `src/app/(tabs)/(account)/_layout.tsx:17`.
- **Rule:** COMPONENTS.md "Confirm … `confirm()`".
- **Suggest:** `confirm({ destructive: false })` (it would need a busy/error state, which is why it may be separate; then document it).
- **Severity:** low

#### 59. Settings: sections with and without a title; contact sits under "Rechtliches"
- **A:** Titled: Darstellung, Sprache, Mitteilungen, Crew, Rechtliches: `src/screens/account/mine.tsx:74,90,105,148,156`.
- **B:** Untitled: haptics `mine.tsx:117`, "Tipps zurücksetzen" `mine.tsx:132`. The mail row "Kontakt" is the last row of the legal section: `mine.tsx:162`.
- **Rule:** none written. (Every row has an icon: checked, all do.)
- **Suggest:** one section "App" for haptics and tips; contact in a section of its own.
- **Severity:** low

#### 61. The four "you cannot go on" screens share nothing
- **A:** Blocked: `ScreenMessage`, shield icon, button "Schreib uns": `src/app/blocked.tsx:19-24`; full-screen modal `src/app/_layout.tsx:129`.
- **B:** Banned: a `moment` sheet without hero or icon, "Verstanden" plus a plain button whose label is the mail address: `src/app/banned.tsx:19-30`, `_layout.tsx:130`. Update gate: `Message` + a separate `Button` pulled up with a negative margin: `src/components/update-gate.tsx:72-74`. Venue terms gate: its own screen (`src/screens/manage/venue/shell.tsx:70`).
- **Rule:** COMPONENTS.md "Sheet … `moment`: hero on top"; "Empty / not found / error: `ScreenMessage` when it is the whole screen".
- **Suggest:** `ScreenMessage` with a `busy` action for the update gate; a hero on the banned sheet; the same contact label in both ban screens.
- **Severity:** low

#### 62. Guests get a row instead of the Drop switch, with the "follow" copy
- **A:** Signed in: `SwitchRow`: `mine.tsx:108`.
- **B:** Guest: a `ListRow` with a chevron that opens `gate('follow')` ("Verpass nichts von deinen Places."): `mine.tsx:110`.
- **Rule:** none written (same trigger as `src/screens/drop/index.tsx:101`).
- **Suggest:** an own nudge copy for the Drop, `accessory={null}`.
- **Severity:** low

### Part 3 — Platform parity

#### 63. Tab icons: tokens in one layout, literals in two
- **A:** Admin tabs read `icons.x.ios/android` and the web reads the same keys: `src/app/manage/admin/_layout.tsx:27,39-57`.
- **B:** Consumer and venue tabs hardcode SF and Material names on native and use theme keys on web: `src/app/(tabs)/_layout.tsx:20-24,33-53`, `src/screens/manage/venue/shell.tsx:77-80,88-99`. Native and web can drift (e.g. venue Programm: `md="event"` native vs key `calendar` on web).
- **Rule:** design README "all values from the theme".
- **Suggest:** theme keys in all three.
- **Severity:** low

#### 65. The venue dashboard's tab bar does not minimise on scroll
- **A:** Consumer and admin: `minimizeBehavior="onScrollDown"`: `(tabs)/_layout.tsx:31`, `admin/_layout.tsx:37`.
- **B:** Venue: none: `venue/shell.tsx:86` (its comment says "Same bar as the app's own tabs").
- **Rule:** PLATFORMS.md "Tab bar … `minimizeBehavior="onScrollDown"`".
- **Suggest:** add it.
- **Severity:** low

#### 66. `fact` and `flag-edit` are modal pages on native and sheets on web
- **A:** Every other sheet route is `sheetScreenOptions` on all three platforms: `src/app/_layout.tsx:117-182`.
- **B:** `fact` and `flag-edit`: `presentation: 'modal'` on iOS/Android, sheet on web: `_layout.tsx:145,147`.
- **Rule:** PLATFORMS.md "Sheet" (no modal-page row in the component map).
- **Suggest:** add a "modal page (long form)" row to PLATFORMS.md, or make both sheets.
- **Severity:** low

#### 67. Web has no appearance switch
- **A:** iOS/Android: Darstellung (System/Hell/Dunkel): `mine.tsx:73-88`.
- **B:** Web: the section is not rendered (`native` only); language is (`mine.tsx:90`).
- **Rule:** not stated in PLATFORMS.md "Web rules".
- **Suggest:** document it, or offer it on web.
- **Severity:** low

#### 68. Vote page: the main button is tonal on iOS and filled on Android and web
- **A:** iOS: `tonal`: `vote/index.tsx:102-103`.
- **B:** Android, web: `filled`; the second button becomes `plain` there (`vote/index.tsx:200`).
- **Rule:** the code comment cites COMPONENTS.md "Actions", which does not mention an iOS exception; PLATFORMS.md "Buttons": same on every platform.
- **Suggest:** filled everywhere, or write the exception down.
- **Severity:** low

#### 70. Admin "exit" and "up" button: a toolbar button on iOS, an `IconButton` elsewhere; desk has a text button
- **A:** iOS: `Stack.Toolbar.Button` with the back icon: `src/screens/manage/admin/search/bar.ios.tsx:14-16`. Android/web phone: `IconButton` in `headerLeft`: `search/bar.tsx:18`.
- **B:** Desk: a plain text button "Zurück" in the content: `panes.tsx:189-193`; exit is an icon in the sidebar `panes.tsx:252`.
- **Rule:** PLATFORMS.md "Header actions" (covers A). Leaving the admin area uses the back arrow, the same glyph as "back one page".
- **Suggest:** an own glyph (close) for "leave the admin area".
- **Severity:** low
