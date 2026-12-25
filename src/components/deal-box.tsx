import { useConvexAuth, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { usePathname, useRouter, type Href } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { dealLeft } from '@convex/lib/live';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { CampaignLogo, type CampaignLook } from '@/components/campaign';
import { cardSurface } from '@/components/card';
import { Icon } from '@/components/icon';
import { Appear, Pop, slide, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { TipSpot } from '@/components/tip';
import { Touchable } from '@/components/touchable';
import { brandSurface, colors, control, ease, glint, radius, selectFade, space, spring, stubMaxScale, unfitOpacity, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useGate } from '@/hooks/use-nudge';
import { dealState } from '@/hooks/use-tonight';
import { t } from '@/i18n';
import { dealTerms, setOffer } from '@/screens/redeem/offer';
import { queryClock } from '@/utils/clock';
import { startsInMin, validNow } from '@/utils/deal-window';
import { useFlag } from '@/utils/flags';
import { formatCents, formatDayDate, formatDayMonth, formatWeekdays } from '@/utils/format';
import { learn } from '@/utils/tips';
import { perkText } from '@convex/lib/perk';

type Deal = NonNullable<NonNullable<FunctionReturnType<typeof api.places.get>>['deal']>;
export type Tier = { minGroupSize: number; perk: string; /** "Ab 18", "Anzeige": behind the perk. */ pill?: string; condition?: string | null; price?: number | null; regularPrice?: number | null };

const web = process.env.EXPO_OS === 'web';
// `again` is a night ('2026-12-01'): read as UTC so the date never shifts.

/**
 * The deal of an event or place page as this viewer sees it, and what can be done with it (owner, 2026-12-01: the claim
 * is the page's bar button while it can be pressed). One hook for the page's section (`DealBox`) and its bar, so both
 * read one query. `null`: no deal, or none for this viewer (too young, no alcohol-free variant).
 * Age gate (docs/tech/AGE.md): an alcohol deal opens after the age question. Claiming (docs/tech/MANAGE.md "Redemption"):
 * sign-in first, then the group-size sheet.
 */
export function useDealClaim(deal: Deal | null | undefined) {
  const gate = useGate();
  const router = useRouter();
  const pathname = usePathname();
  const { age } = useAge();
  const { isAuthenticated } = useConvexAuth();
  const claims = useFlag('dealClaims');
  // Ticks each minute (the deal's window, a claim running out); the server checks again at claiming.
  const now = useNow();
  const shown = deal ? dealFor(deal, age) : null;
  const locked = age === undefined && deal?.ageMin != null;
  const open = !!deal && !!shown && !locked;
  const standing = useKept(useQuery(api.redemptions.forDeal, open ? { dealId: deal._id, now: queryClock(now) } : 'skip'), `${deal?._id}${isAuthenticated}`);
  if (!deal || !shown) return null;

  const tiers = shown.deal.tiers;
  // A brand's look is for who may have its round; its alcohol-free side is an ordinary deal that says who pays (docs/tech/AGE.md).
  const look = shown.kind === 'full' ? deal.brand : null;
  const sponsor = !look && deal.brand ? t('campaign.guest.by', { brand: deal.brand.name }) : null;
  const terms = dealTerms(deal.rules, deal.perGuest, deal.block);
  const redeemable = validNow(deal, now);
  const wait = redeemable ? null : startsInMin(deal, now);
  const days = formatWeekdays(deal.validWeekdays);
  const claim = () => {
    // A guest gets the sign-in sheet with the deal on it, and the group-size sheet once signed in.
    if (gate('deal', { title: shown.deal.title }, toSheet)) toSheet();
  };
  const toSheet = () => {
    learn('deal');
    setOffer({ dealId: deal._id, title: [shown.deal.title, sponsor].filter(Boolean).join(' · '), tiers, terms, finePrint: deal.finePrint, brand: look, ad: !!deal.brand });
    // The page goes along: opened again without the deal (a reload), the sheet leads back to it.
    router.push({ pathname: '/redeem', params: { at: pathname } });
  };
  const openId = standing?.open?._id;
  const left = standing?.left;
  // The bar's button: an open claim always leads back to it; else claiming, while it can be done right now. While the
  // viewer's standing loads it holds the bar unpressable (`busy`), so the bar doesn't swap Route → Deal → Route.
  const action: { label: string; onPress?: () => void } | null = !open
    ? null
    : openId
      ? { label: t('deal.open'), onPress: () => router.push(`/redeem/${openId}` as Href) }
      : !redeemable || !claims // the kill switch (docs/tech/FLAGS.md): an open claim still leads back to it
        ? null
        : standing === undefined
          ? { label: t('deal.claim') }
          : standing && standing.again == null && left !== 0
            ? { label: t('deal.claim'), onPress: claim }
            : null;
  // Why there is nothing to press right now, or how many are left: one quiet line under the tiers.
  const status = !open || openId
    ? null
    : !claims
      ? t('deal.paused') // the kill switch (docs/tech/FLAGS.md)
      : !redeemable
      ? wait
        ? t('redeem.startsIn', { h: Math.floor(wait / 60), m: wait % 60 })
        : t('redeem.notNow')
      : standing?.again != null
        ? standing.again
          ? t('deal.again', { date: formatDayDate(Date.parse(standing.again)) })
          : t('deal.used')
        : left === 0
          ? t('deal.soldOut')
          : left != null
            ? // A campaign's rounds are counted for good, not per day ("Noch 12 Runden").
              t(`deal.left.${deal.rounds != null ? 'ever' : (deal.cap?.period ?? 'day')}`, { count: left })
            : null;
  return {
    deal,
    look,
    title: shown.deal.title,
    description: shown.kind === 'full' ? shown.deal.description : null,
    alcoholFree: shown.kind === 'alcoholFree',
    ageMin: shown.kind === 'full' ? shown.deal.ageMin : null,
    tiers,
    terms,
    locked,
    open,
    // Live signals (docs/tech/HYPE.md): one state, in words, after "Gruppen-Deal".
    // The age stands there before the question is asked: who it is for is no surprise.
    pill: sponsor ? t('campaign.guest.ad') : locked && shown.kind === 'full' ? t('deal.agePill', { age: deal.ageMin }) : undefined,
    heading: [t('deal.heading'), sponsor, dealState(deal, dealLeft(deal.cap?.count, left), now)].filter(Boolean).join(' · '),
    validity: deal.validFromTime && deal.validToTime ? t('deal.validTime', { days, from: deal.validFromTime, to: deal.validToTime }) : t('deal.valid', { days }),
    action,
    status,
    howTo: redeemable || openId ? t('deal.howTo') : null,
    // "Nur mit Reservierung" at a Place that gave a booking link or a number: the way to the table, the link first.
    // Unset (an older backend, or the Place gave neither): the rule reads as before.
    reserve: deal.reserve ? () => void (deal.reserve?.url ? openBrowserAsync(deal.reserve.url) : Linking.openURL(`tel:${deal.reserve?.phone}`)).catch(() => {}) : null,
    revealAge: () => router.push('/age?from=deal' as Href),
  };
}
export type DealClaim = NonNullable<ReturnType<typeof useDealClaim>>;

/**
 * The group deal on an event or place page (owner, 2026-12-01, "deals rework"): the deal's name as the section title,
 * what it is doing right now, the tiers as rows with the plum group-size mark, then the small print. The claim itself is
 * the page's bar button (`useDealClaim().action`); this only says why there is none right now.
 * @use The group deal on an event or place page, from `useDealClaim` (the page passes the same result to its bar): right after the quick actions (`DetailActions`) on both, before the first chapter. `inline`: the page's bar belongs to something else right now (an open giveaway), so the claim is a tonal button in here.
 * @not A deal on a feed card or row (`DealHem`, `DealLine`). A deal shown without claiming, like the dashboard's preview (`DealSection` + `DealTiers`). A "Deal sichern" button of its own: that is the page's bar.
 * @limit Never glass. One per page. The page's bar takes `action`: don't render it twice.
 */
export function DealBox({ claim, inline }: { claim: DealClaim; inline?: boolean }) {
  const note = [claim.terms.join(' · '), claim.ageMin != null ? t('deal.ageMin', { age: claim.ageMin }) : null].filter(Boolean).join(' · ');
  const look = claim.look;
  const id = claim.locked ? 'locked' : claim.alcoholFree ? 'free' : 'full';
  const show = <Button variant="tonal" icon="deal" label={t('deal.show')} onPress={claim.revealAge} style={{ alignSelf: 'flex-start' }} />;
  const rest = (
    <>
      {inline && claim.action ? (
        <Appear>
          <Button variant="tonal" icon="deal" label={claim.action.label} onPress={claim.action.onPress} busy={!claim.action.onPress} style={{ alignSelf: 'flex-start' }} />
        </Appear>
      ) : null}
      {claim.status ? (
        <Appear>
          {/* "Noch 3 heute frei", "Deal verfügbar in 1 h 20 min": the clock and the count change it in place. */}
          <Swap id={claim.status}>
            <ThemedText variant="label" tone="dealText">
              {claim.status}
            </ThemedText>
          </Swap>
        </Appear>
      ) : null}
      <View style={{ gap: space.xs }}>
        {note ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {note}
          </ThemedText>
        ) : null}
        {[claim.deal.finePrint, claim.alcoholFree ? t('deal.alcoholFree') : null, claim.howTo].map((line) =>
          line ? (
            <ThemedText key={line} variant="caption" tone="secondaryLabel">
              {line}
            </ThemedText>
          ) : null,
        )}
      </View>
      {claim.reserve ? <Button variant="tonal" icon="calendar" label={t('redeem.reserve')} accessibilityRole="link" onPress={claim.reserve} style={{ alignSelf: 'flex-start' }} /> : null}
    </>
  );
  // A brand pays for the round (docs/tech/CAMPAIGNS.md): the deal is the brand's poster, with our tier list inside it.
  if (look)
    return (
      <Animated.View layout={slide} style={{ gap: space.md }}>
        <BrandPoster look={look} validity={claim.validity} until={claim.deal.validToDate} tip={claim.open}>
          <DealTiers tiers={claim.tiers} look={look} />
        </BrandPoster>
        {claim.description ? <ThemedText>{claim.description}</ThemedText> : null}
        <View style={{ gap: space.md }}>{rest}</View>
      </Animated.View>
    );
  return (
    <DealSection heading={claim.heading} pill={claim.pill} title={claim.title} validity={claim.validity} description={claim.description} tip={claim.open}>
      {/* Answering the age question cross-fades the button into the tiers (or the alcohol-free ones). */}
      <Swap id={id} style={{ gap: space.md }}>
        {claim.locked ? (
          show
        ) : (
          <>
            <DealTiers tiers={claim.tiers} />
            {rest}
          </>
        )}
      </Swap>
    </DealSection>
  );
}

/**
 * The deal of a brand's campaign as the brand's own poster (owner, 2026-12-21: "fully branded and visible", no product
 * picture): one block in the brand's colour with its logo and name, its sentence large, when the deal is valid, the
 * tiers (children), then a quiet foot: until when, and "Anzeige" (kept until the legal check says whether it is needed).
 * The colours are the brand's own data, checked for contrast when the campaign is saved.
 */
function BrandPoster({ look, validity, until, tip, children }: { look: CampaignLook; validity: string; until?: number | null; tip: boolean; children: ReactNode }) {
  const on = { color: look.onColor };
  return (
    <View style={[cardSurface, { gap: space.md, padding: space.lg, backgroundColor: look.color }]}>
      {/* "How do group deals work?" points at the brand's line the first time a deal is open to this viewer. */}
      <TipSpot tip="deal" symbol="tag.fill" when={tip} style={{ alignSelf: 'flex-start' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <CampaignLogo look={look} size="lg" />
          <ThemedText variant="headline" style={[on, { flexShrink: 1 }]}>
            {look.name}
          </ThemedText>
        </View>
      </TipSpot>
      <View style={{ gap: space.xs }}>
        {/* Web: an <h2> under the page's title. */}
        <ThemedText variant="displaySmall" accessibilityRole="header" {...({ 'aria-level': 2 } as object)} style={on}>
          {look.line || t('campaign.guest.line', { brand: look.name })}
        </ThemedText>
        <ThemedText variant="subhead" style={on}>
          {validity}
        </ThemedText>
      </View>
      {children}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
        <ThemedText variant="caption" style={[on, { flexShrink: 1 }]}>
          {until ? t('campaign.guest.until', { date: formatDayMonth(until) }) : t('campaign.guest.stock')}
        </ThemedText>
        <Badge label={t('campaign.guest.ad')} on={look.onColor} />
      </View>
    </View>
  );
}

/**
 * The frame of a deal on a page, without its logic: one plum block with "Gruppen-Deal" and its state, the deal's name
 * and when it is valid, then the venue's words, then the children (the tiers and the small print).
 * @use The look of a deal on a page: `DealBox` and the dashboard's preview of a deal being edited (`DealPreview`).
 * @not A live deal on an event or place page (`DealBox`, which is built on it). Any content that is not a deal: plum is the deal's colour.
 * @limit Leave `tip` unset outside `DealBox`.
 */
export function DealSection({
  heading,
  pill,
  title,
  validity,
  description,
  tip,
  children,
}: {
  heading: string;
  /** Behind the heading: "Ab 18", "Anzeige". */
  pill?: string;
  title: string;
  validity?: string | null;
  description?: string | null;
  tip?: boolean;
  children: ReactNode;
}) {
  const brand = useBrand();
  // The header is the page's one coloured block (owner, 2026-12-09): white on plum, as the picked tier.
  const on = { color: brand.onDeal };
  const line = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
      <Icon name="deal" size="inline" color={brand.onDeal} />
      {/* What the deal is doing right now ("Fast weg", "Läuft jetzt", "Heute ab 21 Uhr") joins the heading and cross-fades with the clock. */}
      <Swap id={heading} style={{ flexShrink: 1 }}>
        <ThemedText variant="label" style={on}>
          {heading}
        </ThemedText>
      </Swap>
      {pill ? (
        <View style={{ marginLeft: space.xs }}>
          <Badge label={pill} on={brand.onDeal} />
        </View>
      ) : null}
    </View>
  );
  return (
    // It glides when the title block above grows, and grows itself on a spring when the age answer opens the tiers.
    <Animated.View layout={slide} style={{ gap: space.md }}>
      <View style={[cardSurface, { gap: space.xs, padding: space.lg, backgroundColor: brand.deal }]}>
        {/* "How do group deals work?" points at this line the first time a deal is open to this viewer. */}
        {tip === undefined ? (
          line
        ) : (
          <TipSpot tip="deal" symbol="tag.fill" when={tip} style={{ alignSelf: 'flex-start' }}>
            {line}
          </TipSpot>
        )}
        {/* The age answer can swap in the alcohol-free variant: its name cross-fades in. */}
        <Swap id={title}>
          {/* Web: an <h2> under the page's title. */}
          <ThemedText variant="displaySmall" accessibilityRole="header" {...({ 'aria-level': 2 } as object)} style={on}>
            {title}
          </ThemedText>
        </Swap>
        {validity ? (
          <ThemedText variant="subhead" style={{ color: brandSurface.onDealMuted }}>
            {validity}
          </ThemedText>
        ) : null}
      </View>
      {description ? <ThemedText>{description}</ThemedText> : null}
      {children}
    </Animated.View>
  );
}

/**
 * The plum group-size mark, "4+": the one sign of a group deal, on its cards, its tier rows and in the claim sheet.
 * `onDeal`: on a plum surface (the tier that is yours), where it turns flamingo with ink. `look`: a brand's deal, where
 * it takes the brand's accent with the brand's colour on it, on the card and on the brand's colour alike.
 * @use The group size of a deal tier at the head of a row (`DealTiers`, `DealLine`).
 * @not The hem of a card (`DealHem`, which sets the size as text on its own plum). A count of people anywhere else (`ThemedText`, `RollingNumber`). A tag (`Badge`).
 */
export function DealMark({ minGroupSize, onDeal, look }: { minGroupSize: number; onDeal?: boolean; look?: CampaignLook | null }) {
  const brand = useBrand();
  return (
    <View
      style={{
        minWidth: control.md,
        minHeight: control.sm,
        paddingHorizontal: space.sm,
        borderRadius: radius.md,
        borderCurve: 'continuous',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: look ? look.accent : onDeal ? brandSurface.flamingo : brand.deal,
      }}>
      <ThemedText variant="displayStub" maxFontSizeMultiplier={stubMaxScale} style={{ color: look ? look.color : onDeal ? brandSurface.ink : brand.onDeal, fontVariant: ['tabular-nums'] }}>
        {t('deal.tierShort', { count: minGroupSize })}
      </ThemedText>
    </View>
  );
}

/**
 * The tiers of a deal as rows on one surface: the group-size mark, the perk (and its condition), the price with the
 * regular one small and struck under it. In the claim sheet they are the picker (owner, 2026-12-01): `picked` is the
 * tier the group gets (it turns plum), the tiers above `reach` are dimmed, and tapping one sets the group to its size.
 * `cheer`: a new number above 0 plays "Ganze Bande" on the picked row (a light sweeps it, its mark dips and settles).
 * `look`: a brand's deal: the marks and the picked row take the brand's colours instead of plum.
 * @use The tiers of a deal: on a page (`DealBox`, `DealPreview`), in the claim sheet (with `picked`, `reach`, `onPick`, `cheer`) and, the first tier alone, in the map's preview.
 * @not Other rows (`Section` + `ListRow`). A deal's first tier on a card (`DealHem`, `DealLine`).
 * @limit `onPick` fires no haptic: the caller gives the tap its one selection haptic, as the stepper beside it does, and plays `haptic.crowd` with `cheer`.
 */
export function DealTiers({ tiers, picked, reach, onPick, cheer = 0, look }: { tiers: Tier[]; picked?: number | null; reach?: number; onPick?: (size: number) => void; cheer?: number; look?: CampaignLook | null }) {
  return (
    <View style={cardSurface}>
      {tiers.map((tier, i) => (
        // By position: a form being edited can briefly hold two tiers of one size.
        <View key={i}>
          {i ? <View style={{ height: StyleSheet.hairlineWidth, marginLeft: space.lg, backgroundColor: colors.separator }} /> : null}
          <TierRow tier={tier} picked={picked === tier.minGroupSize} out={reach != null && tier.minGroupSize > reach} onPick={onPick} cheer={picked === tier.minGroupSize ? cheer : 0} look={look} />
        </View>
      ))}
    </View>
  );
}

function TierRow({ tier, picked, out, onPick, cheer, look }: { tier: Tier; picked: boolean; out: boolean; onPick?: (size: number) => void; cheer: number; look?: CampaignLook | null }) {
  // The tiers the group isn't big enough for step back; the colours of the picked one fade over the row (opacity, not colour).
  const dim = useAnimatedStyle(() => ({ opacity: withSpring(out ? unfitOpacity : 1, spring.effects) }));
  const label = [t('deal.tier', { count: tier.minGroupSize }), perkText(tier.perk), tier.condition, tier.price == null ? null : formatCents(tier.price)].filter(Boolean).join(', ');
  const body = (
    <>
      <TierContent tier={tier} look={look} />
      {/* The picked tier (claim sheet, claimed screen) is the same row again in plum, laid over it, so its colours fade instead of jumping. */}
      {onPick || picked ? (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: picked ? 1 : 0, overflow: 'hidden' }, selectFade]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          {...(web ? ({ 'aria-hidden': true } as object) : null)}>
          <TierContent tier={tier} onDeal cheer={cheer} look={look} />
          <Glint play={cheer} />
        </Animated.View>
      ) : null}
    </>
  );
  return (
    <Animated.View style={dim}>
      {onPick ? (
        <Touchable row accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: picked }} onPress={() => onPick(tier.minGroupSize)}>
          {body}
        </Touchable>
      ) : (
        <View accessible accessibilityLabel={label}>
          {body}
        </View>
      )}
    </Animated.View>
  );
}

/**
 * The light of "Ganze Bande" (MOTION.md "Delight moments"): a soft white band sweeps once across the plum row, left to
 * right, each time `play` changes to a new number above 0. Reduce Motion: nothing travels, the row brightens and fades.
 */
function Glint({ play }: { play: number }) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const at = useSharedValue(0);
  const glow = useSharedValue(0);
  useEffect(() => {
    if (!play || !width) return;
    if (reduce) glow.set(withSequence(withTiming(1, { duration: glint.ms / 3, easing: ease.out }), withTiming(0, { duration: (glint.ms * 2) / 3, easing: ease.out })));
    else {
      at.set(0);
      at.set(withTiming(1, { duration: glint.ms, easing: ease.inOut }));
    }
  }, [play, width, reduce, at, glow]);
  const band = width * glint.band;
  // From fully off the left edge to fully off the right one, so it never sits on the row at rest.
  // Faded sideways so both edges are clear, then slanted as a whole: a slanted gradient would leave its sides showing.
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: -band + at.get() * (width + band) }, { skewX: `${90 - glint.angle}deg` }] }));
  const flash = useAnimatedStyle(() => ({ opacity: glow.get() }));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {reduce ? (
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: brandSurface.onDealFill }, flash]} />
      ) : (
        <Animated.View
          // design-ok: a light that fades to nothing at both edges; only its middle has a colour (`glint.light`)
          style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: band, backgroundImage: `linear-gradient(90deg, transparent, ${glint.light}, transparent)` }, sweep]}
        />
      )}
    </View>
  );
}

function TierContent({ tier, onDeal, cheer = 0, look }: { tier: Tier; onDeal?: boolean; cheer?: number; look?: CampaignLook | null }) {
  const brand = useBrand();
  // On the plum row the text is white (a brand's row: the brand's own pair); on the card it takes the canvas labels.
  const on = onDeal ? { color: look ? look.onColor : brand.onDeal } : undefined;
  const quiet = onDeal ? { color: look ? look.onColor : brandSurface.onDealMuted } : undefined;
  return (
    <View
      style={[
        { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: control.md },
        onDeal && { backgroundColor: look ? look.color : brand.deal },
      ]}>
      {/* "Ganze Bande": the mark dips and settles as the light passes (a new key plays the pop again). */}
      <Pop key={cheer} play={cheer > 0}>
        <DealMark minGroupSize={tier.minGroupSize} onDeal={onDeal} look={look} />
      </Pop>
      <View style={{ flex: 1, gap: space.xxs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <ThemedText variant="headline" style={[{ flexShrink: 1 }, on]}>
            {perkText(tier.perk)}
          </ThemedText>
          {tier.pill ? <Badge label={tier.pill} on={on?.color ?? brand.dealText} /> : null}
        </View>
        {tier.condition ? (
          <ThemedText variant="subhead" tone="secondaryLabel" style={quiet}>
            {tier.condition}
          </ThemedText>
        ) : null}
      </View>
      {tier.price == null ? null : (
        <View style={{ alignItems: 'flex-end' }}>
          <ThemedText variant="headline" style={[{ fontVariant: ['tabular-nums'] }, on]}>
            {formatCents(tier.price)}
          </ThemedText>
          {tier.regularPrice == null ? null : (
            <ThemedText variant="caption" tone="secondaryLabel" style={[{ fontVariant: ['tabular-nums'], textDecorationLine: 'line-through' }, quiet]}>
              {formatCents(tier.regularPrice)}
            </ThemedText>
          )}
        </View>
      )}
    </View>
  );
}
