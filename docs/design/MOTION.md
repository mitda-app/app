# Motion & Haptics

> Part of the [design system](README.md). Builds on the `expo:expo-animation` skill (load it before writing motion code). This doc fixes **our** values so all motion feels like one app, and like the OS it runs on.

Principles, shared by Apple and Google:
- **Motion explains, it doesn't decorate.** "Don't add motion for the sake of adding motion" (HIG).
- **Never make people wait** for an animation, and every animation can be interrupted.
- **Follow the finger.** Something revealed by a downward drag is dismissed by an upward drag.
- **Physics, not curves**, for anything spatial: springs carry velocity through interruptions.
- **Platform-native feel:** iOS motion is smooth with little bounce. Android M3 Expressive motion is a bit springier and uses shape. We use each platform's own spring values (tokens below), with the same semantic names in code.

## 1. Should it animate?

| How often the user sees it | Decision | Examples |
|---|---|---|
| 100+ /day | **No custom animation.** Platform default or nothing (one exception: [arriving content](#3-transitions)) | Tab switch, scrolling, keyboard, filter toggles inside native controls |
| Tens /day | Near-invisible only (≤ 150 ms) | Press feedback, filter capsule selected, skeleton → content crossfade |
| Occasional | Standard motion | Sheets, detail push, plan composer steps, copy-link confirmation |
| Rare / first time | **Delight budget** (expressive springs, haptics, symbol effects) | See [delight moments](#delight-moments) |

Before writing motion, name its purpose in one word: *feedback, spatial, state, continuity, explanation* or *delight* (rare tier only). If you can't name one, don't build it.

### Motion vocabulary

**Almost nothing snaps** (owner, 2026-11-27): every change of state the user can see transitions, with the moves below: text that changes (Swap), a list that reloads after a day, filter or segment change (a fade-through, `useFadeThrough`), rows added or removed (Appear), loading → content (skeleton fades). What stays still: scrolling, tab switches, the OS's own sheets and pushes.

**Like a set of gears** (owner, 2026-11-27, later the same day). Three rules on top:

1. **Physics everywhere.** Whatever moves or fades by itself runs on a spring token, also entering, exiting and layout animations (`sprung()` and the presets `fadeIn`, `fadeOut`, `slide` in `src/components/motion.tsx`). No `FadeIn.duration(…)` or `LinearTransition.duration(…)` in a screen. Timed curves are left only for press feedback, colour changes inside the shared controls and the few moves that are a wait, not a motion (`duration.hold`, toasts).
2. **No layout shift.** Nothing jumps to a new place: what stays glides there (`slide`, `Appear`, `itemLayoutAnimation={slide}`), and what loads late has its room kept (a skeleton in the shape of the content). A title that wraps onto another line moves the controls and the list under it on a spring (`TitledScreen`).
3. **No loading element when the answer is fast.** A reload shows the skeleton only once the old page has faded out and the next one still isn't there (`useFadeThrough`); new data for the page that is showing (a live update, a pull) is simply shown (`useKept`).

A page that arrives in pieces: every block of an event or place page glides by itself (`layout={slide}` on its root), a block that comes late fades in (`Appear`), and a screen asks for what its late blocks need next to its own query, so they are usually there on the first frame. An error line: see `StatusLine` in [COMPONENTS.md](COMPONENTS.md). A list that shows another page starts at its top, but the pinned controls stay under the finger (`rewind` of `useTitleScroll`).

One user action turns every part at once: picking a day slides the strip's highlight, the title glides in from the side that day lies on, and the page fades through, all starting in the same frame.

One vocabulary of a few moves for the consumer app and the dashboard alike (owner, 2026-11-26), plus two for the front page (Slide, Drift; the owner asked for richer native motion the same day). If a motion isn't one of these or a [delight moment](#delight-moments), don't build it. When to use each: [COMPONENTS.md](COMPONENTS.md#motion-vocabulary).

| Move | What happens | Implementation |
|---|---|---|
| **Arrive** | A list or page appears | `StaggerIn` (`stagger`, `spring.default`), see §3. Every pushed page arrives this way: it is built on `Page`, which staggers its first blocks (owner, 2026-12-07) |
| **Roll** | A number the user changes | `RollingNumber` |
| **Select** | A chip, check, save, follow or vote option changes state | Colour/icon change over `duration.small`, inside the shared control |
| **Appear** | A block that is only sometimes there | `Appear`: fades on `spring.effects`, neighbours slide on `spring.default`. Rows of a `Section` do the same by themselves. Reduce Motion: it still fades, nothing slides |
| **Swap** | Text or a small block changes in place (a title's day, a button's count, a subtitle, a badge) | `Swap` (`src/components/motion.tsx`): the old content fades where it is (`spring.effects`), the new one rises `shift.text` into its place (`spring.default`); nothing on the first frame. `dx`: it glides in from the side instead (the title of a day: `shift.title`, from the side the day lies on). `Button` labels and `ScreenTitle` already do it. Reduce Motion: a plain cross-fade |
| **Resize** | A box's content changes height in place (the top "Wie war's?" card, a card whose lower half swaps) | `Resize` (`src/components/motion.tsx`): the box's edge glides to the new height on `spring.default` and cuts the content there; what follows glides along. A block that goes away while its neighbours did not re-render: `Fold` (fades, height and gap glide to zero). A card leaving a stack: `leaveUp` (fades up and away on `spring.effects`). Reduce Motion: the new height is simply there, cards cross-fade (`fadeOut`) |
| **Ready** | The primary action becomes available | `Button` goes from disabled to filled |
| **Commit** | The action worked | Haptic, then the sheet closes when its result shows on the page under it, or a toast shows when nothing visible changed |
| **Point** | Someone was sent to a block on another tab | `Spotlight` (`src/components/motion.tsx`): the page scrolls there, an `accentContainer` halo fades in over `duration.enter`, holds `duration.hold`, fades out. Opacity only, so it stays under Reduce Motion |
| **Slide** | One of several places on a line is picked | `DayStrip`: one highlight slides and resizes with `spring.fast`, labels cross-fade over `duration.small`. Reduce Motion: each day's own fill fades in place |
| **Hint** | A horizontal scroller hides more at an edge | `ScrollHint` (a chevron beside it, it never moves) and `EdgeMask` (the content runs out softly over `scrollHint.fade`, a real alpha mask, so pill backgrounds fade too). Both are scroll-linked on the UI thread: they come in over the first `scrollHint.fade` points scrolled away from that end. Opacity only, so they stay under Reduce Motion |
| **Drift** | A lead picture while its page scrolls | `LeadCard` and `DetailPage`: the picture moves at `parallax.factor` of the scroll offset on the UI thread, inside an overscan of `parallax.scale`. Reduce Motion: still |

Delight on top, rare moments only: `Pop` (`src/components/motion.tsx`).

## 2. Tokens

Exported from the theme as `spring.*`, `ease.*`, `duration.*`, `stagger`, `shift`, `pop`, `shuffle`, `wave`, `stickerFloat`, `marquee`, resolved per platform. Use the semantic name; never put numbers in a component.

### Springs (Reanimated `withSpring` configs)

| Token | Use | iOS (`duration`/`dampingRatio`) | Android (M3, `mass: 1`) |
|---|---|---|---|
| `spring.fast` | Small elements: chip, badge, button, icon | `{ duration: 300, dampingRatio: 0.9 }` | Standard fast: `{ stiffness: 1400, damping: 67.3, mass: 1 }` |
| `spring.default` | Cards, panels, snap-back after drag | `{ duration: 500, dampingRatio: 0.9 }` | Standard default: `{ stiffness: 700, damping: 47.6, mass: 1 }` |
| `spring.slow` | Large surfaces, full-screen custom moves | `{ duration: 650, dampingRatio: 1 }` | Standard slow: `{ stiffness: 300, damping: 31.2, mass: 1 }` |
| `spring.expressiveFast` | **Delight only**: small pop (badge, icon) | `{ duration: 350, dampingRatio: 0.65 }` | Expressive fast: `{ stiffness: 800, damping: 33.9, mass: 1 }` |
| `spring.expressive` | **Delight only**: card/reveal | `{ duration: 500, dampingRatio: 0.7 }` | Expressive default: `{ stiffness: 380, damping: 31.2, mass: 1 }` |
| `spring.effects` | Opacity/color when a spring is needed | `{ duration: 250, dampingRatio: 1 }` | Effects default: `{ stiffness: 1600, damping: 80, mass: 1 }` |

- Android values are the official M3 motion tokens (damping ratio/stiffness), converted to Reanimated physics with `damping = ratio × 2 × √stiffness` at `mass: 1`. **Always pass `mass: 1`**, because Reanimated's default mass is 4.
- iOS values approximate SwiftUI's `.smooth` / `.snappy` / `.bouncy` presets (Apple doesn't publish exact numbers). Tune them on a device, and change the token, not the call site.
- Gesture release: spread the token and add `velocity` from the gesture. Hard edges: `overshootClamping: true`.
- Color/opacity never overshoots (effects springs are critically damped).
- Layout animations (`entering`, `exiting`, `layout`, `itemLayoutAnimation`) take the same tokens through `sprung(Preset, spring.x)`; use the ready presets `fadeIn`, `fadeOut` and `slide` first.

### Timing (no finger involved)

| Token | Value | Use |
|---|---|---|
| `ease.out` | `Easing.bezier(0.23, 1, 0.32, 1)` / CSS `cubicBezier(0.23, 1, 0.32, 1)` | Enter, exit, default |
| `ease.cssOut` | `cubicBezier(0.23, 1, 0.32, 1)` | `ease.out` for Reanimated CSS transitions (`transitionTimingFunction`) |
| `ease.inOut` | `Easing.bezier(0.77, 0, 0.175, 1)` | Something moving on screen |
| `ease.cssPop` | `cubicBezier(0.34, 1.56, 0.64, 1)` | Overshoots by about 10 % and settles: the pop of a picked interest sticker (brand art only) |
| `duration.press` | 120 ms | Press-in feedback |
| `duration.small` | 180 ms | Toggle, chip, colour change inside a control |
| `duration.enter` | 250 ms | Element entering |
| `duration.image` | 200 ms | Image placeholder crossfade |
| `duration.hold` | 1200 ms | `HoldToConfirm` fill |
| `duration.toast` / `duration.toastUndo` | 4000 ms / 8000 ms | How long a toast stays (longer with an undo) |
| `stagger` | `gap` 50 ms, `max` 5 rows, `rise` 16, `pinSteps` 12 | Arriving content (§3) and the Drop's picks |
| `shift` | `text` 8, `title` 24 | How far new content travels into the place of old content (`Swap`) |
| `parallax` | `factor` 0.12, `scale` 1.16 | Drift of the lead picture |
| `pop` | `from` 0.92, `art` 1.06 | Arrival pop (`Pop`): text and cards grow from `from` to 1 and never past it; brand art may overshoot to `art` |
| `shuffle` | see the theme | The Überrasch mich shuffle ([delight moments](#delight-moments)) |
| `wave` | `beat` 180 ms, `angles` −14° / 12° / −8° / 0° | A button's friendly wiggle, and the beat `glint` and `haptic.crowd` count in |
| `handWave` | 116 frames at 60 fps (1.9 s), `bleed` an eighth of the box | The hand's wave (`WavingHand`): a lean left, three swings around the wrist that lose strength, the fingers trailing, a spring into the logo. Drawn in Rive (`docs/design/logo/rive`), played as a sheet of frames; `haptic.wave` pulses at its two right turns and its landing |
| `assets/motion/wordmark.json` | "wave" 121 frames (2 s), "arrive" 220 frames (3.7 s), at 60 fps | The wordmark's two animations (`WavingWordmark`, `HelloWordmark`), every value per frame, written by `docs/design/logo/rive-wordmark/build.py` ([logo README](logo/README.md#the-animated-wordmark)). Never tuned in a component |
| `stickerFloat` | `rise` 4, `sway` 1.5, `period` 2600 ms, `stagger` 230 ms, `cascade` 70 ms, `off` 0.93, `on` 0.99 | Interest stickers on the brand screens bob gently; a picked one grows from `off` to `on` (both below 1) |
| `marquee` | `speed` 28 pt/s | The one-line run of interest stickers on the account card |
| `loading` | `sweep` 1700 ms, `cross` 65 %, `wait` 120 ms, `step` 90 ms, `busy` 300 ms, `late` 900 ms | The light over what loads ([transitions](#3-transitions)) |
| `glint` | `ms` 3 × `wave.beat`, `band` 0.55, `angle` 105°, `light` `onDealEdge` | "Ganze Bande": the light sweeping a deal's top tier ([delight moments](#delight-moments)) |
| `coin` | `turns` 7, `ms` 1300, `lift` 64, `grow` 1.12, `size` 132 | The coin toss on a tied vote ([delight moments](#delight-moments)) |

Never `ease-in` on UI. Exits are faster than entries (they fade on `spring.effects`, entries move on `spring.default`). Keep custom UI animations ≤ 300 ms (platform transitions may be longer; don't override them). `hold` and the toast durations are waiting times, not animations.

## 3. Transitions

| Moment | iOS | Android | Rule |
|---|---|---|---|
| Feed → event/place detail | Native push with **zoom** from the card image (`Link.AppleZoom` → `Link.AppleZoomTarget` on the hero) | Native push (M3 default) | Never a JS transition |
| Back | Edge swipe, interactive | System back gesture (predictive back is off, PLATFORMS.md) | Must work on every screen |
| Sheets (compose, deal code, age) | `sheetScreenOptions`: `formSheet`, fit-to-content (system spring); glass on iOS 26+ | M3 bottom sheet in our own frame (web: a modal `<dialog>` card that springs in on `spring.default`, no exit animation) | The OS owns the sheet transition on iOS. Never animate a sheet by hand; motion happens inside it, from the vocabulary |
| Tab switch | none | none | Tabs never slide. The tab's content may arrive (see "Arriving content") |
| Scrolling a tab | Tab bar minimises (`minimizeBehavior="onScrollDown"`) | none | System animation |
| Long-press | `Link.Preview` peek + `Link.Menu` | our `Dropdown` at the finger (`card-menu.tsx`) | System animation on iOS |
| **Loading** (owner, 2026-12-29: more present, more inviting) | A soft pink light crosses each block (`Sheen`, on the `loading` tokens), a step later per row, so it runs down the page. Blocks fade in after `loading.wait`, so a fast answer shows none | same | The same light on a photo that is on its way (`Photo`) and on a busy `Button` or `Fab` (after `loading.busy`). Reduce Motion: it stands still and breathes. Never let it run unseen: take the blocks away with the wait (`useFadeThrough` `loading`) |
| Loading → content | The skeleton fades out on `spring.effects` over what arrives (`skeletonOut` from `motion.tsx`), in the shape of the content so nothing shifts | same | Never a spinner blink |
| Reload (another day, filter, segment) | A fade-through (`useFadeThrough`): the last page fades out at once (`spring.effects`, with the keys it had so its rows don't remount), and the next one arrives as soon as it is there and the old one is out of sight. The skeleton fades in (`spring.default`) only if the answer still isn't there by then, and turns back if it comes a moment later | same | Never a blink to empty, never a skeleton for a fast answer. Interruptible: picking the old day again mid-fade brings its page back |
| Filter change | Filter capsule animates selection (`duration.small`); results arrive as below | same | |
| **Arriving content** (owner decision 2026-11-26): Entdecken or the map tab is opened, or a filter changes | First `stagger.max` cards fade and rise in, `stagger.gap` apart, `spring.default` (`StaggerIn`). Map pins appear from the city centre outwards within `stagger.pinSteps × stagger.gap` (`useStaggeredPins`, also on the web map); the camera fits the day's pins over `mapCamera.fit` (no animation under Reduce Motion); on another day or filter the pins that are in both sets stay and only the new ones pop in | same | Purpose: *continuity*. Standard spring, never expressive. Only the front page's head blocks (context line, lead, rails), never timeline rows: nothing animates on scroll, on coming back from a detail page, or on a live data update. Content is tappable from the first frame |
| **A pushed page opens** (owner, 2026-12-07) | The native push, then the page's first `stagger.max` blocks fade and rise in (`Page` wraps them in `StaggerIn`) | same | All pushed pages, consumer app and dashboard, with no page opting out and none building its own. Not again on coming back to the page. Reduce Motion: the blocks are simply there |
| Reduce Motion on | Stack `animation: 'fade'` via `useStackScreenOptions()` | same | Every Stack takes its options from the hook. See §6 |

## 4. Press & gesture feedback

- **iOS custom pressables** (cards, capsules): `scale: 0.97` on press-in over `duration.press` with `ease.out`, via a Reanimated CSS transition. Full-width rows get a background highlight instead of scale.
- **Android custom pressables:** M3 state layer, `android_ripple={{ color: ripple ?? colors.label, alpha: stateLayer, foreground: true }}`: the content colour at `stateLayer` opacity, no scale. Ripple is the Material uniform; scale is iOS.
- **Web custom pressables:** dim while pressed, a hover layer under a mouse and the focus ring (`src/global.css` "Focus and hover").
- All three live in `Touchable` (`src/components/touchable.tsx`), which also owns the one disabled look (`unfitOpacity`). Never write press feedback in a screen.
- Native components (`@expo/ui`, stack, tabs) bring their own feedback. Don't add any.
- Feedback starts on **press-in**, commits on press-out. Set `pressRetentionOffset`.
- Gestures: `react-native-gesture-handler` + shared values on the UI thread. Never `PanResponder`, never `setState` per frame. Dismiss on velocity **or** distance. Rubber-band at edges. The root layout holds the one `GestureHandlerRootView`. Swipe rows: `SwipeAction`; picture zoom and double tap: `ZoomHero` (COMPONENTS.md).
- **Android round buttons** (`Button`, `IconButton`, `Fab`): the M3 Expressive shape morph. While pressed the shape squares off to `pressedCorner` for its M3 size (8 dp up to 48 dp high, 12 dp at 56 dp; Compose `*PressedContainerShape`), on `spring.effects` (Compose uses `DefaultEffects`, on purpose without bounce). It animates the view's own corner on the UI thread, so the ripple stays clipped to it. Opt-in through `Touchable`'s `morph`; cards and rows keep their shape. Reduce Motion: the corner changes instantly. Disabled and busy buttons don't morph.

## 5. Haptics

Always through `haptic` in `src/utils/haptics.ts`: Konto → App → Haptik off silences it (native controls follow the system setting instead). Native `@expo/ui` controls, sheets, menus and pull-to-refresh already fire system haptics; don't double them.

Actions that can't be taken back (redeeming a deal, deleting the account) use `HoldToConfirm` (`src/components/hold-to-confirm.tsx`): hold until the bar fills; screen reader, Reduce Motion and web get a button with a confirm dialog.

Which outcome gets which haptic is one map: [COMPONENTS.md](COMPONENTS.md#feedback-one-rule-per-outcome) (owner, 2026-11-26). `useRun`, `Stepper`, `Chip`, `MenuPill`, `Segmented` and `SwitchRow` (Android) fire their own; callers don't add another. Close, cancel, back and navigate get none.

| Helper | Moment | iOS (`expo-haptics`) | Android |
|---|---|---|---|
| `haptic.select()` | Value ticks: step, pick, segment, menu option, vote option; a removal that has an undo; a tap shown before the server answers | `selectionAsync()` | `AndroidHaptics.Segment_Tick` |
| `haptic.toggle(on)` | Toggle on/off (custom chip) | `impactAsync(Light)` | `AndroidHaptics.Toggle_On` / `Toggle_Off` |
| `haptic.success()` | Saved, copied, sent, removed for good, plan shared, deal redeemed. Never for a tap shown before the server answers | `notificationAsync(Success)` | `AndroidHaptics.Confirm` |
| `haptic.error()` | Invalid code, network error on submit | `notificationAsync(Error)` | `AndroidHaptics.Reject` |
| `haptic.tap()` | Button press on the brand screens (sign-in, setup) | `impactAsync(Light)` | `AndroidHaptics.Virtual_Key` |
| `haptic.wave()` | End of setup, once | `impactAsync(Soft)` ×2, then `notificationAsync(Success)` | `Segment_Frequent_Tick` ×2, then `Confirm` |
| `haptic.crowd()` | "Ganze Bande": the group reached a deal's top tier. Follows the step's own `select` tick, a beat (`wave.beat`) apart | `impactAsync(Medium)`, then `notificationAsync(Success)` | `Segment_Frequent_Tick`, then `Confirm` |
| not implemented | Drag commits / item snaps into place | `impactAsync(Light)` | `AndroidHaptics.Gesture_End` |

- Android picks the constant by API level (`src/utils/haptics-android.ts`: the crispest one each level has, e.g. `segment-tick` from API 34, `clock-tick` below), because expo-haptics throws below the level a constant was added in. The table above lists the newest.
- Android always uses `Haptics.performAndroidHapticsAsync(AndroidHaptics.*)` (system haptic constants: crisp, no VIBRATE permission). Never `impactAsync`/`notificationAsync` on Android (Vibrator-simulated, buzzy), never `Vibration`. **No haptic beats a buzzy one.** Wrap both platforms in one `haptic.success()` / `haptic.select()` … helper.
- On the brand screens (sign-in, setup) every press gets `haptic.tap()`. **`haptic.wave()`** (three soft pulses: the hand's two turns at the right and its landing) is reserved for the one signature moment: the end of setup ("Lena ist mitda.").
- **One haptic per user action, in the same frame as the visual, never the only feedback.** Never on scroll, per frame, or on animations the user didn't cause.
- From a worklet: `scheduleOnRN(fn)`, in `onEnd`, never in `onUpdate`.

## Symbol effects

iOS SF Symbol effects (`SymbolView` `animationSpec`) carry meaning. Use each only for its meaning:

| Effect | Meaning | Our use |
|---|---|---|
| `bounce` | An action happened | Saved/bookmarked, link copied |
| replace (`.fill` swap) | State changed | Heart → heart.fill, bell → bell.fill |
| `pulse` | Ongoing activity | "Läuft gerade" live event indicator |
| `variableColor` | Progress/signal | Transit countdown (later) |
| `scale` | Selected (persistent) | Avoid; native controls handle selection |

Android: swap outline → filled icon plus a `spring.expressiveFast` scale `pop.from` → 1 on the same moments (the + of a feed row: `PlanToggle`). No other icon motion.

## Delight moments

The **only** places that get expressive springs + success haptic + symbol effect. Each is rare and caused by the user.

**Arrival pop** (owner, 2026-11-26): use `Pop` (`src/components/motion.tsx`, `pop` token). Text and cards dip to `pop.from` and settle at 100 %, never past it (scaled-up text blurs). Only brand art (the hand, a sticker, the logo; `art` prop) overshoots, to `pop.art`. Reduce Motion: nothing moves.

1. **Deal activated** (`/redeem/<id>`, owner 2026-12-01): the hold completes with the success haptic, the plum floods out of the time ring to fill the screen (`spring.slow`), tonight's sign fills the ring and the perk pops. When the 10 minutes run out on screen, the ring closes into a check disc that pops (`art`). Reduce Motion: the plum is simply there, nothing pops; the ring still runs down (it is the time, not decoration).
2. **Plan shared / vote result arrives:** result card pops in, success haptic. In the Pläne tab: the "Als Nächstes" card pops once per plan when a vote this device saw open is fixed (`screens/plans/fixed.ts`).
3. **Überrasch mich shuffle** (owner decision 2026-11-26, the one long animation): on "Neu mischen" (or shaking the phone, `useShake`, 1.46) and on first load the stop cards gather into a deck (`spring.default`), the deck of card backs riffles and cuts while the next evening loads (at least `shuffle.min`), then the new cards are dealt to their places (`spring.expressive`, `shuffle.dealStagger` apart). Interruptible: pressing again mid-deal gathers them back. Changing the setup swaps the cards in place, no shuffle. Reduce Motion: no deck, the cards crossfade. Tokens: `shuffle` in the theme; code: `src/screens/surprise/deck.tsx`.
4. **Wochenend-Drop opened** (once per week): 5 picks stagger in the same way.
5. **Onboarding first run** (Erstiwoche kit), ending in setup done ("Lena ist mitda.": two friends high-five once over the line, `BlobDuo`, with `haptic.wave()`; 1.66.0, before that the hand waved).
6. **Dashboard** (owner, 2026-11-26; a work tool, so only these three): the **first event published**, a **submission approved**, and **each new redemption while the redemptions list is open** (owner, 2026-12-07: staff want to see each one land; before, only a deal's first). Same `Pop` and success haptic, nothing longer.
7. **"Ganze Bande"** (1.46): in the claim sheet, the step that takes the group onto the top tier of a deal with more than one. A soft white light sweeps once across the plum row (`glint`, `ease.inOut`), the "8+" mark dips and settles (`Pop`), and `haptic.crowd` adds two beats to the step's own tick. Again each time the group steps up onto it. Reduce Motion: the row brightens and fades in place, nothing travels.
8. **Collect** (1.47, owner 2026-12-13: "everything animated, and everything it moves"): a + tapped on a card sends its picture into the plan tray. It starts at the finger at `collect.from` of its size and lands in its place, sideways on `spring.default` and downwards on `spring.slow`, so it travels on a curve; in the same frame the other pictures close up, the free place goes, the words and the action's label swap (`Slot` in `screens/feed/plan-bar.tsx`). No second haptic: the tap's own is the one. A pick without a tap (a swipe, a menu) fades in. Reduce Motion: it fades, nothing travels.
8. **The coin toss** (1.46): Festmachen on a tie of two ([SHARING.md](../tech/SHARING.md#fixing-a-plan-146-2026-12-09)). The coin flies up `coin.lift` and grows to `coin.grow`, turns over at least `coin.turns` half turns (`ease.out`) so it lands on the winner, falls back, and squashes to `pop.from` and bounces back on `spring.expressiveFast` (brand art). Its faces swap edge-on. The landing is the one haptic (`haptic.select`). Reduce Motion: no flight and no spin, the coin fades to the side it landed on.

Everything else uses the six moves of the [vocabulary](#motion-vocabulary) with the standard tokens. "Bounce everything" is an anti-pattern.

## The public site

The start page, `/about` and `/for-places` ([SITE.md](../tech/SITE.md)) are a brand surface seen once, not a screen used daily, so they spend the delight budget everywhere and may move on scroll (owner, 2026-11-27: "it needs aliveness"). The app's rule "nothing animates on scroll" does not apply to them.

- **CSS, not Reanimated.** One stylesheet (`src/screens/site/motion.tsx`), hooked onto nodes by `m('…')` (a `data-m` attribute). The server's HTML already carries it, so the hero plays before the JS has loaded and nothing flashes on hydration. Native ignores the attributes: in the app the pages stand still. Values: `siteMotion` in the theme.
- **Moves:**
  - The hero arrives once, in reading order (the headline word by word, the three faces beside its last word, the sentence, the action, the phones), and then stands. Only the faces keep moving: every 2.4 s the first circle leaves and comes back as the last, the row keeping its width; they wait while the hero is off screen or the tab is hidden. A phone lifts under the pointer. Values: `siteHero`.
  - The board's cells flip like a split-flap display as it scrolls into view and on each page.
  - The category stickers pop in and can be thrown; they spring back home.
  - The answers drop in, set in display type.
  - Headlines and tiles rise in as they scroll into view (`animation-timeline: view()`).
  - The closing hand leans toward the pointer and waves.
  - **The curtain** (owner, 2026-12-15; `curtain.tsx`, `siteMotion.curtain`) on the brand's pages (`SitePage curtain`: the start page, /about, /press, the partner pages, /claim and others). A document's first page opens behind a splash: the poster and the hand alone, in the server's HTML. Once the script and the pictures are there the hand hops onto the i and the letters spring out (`WavingWordmark kind="splash"`, one second, the hop being the hand's last swing); then the poster fades while the wordmark flies onto the nav's own, which waits hidden until it has landed. Nothing in it cuts (owner, 2026-12-15): the still hand fades into the moving one, and the splash ends as the page's own wordmark. A tap fades it at once, and CSS fades it after 8 s if the script never comes. A later page of the same visit, also of one that began on a page without a curtain, opens behind a short one: a waving hand, then up. Going back shows none (that page is still mounted). Not on /hello/testflight (it has its own intro), /get, the lists or the legal pages.
  - The partner pages (/partners, /for-places, /for-organizers, /for-brands), /hello and /about follow the scroll itself: words light up one by one, the ground acts the line out, slides change at a colour's edge ([SITE.md "The partner pages"](../tech/SITE.md#the-partner-pages)). Nothing loops except the voting lines and the hero's three kinds, which stop at the first touch.
  - The nav's wordmark waves hello (`HelloWordmark`): once after the first page of a visit, and under the pointer.
  - **Parallax** (owner, 2026-11-28): `m('para', depth)` drifts a node against its block while it crosses the window (`view()` timeline), `m('sink', depth)` does it over the first `siteMotion.sinkOver` px for the hero, which is already on screen at load (`scroll()` timeline). Depth × `siteMotion.depth` px; negative = further back. Used on: the hero's phone (sinks) and its stickers (rise), the city photo behind "Chemnitz ist nicht tot.", the illustration on top of each tile card, the /about sofa, the closing hand. Decoration only, never text you read, and never on anything pinned.
  - The poster colours follow the clock (day, dusk, night) and are set before the first paint.
- **Reduce Motion:** one media query stops every animation and transition on the site, and there is no curtain. The carousel and the board stop paging on their own.

## 6. Reduced motion & accessibility

Reduce Motion means **fewer and gentler, not zero**:
- Keep: opacity/color changes that explain a state change, haptics.
- Drop: translation, scale, overshoot, stagger, parallax. Stack transitions become `animation: 'fade'` (`useStackScreenOptions()`, used by every Stack).
- Reanimated: `reduceMotion: ReduceMotion.System` (default) on springs/timings; `useReducedMotion()` for branching.
- Motion is never the only carrier of information.
- Never animate to a hardcoded height (text scales). Animate transforms or measure with `onLayout`.

## 7. Performance rules

- Animate only `transform` and `opacity` (exceptions: absolute, childless elements such as a progress fill; the `borderRadius` of a pressed Android button, which is paint-only, no layout).
- Everything runs on the UI thread (Reanimated 4 worklets). `.get()`/`.set()` on shared values, never read them during render.
- Never animate blur intensity, glass opacity or Android elevation. Crossfade a static layer instead.
- **Web: never `.withInitialValues()` or `Keyframe` for `entering`.** Reanimated 4.7 leaves the element `position: absolute` afterwards, which scrambles the page. Use a plain preset (`fadeIn`), and `useHydrated()` (`motion.tsx`) to keep `entering` out of the server HTML.
- **A height that changes: `Resize` and `Fold`, never by hand.** Native: `layout={slide}` moves only the view's frame, and the neighbours' own `slide` starts in the same commit. Never drive a height from a shared value above blocks that have `layout={slide}`: every frame is a new layout for them and their springs chase it. Web: Reanimated's `LinearTransition` scales the box (text stretches past 100 %) and only runs on views React re-rendered (neighbours fed by another query jump), and `LayoutAnimationConfig skipExiting` does nothing there. So on the web `slide` is off (blocks simply take their new place) and the two pieces spring the height itself to what the content measures, and `Fold` hides its box instead of unmounting it.
- No `entering` animations on virtualized list rows. `StaggerIn` animates only the first `stagger.max` rows, which a `FlatList` keeps mounted.
- 120 Hz on ProMotion: ensure `ios.infoPlist.CADisableMinimumFrameDurationOnPhone: true` in `app.json`.
- **Feel is judged in a release build on the slowest supported Android device**, not in Expo Go or the simulator.
