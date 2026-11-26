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

## 2. Tokens

Exported from the theme as `spring.*`, `ease.*`, `duration.*`, resolved per platform. Use the semantic name; never put numbers in a component.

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

### Timing (no finger involved)

| Token | Value | Use |
|---|---|---|
| `ease.out` | `Easing.bezier(0.23, 1, 0.32, 1)` / CSS `cubicBezier(0.23, 1, 0.32, 1)` | Enter, exit, default |
| `ease.inOut` | `Easing.bezier(0.77, 0, 0.175, 1)` | Something moving on screen |
| `duration.press` | 120 ms | Press-in feedback |
| `duration.small` | 180 ms | Toggle, chip, exit of small elements |
| `duration.enter` | 250 ms | Element entering |
| `duration.image` | 200 ms | Image placeholder crossfade |
| `stagger` | `gap` 50 ms, `max` 5 rows, `rise` 16, `pinSteps` 12 | Arriving content (§3) and the Drop's picks |

Never `ease-in` on UI. Exits are faster than entries. Keep custom UI animations ≤ 300 ms (platform transitions may be longer; don't override them).

## 3. Transitions

| Moment | iOS | Android | Rule |
|---|---|---|---|
| Feed → event/place detail | Native push with **zoom** from the card image (`Link.AppleZoom` → `Link.AppleZoomTarget` on the hero) | Native push (M3 default) | Never a JS transition |
| Back | Edge swipe, interactive | **Predictive back** (shows destination while dragging) | Must work on every screen |
| Sheets (compose, filters, deal code) | `formSheet` + detents (system spring) | M3 bottom sheet (system) | Never animate a sheet by hand |
| Tab switch | none | none | Tabs never slide. The tab's content may arrive (see "Arriving content") |
| Long-press | `Link.Preview` peek + `Link.Menu` | `Link.Menu` | System animation |
| Loading → content | Skeleton crossfade `duration.image` | same | Never a spinner blink |
| Filter change | Filter capsule animates selection (`duration.small`); results arrive as below | same | |
| **Arriving content** (owner decision 2026-11-26): Entdecken or the map tab is opened, or a filter changes | First `stagger.max` cards fade and rise in, `stagger.gap` apart, `spring.default` (`StaggerIn`). Map pins appear from the city centre outwards within `stagger.pinSteps × stagger.gap` (`useStaggeredPins`) | same | Purpose: *continuity*. Standard spring, never expressive. Only the list's first rows: nothing animates on scroll, on coming back from a detail page, or on a live data update. Content is tappable from the first frame |
| Reduce Motion on | Stack `animation: 'fade'` | same | See §6 |

## 4. Press & gesture feedback

- **iOS custom pressables** (cards, capsules): `scale: 0.97` on press-in over `duration.press` with `ease.out`, via a Reanimated CSS transition. Full-width rows get a background highlight instead of scale.
- **Android custom pressables:** M3 state layer, `android_ripple={{ color: <label at 12 %>, foreground: true }}`, no scale. Ripple is the Material uniform; scale is iOS.
- Native components (`@expo/ui`, stack, tabs) bring their own feedback. Don't add any.
- Feedback starts on **press-in**, commits on press-out. Set `pressRetentionOffset`.
- Gestures: `react-native-gesture-handler` + shared values on the UI thread. Never `PanResponder`, never `setState` per frame. Dismiss on velocity **or** distance. Rubber-band at edges.

## 5. Haptics

Install `expo-haptics` when first needed (`npx expo install expo-haptics`). Native `@expo/ui` controls, sheets, menus and pull-to-refresh already fire system haptics; don't double them.

| Moment | iOS (`expo-haptics`) | Android | 
|---|---|---|
| Value ticks (custom segmented/slider, vote option picked) | `selectionAsync()` | `AndroidHaptics.Segment_Tick` |
| Drag commits / item snaps into place | `impactAsync(Light)` | `AndroidHaptics.Gesture_End` |
| Toggle on/off (custom) | `impactAsync(Light)` | `AndroidHaptics.Toggle_On` / `Toggle_Off` |
| Success: link copied, added to calendar, plan shared, deal redeemed | `notificationAsync(Success)` | `AndroidHaptics.Confirm` |
| Failure: invalid code, network error on submit | `notificationAsync(Error)` | `AndroidHaptics.Reject` |

- Android always uses `Haptics.performAndroidHapticsAsync(AndroidHaptics.*)` (system haptic constants: crisp, no VIBRATE permission). Never `impactAsync`/`notificationAsync` on Android (Vibrator-simulated, buzzy), never `Vibration`. **No haptic beats a buzzy one.** Wrap both platforms in one `haptic.success()` / `haptic.select()` … helper.
- On the brand screens (sign-in, setup) every press gets `haptic.tap()`. **`haptic.wave()`** (three soft pulses on the hand's wave beat) is reserved for the one signature moment: the end of setup ("Lena ist mitda.").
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

Android: swap outline → filled icon plus a `spring.expressiveFast` scale 0.9 → 1 on the same moments. No other icon motion.

## Delight moments

The **only** places that get expressive springs + success haptic + symbol effect. Each is rare and caused by the user:

1. **Deal redeemed** (staff confirmed headcount): the deal burst pops (`spring.expressive`), success haptic, checkmark draws on. The one "confetti" moment of the app (Lottie later, illustration only).
2. **Plan shared / vote result arrives:** result card pops in, success haptic.
3. **Überrasch mich shuffle** (owner decision 2026-11-26, the one long animation): on "Neu mischen" and on first load the stop cards gather into a deck (`spring.default`), the deck of card backs riffles and cuts while the next evening loads (at least `shuffle.min`), then the new cards are dealt to their places (`spring.expressive`, `shuffle.dealStagger` apart). Interruptible: pressing again mid-deal gathers them back. Changing the setup swaps the cards in place, no shuffle. Reduce Motion: no deck, the cards crossfade. Tokens: `shuffle` in the theme; code: `src/screens/surprise/deck.tsx`.
4. **Wochenend-Drop opened** (once per week): 5 picks stagger in the same way.
5. **Onboarding first run** (Erstiwoche kit).

Everything else uses the standard tokens. "Bounce everything" is an anti-pattern.

## 6. Reduced motion & accessibility

Reduce Motion means **fewer and gentler, not zero**:
- Keep: opacity/color changes that explain a state change, haptics.
- Drop: translation, scale, overshoot, stagger, parallax. Stack transitions become `animation: 'fade'`.
- Reanimated: `reduceMotion: ReduceMotion.System` (default) on springs/timings; `useReducedMotion()` for branching.
- Motion is never the only carrier of information.
- Never animate to a hardcoded height (text scales). Animate transforms or measure with `onLayout`.

## 7. Performance rules

- Animate only `transform` and `opacity` (exception: absolute, childless elements such as a progress fill).
- Everything runs on the UI thread (Reanimated 4 worklets). `.get()`/`.set()` on shared values, never read them during render.
- Never animate blur intensity, glass opacity or Android elevation. Crossfade a static layer instead.
- No `entering` animations on virtualized list rows. `StaggerIn` animates only the first `stagger.max` rows, which a `FlatList` keeps mounted.
- 120 Hz on ProMotion: ensure `ios.infoPlist.CADisableMinimumFrameDurationOnPhone: true` in `app.json`.
- **Feel is judged in a release build on the slowest supported Android device**, not in Expo Go or the simulator.
