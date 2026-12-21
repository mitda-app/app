import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, categoryColors, colors, control, icons, onPoster, radius, site, siteShell, space, type CategoryFamily } from '@/constants/theme';
import { t } from '@/i18n';
import { launched } from '@/utils/app-links';

import { CityPhoto } from './city';
import { TileCard, type Tile } from './features';
import { m } from './motion';
import { Band, Closing, CONTACT, onInk, P, Pitch, SiteLink, SiteNav, SitePage } from './shell';
import { Waitlist } from './waitlist';

const web = process.env.EXPO_OS === 'web';

// Two blocks side by side when there is room, one under the other on a phone (by flex-basis, never by window width).
const columns = { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xxxl, rowGap: space.xxl } as const;
const column = { flexGrow: 1, flexShrink: 1, flexBasis: site.wide, gap: space.md } as const;

const NEVER: (Pick<Tile, 'icon' | 'family'> & { key: string })[] = [
  { key: 'sub', icon: 'repeat', family: 'pink' },
  { key: 'data', icon: 'shield', family: 'green' },
  { key: 'numbers', icon: 'chart', family: 'blue' },
  { key: 'wall', icon: 'account', family: 'yellow' },
];

const GOALS: { key: 'know' | 'crew' | 'home'; icon: keyof typeof icons; family: CategoryFamily }[] = [
  { key: 'know', icon: 'search', family: 'blue' },
  { key: 'crew', icon: 'crew', family: 'yellow' },
  { key: 'home', icon: 'transit', family: 'green' },
];

// "Was wir nie machen": a stop sign, the hand says no.
const STOP = [{ source: require('@/assets/images/illustrations/stop-sign.png'), height: 132, aspect: 256 / 780 }];
const SOFA = require('@/assets/images/illustrations/lips-sofa.png');

/**
 * One chapter of the why: a numbered label in its own column, the text beside it (under it on a phone). The label is
 * small and quiet so the statement next to it carries the weight; the number gives the two chapters an order.
 */
function Chapter({ n, label, children }: { n: number; label: string; children: ReactNode }) {
  return (
    <View style={[columns, { paddingTop: space.xl, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator }]}>
      <View {...m('reveal')} style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, maxWidth: site.wide, flexDirection: 'row', gap: space.md, alignItems: 'baseline' }}>
        <ThemedText variant="label" tone="secondaryLabel" style={[brandBodyBold, { fontVariant: ['tabular-nums'] }]}>
          {String(n).padStart(2, '0')}
        </ThemedText>
        <ThemedText variant="label" accessibilityRole="header" aria-level={2} style={brandBodyBold}>
          {label}
        </ThemedText>
      </View>
      <View style={{ flexGrow: 3, flexShrink: 1, flexBasis: site.wide, gap: space.lg }}>{children}</View>
    </View>
  );
}

/**
 * /about (docs/tech/SITE.md): who, why, what for, and how the money works. For the visitor who wants to know who is
 * behind it before trusting it: partners, press, a venue owner, a store reviewer. So it is the start page's look, read
 * more calmly: the statement over the empty Markt (city.tsx), then text in a readable measure. The "why" is the owners' own words
 * (.agents/product-marketing.md). shortcut: a sofa for two (Kitbitz) stands in for a photo of the two; swap in the photo when there is one.
 */
export function About() {
  const router = useRouter();
  const why1 = t('site.about.why1');
  // After the first sentence (the whole text if it is one).
  const cut = why1.indexOf('. ') + 1 || why1.length;
  return (
    <SitePage curtain>
      <Band tone="poster" style={{ paddingTop: space.lg, gap: space.xxl }}>
        <SiteNav />
        <CityPhoto top>
          <Pitch level={1} enter={0} color={onInk.fg} style={siteShell.type.statement}>
            {t('site.about.title')}
          </Pitch>
          <P lead enter={1} color={onInk.fg}>
            {t('site.about.lead')}
          </P>
        </CityPhoto>
      </Band>

      {/* Why, then what for: two numbered chapters. The why is one big statement with its detail under it; the what-for
          is three goals with an icon each, and the name's meaning as the poster card that closes it. */}
      <Band style={{ gap: space.xxxl }}>
        <Chapter n={1} label={t('site.about.whyTitle')}>
          <ThemedText {...m('reveal')} variant="display" style={[siteShell.type.quote, { maxWidth: siteShell.pitch }]}>
            {web ? why1 : why1.slice(0, cut)}
          </ThemedText>
          {/* On a phone screen only the first sentence in display type: three would be a paragraph of it. */}
          {web || cut === why1.length ? null : <P lead>{why1.slice(cut + 1)}</P>}
          <P>{t('site.about.why2')}</P>
        </Chapter>
        <Chapter n={2} label={t('site.about.missionTitle')}>
          <View style={{ gap: web ? space.lg : space.xl }}>
            {GOALS.map((g, i) => (
              <View key={g.key} {...m('reveal', i)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
                <View style={{ width: control.lg, height: control.lg, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: categoryColors[g.family].soft }}>
                  <Icon name={g.icon} size={web ? 'body' : 'button'} color={categoryColors.on} />
                </View>
                <ThemedText variant="display" style={[siteShell.type.answer, { flex: 1 }]}>
                  {t(`site.about.goals.${g.key}`)}
                </ThemedText>
              </View>
            ))}
          </View>
          <View
            {...m('reveal', 1)}
            style={{ gap: space.sm, padding: space.xl, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: onPoster.bg, backgroundImage: onPoster.glow } as object}>
            <ThemedText variant="headline" style={[brandBodyBold, { color: onPoster.label }]}>
              {t('site.about.nameTitle')}
            </ThemedText>
            <ThemedText style={{ color: onPoster.secondaryLabel }}>{t('site.about.nameBody')}</ThemedText>
          </View>
        </Chapter>
      </Band>

      <Band tone="soft">
        <View style={columns}>
          <View style={[column, { flexBasis: site.column }]}>
            <Pitch style={siteShell.type.answer}>{t('site.about.moneyTitle')}</Pitch>
          </View>
          <View style={[column, { flexGrow: 2 }]}>
            <P lead>{t('site.about.money1')}</P>
            <P>{t('site.about.money2')}</P>
            <SiteLink href="/partners" label={t('site.about.moneyLink')} chevron />
          </View>
        </View>
      </Band>

      {/* The page's strongest content gets the start page's welcome card: what mitda never does, as four promises. */}
      <TileCard
        eyebrow={t('site.about.neverEyebrow')}
        title={t('site.about.neverTitle')}
        tiles={NEVER.map((n) => ({ ...n, t: t(`site.about.never.${n.key}.a`), d: t(`site.about.never.${n.key}.d`) }))}
        art={STOP}
      />

      <Band>
        <View style={[columns, { alignItems: 'center' }]}>
          <View style={[column, { flexBasis: site.column }]}>
            {/* A sofa for two stands in for a photo of the two of us until there is one. */}
            <View {...m('para', 1)}>
              <Image source={SOFA} aria-hidden contentFit="contain" style={{ width: '100%', maxWidth: siteShell.sofa, aspectRatio: 804 / 585 }} />
            </View>
          </View>
          <View style={[column, { flexGrow: 2 }]}>
            <Pitch style={siteShell.type.answer}>{t('site.about.whoTitle')}</Pitch>
            <P lead>{t('site.about.who1')}</P>
            <P>{t('site.about.who2')}</P>
            <SiteLink href={`mailto:${CONTACT}`} label={CONTACT} chevron />
          </View>
        </View>
      </Band>

      <Closing hand title={t('site.closing.title')} cta={t('site.closing.cta')} onPress={launched || !web ? () => router.replace('/') : undefined}>
        <Waitlist center />
      </Closing>
    </SitePage>
  );
}
