// The start page's hero (docs/tech/SITE.md): the "Doch." motif as a run of objections. Each one is stamped with
// "Doch." and proven by a real event thrown onto the poster beside it; an objection without an event is never shown.
// The first objection and its "Doch." are the server's HTML (the page's h1); the run is client state after hydration.
// Motion is CSS on data attributes like the rest of the site (motion.tsx), so native stands still: there the hero
// is the first objection with its proof.
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { feedWindow } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Media } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { Icon } from '@/components/icon';
import { brandBody, brandBodyBold, categoryColors, control, icons, onPoster, radius, shadow, site, siteHero as sh, siteMotion as sm, sitePhone, siteType, space, stickerTilt, type CategoryFamily } from '@/constants/theme';
import { t } from '@/i18n';
import type { FeedItem } from '@/screens/feed/event-card';
import { formatDay, formatTime } from '@/utils/format';

import { ASKS, heroProofs, type Proof } from './hero-proofs';
import { Css, m } from './motion';
import { Band, SiteLink, SiteNav } from './shell';
import { Waitlist } from './waitlist';

const web = process.env.EXPO_OS === 'web';
// shortcut: one city, like the feed's formatters (src/utils/format.ts).
const TZ = 'Europe/Berlin';

/** Like `m`, for the hero's own names, with the state its stylesheet reads beside the name. */
const hm = (name: string, state?: Record<string, string | number | boolean>) => (web ? ({ dataSet: { m: `hero-${name}`, ...state } } as object) : null);

const tilt = (i: number) => stickerTilt[i % stickerTilt.length];
// The picture's shape changes with the layout, and the layout is CSS: so is the shape (a variable on the grid).
const aspect = (web ? 'var(--hero-aspect)' : sh.aspect) as number;
// "Doch." as wide as its column: the column's width over the room its letters take.
const fit = (100 / (t('site.hero.answer').length * sh.shout.em)).toFixed(2);
const landed = 'calc(var(--tilt) * var(--hero-lean))';
const thrown = `transform:translateY(-${sh.drop}px) rotate(calc(${landed} + ${sh.spin}deg))`;
const paused = ['[data-away=true]', ':focus-within', ':active'].map((s) => `[data-m=hero-grid]${s} [data-m=hero-fill]`).join(',');

// One change is one move: the old line, "Doch." and the old proof go at once; then the new line rises, "Doch." is
// stamped onto it, the proof lands. The lines never overlap: two lines of type on each other read as a glitch.
// Everything a visitor can interrupt is a transition; the stamp is the page's keyframe (`mitda-stamp`, motion.tsx)
// played again. The selector's fill is the clock: when it has run, the next objection is up. So whatever pauses the
// fill pauses the run (focus, a press, off screen, the pointer on the proof or the selector; a pointer merely
// resting on the poster must not stop it), and Reduce Motion, which stops the fill, stops the run.
// `!important` twice: over the inline type (a browser without container units keeps it, and with it the one
// column, where that type fits) and over the site's reduce-motion rule, which would turn the swap into a cut.
const CSS = `
@keyframes hero-fill{from{transform:scaleX(0)}}
@keyframes hero-fade{from{opacity:0}}
[data-m=hero-grid]{--hero-aspect:${sh.aspect};--hero-lean:${sh.lean}}
[data-m=hero-grid][data-shot=true] [data-m=hero-proof]{order:9}
[data-m=hero-asks]{display:grid}
[data-m=hero-ask]{grid-area:1/1;align-self:end;text-wrap:balance}
[data-m=hero-ask][data-on=false]{opacity:0}
[data-m=hero-up],[data-m=hero-stamp]{display:inline-block;transform-origin:20% 80%}
[data-m=hero-card]{transform:rotate(${landed})}
[data-m=hero-card][data-on=false]{opacity:0;visibility:hidden}
${ASKS.map((_, i) => `[data-m=hero-card][data-d="${i}"]{--tilt:${tilt(i)}}`).join('')}
[data-m=hero-picks]{animation:hero-fade ${sh.ask}ms ${sm.out} both}
[data-m=hero-fill]{transform-origin:0 50%;transition:opacity ${sh.leave}ms linear}
[data-m=hero-fill][data-on=false]{opacity:0}
@supports (width:1cqi){
[data-m=hero-head]{container-type:inline-size}[data-hero=shout]{font-size:min(${sh.shout.max}px,${fit}cqi)!important;line-height:${sh.shout.leading}!important}
@media (min-width:${sh.split}px){
div[data-m=hero-grid]{display:grid;grid-template:"eye card" auto "head card" auto "pick card" auto "body card" 1fr/minmax(0,1fr) min(${sh.proof}px,${sh.share * 100}%);column-gap:${sh.gap}px;--hero-aspect:${sh.aspectWide};--hero-lean:1}
div[data-m=hero-grid][data-bare=true]{display:flex}
[data-m=hero-eye]{grid-area:eye}[data-m=hero-head]{grid-area:head}[data-m=hero-pick]{grid-area:pick}[data-m=hero-body]{grid-area:body}[data-m=hero-proof]{grid-area:card;align-self:center}
}}
@media (prefers-reduced-motion:no-preference){
[data-m=hero-ask][data-on=false]{transform:translateY(${sh.shift}em);transition:opacity ${sh.leave}ms linear,transform 0s ${sh.leave}ms}
[data-m=hero-ask][data-on=true]{transition:opacity ${sh.ask}ms ${sm.out} ${sh.leave}ms,transform ${sh.ask}ms ${sm.out} ${sh.leave}ms}
[data-m=hero-lift][data-up=true]{opacity:0;transition:opacity ${sh.leave}ms linear}
[data-m=hero-stamp]{animation:mitda-stamp ${sm.enter * 1.3}ms ${sm.out} both}
[data-m=hero-card][data-on=false]{${thrown};transition:opacity ${sh.leave}ms linear,transform 0s ${sh.leave}ms,visibility 0s ${sh.leave}ms}
[data-m=hero-card][data-on=true]{transition:opacity ${sh.throw / 2}ms ${sm.out} ${sh.card}ms,transform ${sh.throw}ms ${sm.pop} ${sh.card}ms,visibility 0s ${sh.card}ms}
@starting-style{[data-m=hero-card][data-on=true]{opacity:0;${thrown}}}
[data-m=hero-fill][data-on=true][data-run=true]{animation:hero-fill ${sh.hold}ms linear both}
${paused}{animation-play-state:paused}
@media (hover:hover) and (pointer:fine){[data-m=hero-grid]:has([data-m=hero-proof]:hover,[data-m=hero-pick]:hover) [data-m=hero-fill]{animation-play-state:paused}}
}
@media (prefers-reduced-motion:reduce){
[data-m=hero-ask][data-on=false],[data-m=hero-card][data-on=false]{transition:opacity ${sh.fade}ms linear,visibility 0s ${sh.fade}ms!important}
[data-m=hero-ask][data-on=true],[data-m=hero-card][data-on=true]{transition:opacity ${sh.fade}ms linear ${sh.fade}ms!important}
}
`;

/** A proof's title and its when and where. The room is always two title lines, so every proof is the same size. */
function Lines({ title, meta }: { title: string; meta: string }) {
  return (
    <View style={{ padding: space.lg, gap: space.xs }}>
      <ThemedText variant="displaySmall" numberOfLines={2}>
        {title}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} style={brandBodyBold}>
        {meta}
      </ThemedText>
    </View>
  );
}

/** The event that proves an objection, thrown onto the poster: crooked, with why it is the proof stuck on its corner. */
function ProofCard({ proof: { ask, item, week }, i, on }: { proof: Proof<FeedItem>; i: number; on: boolean }) {
  const why = t(`site.hero.asks.${ask}.${week ? 'whyWeek' : 'why'}`);
  const meta = [`${formatDay(item.startsAt)} ${formatTime(item.startsAt)}`, item.place?.name].filter(Boolean).join(' · ');
  return (
    // On the web the stylesheet tilts it (the throw ends in the tilt); native has no stylesheet.
    <View {...hm('card', { d: i, on })} style={[StyleSheet.absoluteFill, web ? null : { transform: [{ rotate: tilt(i) }] }]}>
      <View {...m('lift')} style={{ flex: 1 }}>
        <Link href={{ pathname: '/e/[id]', params: { id: item._id } }} asChild>
          <Touchable
            accessibilityRole="link"
            accessibilityLabel={`${why}: ${item.title}, ${meta}`}
            style={{ flex: 1, borderRadius: radius.xxl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
            <Media image={item.noImage ? null : item.image} credit={item.credit} kind="event" seed={item._id} categories={item.categories} aspect={aspect} />
            <Lines title={item.title} meta={meta} />
          </Touchable>
        </Link>
        {/* Picked is ink: the poster's own text colour as the sticker, the poster's ground as its text. */}
        <View
          aria-hidden
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -space.md,
            left: space.md,
            paddingVertical: space.sm,
            paddingHorizontal: space.md,
            borderRadius: radius.full,
            backgroundColor: onPoster.label,
            boxShadow: shadow.sticker,
            transform: [{ rotate: tilt(i + 1) }],
          }}>
          <ThemedText variant="label" style={[brandBodyBold, { color: onPoster.bg }]}>
            {why}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

// Before launch the proof is the app itself: a screenshot in a phone, with what it does stuck around it.
const SHOT = require('@/assets/images/site-hero-shot.png');
const TAGS: { key: 'deal' | 'home' | 'free'; icon: keyof typeof icons; family: CategoryFamily; at: object }[] = [
  { key: 'deal', icon: 'deal', family: 'yellow', at: { top: '14%', left: -space.xxl } },
  { key: 'home', icon: 'transit', family: 'green', at: { top: '48%', right: -space.xxl } },
  { key: 'free', icon: 'check', family: 'blue', at: { bottom: '10%', left: -space.xl } },
];

/** The app in a phone, before launch: the picture is a stand-in until the real screenshot is in `site-hero-shot.png`. */
export function Shot() {
  return (
    <View {...hm('proof')} style={{ width: '100%', alignItems: 'center', paddingVertical: space.xl }}>
      <View {...m('in', 2)} style={{ width: sitePhone.screen + sitePhone.bezel * 2 }}>
        {/* As the page scrolls the phone sinks and the stickers in front of it rise, each at its own depth (`sink`). */}
        <View
          {...m('sink', 4)}
          style={{
            padding: sitePhone.bezel,
            borderRadius: sitePhone.radius,
            borderCurve: 'continuous',
            backgroundColor: categoryColors.on,
            boxShadow: sitePhone.shadow,
          }}>
          <Image
            source={SHOT}
            accessibilityLabel={t('site.hero.shot')}
            contentFit="cover"
            style={{ width: '100%', aspectRatio: 1179 / 2556, borderRadius: sitePhone.radius - sitePhone.bezel }}
          />
        </View>
        {/* What the app does, as stickers: they pop on after the phone and bob. Decorative, the copy says it. */}
        {TAGS.map((tag, i) => (
          <View key={tag.key} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" {...m('sink', -2 - i)} style={[{ position: 'absolute' }, tag.at]}>
            <View {...m('float', i)}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.sm,
                  paddingVertical: space.sm,
                  paddingHorizontal: space.md,
                  borderRadius: radius.full,
                  backgroundColor: categoryColors[tag.family].soft,
                  borderWidth: 2,
                  borderColor: categoryColors.on,
                  boxShadow: shadow.sticker,
                  transform: [{ rotate: tilt(i) }],
                }}>
                <Icon name={tag.icon} size="inline" color={categoryColors.on} />
                <ThemedText variant="subhead" style={[brandBodyBold, { color: categoryColors.on }]}>
                  {t(`site.hero.tags.${tag.key}`)}
                </ThemedText>
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The start page's hero: the poster band with the nav, the objections with "Doch.", a real event as proof, the one action. */
export function Hero({ week, now, onGo }: { /** The week from `now`, in time order; undefined while loading. */ week: readonly FeedItem[] | undefined; now: number; /** Into the feed; none before launch: the waitlist instead. */ onGo?: () => void }) {
  const proofs = useMemo(() => (week ? heroProofs(week, feedWindow('tonight', now, TZ)[1]) : []), [week, now]);
  // Native stands still: the first objection and its proof.
  const shown = web ? proofs : proofs.slice(0, 1);
  const [picked, setPicked] = useState(0);
  // The week is live: a proof can go while it is up.
  const active = Math.min(picked, Math.max(shown.length - 1, 0));
  // Until the visitor picks an objection themselves.
  const [auto, setAuto] = useState(true);
  // "Doch.": the entrance the server's HTML plays, then per change faded (`hero-up`) and stamped again (`hero-stamp`).
  const [stamp, setStamp] = useState('stamp');
  const [away, setAway] = useState(false);
  const grid = useRef<ComponentRef<typeof View>>(null);
  const landing = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = (i: number) => {
    setPicked(i);
    setStamp('hero-up');
    clearTimeout(landing.current);
    landing.current = setTimeout(() => setStamp('hero-stamp'), sh.land);
  };
  useEffect(() => () => clearTimeout(landing.current), []);

  // The fill of the picked segment has run: the next objection.
  useEffect(() => {
    const el = grid.current as unknown as HTMLElement | null;
    if (!web || !el) return;
    const next = (e: AnimationEvent) => {
      if (e.animationName === 'hero-fill') show((active + 1) % shown.length);
    };
    el.addEventListener('animationend', next);
    return () => el.removeEventListener('animationend', next);
  }, [active, shown.length]);

  // Nobody is looking: the hero is scrolled away or the tab is hidden.
  useEffect(() => {
    const el = grid.current as unknown as HTMLElement | null;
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

  const ask = shown[active]?.ask ?? ASKS[0];
  // Loaded and nothing to prove: no proof and no room for one.
  // Before launch there is no feed to prove anything with: the app's screenshot stands in.
  const shot = !onGo;
  const bare = !shot && !!week && !shown.length;
  return (
    <Band tone="poster" style={{ paddingTop: space.lg, gap: space.xl }}>
      <Css css={CSS} />
      <SiteNav />
      <View ref={grid} {...hm('grid', { away, bare, shot })}>
        {shot ? (
          <View {...hm('eye')} style={{ flexDirection: 'row', marginBottom: space.md }}>
            <View {...m('in')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xs, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: onPoster.card }}>
              <Icon name="place" size="inline" color={onPoster.label} />
              <ThemedText variant="subhead" style={[brandBodyBold, { color: onPoster.label }]}>
                {t('site.hero.eyebrow')}
              </ThemedText>
            </View>
          </View>
        ) : null}
        {/* For a screen reader the headline stays the first objection and its answer: the others are the selector's labels. */}
        <View role="heading" aria-level={1} {...hm('head')}>
          <View {...m('in')}>
            {/* All of them in one cell, so the longest keeps the room and no change moves the page. */}
            <View {...hm('asks')}>
              {(web ? ASKS : [ask]).map((a, i) => (
                <ThemedText key={a} variant="display" tone="secondaryLabel" aria-hidden={i > 0} {...hm('ask', { on: a === ask })} style={siteType.pitch}>
                  {t(`site.hero.asks.${a}.q`)}
                </ThemedText>
              ))}
            </View>
          </View>
          {/* The fade is the wrapper's: a browser starts no transition on a property a keyframe has just held. */}
          <View {...hm('lift', { up: stamp === 'hero-up' })} style={{ alignSelf: 'flex-start' }}>
            <ThemedText variant="poster" {...(web ? { dataSet: { m: stamp, hero: 'shout' } } : null)} style={siteType.shout}>
              {t('site.hero.answer')}
            </ThemedText>
          </View>
        </View>

        {/* Its room is always there, so it arrives without moving anything (none when there is nothing to prove). */}
        <View {...hm('pick')} style={{ height: bare || shot ? 0 : control.md, marginLeft: -space.xxs }}>
          {shown.length > 1 ? (
            <View {...hm('picks')} style={{ flex: 1, flexDirection: 'row' }}>
              {shown.map((p, i) => (
                <Touchable
                  key={p.ask}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('site.hero.pick', { n: i + 1, count: shown.length })}: ${t(`site.hero.asks.${p.ask}.q`)}`}
                  {...({ 'aria-pressed': i === active } as object)}
                  onPress={() => {
                    setAuto(false);
                    if (i !== active) show(i);
                  }}
                  style={{ width: control.lg, justifyContent: 'center', paddingHorizontal: space.xxs }}>
                  <View style={{ height: sh.bar, borderRadius: radius.full, overflow: 'hidden' }}>
                    <View style={[StyleSheet.absoluteFill, { backgroundColor: onPoster.secondaryLabel, opacity: sh.track }]} />
                    <View {...hm('fill', { on: i === active, run: auto })} style={[StyleSheet.absoluteFill, { backgroundColor: onPoster.label }]} />
                  </View>
                </Touchable>
              ))}
            </View>
          ) : null}
        </View>

        {shot ? <Shot /> : bare ? null : (
          <View {...hm('proof')} style={{ width: '100%', maxWidth: sh.proof, marginTop: space.sm }}>
            {/* An empty proof keeps the room, while the week loads and for the tallest of them. */}
            <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ opacity: 0 }}>
              <View style={{ aspectRatio: aspect }} />
              <Lines title={'–\n–'} meta="–" />
            </View>
            {shown.map((p, i) => (
              <ProofCard key={p.ask} proof={p} i={i} on={i === active} />
            ))}
          </View>
        )}

        <View {...hm('body')} style={{ gap: space.lg, paddingTop: space.xl }}>
          <ThemedText {...m('in', 3)} style={[brandBody, siteType.lead, { maxWidth: site.measure }]}>
            {t('site.hero.body')}
          </ThemedText>
          <View {...m('in', 4)} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.xl, rowGap: space.xs }}>
            {onGo ? (
              <>
                <Button accessibilityRole="link" label={t('site.hero.cta')} onPress={onGo} style={{ flexGrow: 1, maxWidth: site.wide, minHeight: control.lg }} />
                <SiteLink href="/get" label={t('site.nav.app')} chevron />
              </>
            ) : (
              <Waitlist id="join-top" />
            )}
          </View>
          {shot ? null : (
            <ThemedText {...m('in', 5)} variant="caption" tone="secondaryLabel" style={brandBody}>
              {t('site.hero.fine')}
            </ThemedText>
          )}
        </View>
      </View>
    </Band>
  );
}
