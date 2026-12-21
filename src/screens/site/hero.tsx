// The start page's hero (docs/tech/SITE.md "The hero"; mock-up docs/design/mockups/hallo-hero-7.html): one centred
// column on the canvas. The headline with three faces beside its last word, the one sentence of what mitda does, the
// action, and three phones standing on the fold. It arrives once, in reading order; after that only the faces move:
// the first circle leaves and comes back as the last. Motion is CSS on data attributes like the rest of the site
// (motion.tsx), so native stands still.
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Asset } from 'expo-asset';

import { ThemedText } from '@/components/themed-text';
import { brandBody, colors, onPoster, siteHero as sh, siteMotion as sm, sitePhone, space } from '@/constants/theme';
import { t } from '@/i18n';

import { SiteImg } from './img';
import { Css, m } from './motion';
import { Band, Cta, P, SiteLink, SiteNav } from './shell';
import { Waitlist } from './waitlist';

const web = process.env.EXPO_OS === 'web';

/** Like `m`, for the hero's own names, with the state its stylesheet reads beside the name. */
const hm = (name: string, state?: Record<string, string | number | boolean>) => (web ? ({ dataSet: { m: `hero-${name}`, ...state } } as object) : null);
// A picture of people and of the app: a screen reader gets the headline, the sentence and the action.
const drawn = { 'aria-hidden': true, accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

// The three people beside "Leuten.": always these three, so no colour is ever there twice (owner, 2026-12-15).
const FACES = [require('@/assets/images/avatars/bush-green600.png'), require('@/assets/images/avatars/bush-orange600.png'), require('@/assets/images/avatars/bush-yellow500.png')];
// The app in three phones: the map, Entdecken, an event with its group deal. 1179 × 2556, an iPhone's screenshot,
// scaled from the simulator captures of the store run (docs/tech/DEVICE_TESTING.md "Store screenshots").
const SHOTS = [require('@/assets/images/site-hero-map.jpg'), require('@/assets/images/site-hero-feed.jpg'), require('@/assets/images/site-hero-event.jpg')];

const f = sh.faces;
const p = sh.phones;
// The action stands on the canvas, not on a poster: the waitlist reads the poster's variables, so here they are the canvas's.
// A face's slot is narrower than its circle, so the three overlap. The row has a fixed width (three slots and the last
// circle's overhang), so whatever the faces do inside it, the headline keeps its width and nothing under it moves.
// The one that leaves winds up and shrinks where it stands, and gives its slot away (a negative margin after it, so the
// others can spring past their place and back); the one that arrives stands fourth, outside the row, and rides in with them.
const CSS = `
[data-m=hero-act]{--site-fg:${String(colors.label)};--site-muted:${String(colors.secondaryLabel)};--site-card:${String(colors.surface)};--site-bg:${String(colors.background)};--site-fill:${String(colors.separator)}}
[data-m=hero-word]{display:inline-block}
[data-m=hero-last]{white-space:nowrap}
[data-m=hero-faces]{display:inline-flex;vertical-align:-.1em;margin-left:${f.gap}em;width:${(f.step * 2 + f.size).toFixed(2)}em}
[data-m=hero-face]{flex:none;display:block;width:${f.step}em;height:${f.size}em;transition:margin-right ${f.turn}ms ${sm.pop};transition:margin-right ${f.turn}ms ${sm.spring}}
[data-m=hero-face] img{display:block;box-sizing:border-box;max-width:none;width:${f.size}em;height:${f.size}em;padding:${f.pad}em;border-radius:50%;object-fit:contain;background:var(--brand-accent-container);box-shadow:0 0 0 ${f.ring}em ${String(colors.background)}}
[data-m=hero-face][data-out=true]{margin-right:-${f.step}em}
[data-m=hero-face][data-out=true] img{transform:scale(0);transition:transform ${f.leave}ms ${sm.back}}
[data-m=hero-phones]{background-image:radial-gradient(${p.glow},var(--brand-accent-container) 0%,transparent 72%);-webkit-mask-image:linear-gradient(black ${p.fade}%,transparent);mask-image:linear-gradient(black ${p.fade}%,transparent)}
@media (max-width:${p.side - 1}px){[data-hero=side]{display:none!important}}
@keyframes hero-face-pop{from{transform:scale(0)}}
@media (prefers-reduced-motion:no-preference){
[data-m=hero-word]{animation:mitda-rise ${sm.enter}ms ${sm.out} backwards}
${[0, 1, 2, 3, 4, 5].map((d) => `[data-m=hero-word][data-d="${d}"]{animation-delay:${d * sh.word}ms}`).join('')}
[data-m=hero-face] img{animation:hero-face-pop ${f.turn}ms ${sm.pop} backwards;animation-timing-function:${sm.spring}}
${[0, 1, 2].map((d) => `[data-m=hero-face][data-d="${d}"] img{animation-delay:${(5 + d) * sh.word}ms}`).join('')}
}
@media (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference){
[data-m=hero-phone]{transition:transform ${p.liftMs}ms ${sm.pop}}
[data-m=hero-phone]:hover{transform:translateY(-${p.lift}px)}
}
`;

// The app itself, in a phone: /get shows it before launch.
const SHOT = SHOTS[1];
/** The app in a phone, before launch (/get). */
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

/**
 * The three faces beside the headline's last word (web only: plain spans, sized in the headline's em). `turn` counts
 * how often the first has left; the one that left stays in the row at no width until the next one goes.
 */
function Faces() {
  const [turn, setTurn] = useState(0);
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = row.current;
    if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    // Nobody is looking (scrolled away, tab hidden): the faces wait.
    let seen = true;
    let id: ReturnType<typeof setInterval> | undefined;
    const sync = () => {
      clearInterval(id);
      id = seen && !document.hidden ? setInterval(() => setTurn((n) => n + 1), f.every) : undefined;
    };
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener('visibilitychange', sync);
    return () => {
      clearInterval(id);
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  const from = Math.max(0, turn - 1);
  return (
    <span ref={row} data-m="hero-faces" aria-hidden>
      {Array.from({ length: turn + 3 - from }, (_, i) => from + i).map((n) => (
        <span key={n} data-m="hero-face" data-d={n} data-out={n < turn}>
          <img src={Asset.fromModule(FACES[n % FACES.length]).uri} alt="" decoding="async" />
        </span>
      ))}
    </span>
  );
}

/** The start page's hero: the nav, the headline with its faces, what mitda does, the one action, and the app in three phones on the fold. */
export function Hero({ onGo }: { /** Into the feed; none before launch: the waitlist instead. */ onGo?: () => void }) {
  const lines = t('site.hero.title').split('\n').map((l) => l.split(' '));
  const last = lines.length - 1;
  let word = 0;
  return (
    <Band style={{ maxWidth: sh.column, paddingTop: space.lg, paddingBottom: 0, gap: space.xl, alignItems: 'center' }}>
      <Css css={CSS} />
      <View style={{ alignSelf: 'stretch' }}>
        <SiteNav />
      </View>
      <View style={{ alignItems: 'center', gap: space.lg, paddingTop: space.lg }}>
        <ThemedText variant="display" accessibilityRole="header" aria-level={1} aria-label={t('site.hero.title').replace('\n', ' ')} style={[sh.title, { textAlign: 'center' }]}>
          {lines.map((words, l) => (
            // design-ok: spans of the headline, so its words arrive one by one and the last one keeps the faces on its line
            <Text key={l}>
              {words.map((w, i) => {
                const span = (
                  <Text key={i} {...hm('word', { d: word++ })}>
                    {w}
                  </Text>
                );
                return l === last && i === words.length - 1 ? (
                  <Text key={i} {...hm('last')}>
                    {span}
                    {web ? <Faces /> : null}
                  </Text>
                ) : (
                  [span, ' ']
                );
              })}
              {l < last ? '\n' : null}
            </Text>
          ))}
        </ThemedText>
        <P lead center enter={2}>
          {t('site.hero.lead')}
        </P>
      </View>

      <View {...hm('act')} style={{ width: '100%', maxWidth: sh.form, gap: space.md }}>
        <View {...m('in', 3)} style={{ gap: space.md }}>
          {onGo ? (
            <>
              <Cta center enter={3} label={t('site.hero.cta')} onPress={onGo}>
                {/* In the app there is no app to get. */}
                {web ? <SiteLink href="/get" label={t('site.nav.app')} chevron /> : null}
              </Cta>
              <ThemedText variant="caption" tone="secondaryLabel" style={[brandBody, { textAlign: 'center' }]}>
                {t('site.hero.fine')}
              </ThemedText>
            </>
          ) : (
            <Waitlist center id="join-top" />
          )}
        </View>
      </View>

      {/* The app, cut by the fold: the side phones stand lower and show from `side` px of window on (CSS); native has the middle one. */}
      <View {...drawn} {...hm('phones')} style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: p.gap, height: p.show, paddingTop: space.lg, overflow: 'hidden' }}>
        {SHOTS.map((shot, i) =>
          web || i === 1 ? (
            <View key={i} {...(web ? ({ dataSet: { m: 'in', d: i === 1 ? 4 : 5, hero: i === 1 ? 'mid' : 'side' } } as object) : null)} style={{ width: p.width, marginTop: i === 1 ? 0 : p.drop }}>
              {/* The body is the text colour: ink in light, near white in dark, so it never melts into the canvas. */}
              <View {...hm('phone')} style={{ padding: sitePhone.bezel, borderRadius: sitePhone.radius, borderCurve: 'continuous', backgroundColor: colors.label, boxShadow: sitePhone.shadow }}>
                <SiteImg source={shot} alt="" size={[1179, 2556]} top={i === 1} style={{ width: '100%', aspectRatio: 1179 / 2556, borderRadius: sitePhone.radius - sitePhone.bezel }} />
              </View>
            </View>
          ) : null,
        )}
      </View>
    </Band>
  );
}
