// The public site's building blocks (docs/tech/SITE.md): bands, the nav, a page's hero, the footer, step tiles, the closing
// poster. A brand surface outside the app (BRAND.md rule 5), so it goes big, but with the same tokens and components.
// Every row here wraps by itself (flex-basis), never by window width: the server renders the same page as the browser.
import { Link, usePathname, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
// design-ok: Pressable for a decorative hover wave, not a control
import { Pressable, ScrollView, StyleSheet, View, type ColorValue, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { LegalNote } from '@/components/legal';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { Swap } from '@/components/motion';
import { SocialLinks } from '@/components/social-links';
import { WavingHand } from '@/components/waving-hand';
import { HelloWordmark } from '@/components/waving-wordmark';
import {
  brandBody,
  brandBodyBold,
  brandSurface,
  categoryColors,
  colors,
  control,
  iconSize,
  liveStyle,
  markSize,
  onPoster,
  onSoft,
  radius,
  site,
  sitePoster,
  siteMotion,
  siteShell,
  siteType,
  space,
  WideBreakpoint,
  type CategoryFamily,
} from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { languageName, switchLanguage } from '@/screens/account/language';
import { launched } from '@/utils/app-links';
import { START_PATH } from '@/utils/start';

import { Curtain } from './curtain';
import { calm, Css, m, SiteMotion } from './motion';
import { NavMenus } from './nav';

const web = process.env.EXPO_OS === 'web';

// The address the legal pages and Konto name too (docs/tech/AUTH.md).
export const CONTACT = 'hallo@mitda.de';

export const onInk = {
  fg: brandSurface.onInk,
  muted: brandSurface.onInkMuted,
} as const;

/** `paper`: a page that brings its own fixed light ground (the partner pages): ink text and mark in light and dark. */
type Tone = 'canvas' | 'soft' | 'poster' | 'ink' | 'paper';
// `poster` follows the clock in Chemnitz, not light and dark (theme `sitePoster`): flamingo by day, ink at night. Its
// text takes the phase's colours by itself (`OnSoft` value 'poster'); anything else on it uses `onPoster`.
// Getters: Android's colours follow the scheme only when read on use (theme `liveStyle`).
const fills: Record<Tone, ViewStyle> = {
  canvas: {},
  soft: liveStyle({
    get backgroundColor() {
      return colors.groupedBackground;
    },
  }),
  poster: liveStyle({
    get backgroundColor() {
      return onPoster.bg;
    },
    backgroundImage: onPoster.glow,
  }) as ViewStyle,
  ink: { backgroundColor: brandSurface.ink },
  paper: {},
};
const rooms = { tight: siteShell.band.tight, normal: site.band, loose: siteShell.band.loose } as const;

// The band a block sits in, so the shell's own blocks (links, answers, the nav) take its colours without being told.
const BandTone = createContext<Tone>('canvas');
/** Text, quiet text and hairlines on the band you are in. */
function useOn(): { fg: ColorValue; muted: ColorValue; line: ColorValue } {
  const tone = useContext(BandTone);
  // On a tile of a fixed soft colour inside a band, text is ink in light and dark.
  const onOwn = useContext(OnSoft) === true || tone === 'paper';
  if (onOwn) return { fg: onSoft.label, muted: onSoft.secondaryLabel, line: onSoft.fill };
  if (tone === 'poster') return { fg: onPoster.label, muted: onPoster.secondaryLabel, line: onPoster.fill };
  if (tone === 'ink') return { fg: onInk.fg, muted: onInk.muted, line: sitePoster.night.fill };
  return { fg: colors.label, muted: colors.secondaryLabel, line: colors.separator };
}

// A second hook beside `m()`: how a block of text wraps (motion.tsx). Headlines balance their lines, paragraphs avoid a lone last word.
const mt = (name: string, d: number, wrap: 'balance' | 'pretty') => (web ? ({ dataSet: { m: name, d, t: wrap } } as object) : null);

/**
 * A full-width stripe of the page with one centred column. On a poster its text follows the phase; on ink the shell's
 * blocks turn flamingo by themselves, plain `ThemedText` needs `onInk`. `size`: less or more room above and below than
 * the default, so a page is not one beat repeated. `grow`: it takes the room a short page leaves (native, `SitePage`).
 */
export function Band({ tone = 'canvas', ground, size = 'normal', nav, grow, ink, children, style }: { tone?: Tone; /** With `paper`: the page's own fixed light ground. */ ground?: ColorValue; /** The page's first band: the header over its column, from edge to edge. */ nav?: boolean; /** On the ink tone: plain `ThemedText` takes ink's colours too. */ ink?: boolean; size?: keyof typeof rooms; grow?: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    // `tone` on the node: the focus ring takes the band's text colour (motion.tsx).
    <View style={[fills[tone], ground ? { backgroundColor: ground } : null, grow ? { flexGrow: 1 } : null]} {...(web ? { dataSet: { tone } } : null)}>
      <BandTone.Provider value={tone}>
        {nav ? <SiteNav /> : null}
        <OnSoft.Provider value={tone === 'poster' ? 'poster' : tone === 'paper' ? true : ink ? 'ink' : false}>
          <View
            style={[
              {
                width: '100%',
                maxWidth: WideBreakpoint,
                alignSelf: 'center',
                paddingHorizontal: space.lg,
                paddingVertical: rooms[size],
                gap: space.xl,
              },
              style,
            ]}>
            {children}
          </View>
        </OnSoft.Provider>
      </BandTone.Provider>
    </View>
  );
}

/**
 * A page: the bands, then the footer. The native bar (back button) is the root layout's; the web has `SiteNav`.
 * `overlay`: what floats over the page, outside its scroller (the start page's sticky action). `top`: the first band's
 * tone, which runs on up under the native bar and into the pull-down. The content fills at least the screen, so a short
 * page's last band can `grow` and the footer sits at the bottom. `curtain`: on the brand's pages (curtain.tsx).
 */
export function SitePage({ children, overlay, top = 'poster', curtain, foot }: { children: ReactNode; overlay?: ReactNode; top?: Tone; /** The foot goes on in the last section's colour. */ foot?: Foot; /** The brand's pages open behind the curtain (`Curtain`): the splash, or the swap from another of them. */ curtain?: boolean }) {
  return (
    <ThemedView style={{ flex: 1 }} {...m('site')}>
      <SiteMotion />
      {/* The sticky action floats over the end of the page: leave it room, so the footer is never under it. */}
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={[web ? null : { flexGrow: 1 }, overlay && !foot ? { paddingBottom: control.lg + space.xl } : null]}>
        {web ? null : <View style={[fills[top], { position: 'absolute', left: 0, right: 0, bottom: '100%', height: '100%' }]} />}
        {children}
        <SiteFooter foot={foot} style={overlay && foot ? { paddingBottom: control.lg + space.xxxl } : undefined} />
      </ScrollView>
      {overlay}
      {curtain ? <Curtain /> : null}
    </ThemedView>
  );
}

const row = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: space.xl,
  rowGap: space.xs,
} as const;

/** The wordmark as the way home (the start page); it waves hello on the first page of a visit and under the pointer. Both colour versions on a poster: a picture cannot take the phase's colour. */
function Home() {
  const tone = useContext(BandTone);
  return (
    <Link href={START_PATH as Href} asChild>
      <Touchable accessibilityRole="link" accessibilityLabel="mitda" hitSlop={control.slop} style={{ minHeight: control.md, justifyContent: 'center' }}>
        {tone === 'poster' ? (
          <>
            <View {...m('day')}>
              {/* Native: the poster follows light and dark, so does the mark. */}
              <HelloWordmark scheme={web ? 'light' : undefined} />
            </View>
            {web ? (
              <View {...m('night')}>
                <HelloWordmark scheme="dark" />
              </View>
            ) : null}
          </>
        ) : (
          <HelloWordmark scheme={tone === 'ink' ? 'dark' : tone === 'paper' ? 'light' : undefined} />
        )}
      </Touchable>
    </Link>
  );
}

/** The colour a page's foot stands on: `ink`, or `paper` with the page's own `ground`. */
type Foot = { tone: 'ink' | 'paper'; ground?: ColorValue };

/** The foot's hairlines in its band's colour: over it and above the fine print. */
const Rule = () => <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: useOn().line }} />;

/** Inside the footer's band, so the logos take its colour. Their touch targets reach past the column, the logos stand on its edge. */
const FooterSocial = () => (
  <View style={{ marginHorizontal: (iconSize.button - control.md) / 2 }}>
    <SocialLinks color={useOn().fg} />
  </View>
);

/** The way to the other language, named in that language: one press, and the same page comes back in it. */
function FooterLanguage() {
  const { fg, line } = useOn();
  const tone = useContext(BandTone);
  const other = i18n.locale === 'en' ? 'de' : 'en';
  return (
    <Touchable
      {...({ lang: other } as object)}
      accessibilityRole="button"
      onPress={() => switchLanguage(other)}
      hitSlop={control.slop}
      style={{ minHeight: control.sm, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md, paddingHorizontal: space.lg, borderRadius: radius.full, backgroundColor: tone === 'canvas' ? colors.fill : line }}>
      <Icon name="language" size="body" color={fg} />
      <ThemedText variant="label" style={[brandBodyBold, { color: fg }]}>
        {languageName(other)}
      </ThemedText>
    </Touchable>
  );
}

/**
 * The foot's wordmark and its little secret: it is not a link (the page's top leads home). Pressed, it waves and the
 * line under it answers, a bit further each time, until you are "Offiziell mitda.".
 */
function FooterMark() {
  const tone = useContext(BandTone);
  const [hellos, setHellos] = useState(0);
  const line = hellos ? t(`site.foot.hello.${hellos}`) : t('settings.madeIn');
  return (
    // `site`: the waving is its hover, also on a shared link's page (no grey layer behind it, global.css).
    <View {...m('site')} style={{ gap: space.xs }}>
      <Touchable accessibilityRole="button" accessibilityLabel={t('site.foot.wave')} onPress={() => setHellos((n) => Math.min(n + 1, 4))} style={{ minHeight: control.md, alignSelf: 'flex-start', justifyContent: 'center' }}>
        <HelloWordmark size={markSize.poster} scheme={tone === 'ink' ? 'dark' : tone === 'paper' ? 'light' : undefined} />
      </Touchable>
      <View aria-live="polite">
        <Swap id={line}>
          <ThemedText variant="subhead" tone="secondaryLabel" style={brandBody}>
            {line}
          </ThemedText>
        </Swap>
      </View>
      <FooterLanguage />
    </View>
  );
}

/**
 * The one foot of every public page: the site's own pages (`SitePage`) and the pages from a link (`LinkFoot`, which passes
 * its side room as `style`). The wordmark, two short columns, the legal line. Calm: the closing was the last word. In the
 * app only the fine print: the bar's back button is the way home.
 */
export function SiteFooter({ style, foot }: { style?: StyleProp<ViewStyle>; foot?: Foot }) {
  const band = (
    <Band tone={foot?.tone} ink={foot?.tone === 'ink'} style={[{ paddingVertical: space.xxxl }, style]}>
      <View role="contentinfo" style={{ gap: space.xl }}>
        {web ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.xxl }}>
              <FooterMark />
              <View role="navigation" style={{ flexDirection: 'row', columnGap: space.xxxl }}>
                <View>
                  <SiteLink href="/for-places" label={t('site.nav.venues')} />
                  <SiteLink href="/for-organizers" label={t('partners.nav.org')} />
                  <SiteLink href="/for-brands" label={t('partners.nav.brand')} />
                </View>
                <View>
                  <SiteLink href="/in/chemnitz" label={t('hub.foot')} />
                  <SiteLink href="/about" label={t('site.nav.about')} />
                  <SiteLink href="/help" label={t('site.help.nav')} />
                  <SiteLink href="/press" label={t('site.press.nav')} />
                  <SiteLink href="/changelog" label={t('site.changelog.nav')} />
                  <SiteLink href={`mailto:${CONTACT}`} label={t('site.foot.contact')} />
                  {launched ? <SiteLink href="/get" label={t('site.nav.app')} /> : null}
                </View>
              </View>
            </View>
            <Rule />
          </>
        ) : null}
        <View style={[row, { justifyContent: 'space-between' }]}>
          <LegalNote style={{ textAlign: 'left' }} />
          {web ? <FooterSocial /> : null}
        </View>
      </View>
    </Band>
  );
  return (
    <View style={foot ? [fills[foot.tone], foot.ground ? { backgroundColor: foot.ground } : null] : null}>
      {/* Edge to edge: the foot often stands on the last section's own colour, the line says where it starts. */}
      <BandTone.Provider value={foot?.tone ?? 'canvas'}>
        <Rule />
      </BandTone.Provider>
      {band}
    </View>
  );
}

/**
 * A text link that is a real anchor on the web (crawlers follow it). It takes its band's colour (`color` overrides it).
 * `chevron` when it leads on: the chevron steps aside under the pointer. Without one it is a page of the site: underlined
 * under the pointer and while you are on that page.
 */
export function SiteLink({ href, label, color, chevron }: { href: string; label: string; color?: ColorValue; chevron?: boolean }) {
  const on = useOn();
  const path = usePathname();
  const current = !chevron && path === href;
  const fg = color ?? on.fg;
  return (
    <Link href={href as Href} asChild>
      <Touchable
        {...m('link')}
        {...(current && web ? ({ 'aria-current': 'page' } as object) : null)}
        accessibilityRole="link"
        hitSlop={control.slop}
        style={{
          minHeight: control.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xs,
        }}>
        <View>
          <ThemedText variant="label" style={[brandBodyBold, { color: fg }]}>
            {label}
          </ThemedText>
          {chevron ? null : (
            <View
              {...m('bar', current ? 1 : 0)}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: -space.xs,
                height: siteShell.link.bar,
                borderRadius: radius.full,
                backgroundColor: fg,
                opacity: current ? 1 : 0,
              }}
            />
          )}
        </View>
        {chevron ? (
          <View {...m('chev')}>
            <Icon name="chevron" size="inline" color={fg} />
          </View>
        ) : null}
      </Touchable>
    </Link>
  );
}

/** The menu in the colour of the band the header stands on. */
const Menus = () => <NavMenus fg={useOn().fg} />;

/** The top of every site page on the web: the wordmark (home) and the menu (nav.web.tsx), in the colours of the band it sits in (`tone`: outside a band). Always the whole window wide, so logo and menu stand in one place on every page: `Band nav`, never inside a column. The app has its bar. */
export function SiteNav({ tone }: { tone?: Tone }) {
  const band = useContext(BandTone);
  if (!web) return null;
  return (
    <BandTone.Provider value={tone ?? band}>
      <View
        role="navigation"
        {...m('nav')}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: space.md,
        }}>
        <Home />
        <Menus />
      </View>
    </BandTone.Provider>
  );
}

/** The eyebrow over a hero's headline, quiet in its band's colours. */
function Eyebrow({ children, hero }: { children: string; hero: boolean }) {
  const on = useOn();
  return (
    <ThemedText {...(hero ? m('in') : null)} variant="label" style={[brandBodyBold, { color: on.muted }]}>
      {children}
    </ThemedText>
  );
}

/**
 * The top of a site page: the nav, then the eyebrow, the headline and the action (`children`) beside the page's picture
 * (`art`). `hero` false: the same frame further down a page (the start page's venue band), without the nav, and the
 * eyebrow arrives with the band. `artFirst`: on a phone the picture stands above the text.
 */
export function SiteHero({
  tone,
  size,
  eyebrow,
  art,
  artFirst,
  hero = true,
  children,
}: {
  tone: Tone;
  size?: keyof typeof rooms;
  eyebrow: string;
  art: ReactNode;
  artFirst?: boolean;
  hero?: boolean;
  children: ReactNode;
}) {
  return (
    <Band tone={tone} size={size} nav={hero} style={hero ? { paddingTop: space.lg, gap: space.xxl } : undefined}>
      <View style={{ flexDirection: 'row', flexWrap: artFirst ? 'wrap-reverse' : 'wrap', alignItems: 'center', gap: space.xxl }}>
        <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: site.wide, gap: space.lg }}>
          <Eyebrow hero={hero}>{eyebrow}</Eyebrow>
          {children}
        </View>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>{art}</View>
      </View>
    </Band>
  );
}

/**
 * A band's headline in the display font, in short balanced lines. `level` 1 once per page. `enter`: it is part of a
 * page's hero and arrives on load, this far down the hero's order, instead of with the scroll (also on `P` and `Cta`).
 */
export function Pitch({ children, level = 2, color, style, enter }: { children: ReactNode; level?: 1 | 2; color?: ColorValue; style?: StyleProp<TextStyle>; enter?: number }) {
  const on = useOn();
  return (
    <ThemedText
      {...(enter === undefined ? mt('reveal', 0, 'balance') : mt('in', enter, 'balance'))}
      variant="display"
      accessibilityRole="header"
      aria-level={level}
      style={[siteType.pitch, { color: color ?? on.fg, maxWidth: siteShell.pitch }, style]}>
      {children}
    </ThemedText>
  );
}

/** Running text: DM Sans on the web, never wider than a readable line. `lead`: the one paragraph under a headline. */
export function P({ children, lead, color, center, enter }: { children: ReactNode; lead?: boolean; color?: ColorValue; center?: boolean; enter?: number }) {
  const on = useOn();
  return (
    <ThemedText
      {...(enter === undefined ? mt('reveal', 1, 'pretty') : mt('in', enter, 'pretty'))}
      style={[brandBody, lead ? siteType.lead : null, { maxWidth: site.measure, color: color ?? (lead ? on.fg : on.muted) }, center ? { textAlign: 'center', alignSelf: 'center' } : null]}>
      {children}
    </ThemedText>
  );
}

/** "So geht’s": numbered tiles in the category colours (colour through content, not decoration). Ink text in light and dark. */
export function Steps({ steps }: { steps: readonly { title: string; body: string; family: CategoryFamily }[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
      {steps.map((s, i) => (
        // Rises in with its neighbours a beat apart; the tile inside lifts under the pointer.
        <View key={s.title} {...m('reveal', i + 1)} style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column }}>
          <View
            {...m('lift')}
            style={{
              flex: 1,
              padding: space.xl,
              gap: space.sm,
              borderRadius: radius.xxl,
              borderCurve: 'continuous',
              backgroundColor: categoryColors[s.family].soft,
            }}>
            <OnSoft.Provider value>
              <ThemedText variant="poster">{i + 1}</ThemedText>
              <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={3}>
                {s.title}
              </ThemedText>
              <ThemedText tone="secondaryLabel" style={brandBody}>
                {s.body}
              </ThemedText>
            </OnSoft.Provider>
          </View>
        </View>
      ))}
    </View>
  );
}

export const FAQ_CSS = `
div[data-m=faq-body]{display:grid;grid-template-rows:0fr;transition:grid-template-rows ${siteShell.faq.ms}ms ${siteMotion.out}}
div[data-m=faq-body][data-open=true]{grid-template-rows:1fr}
div[data-m=faq-body]>div{min-height:0;overflow:hidden;visibility:hidden;transition:visibility 0s ${siteShell.faq.ms}ms}
div[data-m=faq-body][data-open=true]>div{visibility:visible;transition:none}
[data-m=faq-icon]{transition:transform ${siteShell.faq.ms}ms ${siteMotion.out}}
[data-m=faq-icon][data-open=true]{transform:rotate(45deg)}
@media (prefers-reduced-motion:reduce){div[data-m=faq-body],div[data-m=faq-body]>div,[data-m=faq-icon]{transition:none!important}}
`;

/**
 * One row that opens in place: `q` is the row, `note` a quiet word beside it, a + turns into ×, and what it holds slides
 * open under it. On the web the height is CSS (grid rows 0fr → 1fr), so nothing below jumps; what is closed is hidden
 * from screen readers and the keyboard. Native: it simply appears. `id`: once on the page. The list around the rows
 * brings their stylesheet, once (`FAQ_CSS`).
 */
export function Unfold({ id, q, note, children }: { id: string; q: string; note?: string; children: ReactNode }) {
  const on = useOn();
  const [shown, setShown] = useState(false);
  return (
    <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: on.line }}>
      <Touchable
        accessibilityRole="button"
        accessibilityState={{ expanded: shown }}
        {...(web ? ({ 'aria-expanded': shown, 'aria-controls': id } as object) : null)}
        onPress={() => setShown(!shown)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg, minHeight: control.lg }}>
        <ThemedText variant="headline" style={[brandBodyBold, siteShell.faq.q, { flex: 1, color: on.fg }]}>
          {q}
        </ThemedText>
        {note ? (
          <ThemedText variant="subhead" style={[brandBody, { color: on.muted }]}>
            {note}
          </ThemedText>
        ) : null}
        <View {...(web ? { dataSet: { m: 'faq-icon', open: shown } } : null)} style={{ width: control.md, height: control.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', borderWidth: siteShell.faq.edge, borderColor: on.fg }}>
          <Icon name="add" size="inline" color={on.fg} />
        </View>
      </Touchable>
      {web || shown ? (
        <View nativeID={id} {...(web ? { dataSet: { m: 'faq-body', open: shown } } : null)}>
          <View>
            <View style={{ gap: space.sm, paddingBottom: space.xl, paddingRight: control.md + space.lg }}>{children}</View>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Questions that open in place (`Unfold`), one or several at a time: the answer is its short word, the why, a link on. */
export function Faq({ rows }: { rows: readonly { q: string; a: string; d: string; link?: { href: string; label: string } }[] }) {
  const on = useOn();
  return (
    <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: on.line, maxWidth: siteShell.pitch }}>
      <Css css={FAQ_CSS} />
      {rows.map((r, i) => (
        <View key={r.q} {...m('reveal', i % 3)}>
          <Unfold id={`faq-${i}`} q={r.q}>
            <ThemedText variant="display" style={[siteShell.type.answer, { color: on.fg }]}>
              {r.a}
            </ThemedText>
            <ThemedText style={[brandBody, { color: on.muted, maxWidth: site.measure }]}>{r.d}</ThemedText>
            {r.link ? <SiteLink href={r.link.href} label={r.link.label} chevron /> : null}
          </Unfold>
        </View>
      ))}
    </View>
  );
}

/** The page's main action with what sits next to it: full width on a phone (the app's whole column), its own width beside the rest on a desktop. */
export function Cta({ label, onPress, children, center, enter }: { label: string; onPress: () => void; children?: ReactNode; center?: boolean; enter?: number }) {
  return (
    <View {...(enter === undefined ? m('reveal', 2) : m('in', enter))} style={[row, { rowGap: space.sm }, center ? { alignSelf: 'stretch', justifyContent: 'center' } : null]}>
      <Button accessibilityRole="link" label={label} onPress={onPress} style={{ flexGrow: 1, maxWidth: web ? site.wide : undefined, minHeight: control.lg }} />
      {children}
    </View>
  );
}

/**
 * The brand's hand, saying hello back: it waves as it scrolls into view, under the pointer and when it is tapped, and
 * on a desktop it leans a little toward the pointer. Decoration (the headline beside it says it), so it may follow the
 * pointer; the lean is a CSS transition the script only retargets. Reduce Motion: it stands still.
 */
function Hand() {
  const [waves, setWaves] = useState(web ? 0 : 1);
  const lean = useRef<ComponentRef<typeof View>>(null);
  const wave = () => setWaves((n) => n + 1);
  useEffect(() => {
    const el = lean.current as unknown as HTMLElement | null;
    if (!web || !el) return;
    let seen = false;
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !seen) setWaves((n) => n + 1);
        seen = entry.isIntersecting;
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || calm()) return () => io.disconnect();
    const { lean: deg, shift, reach } = siteShell.hand;
    const pull = (d: number) => Math.max(-1, Math.min(1, d / reach));
    const move = (e: PointerEvent) => {
      if (!seen || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        // Its parent stands still: measuring the leaning node itself would feed the lean back into its target.
        const box = (el.parentElement ?? el).getBoundingClientRect();
        const x = pull(e.clientX - (box.left + box.width / 2));
        const y = pull(e.clientY - (box.top + box.height / 2));
        el.style.transform = `translate(${x * shift}px, ${y * shift}px) rotate(${x * deg}deg)`;
      });
    };
    // The pointer left the window: the hand stands up again.
    const rest = () => {
      el.style.transform = '';
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', rest);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', rest);
    };
  }, []);
  const size = iconSize.illustration;
  return (
    <Pressable focusable={false} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={wave} onHoverIn={wave} style={{ alignSelf: 'center' }}>
      <View ref={lean} {...m('hand')}>
        <View {...m('day')}>
          <WavingHand size={size} wave={waves} scheme={web ? 'light' : undefined} />
        </View>
        {web ? (
          <View {...m('night')}>
            <WavingHand size={size} wave={waves} scheme="dark" />
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * The last band of a page: the poster by the clock with the page's action once more, centred, the one band that is.
 * `hand`: the consumer pages' "Bist du mitda?", as big as the window allows, with the hand that waves back.
 * Without `onPress` the `children` stand in for the button (the waitlist before launch).
 */
export function Closing({ title, body, cta, onPress, hand, children }: { title: string; body?: string; cta: string; onPress?: () => void; hand?: boolean; children?: ReactNode }) {
  return (
    <Band tone="poster" size="loose" style={{ alignItems: 'center' }}>
      {hand ? (
        <View {...m('para', 2)}>
          <Hand />
        </View>
      ) : null}
      <ThemedText {...mt('reveal', 0, 'balance')} variant="display" accessibilityRole="header" aria-level={2} style={[hand ? siteShell.type.closing : siteShell.type.statement, { textAlign: 'center' }]}>
        {title}
      </ThemedText>
      {body ? (
        <P lead center>
          {body}
        </P>
      ) : null}
      {onPress ? <Cta center label={cta} onPress={onPress} /> : children}
    </Band>
  );
}
