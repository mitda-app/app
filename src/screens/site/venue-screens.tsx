// What the phone on the venue page shows (src/screens/site/phone.tsx): three small drawings of the real dashboard and
// the guest's live deal (docs/tech/MANAGE.md "Redemption"), made of the app's own type, components and wording. Every
// name and number on them is an example, so each screen says so. Nothing in here can be pressed; the phone hides it
// from screen readers and the steps beside it say the same in words.
import { useState, type ReactNode } from 'react';
import { View, type ColorValue } from 'react-native';

import { SHOW_MS } from '@convex/lib/redeem';

import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { TimeRing } from '@/components/time-ring';
import { brandSurface, colors, radius, signColors, siteShell, space, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { StatTile, StatTiles } from '@/components/stat-tile';

import { m } from './motion';

// The example the three screens share: the sign on the guest's phone is the one in Mein Place, which is the whole check.
const SIGN = { color: 'mint', word: 'Otter' } as const;
const TIERS = [
  { from: 4, perk: 'round' },
  { from: 8, perk: 'table' },
] as const;
const GROUP = 6;
// `left`: 8:12 in ms, so the drawn ring and the written time agree.
const LIVE = { code: '42', time: '8:12', left: (8 * 60 + 12) * 1000 } as const;
const COUNTS = { today: 3, week: 14, month: 52, avg: 5 } as const;

/** "Beispiel", on every screen: none of this is a real venue's data. */
function Tag({ color = colors.secondaryLabel, edge = colors.separator }: { color?: ColorValue; edge?: ColorValue }) {
  return (
    <View style={{ borderRadius: radius.sm, borderCurve: 'continuous', paddingHorizontal: space.sm, paddingVertical: space.xxs, borderWidth: 1, borderColor: edge }}>
      <ThemedText variant="caption" style={{ color }}>
        {t('site.venues.mock.example')}
      </ThemedText>
    </View>
  );
}

/** A screen of the dashboard: the example tag, then its title. */
function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ flex: 1, paddingHorizontal: space.md, paddingTop: space.xl, gap: space.md }}>
      <View style={{ alignItems: 'flex-start', gap: space.sm, paddingHorizontal: space.xs }}>
        <Tag />
        <ThemedText variant="displaySmall">{title}</ThemedText>
      </View>
      {children}
    </View>
  );
}

/** The sign of the night: its colour, its animal and the colour's name (never the colour alone). */
function Sign({ color, hint }: { color?: ColorValue; hint: string }) {
  return (
    <>
      <View style={{ width: siteShell.mock.swatch, height: siteShell.mock.swatch, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: signColors[SIGN.color] }} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText variant="displaySmall" style={color ? { color } : null}>
          {SIGN.word}
        </ThemedText>
        <ThemedText variant="headline" style={color ? { color } : null}>
          {t(`sign.${SIGN.color}`)}
        </ThemedText>
        <ThemedText variant="caption" tone="secondaryLabel" style={color ? { color } : null}>
          {hint}
        </ThemedText>
      </View>
    </>
  );
}

/** Step 1: the deal with its tiers, as the venue sets it. The tiers come in one after the other, as they are added. */
export function DealScreen() {
  const brand = useBrand();
  return (
    <Screen title={t('deal.heading')}>
      {TIERS.map((tier, i) => (
        <View key={tier.from} {...m('phone-in', 1 + i * 2)} style={[cardSurface, { padding: space.lg, gap: space.xxs }]}>
          <ThemedText variant="label" tone="dealText">
            {t('deal.tier', { count: tier.from })}
          </ThemedText>
          <ThemedText variant="title">{t(`site.venues.mock.${tier.perk}`)}</ThemedText>
        </View>
      ))}
      <View {...m('phone-in', 5)} style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg }}>
          <Icon name="add" size="body" color={colors.secondaryLabel} />
          <ThemedText variant="headline" tone="secondaryLabel">
            {t('manage.content.addTier')}
          </ThemedText>
        </View>
        <View style={[cardSurface, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: space.lg }]}>
          <ThemedText variant="headline">{t('manage.content.active')}</ThemedText>
          {/* Picked is ink (BRAND.md rule 7), also in a drawing. */}
          <Icon name="checked" size="button" color={brand.selected} />
        </View>
      </View>
    </Screen>
  );
}

/**
 * Step 2: the guest's activated deal on their own phone, the plum live screen: tonight's sign in the time ring, the
 * perk, the foot with the time left and the live code. The ring runs, as on the guest's phone.
 */
export function LiveScreen() {
  const brand = useBrand();
  const on = brand.onDeal;
  const muted = brandSurface.onDealMuted;
  const [until] = useState(() => Date.now() + LIVE.left);
  return (
    <View style={{ flex: 1, padding: space.lg, paddingTop: space.xl, gap: space.lg, backgroundColor: brand.deal }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
          <Icon name="deal" size="inline" color={on} />
          <ThemedText variant="label" style={{ color: on }}>
            {t('redeem.live.heading')}
          </ThemedText>
        </View>
        <Tag color={on} edge={brandSurface.onDealEdge} />
      </View>
      <View {...m('phone-pop', 1)} style={{ alignItems: 'center' }}>
        <TimeRing until={until} total={SHOW_MS} size={siteShell.mock.ring} color={on} track={brandSurface.onDealFill} still>
          <View style={{ width: '100%', aspectRatio: 1, borderRadius: radius.full, backgroundColor: signColors[SIGN.color], alignItems: 'center', justifyContent: 'center' }}>
            <ThemedText variant="displaySmall" style={{ color: brandSurface.ink }}>
              {SIGN.word}
            </ThemedText>
            <ThemedText variant="caption" style={{ color: brandSurface.ink }}>
              {t(`sign.${SIGN.color}`)}
            </ThemedText>
          </View>
        </TimeRing>
      </View>
      <View {...m('phone-in', 3)} style={{ gap: space.xs, alignItems: 'center' }}>
        <ThemedText variant="displaySmall" style={{ color: on, textAlign: 'center' }}>
          {t('site.venues.mock.round')}
        </ThemedText>
        <ThemedText variant="subhead" style={{ color: muted }}>
          {t('redeem.people', { count: GROUP })}
        </ThemedText>
      </View>
      <View {...m('phone-in', 5)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: space.sm, borderTopWidth: 1, borderTopColor: brandSurface.onDealFill }}>
        <ThemedText variant="caption" style={{ color: muted }}>
          {t('redeem.live.left')} <ThemedText variant="captionStrong" style={{ color: on, fontVariant: ['tabular-nums'] }}>{LIVE.time}</ThemedText>
        </ThemedText>
        <ThemedText variant="caption" style={{ color: muted }}>
          {t('redeem.live.codeLabel')} <ThemedText variant="captionStrong" style={{ color: on, fontVariant: ['tabular-nums'] }}>{LIVE.code}</ThemedText>
        </ThemedText>
      </View>
    </View>
  );
}

/** Step 3: "Mein Place". Tonight's sign, which staff compare with the guest's, and the groups that came through mitda. */
export function ShopScreen() {
  return (
    <Screen title={t('site.venues.mock.shop')}>
      <View style={[cardSurface, { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md }]}>
        <Sign hint={t('manage.shell.redemptions.sign')} />
      </View>
      <View {...m('phone-in', 2)} style={{ gap: space.md }}>
        <ThemedText variant="headline" style={{ paddingHorizontal: space.xs }}>
          {t('site.venues.mock.groups')}
        </ThemedText>
        <StatTiles>
          {(['today', 'week', 'month', 'avg'] as const).map((k) => (
            <StatTile key={k} value={COUNTS[k]} label={t(`manage.shell.redemptions.counts.${k}`)} />
          ))}
        </StatTiles>
      </View>
    </Screen>
  );
}
