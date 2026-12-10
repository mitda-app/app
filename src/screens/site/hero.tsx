// The start page's hero (docs/tech/SITE.md "The hero"): a dialogue of two bubbles. A friend types a reason to stay
// home ("hier ist eh nix los"), letter by letter, and mitda answers "Doch.", the page's headline. Under them an ink
// base holds the pitch and the one action. The first objection and its answer are the server's HTML; after hydration
// the next objections are typed (script: hero-chat.ts), then it rests. Motion is CSS on data attributes like the rest
// of the site (motion.tsx), so native stands still on the first objection.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { View } from 'react-native';

import { AvatarStack } from '@/components/avatar-stack';
import { BrandMark } from '@/components/brand-mark';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, onPoster, radius, site, siteHero as sh, siteMotion as sm, sitePhone, sitePoster, siteType, space } from '@/constants/theme';
import { t } from '@/i18n';

import { RUN, START, step } from './hero-chat';
import { SiteImg } from './img';
import { Css, m, posterVars } from './motion';
import { Band, Cta, SiteLink, SiteNav } from './shell';
import { Waitlist } from './waitlist';

const web = process.env.EXPO_OS === 'web';

/** Like `m`, for the hero's own names, with the state its stylesheet reads beside the name. */
const hm = (name: string, state?: Record<string, string | number | boolean>) => (web ? ({ dataSet: { m: `hero-${name}`, ...state } } as object) : null);
// A drawing of a chat: a screen reader gets the headline and the base under it.
const drawn = { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', pointerEvents: 'none' } as const;

// "Doch." and its bubble as wide as their column: the column's width over the room the letters and the bubble's sides take.
const fit = 100 / (t('site.hero.answer').length * sh.shout.em + sh.shout.pad * 2);
// A length that follows the answer's type: `em` of it, in the column's units like the type itself.
const em = (n: number) => `min(${(sh.shout.max * n).toFixed(1)}px,${(fit * n).toFixed(2)}cqi)`;
const round = em(sh.shout.round);

// The base wears the other poster: ink under the day and dusk posters, flamingo under the night one. It sets the
// poster's variables for itself, so everything on it (text, the waitlist's field) takes the right colours unasked.
// It runs from edge to edge of the window, its content stays in the band's column (`!important`: over the inline
// margins, which are native's).
// The objection stays on one line where a phone is wide enough for the longest (`MAX_LETTERS`), so typing moves nothing.
// "Doch." goes pale while the next objection is typed and lands again when it is complete. Reduce Motion: the site's
// rule stops the moves, and the script never runs.
const CSS = `
@keyframes hero-land{from{transform:scale(${sh.landFrom})}}
@keyframes hero-blink{50%{opacity:0}}
[data-m=hero-answer]{transform-origin:100% 100%}
[data-m=hero-answer][data-wait=true]{opacity:${sh.wait}}
div[data-m=hero-base]{margin-inline:calc(50% - 50vw)!important;padding-inline:calc(50vw - 50%)!important;${posterVars(sitePoster.night)}}
:root[data-phase=night] div[data-m=hero-base]{${posterVars(sitePoster.day)}}
@media (min-width:${site.stack + 1}px){[data-m=hero-said]{white-space:nowrap}}
@supports (width:1cqi){
[data-m=hero-talk]{container-type:inline-size}
[data-hero=shout]{font-size:${em(1)}!important;line-height:${sh.shout.leading}!important}
[data-m=hero-answer]{padding:${em(sh.shout.pad / 2)} ${em(sh.shout.pad)} ${em(sh.shout.pad * 0.7)}!important;border-radius:${round} ${round} ${em(sh.shout.tail)} ${round}!important}
}
@media (prefers-reduced-motion:no-preference){
[data-m=hero-ask]{transition:opacity ${sh.leave}ms linear,transform ${sh.leave}ms ${sm.out}}
[data-m=hero-ask][data-out=true]{opacity:0;transform:translateY(${sh.shift}px)}
[data-m=hero-answer]{transition:opacity ${sh.fade}ms linear}
[data-m=hero-answer][data-wait=false]{animation:hero-land ${sh.land}ms ${sm.pop}}
[data-m=hero-caret]{animation:hero-blink ${sh.caret.ms}ms steps(1) infinite}
}
`;

// On the base, native: the poster's ground as the text colour (the web sets the variables instead, see CSS).
const onBase = web ? null : { color: onPoster.bg };

// The app itself, in a phone: /get shows it before launch.
const SHOT = require('@/assets/images/site-hero-shot.png');
/**
 * The app in a phone, before launch. `site-hero-shot.png` is an interim shot of the web feed (`site-shot.mjs --w 393
 * --h 852 --scale 3`) until the owner drops in a real iPhone screenshot.
 */
export function Shot() {
  return (
    <View style={{ width: '100%', alignItems: 'center', paddingVertical: space.xl }}>
      <View {...m('in', 2)} style={{ width: sitePhone.screen + sitePhone.bezel * 2 }}>
        {/* As the page scrolls the phone sinks (`sink`). Its body is the poster's text colour: ink by day, flamingo at night, so it never melts into the ground. */}
        <View
          {...m('sink', 4)}
          style={{
            padding: sitePhone.bezel,
            borderRadius: sitePhone.radius,
            borderCurve: 'continuous',
            backgroundColor: onPoster.label,
            boxShadow: sitePhone.shadow,
          }}>
          <SiteImg source={SHOT} alt={t('site.hero.shot')} size={[1179, 2556]} top style={{ width: '100%', aspectRatio: 1179 / 2556, borderRadius: sitePhone.radius - sitePhone.bezel }} />
        </View>
      </View>
    </View>
  );
}

/** The start page's hero: the poster band with the nav, a friend's objection, "Doch." as mitda's answer, and the base with the one action. */
export function Hero({ onGo }: { /** Into the feed; none before launch: the waitlist instead. */ onGo?: () => void }) {
  // Where the dialogue is. Native never moves on: there it is the first objection, answered.
  const [at, setAt] = useState(START);
  const [away, setAway] = useState(false);
  const talk = useRef<ComponentRef<typeof View>>(null);
  const [who, say] = RUN[at.run];
  const text = t(`site.hero.says.${say}`);
  const name = t(`site.hero.names.${who}`);

  // Nobody is looking: the hero is scrolled away or the tab is hidden.
  useEffect(() => {
    const el = talk.current as unknown as HTMLElement | null;
    if (!web || !el) return;
    let seen = true;
    const sync = () => setAway(!seen || document.hidden);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  // The next letter or the next objection, when its time has come. Coming back, the wait starts again: nothing is missed.
  useEffect(() => {
    if (!web || away || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const next = step(at, text, Math.random());
    if (!next) return;
    const id = setTimeout(() => setAt(next[1]), next[0]);
    return () => clearTimeout(id);
  }, [at, away, text]);

  // Before launch there is no feed to send anyone to: the waitlist.
  const soon = !onGo;
  return (
    <Band tone="poster" style={{ paddingTop: space.lg, paddingBottom: 0, gap: space.xl }}>
      <Css css={CSS} />
      <SiteNav />
      <View ref={talk} {...hm('talk')} style={{ gap: space.sm, paddingTop: space.md }}>
        <View {...drawn} {...hm('ask', { out: at.phase === 'out' })} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
          <View {...m('in')}>
            <AvatarStack names={[name]} size="lg" on={{ fill: onPoster.card, ring: onPoster.bg }} />
          </View>
          <View {...m('in')} style={{ flexShrink: 1, alignItems: 'flex-start', gap: space.xxs }}>
            <ThemedText variant="captionStrong" tone="secondaryLabel" style={[brandBodyBold, { marginLeft: space.lg }]}>
              {name}
            </ThemedText>
            {/* As wide as what has been typed. An empty one keeps its line (the zero-width space). */}
            <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: space.lg, borderRadius: radius.xxl, borderBottomLeftRadius: sh.tail, borderCurve: 'continuous', backgroundColor: onPoster.card }}>
              <ThemedText {...hm('said')} style={[brandBody, sh.ask]}>
                {text.slice(0, at.typed) || '​'}
              </ThemedText>
              {at.phase === 'type' ? <View {...hm('caret')} style={{ width: sh.caret.width, height: sh.ask.fontSize, marginLeft: space.xxs, backgroundColor: onPoster.label }} /> : null}
            </View>
          </View>
        </View>

        {/* The headline, for a screen reader with the objection it answers. */}
        <View {...m('in', 1)} role="heading" aria-level={1} aria-label={`${t('site.hero.ask')} ${t('site.hero.answer')}`} style={{ alignItems: 'flex-end' }}>
          <View {...drawn} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, marginRight: space.md, marginBottom: space.xs }}>
            <View {...m('day')}>
              <BrandMark kind="symbol" size={space.lg} scheme={web ? 'light' : undefined} />
            </View>
            {web ? (
              <View {...m('night')}>
                <BrandMark kind="symbol" size={space.lg} scheme="dark" />
              </View>
            ) : null}
            <ThemedText variant="captionStrong" tone="secondaryLabel" style={brandBodyBold}>
              mitda
            </ThemedText>
          </View>
          {/* The poster's own text colour as the bubble, its ground as the text. */}
          <View
            {...hm('answer', { wait: at.phase !== 'hold' })}
            style={{ paddingHorizontal: space.lg, paddingBottom: space.xs, borderRadius: site.cardRadius, borderBottomRightRadius: radius.md, borderCurve: 'continuous', backgroundColor: onPoster.label }}>
            <ThemedText variant="poster" {...(web ? { dataSet: { hero: 'shout' } } : null)} style={[siteType.shout, { color: onPoster.bg }]}>
              {t('site.hero.answer')}
            </ThemedText>
          </View>
        </View>
      </View>

      <View
        {...hm('base')}
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: sh.gap,
          rowGap: space.lg,
          marginHorizontal: -space.lg,
          paddingHorizontal: space.lg,
          paddingVertical: space.xl,
          borderTopLeftRadius: site.cardRadius,
          borderTopRightRadius: site.cardRadius,
          borderCurve: 'continuous',
          // The web: the poster's ground, which on the base is the other poster's (CSS above).
          backgroundColor: web ? onPoster.bg : onPoster.label,
        }}>
        <View {...m('in', 2)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.wide, gap: space.xs }}>
          <ThemedText accessibilityRole="header" aria-level={2} style={[brandBodyBold, sh.pitch, onBase]}>
            {t('site.hero.pitch')}
          </ThemedText>
          <ThemedText tone={web ? 'secondaryLabel' : undefined} style={[brandBody, siteType.lead, onBase]}>
            {t(soon ? 'site.hero.soon' : 'site.hero.body')}
          </ThemedText>
        </View>
        <View {...m('in', 3)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.wide, maxWidth: sh.form, gap: space.md }}>
          {onGo ? (
            <>
              <Cta enter={3} label={t('site.hero.cta')} onPress={onGo}>
                {/* In the app there is no app to get. */}
                {web ? <SiteLink href="/get" label={t('site.nav.app')} chevron /> : null}
              </Cta>
              <ThemedText variant="caption" tone={web ? 'secondaryLabel' : undefined} style={[brandBody, onBase]}>
                {t('site.hero.fine')}
              </ThemedText>
            </>
          ) : (
            <Waitlist id="join-top" />
          )}
        </View>
      </View>
    </Band>
  );
}
