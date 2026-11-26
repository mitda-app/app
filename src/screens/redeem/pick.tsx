import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { MAX_GROUP, pickTier } from '@convex/lib/redeem';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Sheet, useCloseSheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { HoldToConfirm } from './hold-button';
import { currentOffer, redeemCode, redeemError } from './offer';

function StepButton({ glyph, label, disabled, onPress }: { glyph: string; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      onPress={() => {
        if (disabled) return;
        haptic.select();
        onPress();
      }}
      style={{ width: touchTarget + space.sm, height: touchTarget + space.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: colors.fill }}>
      <ThemedText variant="title" tone={disabled ? 'tertiaryLabel' : 'label'}>
        {glyph}
      </ThemedText>
    </Touchable>
  );
}

/**
 * Redeem, step by step in one native sheet (/redeem, docs/tech/MANAGE.md "Redemption"): how many you are, what that
 * gets you, then the deliberate hold in front of the staff. Success replaces the sheet with the live screen.
 */
export function RedeemSheet() {
  const [offer] = useState(currentOffer);
  const close = useCloseSheet();
  const router = useRouter();
  const redeem = useMutation(api.redemptions.redeem);
  const [size, setSize] = useState(offer?.tiers[0]?.minGroupSize ?? 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (!offer) {
    return (
      <Sheet title={t('redeem.action')} body={t('redeem.gone')}>
        <Button variant="tonal" label={t('sheet.close')} onPress={close} />
      </Sheet>
    );
  }

  const tier = pickTier(offer.tiers, size);
  const next = offer.tiers.find((x) => x.minGroupSize > size);
  const go = async () => {
    if (busy || !tier) return;
    setBusy(true);
    setError(undefined);
    try {
      const id = await redeem({ dealId: offer.dealId, groupSize: size });
      haptic.success();
      router.replace(`/redeem/${id}` as Href);
    } catch (e) {
      const code = redeemCode(e);
      // Both have their own sheet that fixes it; the guest comes back through the deal.
      if (code === 'age needed') return router.replace('/age' as Href);
      if (code === 'not signed in') return router.replace((process.env.EXPO_OS === 'web' ? '/welcome' : '/nudge?from=deal') as Href);
      haptic.error();
      setError(redeemError(code));
      setBusy(false);
    }
  };

  return (
    <Sheet title={t('redeem.title')} body={offer.title}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
        <StepButton glyph="−" label={t('redeem.fewer')} disabled={size <= 1 || busy} onPress={() => setSize(size - 1)} />
        {/* One sentence for the screen reader, said again whenever the number changes. */}
        <View accessible accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: 'center' }}>
          <ThemedText variant="poster" style={{ fontVariant: ['tabular-nums'] }} maxFontSizeMultiplier={1.6}>
            {size}
          </ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel">
            {t('redeem.peopleUnit', { count: size })}
          </ThemedText>
        </View>
        <StepButton glyph="+" label={t('redeem.more')} disabled={size >= MAX_GROUP || busy} onPress={() => setSize(size + 1)} />
      </View>

      <View accessible style={{ gap: space.xs, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface }}>
        {tier ? (
          <>
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('redeem.youGet')}
            </ThemedText>
            <ThemedText variant="title" tone="dealText">
              {tier.perk}
            </ThemedText>
          </>
        ) : (
          <ThemedText variant="headline">{t('redeem.tooSmall', { count: offer.tiers[0]?.minGroupSize ?? 0 })}</ThemedText>
        )}
        {tier && next ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {t('redeem.nextTier', { count: next.minGroupSize, perk: next.perk })}
          </ThemedText>
        ) : null}
      </View>

      {tier ? (
        <>
          <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
            <Icon name="warning" color={colors.label} />
            <View style={{ flex: 1, gap: space.xxs }}>
              <ThemedText variant="headline">{t('redeem.warnTitle')}</ThemedText>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t('redeem.warnBody')}
              </ThemedText>
            </View>
          </View>
          <HoldToConfirm busy={busy} onConfirm={go} />
        </>
      ) : null}
      {error ? (
        <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
    </Sheet>
  );
}
