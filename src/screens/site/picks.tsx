// "Worauf hast du Lust?" on the start page (docs/tech/SITE.md): the category stickers are the filter of a shelf of the
// week's events, and a toy: on the web you can grab one, throw it, and it springs back to its place.
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
// design-ok: Pressable on the web for hover, Touchable on native (`Press`)
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { categoryIcons } from '@/components/media';
import { useFadeThrough } from '@/components/motion';
import { Rail } from '@/components/rail';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColor, categoryColors, colors, control, duration, radius, shadow, siteMotion as sm, sitePicks as sp, space, spring, stickerFloat as sf, stickerTilt } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { t } from '@/i18n';
import { PickCard, type FeedItem } from '@/screens/feed/event-card';
import { haptic } from '@/utils/haptics';

import { Css, m } from './motion';
import { PICKS, shelfOf, shown, stickersOf, type Pick } from './picks-filter';
import { Band, Pitch, SiteLink } from './shell';

const web = process.env.EXPO_OS === 'web';
// A finger must first move sideways, so a swipe up or down on a sticker stays the page's scroll; a mouse grabs it any way.
const finger = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
// From this window width on the shelf sits beside the stickers (their flex-basis decides it; this only says when).
const beside = sp.cluster + sp.shelf + space.xxl + space.lg * 2;
const bobs = ['all', ...PICKS].map((_, d) => d);

// `picks-head` marks the band from inside: every view is its own layer on the web, so the band has to rise above the
// ones after it, or a sticker carried down the page slips under the next band.
// `picks-hold`: a swipe up or down that starts on a sticker must stay the page's scroll. The detector's own `touchAction`
// is lost whenever the gesture's config is set again (every render), so the stylesheet insists.
// The bob runs under every state and only its size changes (`--picks-amp`, a registered number, so it can ease): a
// keyframe that is switched off jumps, this one settles. Browsers without @property get the jump.
const CSS = `
@property --picks-amp{syntax:"<number>";inherits:false;initial-value:1}
@keyframes picks-bob{from{transform:translateY(calc(var(--picks-amp) * -${sf.rise}px)) rotate(calc(var(--picks-amp) * -${sf.sway / 2}deg))}to{transform:translateY(calc(var(--picks-amp) * ${sf.rise}px)) rotate(calc(var(--picks-amp) * ${sf.sway / 2}deg))}}
[data-m=picks-bob]{animation:picks-bob ${sf.period}ms ease-in-out infinite alternate;transition:--picks-amp ${duration.enter}ms ${sm.out}}
[data-m=picks-bob][data-on=true]{--picks-amp:0}
${bobs.map((d) => `[data-m=picks-bob][data-d="${d}"]{animation-duration:${sf.period + d * sf.stagger}ms;animation-delay:-${d * (sf.period / 2 + sf.stagger)}ms}`).join('')}
[data-m=picks-bob]:focus-within,[data-m=picks-bob]:active,[data-live=false] [data-m=picks-bob]{animation-play-state:paused}
div:has(>div>[data-m=picks-head]){z-index:1}
[data-m=picks-hold]{touch-action:pan-y!important}
[data-m=picks-pose]{transition:transform ${duration.enter}ms ${sm.pop}}
[data-m=picks-on]{transition:opacity ${duration.small}ms ${sm.out}}
[data-m=picks-end]{display:none}
@media (min-width:${beside}px){
[data-m=picks-shelf]{-webkit-mask-image:linear-gradient(to right,transparent,black ${space.lg}px,black calc(100% - ${sp.fade}px),transparent);mask-image:linear-gradient(to right,transparent,black ${space.lg}px,black calc(100% - ${sp.fade}px),transparent)}
[data-m=picks-end]{display:flex}
}
@media (hover:hover) and (pointer:fine){
[data-m=picks-bob]:hover{animation-play-state:paused}
[data-m=picks-card]{transition:transform ${duration.enter}ms ${sm.out}}
[data-m=picks-card]::after{content:"";position:absolute;inset:0;border-radius:${radius.xl}px;box-shadow:${shadow.floating};opacity:0;transition:opacity ${duration.enter}ms ${sm.out};pointer-events:none}
[data-m=picks-card]:hover{transform:translateY(-${sm.lift}px) rotate(-${sp.tilt}deg);z-index:1}
[data-m=picks-card][data-d="1"]:hover{transform:translateY(-${sm.lift}px) rotate(${sp.tilt}deg)}
[data-m=picks-card]:hover::after{opacity:1}
}
@media (prefers-reduced-motion:reduce){[data-m=picks-card]:hover{transform:none}[data-m=picks-card]::after{transition:none}}
`;

// The web's press feedback is the hold's (`Throw`): `Touchable` dims there, and a sticker you carry over the cards must stay solid.
const Press = web ? Pressable : Touchable;
const pill: ViewStyle = { minHeight: control.md, paddingHorizontal: space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, borderRadius: radius.full };
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;
const labelOf = (pick: Pick) => (pick === 'all' ? t('site.picks.all') : t(`category.${pick}`));
// "Alles" wears the calendar, the mark of an event of no category.
const markOf = (pick: Pick) => (pick === 'all' ? 'calendar' : categoryIcons[pick]);

/**
 * Web: makes a sticker a thing you can hold. It follows the pointer 1:1, lifts above its neighbours, and on release
 * flies on with the throw before the spring brings it home; a new grab catches it in flight. `moved` tells the press
 * below that this was a drag, not a tap; `shadow` goes under the pill, inside its pose, so it has the pill's own outline.
 * Reduce Motion: it follows, and returns without the throw or the bounce.
 */
function Throw({ index, children }: { index: number; children: (moved: SharedValue<boolean>, shadow: ReactNode) => ReactNode }) {
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const lift = useSharedValue(0);
  const moved = useSharedValue(false);
  // Above `pan`: a worklet declared after the gesture is still undefined when its callbacks are built.
  function home(vx: number, vy: number) {
    'worklet';
    const back = reduce ? { ...spring.fast, reduceMotion: ReduceMotion.Never } : spring.expressive;
    x.set(withSpring(0, { ...back, velocity: reduce ? 0 : vx }));
    y.set(withSpring(0, { ...back, velocity: reduce ? 0 : vy }));
    lift.set(withSpring(0, spring.default));
  }
  const pan = usePanGesture({
    // Spelled out: the worklets plugin takes no spread in a gesture's config.
    minDistance: finger ? undefined : sp.grab,
    activeOffsetX: finger ? [-space.md, space.md] : undefined,
    failOffsetY: finger ? [-space.md, space.md] : undefined,
    onBegin: () => {
      'worklet';
      // Caught where it is, also in the middle of its flight home.
      cancelAnimation(x);
      cancelAnimation(y);
      fromX.set(x.get());
      fromY.set(y.get());
      moved.set(false);
      lift.set(withSpring(-1, spring.fast));
    },
    onActivate: () => {
      'worklet';
      moved.set(true);
      lift.set(withSpring(1, spring.fast));
    },
    onUpdate: (e) => {
      'worklet';
      x.set(fromX.get() + e.translationX);
      y.set(fromY.get() + e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      home(e.velocityX, e.velocityY);
    },
    onFinalize: () => {
      'worklet';
      // A touch that never became a drag (a tap, a scroll) may have stopped it in flight.
      if (!moved.get()) home(0, 0);
    },
  });
  const above = useAnimatedStyle(() => ({ zIndex: lift.get() > 0 || Math.abs(x.get()) + Math.abs(y.get()) > 1 ? 1 : 0 }));
  // `lift` runs from -1 (pressed: a little smaller) over 0 (at rest) to 1 (held: the shadow).
  const follow = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: 1 + Math.min(0, lift.get()) * (1 - sp.press) }] }));
  const shade = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, lift.get())) }));
  return (
    // Rises in with the scroll, each a little after the one before (the stylesheet has eight places).
    <Animated.View {...m('reveal', Math.min(index, 7))} style={above}>
      <GestureDetector gesture={pan} touchAction="pan-y" userSelect="none">
        <Animated.View {...m('picks-hold')} style={follow}>
          {children(moved, <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.full, boxShadow: shadow.floating }, shade]} />)}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

/**
 * One sticker, the setup's (BRAND.md "Full-screen brand moments"): crooked and bobbing on its own beat until picked;
 * then it stands straight, ~6 % bigger, filled with its category colour with an ink edge and a check. Each move has its
 * own layer so they do not fight: hold and press (`Throw`), bob (keyframe), pose (tilt and size, a transition), fill (opacity).
 */
function Sticker({ pick, index, on, onPick }: { pick: Pick; index: number; on: boolean; onPick: () => void }) {
  const dark = useColorScheme() === 'dark';
  const { soft, strong } = categoryColor(pick === 'all' ? [] : [pick]);
  const tilt = stickerTilt[index % stickerTilt.length];
  const body = (moved?: SharedValue<boolean>, shadow?: ReactNode) => (
    <View {...(web ? { dataSet: { m: 'picks-bob', d: index, on } } : null)}>
      <View {...m('picks-pose')} style={{ transform: [{ rotate: on ? '0deg' : tilt }, { scale: on ? sf.on : sf.off }] }}>
        {shadow}
        <Press
          accessibilityRole="button"
          accessibilityState={web ? undefined : { selected: on }}
          aria-pressed={web ? on : undefined}
          onPress={(e) => {
            // The release of a drag is not a pick. A key press is one whatever the pointer did last.
            if (moved?.get() && !('key' in e.nativeEvent)) return;
            haptic.select();
            onPick();
          }}
          style={[pill, { backgroundColor: colors.fill, userSelect: 'none' }]}>
          {/* Unpicked: only the mark carries the colour. `strong` drowns on a dark fill, so dark takes `soft`. */}
          <Icon name={markOf(pick)} size="inline" color={dark ? soft : strong} />
          <ThemedText variant="headline">{labelOf(pick)}</ThemedText>
          {/* Picked: the same pill once more on top, so only its opacity changes. */}
          <View {...hidden} {...m('picks-on')} pointerEvents="none" style={[StyleSheet.absoluteFill, pill, { paddingHorizontal: 0, backgroundColor: soft, borderWidth: sp.edge, borderColor: categoryColors.on, opacity: on ? 1 : 0 }]}>
            <Icon name="check" size="inline" color={categoryColors.on} />
            <ThemedText variant="headline" style={{ color: categoryColors.on }}>
              {labelOf(pick)}
            </ThemedText>
          </View>
        </Press>
      </View>
    </View>
  );
  return web ? <Throw index={index}>{body}</Throw> : body();
}

const cluster: ViewStyle = { flexGrow: 1, flexShrink: 1, flexBasis: sp.cluster, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', columnGap: space.xs, rowGap: space.sm };

/** The stickers of the week, "Alles" first. Above the shelf in the stack, so a thrown one flies over the cards. */
function Stickers({ picks, pick, onPick }: { picks: readonly Pick[]; pick: Pick; onPick: (pick: Pick) => void }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  // Off screen nothing bobs (the stylesheet reads `data-live`).
  useEffect(() => {
    const el = ref.current as unknown as HTMLElement | null;
    if (!web || !el) return;
    const io = new IntersectionObserver(([e]) => {
      el.dataset.live = String(e.isIntersecting);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <View ref={ref} role="group" aria-label={t('site.picks.title')} style={[cluster, { zIndex: 1 }]}>
      {picks.map((p, i) => (
        <Sticker key={p} pick={p} index={i} on={p === pick} onPick={() => onPick(p)} />
      ))}
    </View>
  );
}

/** While the week loads: the room of every sticker there can be, so the shelf does not move when they arrive. */
function StickerRoom() {
  return (
    <View {...hidden} pointerEvents="none" style={[cluster, { opacity: 0 }]}>
      {(['all', ...PICKS] as const).map((p) => (
        <View key={p} style={pill}>
          <Icon name={markOf(p)} size="inline" />
          <ThemedText variant="headline">{labelOf(p)}</ThemedText>
        </View>
      ))}
    </View>
  );
}

/** "Worauf hast du Lust?": the category stickers filter a rail of the week's events. Nothing when the loaded week is empty. */
export function Picks({ week, age }: { week: readonly FeedItem[] | undefined; age: number | undefined }) {
  const [picked, setPicked] = useState<Pick>('all');
  const stickers = useMemo(() => (week ? stickersOf(week) : []), [week]);
  // A sticker whose last event has passed takes its filter with it.
  const pick = picked !== 'all' && stickers.includes(picked) ? picked : 'all';
  const page = useMemo(() => (week ? { pick, items: shelfOf(week, pick) } : undefined), [week, pick]);
  // The old cards fade where they are, the next ones arrive one after another on the room the shelf keeps.
  const { shown: shelf, pageStyle } = useFadeThrough(page, pick);
  if (week && !shown(week).length) return null;

  return (
    <Band>
      <Css css={CSS} />
      <View {...m('picks-head')} style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
        <Pitch style={{ flexShrink: 1 }}>{t('site.picks.title')}</Pitch>
        <SiteLink href="/" label={t('site.tonight.all')} chevron />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xxl, rowGap: space.xl }}>
        {!week ? <StickerRoom /> : stickers.length ? <Stickers picks={['all', ...stickers]} pick={pick} onPick={setPicked} /> : null}
        {/* As wide as the `Rail` bleeds, so the soft edges sit on its ends; the room above and below is the cards' to lift into. */}
        <View
          {...m('picks-shelf')}
          style={{ flexGrow: 2, flexShrink: 1, flexBasis: sp.shelf, marginHorizontal: -space.lg, paddingHorizontal: space.lg, marginVertical: -space.lg, minHeight: sp.card + space.lg * 2 }}>
          <View {...m('reveal', 1)}>
            <Animated.View style={pageStyle}>
              {shelf ? (
                <Rail key={shelf.pick}>
                  {shelf.items.map((item, i) => (
                    <StaggerIn key={item._id} index={i}>
                      <View style={{ flexGrow: 1, paddingVertical: space.lg }}>
                        <View {...m('picks-card', i % 2)} style={{ flexGrow: 1, minHeight: sp.card }}>
                          <PickCard item={item} age={age} />
                        </View>
                      </View>
                    </StaggerIn>
                  ))}
                  {/* On a desktop the last card comes to rest clear of the soft edge. */}
                  {web ? <View {...m('picks-end')} style={{ width: sp.fade - space.lg - space.md }} /> : null}
                </Rail>
              ) : null}
            </Animated.View>
          </View>
        </View>
      </View>
    </Band>
  );
}
