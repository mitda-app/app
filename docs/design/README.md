# Design System — Index & Rules

> Source of truth for **how the app looks, moves and integrates with the OS**. Product intent: [../PRODUCT.md](../PRODUCT.md). Tech: [../tech/README.md](../tech/README.md).
> Coding agents: read this file and [COMPONENTS.md](COMPONENTS.md) before any UI work, then the topic doc you need. If a screen can't follow a rule, ask the owner. Don't invent a local exception.
> Status: v1, 2026-11-25, updated 2026-11-26. Research basis: Apple HIG + "Adopting Liquid Glass" (iOS 26, refined in iOS 27), Material 3 Expressive, and Expo SDK 58 APIs installed in this repo.

| Doc | Covers |
|---|---|
| [BRAND.md](BRAND.md) | Who mitda is: name, personality, voice, the words and formats ("Words"), colour roles, fonts, the web voting page look |
| [COMPONENTS.md](COMPONENTS.md) | The catalogue of shared components (screens, sheet, building blocks), the feedback and haptics map, the motion vocabulary. Read before any UI work |
| [PLATFORMS.md](PLATFORMS.md) | iOS (Liquid Glass) vs Android (Material 3 Expressive) vs web: which component/API to use for each UI need |
| [FOUNDATIONS.md](FOUNDATIONS.md) | Tokens: color, typography, spacing, shape, elevation, icons, imagery, brand layer |
| [MOTION.md](MOTION.md) | Animation decisions, spring/easing tokens per platform, transitions, haptics, reduced motion |
| [SYSTEM_INTEGRATION.md](SYSTEM_INTEGRATION.md) | OS features (share, calendar, maps, notifications, widgets, Live Activities, …), MVP vs later |
| [AUDIT.md](AUDIT.md) | Open migration work towards COMPONENTS.md (temporary; deleted when empty) |
| [PSYCHOLOGY.md](PSYCHOLOGY.md) | Where the app works against how people decide, wait and remember: 56 findings from a code read, 2026-12-10 (temporary; deleted when empty) |
| [CONSISTENCY.md](CONSISTENCY.md) | Where screens solve the same thing differently: 423 findings from a code read, 2026-12-07 (temporary; deleted when empty) |

## Owner decisions (2026-11-25)

1. **Native chrome, brand in content.** System fonts, controls, bars, sheets and menus stay 100% native: Liquid Glass on iOS, Material 3 on Android. The brand shows up only in the content layer: a small brand palette with fixed roles ([BRAND.md](BRAND.md)), an expressive display font for hero titles, playful shapes/stickers and editorial voice.
2. **Android color: dynamic chrome + fixed brand accent.** Surfaces, bars and controls use the user's wallpaper palette (Material You, Android 12+). Deals, the primary CTA and brand moments keep the fixed brand accent.
3. **MVP system integrations:** baseline (share sheet, calendar, maps, haptics, context menus/previews, notifications, themed icon) **+ Live Activities + home-screen widgets.** App Clip / Instant App is post-MVP.
4. **Stack stays Expo / React Native.** It renders real native UI (UIKit/SwiftUI, Compose) instead of imitating it, which is what makes points 1–3 possible.

## Owner decisions (2026-11-26)

Detail lives in [COMPONENTS.md](COMPONENTS.md) and the topic docs. Where these differ from the block above or from older text, these win.

1. **One of each.** UI that appears twice is one shared component. Screens compose, they don't rebuild. [COMPONENTS.md](COMPONENTS.md) is the catalogue.
2. **Sheets: two kinds.** `ask` (left-aligned, no hero) and `moment` (centred, hero on top). The OS owns the transition. On iOS 26+ sheets are glass (transparent content, via `sheetScreenOptions`). No Cancel or "Später" buttons on native (swiping down is cancel); web gets a close button.
3. **Titles.** Tab roots: the display title is content and scrolls away, only controls stay pinned (`TitledScreen`; owner, 2026-11-27, see the block below). Pushed consumer pages: replaced by decision 1 of 2026-12-08. Dashboard and admin pages: replaced by decisions 2 and 9 of 2026-12-07. See [PLATFORMS.md](PLATFORMS.md#navigation-structure).
4. **Section headers: two levels.** `editorial` (display font) and `group` (headline).
5. **Feedback.** Errors sit inline above the action. "Saved" and "copied" are a toast (our own, on every platform, mounted at the root). No Done pages: a form that saves or sends ends with a toast and goes back (2026-12-07, decision 3). Only a flow of several steps (setup, redeeming a deal) ends on its own closing screen.
6. **Arrival pop.** Text and cards never scale past 100 %. Only brand art overshoots (`pop` token, `Pop` component).
7. **Native adoptions.** Glass sheets, `Link.AppleZoom` from feed to detail, tab bar `minimizeBehavior="onScrollDown"`, a stack cross-fade under Reduce Motion (`useStackScreenOptions()`). Rows stay our own `Section` / `ListRow` and the empty state stays our `Message` on every platform.
8. **Motion: one vocabulary of six moves** (arrive, roll, select, appear, ready, commit) for the consumer app and the dashboard alike. The dashboard also gets a few delight moments. See [MOTION.md](MOTION.md#motion-vocabulary).
9. **Haptics: one map** ([COMPONENTS.md](COMPONENTS.md#feedback-one-rule-per-outcome)). `useRun`, `Stepper`, `Chip`, `MenuPill`, `Segmented` and `SwitchRow` own theirs; callers don't add another.

## Owner decisions (2026-11-27)

More colour, more brand. Detail: [BRAND.md](BRAND.md#colour). Where these differ from the blocks above, these win.

1. **Tinted canvas, very subtle**, on iOS and web: backgrounds, cards and text carry a brand tint (`colors` in the theme are fixed light/dark pairs there). Android keeps Material You. Chrome stays native everywhere.
2. **Category colours:** six families on brand art, category chips, interest stickers and map pins.
3. **Picked is ink, blue is only the action** (`selected` / `onSelected`).
4. **One mould for every tab root.** The display title is content and scrolls away; only controls stay pinned, as floating glass capsules on iOS. Entdecken pins the filter and the days (date, weather and count are off for now), Karte has no title and pins the same row plus the locate button, Pläne and Konto pin nothing, Suche gets a display title too and its native bar keeps only the field. See [COMPONENTS.md](COMPONENTS.md) "Tab root".
5. **Posters stay rare:** none inside a tab since the Pläne rework of 2026-12-10 ([BRAND.md](BRAND.md)). **No decorative background shapes.**

## Owner decisions (2026-12-07)

One answer where screens gave several. Where these differ from the blocks above, these win. These rules describe the target: [CONSISTENCY.md](CONSISTENCY.md) lists where the code does not follow these yet.

1. **Venues: Sie until the account exists, du from the first sign-in.** Site, request and invite mails say Sie; the dashboard, pushes and later mails say du. Never ihr. Guests are always du. [BRAND.md](BRAND.md#address)
2. **Titles in the dashboard and the admin area.** Tab root: display title in the content, empty bar. Pushed page: bar title, no display title. [PLATFORMS.md](PLATFORMS.md#navigation-structure)
3. **After saving: toast and back.** Also after creating an event, deal or series and after a claim. No Done page. [COMPONENTS.md](COMPONENTS.md#forms-and-saving)
4. **Removing.** Undo toast when it can be put back. Confirm when other people are told or it is gone for good. Hold only for deleting the account. [COMPONENTS.md](COMPONENTS.md#removing-and-confirming)
5. **A list of actions is a native menu,** in the admin area too. A sheet only when it also holds a control. [PLATFORMS.md](PLATFORMS.md#component-map) "Menu / overflow"
6. **One form, one save model.** A control that saves at once leaves the form: its own row above the form or on the list, with toast and undo. Inside a form everything waits for Save. [COMPONENTS.md](COMPONENTS.md#forms-and-saving)
7. **A long form is a modal page with one close button,** on every platform, for guests and the dashboard alike (report, fact, Schalter). [PLATFORMS.md](PLATFORMS.md#component-map) "Modal page"
8. **Leaving the dashboard or the admin area is a close X,** top leading, the bar's own button. The arrow stays for one step back. [PLATFORMS.md](PLATFORMS.md#navigation-structure)
9. **Display titles.** Tab roots and brand moments: a sentence with a full stop. Pushed utility pages: a label. [PLATFORMS.md](PLATFORMS.md#navigation-structure)
10. **Every pushed page staggers in,** because every pushed page is built on `Page`. [MOTION.md](MOTION.md#3-transitions)

## Owner decisions (2026-12-08)

Where these differ from the blocks above, these win.

1. **A subpage wears the native bar.** Display titles are for main pages: tab roots, the first pages of the dashboard and the admin area. A pushed consumer page ("Deine Crew", "Euer Abend", Einstellungen) has its title in the native bar next to the back button (`Page` with `title`). Pages opened from a shared link and brand moments (invite, list, evening, vote, round, Drop, filter) keep their display title (`PageTitle`) under an empty bar. [PLATFORMS.md](PLATFORMS.md#navigation-structure)
2. **A bar that comes in is animated.** It slides down on a spring with its title following; Reduce Motion: it fades. Today that is the bar of `DetailPage` once the picture has scrolled away.
3. **One sign-in card.** Every "sign in to see this" place shows the same poster card (`SignIn`): the waving hand, a title, one line, the provider buttons with their logos, the email link in the poster's ink. Never a hand-built one, never a blue link on the poster.
4. **A sheet over the map has a close button** (`Sheet` with `closable`), and its buttons carry icons.
5. **A bar button on iOS is the bar's own** (`BarLeading`, `Stack.Toolbar`). A button of ours in `headerLeft` is stretched into a capsule by the glass bar.
6. **A time in a sentence ends with "Uhr"** ("Schließt um 23 Uhr", "Offen bis 2 Uhr"). [BRAND.md](BRAND.md)
7. **Several "Wie war’s?" cards lie as a stack,** like shuffled cards: the top one is asked, the others lean out under it (`cardStack`).
11. **The arrival pop plays on each new redemption** while the redemptions list is open, not only on the first. [MOTION.md](MOTION.md#delight-moments)
12. **"Sa." with the full stop; the colon for roles** ("Inhaber:in"), neutral words where they exist. [BRAND.md](BRAND.md#words)

The same day's rules that needed no decision (sheets, forms, controls, states, actions, rows, icons, one shape per entity, words and formats) are in [COMPONENTS.md](COMPONENTS.md#rules-across-screens), [PLATFORMS.md](PLATFORMS.md) and [BRAND.md](BRAND.md#words).

## Owner decisions (2026-12-09)

Where these differ from the blocks above, these win.

1. **A glass sheet is only glass.** `Sheet` puts nothing of its own behind the content on iOS 26+; the 72 % canvas layer of 2026-12-01 is gone. [PLATFORMS.md](PLATFORMS.md#liquid-glass-rules)
2. **Event and place pages follow the order a person decides:** quick actions, the deal, what is on, the place or the evening, the way there and home, press and posts, small print. One header style, each fact once, an empty chapter is left out. "Das ist mein Place" is small print; the website is a quick action. [COMPONENTS.md](COMPONENTS.md) "Event or place page"
3. **Quick actions sit in fixed places on both pages:** Route · Folgen · the one of its kind · Teilen. A missing one closes up, the order never changes, and Folgen is nowhere else on the page (`pickActions`).
4. **"Wie war’s?" is a memory, not a survey:** the night's picture, three big reactions, the rest as quiet text. Mock-ups: [mockups/v146-wiewars-detail.html](mockups/v146-wiewars-detail.html).
5. **Long titles: split, then step down, clamp only on cards.** An event has a short title and an optional subtitle (set by hand in the dashboard; the scrapers split what they read). On its page a title that still does not fit in two lines steps down a display size, three steps; a page never cuts its own name, cards clamp to two lines. Mock-ups: [mockups/v146-titles-consistency.html](mockups/v146-titles-consistency.html).
6. **One header size on event and place pages** (`DetailChapter`), also for the way home and the rounds. **The source is small print.** A long list of a place's events folds after three. The way home's moment is one menu pill, not a switch. Teilen offers the story where Instagram can take one.

## Owner decisions (2026-12-15)

Mein Place, round 1 of the rework (mock-ups: [mockups/mein-place-rework.html](mockups/mein-place-rework.html)). Where these differ from the blocks above, these win.

1. **One mould for the four tabs of Mein Place.** Display title as a sentence ("Heute.", "Programm.", the Place's name), one status line, at most one card on top, then titled blocks (`Hero`, `Block`).
2. **Making something new is the blue "+" in the bar,** on every tab root: a native menu with Event, Deal, Deal für heute, Serie (`VenueMenu`, `PageMenu` `add`). No create buttons at the end of a page.
3. **One card on top of "Heute", never a stack:** the next setup step, else what we sent back, else the free evening (tonight, then tomorrow), else nothing.
4. **A row of the dashboard always leads with something:** a picture (`Thumb`), a time (`Stub`), the plum group size of a deal (`DealMark`) or an icon on one of the six category colours (`ThumbIcon` `family`).
5. **One add row** (`AddRow`): the blue plus tile and what it adds, last in its section, nothing at its end.
6. **One empty state:** `Message` with one of the friends (`calm-blob`, `cheering-blob`, `cheeky-blob`), a line in our voice and the one action.
7. **A picked day is ink** in the Programm week too, with a plum dot where something is on.
8. **Our voice in the dashboard:** "Schauen wir an" for a review, "Bitte ändern" for a rejection, "Ist drin." after a save.

9. **A small thing is edited in the one editor sheet** (`RouteSheet`: the app's real sheet route, with content that stays part of the page). A link, an act of the line-up and a step of a deal open it; nothing unfolds inside a list. The question before removing is a step of the same sheet, never a second one. `SheetHost` is left to the admin area until it is moved over.
10. **No Done page, also after creating.** A new event, deal or series ends with the toast that says what became of it, and back.
11. **The chat wears the native bar title** ("Nachrichten"); who answers and how soon is in the greeting at the top of the conversation. A conversation shorter than the screen starts at the top.
12. **A card's label is a block title** when it names the whole card ("Zeichen von heute"), like "Dein Start". **A story card has one step and at most the guide beside it,** never three buttons.

13. **The hours editor uses the sheet too:** a weekday, a special day and a new special day each open it. Nothing unfolds inside the list.
14. **Nothing inside a form saves by itself.** A deal's on/off is the switch on "Heute"; the deal form has none.
15. **Status in a venue's own lists is a coloured badge** (`BadgeSpec` `live` green, `wait` yellow, `alert` orange; `Badge` `family`), and a live row says "Live" there (`reviewBadge` with `live`). The word always says it too.
16. **A missing fact is a calm cell** whose words ("Eintragen") are in the action's colour. No dashed outline.
17. **The Programm filter is a menu pill.** **The notices of "Heute" are a bell in the bar** (`PageMenu` `bell`), with a badge while something is unread.
18. **A save that sends something out waves:** the toast after saving an event, deal, series or fact carries the brand hand (`useRun` `hand`). The toast itself stays the platform's (glass on iOS, the snackbar on Android), so it is not pink.
19. **Every big form has its guest's view in the same frame** (`FormScreen` `aside`), the door sign too. **A form's one button is pinned,** on the join page too.

Not changed, on purpose: the terms page keeps its button under its points (one consent, one button, nothing after it), and the tiles on the costs page are not numbers.

## Owner decisions (2026-12-15, admin area)

The admin area takes the mould of Mein Place, on a phone and at the desk (mock-ups: [mockups/admin-rework-3.html](mockups/admin-rework-3.html)). Where these differ from the blocks above, these win.

1. **Every tab's first screen opens the same way:** display title as a sentence ("Eingang.", "Mehr."), one status line, titled blocks (`AdminScreen` with `line`, `Block`). A pushed screen keeps the bar title.
2. **"Neu" is the one blue button:** the "+" in the bar on a phone, on Android too (no FAB in the admin area), a filled button by the title at the desk (`AdminScreen` `add`).
3. **The desk is one frame:** centred; a column alone is no wider than a page (`MaxContentWidth`, `broad` for a page of columns); a picked thing never gets less than the list's width (Programm's side column is gone); the way back is the arrow in the title's line.
4. **An admin row leads with a colour that means its kind**.
5. **Empty and nothing picked are a friend:** `calm-blob` for nothing yet and nothing picked, `cheering-blob` for done, `cheeky-blob` for no results. Not-found and errors keep the glyph.

6. **The decision and the save are pinned** under the column of the page or pane they belong to (`Dock`; an admin form's `Submit` goes there by itself). What the thing is doing or the action's error on the left, quiet actions, the one filled button last. On a phone the filled button is full width, and two quiet ones share one row above it.
7. **The blue button of an editor is the step that puts the thing in front of people** (publish, send out); once it is out, it saves. Saving a draft and scheduling are the quiet buttons beside it.
8. **An opened thing has a head** (`PaneHead`): its name, one line, its state. The bar on a phone names the kind.
9. **Removing is the red line last in the editor** (`DangerButton`), and it asks (`confirm()`).
10. **A sheet with a field or a choice is the editor sheet** (`RouteSheet`), with one filled button that says what happens, also for a rejection. A sheet that is a list of ways on stays a `SheetHost` until it becomes a native menu (2026-12-07, decision 5): closing a route sheet and pushing a page in the same tap race each other.
11. **"Ist drin."** after a save in the admin area too.

Still open from the mock-ups: Schalter in the list-and-pane frame (Quellen has it since 1.90, and every list with a pane shows its title as a sentence at the desk), the six menu sheets as native menus, the Done page after creating a Place account (it carries the invite link), Place-Konten as summary rows, Zahlen's tiles and bars, Nachrichten in the shared frame, the toast with "Zurück" after a decision.

## Owner decisions (2026-12-24, admin area)

Mock-up: [mockups/admin-rework-4.html](mockups/admin-rework-4.html), built in 1.105.0 ([../tech/ADMIN.md](../tech/ADMIN.md) "Rework v5"). Where these differ from the block above, these win.

1. **The admin area opens on "Heute."**: what broke, what waits, what is thin, what is due. What runs fine is one quiet line.
2. **A colour is a state in the admin area too** (red broke, yellow waits); icons are grey. Decision 4 of 2026-12-15 (a colour per kind) holds only in Mein Place.
3. **Lists are tables at the desk,** the app's rows on a phone and beside a picked thing: one component (`ItemList`) with search, filters and sorting on every list, trouble on top.
4. **Never a bare table:** every row leads with a picture (or its brand art), a face or an icon.
5. **Every page is in the desk's sidebar,** with a number only where something broke or waits. On the phone Zahlen is under Mehr, which lists what needs somebody first.
6. **The pane beside a list has a ×,** and nothing picked means no pane.

Round 5 the same day ([mockups/admin-rework-5.html](mockups/admin-rework-5.html), built in 1.106.0, [../tech/ADMIN.md](../tech/ADMIN.md) "Rework v6"). Where it differs from the points above, it wins.

7. **Every page of the admin area has one shape and one click:** title, line, "Neu", search and chips, four columns (Name, Stand, Hängt zusammen, Zuletzt); a row always opens the thing in the panel. The Eingang too: nothing opens by itself.
8. **Every thing opens the same way,** its editor included: picture, name, state, facts, Hängt zusammen, Verlauf, pinned actions. A relation opens in the same panel, with the way back on top.
9. **Broken only where it makes sense.** A page that needs something else gets it, and the code says why.

Panels, 2026-12-25 ([mockups/admin-panels.html](mockups/admin-panels.html), built in 1.117.0, [../tech/ADMIN.md](../tech/ADMIN.md) "The opened thing"). Where it differs from the points above, it wins.

10. **An opened thing begins with its verdict in colour,** and what is missing is put right there. Violet joins the states: said by the KI or a source, not checked.
11. **Facts in a panel are rows, not cells;** what may stay empty is a small chip.
12. **The blue button is for a thing with nothing missing.** Until then "Trotzdem freigeben" is quiet and does not ask.
13. **A decision answers:** its word over the panel for a moment, a line that fills, and "Zurück" in the toast.

## Owner decisions (2026-12-17, guest side)

Mock-ups: `docs/design/mockups/guest-rework.html` (round 1) and `guest-rework-2.html` (round 2). Built in 1.60.0: the first three points below.

- **Menus and block titles.** A block's title sits above its card (`Block`, now in `src/components/card.tsx`), and a menu row leads with a soft coloured tile (`Section` `tiles`, `ThumbIcon`). A tile's colour means its kind, from one map for guest and dashboard (taken back in 1.61.1, see "Tiles are quiet" below): pink = you and yours, green = people and places, blue = plans, dates and messages, yellow = notices and the place owner, violet = the app and its tools, orange = rules, warnings and ways out.
- **Desk layout of the web app** (web, from `WideBreakpoint`): rail, list, pane, like the admin area. Layout only: every element is the one the phone has. A picked event or place opens in the pane and the pick is in the address (`?e=`, `?p=`); nothing picked shows the list's first entry.
- **Pages from a link** (web, while it is the page the visit began on): one top (wordmark, one button to the app, "Was geht heute?" on a wide window) in place of the grey app strip, a way on, the site's foot, and one dead-link state with the cheeky friend. Inside the app the page keeps its bar.
- **Rejected:** a status line under every title ("14 Sachen · 3 mit Deal"); page titles stay as they are. A new head for event and place pages; the head stays. The welcome as a small card; the poster stays and is to get shorter, with the friends on top and "So geht's". The tab bar as one piece; tabs and search stay two.
- **Built in 1.61.0** (owner, 2026-12-17: "implement the following, too"):
  - **Every icon-led row has the tile**, on event and place pages, the way home, sheets and nudges too (his examples: "Deine Crew" in Dein Revier, "Wo ist Zuhause?"). Left without: rows that lead with a picture, a time, avatars alone, and a state colour.
  - **Crew names inside every event and place card** (`CrewSignal`, one `useSignals()` per screen). Only crew by name; nothing known, nothing shown.
  - **One ending after every commit:** the toast says what happened and what is next, with "Zurück" where an existing mutation can take it back (`toast.show`). The undo word is "Zurück" in the dashboard too. Designed moments and pages with a real next step keep their own ending.
  - **The desk's own elements:** rail with search field, plan card and app card (it replaces the grey strip there); compact rows in Entdecken and Suche; the picked row marked; the active rail item ink.
- **Liked, not built yet:** the deal block on the page.
- **Tiles are quiet, a colour is a state (1.61.1).** The owner took back the colour per kind on the guest side: every row tile has the quiet fill, and only a state colours it, as a traffic light (`ThumbIcon` / `ListRow` `light`, `lightColors`: `ok` green, `wait` yellow, `act` red). Red only while the person can do something about it ("Für dich" without age or home, notifications blocked, changed terms, the home question). The dashboard keeps its colours per kind (`tileFamily`, `family`).

## Owner decisions (2026-12-17, Pläne)

Mock-ups: `docs/design/mockups/plaene-polish.html` (round 1, the whole tab, phone and desk) and `plaene-polish-2.html` (round 2, the empty tab). He liked round 1's ideas and did not answer its questions one by one, so its recommendations stand. Built in 1.65.0 (stage 1, the tab):

- **The empty tab** is the poster "Noch nichts vor." with one friend and one sentence, no buttons (round 2, B; the three small step cards inside the poster were "cheap and not thought out"). Under it tonight's best as the feed's own rows, each with its +. They stay until a second thing is collected.
- **One card on top.** "Wie war's?" sits under what is next and what waits on me, not above the hero.
- **The vote card's one step stands out:** "Festmachen" filled once it is time, "Link teilen" tonal while nobody has voted on my plan. The bin left the card; removing is the swipe and the vote page.
- **One date look:** every dated row on the tab leads with the day's tile (round requests and what is over too). "Vorbei" folds with the same row as "Demnächst".
- **Still counting:** the hero's deal line says "Noch 1, dann: …" after the plan is fixed. The coin's "Festmachen" ends in the same toast as the plain one. "Gesammelt" replaces the count-dependent block title.
- **Open (stages 2 and 3):** the blue "+" in the bar with one "Was startest du?" sheet (then "Überrasch mich" leaves "Deins"), one plan sheet from every entry ending on the vote page, the vote page's pinned bar, "Zurück" instead of the confirm on removing, the desk frame (list and pane with vote, invitation and round panes). The crew head comes from `crew-rework.html`.

## Owner decisions (2026-12-28)

**DM Sans is the text font on Android and the web,** in iOS's sizes and weights; iOS keeps San Francisco. It wins over "system fonts" in decision 1 of 2026-11-25. [FOUNDATIONS.md](FOUNDATIONS.md#typography)

## Owner decisions (2026-12-29, Mein Place)

Mock-up: [mockups/mein-place-rework-3.html](mockups/mein-place-rework-3.html), built in 1.138.0 ([../tech/MANAGE.md](../tech/MANAGE.md) "Guided"). Where these differ from the blocks above, these win.

1. **Mein Place is made for people who rarely open an app like this,** many of them older. Tasks in plain verbs, one question at a time, help in the same place everywhere.
2. **A new event or deal is a short flow that ends on its own page** (it worked, and what makes it worth more). Takes back decision 10 of 2026-12-15 for these two; the long forms still end with a toast.
3. **Five tabs:** Heute, Bar, Programm, Place, Hilfe. A sidebar at the desk.
4. **Numbers as a picture that fits every kind of Place,** never one that only fits bars.
5. **Help is chat, mail and the help centre.** No phone calls for now.

## Personality

**Bold, but friendly.** Audience: 18–30 (Gen Z), mostly students. Think "a friend who knows every bar in town", not "a city portal". Full brand: [BRAND.md](BRAND.md).

- **Clean** comes from the platform: native chrome, generous whitespace, few brand fills, system type for everything functional.
- **Playful** comes from content: big expressive display titles, tilted sticker badges, full-bleed photos, springy feedback on the *rare* moments (deal redeemed, plan shared), witty German copy (du-form).
- **Modern** comes from following the *current* OS design (Liquid Glass, M3 Expressive) and updating automatically when the OS does, never a frozen imitation.

## The golden rules

Every UI change must satisfy these. They're ordered by how often they get broken.

1. **Use the native thing first.** Before building any control, check [PLATFORMS.md](PLATFORMS.md#component-map). Expo Router (stack, `NativeTabs`, `formSheet`, `Link.Menu`/`Link.Preview`) → `@expo/ui` → React Native core → custom. Custom components are allowed only for **content** (cards, rows, badges, deal tiers), never for chrome (tab bars, headers, back buttons, sheets, switches, menus). Custom means shared: take it from [COMPONENTS.md](COMPONENTS.md), never rebuild it in a screen.
2. **Each platform wears its own uniform.** No FAB, ripple or Material chips on iOS. No glass, blur chrome, iOS back chevrons or iOS switches on Android. Web gets the neutral brand baseline (see PLATFORMS.md).
3. **Glass is for the navigation/control layer only.** Never on cards, rows or backgrounds. Custom glass (`GlassView`) only for a few floating controls over content. A tab root's pinned controls are such floating controls (`Floating`). See [PLATFORMS.md](PLATFORMS.md#liquid-glass-rules).
4. **No hardcoded visual values.** Colors, sizes, spacing, radii, shadows and motion come from the theme (`src/constants/theme.ts`, see [FOUNDATIONS.md](FOUNDATIONS.md#where-tokens-live)). A literal that appears twice is a token.
5. **Semantic colors, brand colours by role.** Text/backgrounds/separators use the semantic `colors` (they adapt to dark mode and contrast settings; brand-tinted on iOS and web, Material You on Android). Brand colours keep their roles (blue = action, flamingo = brand surface, plum = deal, ink = picked, see [BRAND.md](BRAND.md#colour)), and there are **max 1–2 brand-filled controls per screen** (pictures, brand art and stickers on cards are content and don't count, see [FOUNDATIONS.md](FOUNDATIONS.md)).
6. **Text always scales.** Never `allowFontScaling={false}`, never fixed heights around text. Check at the largest accessibility size.
7. **Motion needs a purpose and the right tier** ([MOTION.md](MOTION.md#1-should-it-animate)). Frequent actions get no or near-invisible motion; delight is reserved for rare moments. Springs come from the tokens, never ad-hoc numbers. Reduce Motion is handled in the same change.
8. **Navigation transitions are native.** Never rebuild push/pop, sheets or tab switches in JS. Tabs never slide.
9. **Haptics: one per user action, same frame as the visual, never the only feedback.**
10. **Touch targets: 44×44pt iOS, 48×48 Android and web** (`touchTarget`; use `hitSlop` if the visual is smaller). Every pressable has a pressed state.
11. **Icons: one component, two families.** `SymbolView` from `expo-symbols` with `name={{ ios: 'sf.name', android: 'material_name', web: 'material_name' }}`. Never emoji as icons, never Ionicons/FontAwesome.
12. **Every data screen has four states:** loading (skeleton matching the layout), error (with retry), empty (with a next step), content. Never flash "empty" during the first load.
13. **Both color schemes, both platforms.** Check dark mode first. It's the evening, going-out use case.

## The check

The rules a machine can read are code: `npm run design:check` (`scripts/design-check.mjs`). It runs by itself after every edit a coding agent makes to a UI file and stops the agent on a finding, with what to use instead. The baseline is zero findings; keep it there.

| Rule | Catches |
|---|---|
| `pairing`, `bare-text` | A text or icon colour that is not on the allow-list of the surface under it ([FOUNDATIONS.md](FOUNDATIONS.md#pairings-which-colour-on-which)): blue on flamingo, canvas labels on a fixed brand colour |
| `raw-color`, `raw-space`, `raw-radius`, `raw-type`, `raw-motion` | A value written out instead of a token (rule 4), and a spacing token plus or minus a number |
| `raw-text`, `tone` | `Text` instead of `ThemedText`; a text colour through `style` where a `tone` exists |
| `banned-api` | Native alerts and modals, spinners, other icon sets, `Pressable` and `SymbolView` in a screen, legacy shadows, `allowFontScaling={false}` |
| `filled-pair` | Two filled buttons side by side |
| `usage-card`, `usage-index` | A shared component without its usage card, a stale index ([COMPONENTS.md](COMPONENTS.md#usage-cards-which-component-when)) |

- **A real exception** is a comment with the reason, on that line or the one above: `// design-ok: a mask, where black means opaque`. No reason, no exception. `npm run design:check -- --exceptions` lists them all for review. An exception is for code that is right where the check cannot see that it is right. A design that needs a new colour pair or token changes the system instead (ask the owner).
- **What it cannot see:** a colour and its ground in different files, whether the *right* spacing step or type role was picked, layout, how motion feels, the rendered result. The review checklist below still applies.
- `npm run design:test` runs the checker's own tests and the palette test: every allowed colour pair is measured for contrast in light and dark, and the web stylesheet is compared with the palette.
- A new rule: add it to `RULES` in the script with a test, and to the table above.

## Review checklist (before calling a screen done)

Take screenshots on **iOS and Android, light and dark**, and run through:

- [ ] Chrome is native: header, tab bar, sheets, menus, controls (rule 1–2)
- [ ] No glass in the content layer; custom glass has a Reduce Transparency fallback (rule 3)
- [ ] `npm run design:check` is clean, with no new `design-ok` that isn't a real exception
- [ ] Accent used ≤ 2 times (rule 5)
- [ ] Largest text size: nothing clipped, primary action reachable (rule 6)
- [ ] Nothing rebuilt that COMPONENTS.md already has (rows, cards, sheet body, stepper, confirm, error line)
- [ ] Reduce Motion on: no translation/scale/overshoot, state changes still visible (rule 7)
- [ ] Back works everywhere: iOS edge swipe, Android system back, web browser back
- [ ] Hierarchy: the one most important thing on screen is obvious within 1 second
- [ ] Long German strings (e.g. "Veranstaltungsort", compound words) and EN both fit
- [ ] Loading / error / empty / content states all designed (rule 12)
- [ ] Screen reader: every icon-only control has a label; order makes sense
- [ ] Feel-check on a real device (release build) for anything that animates or responds to gestures

## Named anti-patterns (reject in review)

| Name | Looks like | Instead |
|---|---|---|
| **The Web Modal** | Centered custom dialog for picking/composing | `formSheet` route (`sheetScreenOptions`) or `@expo/ui` BottomSheet with the `Sheet` body, or `Link.Menu` |
| **Everything's a Card** | Each detail row in its own shadowed box | Grouped `Section` + `ListRow`; cards only for feed items with imagery and the few `Card` uses in COMPONENTS.md |
| **The Local Copy** | A row, card, sheet body, stepper, confirm or error line rebuilt inside a screen | The shared component from [COMPONENTS.md](COMPONENTS.md); extend it if a variant is missing |
| **Glass Soup** | Glass cards, glass on glass, tinted glass everywhere | Glass only on chrome + max 1–2 floating controls |
| **The Wrong Uniform** | FAB on iOS, iOS chevron on Android | Per-platform map in PLATFORMS.md |
| **Emoji Iconography** | 🔥🎉 as icons | `SymbolView`; emoji only in a message the person sends ([BRAND.md](BRAND.md#punctuation)) |
| **Bounce Everything** | Overshoot on menus, lists, tab switches | Standard springs; expressive springs only on rare moments |
| **The Spinner Blink** | Full-screen spinner between states | Layout-shaped skeleton, then content |
| **Accent Confetti** | Brand blue or pink on every label, icon and border | Semantic colors; accent ≤ 2 per screen |
| **Bubble Wallpaper** | Spheres, blobs or gradients behind titles and content as decoration | Colour through content: brand art, category colours, the one poster |
| **Dead Room** | "0 votes", "1 attendee" | Qualitative signals (PRODUCT §4) |

## Tools for agents

- Expo skills (installed plugin): `expo:expo-native-ui`, `expo:expo-ui`, `expo:expo-router`, `expo:expo-animation`, `expo:expo-design-system`. Load the matching one before building. **This folder overrides them where they differ** (e.g. our brand layer, Android dynamic color).
- Project skill `.claude/skills/design-rules/` loads these docs automatically for UI work.
- `npm run design:check` ([The check](#the-check)): `-- --rules` prints the rules, `-- <file>` checks one file.
- Sources: [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass), [HIG Materials](https://developer.apple.com/design/human-interface-guidelines/materials), [HIG Typography](https://developer.apple.com/design/human-interface-guidelines/typography), [HIG Motion](https://developer.apple.com/design/human-interface-guidelines/motion), [HIG Haptics](https://developer.apple.com/design/human-interface-guidelines/playing-haptics), [M3 Expressive](https://m3.material.io/blog/building-with-m3-expressive), [M3 motion tokens](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/motion/res/values/tokens.xml), [M3 shape tokens](https://github.com/material-components/material-components-android/blob/master/lib/java/com/google/android/material/shape/res/values/tokens.xml), [Android haptics principles](https://developer.android.com/develop/ui/views/haptics/haptics-principles), [Edge-to-edge](https://developer.android.com/develop/ui/views/layout/edge-to-edge), [Predictive back](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture).
