// A "how it works" told by one phone that stays put while its steps scroll by (docs/tech/SITE.md). The layout and the
// motion are CSS, so the server's HTML is already the finished page: a phone window gets the phone pinned on top with
// the steps stacking under it like cards, a wide one gets the steps on the left and the phone pinned on the right.
// The script only says which step is in front.
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { OnSoft, ThemedText } from '@/components/themed-text';
import { brandBody, brandSurface, categoryColors, colors, radius, siteMotion as sm, sitePhone as p, space, type CategoryFamily } from '@/constants/theme';

import { Css } from './motion';
import { Steps } from './shell';

export type StoryStep = { title: string; body: string; family: CategoryFamily; /** What the phone shows during this step. */ screen: ReactNode };

const web = process.env.EXPO_OS === 'web';
const at = (name: string) => `[data-m=phone-${name}]`;
/** A node of the story for the stylesheet below, with the state it wears (`data-…`). */
const d = (name: string, state?: Record<string, string | number>) => ({ dataSet: { m: `phone-${name}`, ...state } }) as object;
const hidden = { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

const frame = p.height + p.bezel * 2;
const beats = [1, 2, 3, 4, 5, 6, 7, 8];
// The phone takes the window's height minus the card under it (phone) or a margin (wide), and never changes size after.
// On a phone window everything sticks: the phone on top, every step's card right under it, so a later card slides over
// the one before. The phone's bottom margin (pulled back by the steps) makes it let go in the same moment as the cards.
// A step is in front while its mark lies on the middle line of the window: on a phone window the mark reaches up from
// the card, so a rising card takes over before it has landed; on a wide one it is the step and half the room around it.
const CSS = `
${at('story')}{--phone-h:clamp(${p.min}px,calc(100svh - ${p.top * 2 + p.gap + p.card}px),${frame}px)}
${at('rail')}{position:sticky;top:${p.top}px;z-index:1;margin-bottom:${p.card + p.gap}px}
${at('frame')}{height:var(--phone-h)}
${at('steps')}{margin-top:-${p.card}px}
${at('steps')}::after{content:"";flex:none;height:${p.last}svh}
${at('step')}{position:sticky;top:calc(var(--phone-h) + ${p.top + p.gap}px);min-height:${p.card}px}
${at('step')}+${at('step')}{margin-top:${p.dwell}svh}
${at('mark')}{position:absolute;left:0;width:1px;top:-${p.lead}svh;bottom:0;pointer-events:none}
${at('text')}{padding:${space.lg}px}
${at('head')}{flex-direction:row;gap:${space.md}px}
${at('screen')}{opacity:0;transform:translateY(${p.travel}px);filter:blur(${p.blur}px);transition:opacity ${p.leave}ms ${sm.out},transform ${p.leave}ms ${sm.out},filter ${p.leave}ms ${sm.out}}
${at('screen')}[data-s=prev]{transform:translateY(-${p.travel}px)}
${at('screen')}[data-s=on]{opacity:1;transform:none;filter:none;transition-duration:${p.swap}ms}
${at('thumb')}{transition:transform ${p.swap}ms ${sm.out}}
${at('in')},${at('pop')}{transition:opacity ${p.swap}ms ${sm.out},transform ${p.swap}ms ${sm.out}}
${at('pop')}{transition-timing-function:${sm.out},${sm.pop}}
${at('out')}{opacity:0;transition:opacity ${p.leave}ms ${sm.out}}
${beats.map((n) => `${at('in')}[data-d="${n}"],${at('pop')}[data-d="${n}"],${at('out')}[data-d="${n}"]{transition-delay:${n * p.beat}ms}`).join('')}
[data-js] [data-seen="0"] ${at('in')}{opacity:0;transform:translateY(${p.travel}px);transition:none}
[data-js] [data-seen="0"] ${at('pop')}{opacity:0;transform:scale(.9);transition:none}
[data-js] [data-seen="0"] ${at('out')}{opacity:1;transition:none}
@media (min-width:${p.wide}px){
${at('story')}{flex-direction:row-reverse;gap:${space.xxxl}px;--phone-h:clamp(${p.min}px,calc(100svh - ${p.top * 4}px),${frame}px)}
${at('rail')}{position:relative;top:auto;margin-bottom:0;flex:0 0 ${p.rail}px}
${at('frame')}{position:sticky;top:calc((100svh - var(--phone-h))/2)}
${at('steps')}{flex:1 1 0%;min-width:0;margin-top:0}
${at('steps')}::after{display:none}
${at('step')}{position:relative;top:auto;min-height:0}
${at('mark')}{top:-${p.dwell / 2}svh;bottom:-${p.dwell / 2}svh}
${at('text')}{padding:${space.xxl}px}
${at('head')}{flex-direction:column;gap:${space.sm}px}
${at('on')}{opacity:0;transition:opacity ${p.leave}ms ${sm.out}}
${at('step')}[data-on="1"] ${at('on')}{opacity:1;transition-duration:${p.swap}ms}
}
@media (prefers-reduced-motion:reduce){
${at('screen')}${at('screen')}{transform:none!important;filter:none!important;transition:opacity ${p.leave}ms ease!important}
${at('on')}${at('on')}{transition:opacity ${p.leave}ms ease!important}
}
`;

/** A step's number, title and line. Drawn twice per step: plain, and in ink on the step's colour. */
function StepText({ n, step, heading }: { n: number; step: StoryStep; heading?: boolean }) {
  return (
    <View {...d('text')} style={{ gap: space.sm }}>
      <View {...d('head')}>
        <ThemedText variant="poster" style={{ minWidth: space.xxl + space.sm, fontVariant: ['tabular-nums'] }}>
          {n}
        </ThemedText>
        <ThemedText variant="displaySmall" accessibilityRole={heading ? 'header' : undefined} aria-level={heading ? 3 : undefined} style={[p.stepTitle, { flexShrink: 1 }]}>
          {step.title}
        </ThemedText>
      </View>
      <ThemedText tone="secondaryLabel" style={[brandBody, p.stepBody]}>
        {step.body}
      </ThemedText>
    </View>
  );
}

function Story({ steps }: { steps: readonly StoryStep[] }) {
  const root = useRef<ComponentRef<typeof View>>(null);
  // `seen`: the steps whose screen has been in front while the phone was on screen (`live`): its own arrival has played.
  const [{ active, seen }, setState] = useState({ active: 0, live: false, seen: [] as number[] });

  useEffect(() => {
    const el = root.current as unknown as HTMLElement;
    // From here on a screen may hold back its arrival until it is in front. Without the script everything is just there.
    el.dataset.js = '1';
    const update = (patch: { active?: number; live?: boolean }) =>
      setState((s) => {
        const next = { ...s, ...patch };
        if (next.live && !next.seen.includes(next.active)) return { ...next, seen: [...next.seen, next.active] };
        return next.active === s.active && next.live === s.live ? s : next;
      });
    // On a phone window every card that has landed stays on the line, so the one in front is the last of them.
    const on = new Set<number>();
    const marks = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const i = Number((e.target as HTMLElement).dataset.i);
          if (e.isIntersecting) on.add(i);
          else on.delete(i);
        }
        if (on.size) update({ active: Math.max(...on) });
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    el.querySelectorAll(at('mark')).forEach((mark) => marks.observe(mark));
    const phone = new IntersectionObserver(([e]) => e.isIntersecting && update({ live: true }), { threshold: 0.6 });
    phone.observe(el.querySelector(at('frame'))!);
    return () => {
      marks.disconnect();
      phone.disconnect();
    };
  }, [steps.length]);

  return (
    <View ref={root} {...d('story')}>
      <Css css={CSS} />
      <View {...d('rail')} style={{ alignItems: 'center' }}>
        {/* A drawing of the app: the steps beside it say the same in words. */}
        <View
          {...d('frame')}
          {...hidden}
          style={{
            width: p.screen + p.bezel * 2,
            padding: p.bezel,
            borderRadius: p.radius,
            borderCurve: 'continuous',
            backgroundColor: brandSurface.ink,
            // The hairline keeps the ink body a shape on the dark band, where the shadow shows nothing.
            boxShadow: `${p.shadow}, 0 0 0 ${StyleSheet.hairlineWidth}px ${colors.separator as string}`,
            pointerEvents: 'none',
          }}>
          <View style={{ flex: 1, borderRadius: p.radius - p.bezel, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.background }}>
            {/* All screens stay mounted in the same place; only the one in front shows. A screen further on waits below, one already passed above. */}
            {steps.map((s, i) => (
              <View key={s.title} {...d('screen', { s: i < active ? 'prev' : i > active ? 'next' : 'on', seen: seen.includes(i) ? 1 : 0 })} style={StyleSheet.absoluteFill}>
                {s.screen}
              </View>
            ))}
          </View>
          <View style={{ position: 'absolute', left: '100%', top: 0, bottom: 0, paddingLeft: space.sm, justifyContent: 'center' }}>
            <View style={{ gap: p.mark }}>
              {steps.map((s) => (
                <View key={s.title} style={{ width: p.mark, height: p.mark, borderRadius: radius.full, backgroundColor: colors.tertiaryLabel }} />
              ))}
              <View
                {...d('thumb')}
                style={{ position: 'absolute', top: 0, width: p.mark, height: p.mark, borderRadius: radius.full, backgroundColor: colors.label, transform: [{ translateY: active * p.mark * 2 }] }}
              />
            </View>
          </View>
        </View>
      </View>
      <View {...d('steps')}>
        {steps.map((s, i) => (
          <View key={s.title} {...d('step', { on: i === active ? 1 : 0 })} style={{ borderRadius: radius.xxl, borderCurve: 'continuous' }}>
            <View {...d('mark', { i })} />
            <StepText n={i + 1} step={s} heading />
            <View {...d('on')} {...hidden} style={[StyleSheet.absoluteFill, { borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: categoryColors[s.family].soft }]}>
              <OnSoft.Provider value>
                <StepText n={i + 1} step={s} />
              </OnSoft.Provider>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * The steps of a "how it works", told by one phone that stays put while they scroll by: its screen changes with the
 * step in front. A `screen` fills the phone's screen (`sitePhone.screen` wide, up to `sitePhone.height` high; the frame
 * clips what a short window has no room for, from the bottom). Inside a screen, `m('phone-in', beat)` /
 * `m('phone-pop', beat)` mark a piece that arrives the first time the screen is in front and `m('phone-out', beat)` one
 * that leaves then. Reduce Motion: the phone still stays, screens swap with a fade. Native: the plain step tiles.
 */
export function PhoneStory({ steps }: { steps: readonly StoryStep[] }) {
  return web ? <Story steps={steps} /> : <Steps steps={steps} />;
}
