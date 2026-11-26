import { useMutation } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { MAX_GROUP, pickTier } from '@convex/lib/redeem';
import { Card } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { HoldToConfirm } from '@/components/hold-to-confirm';
import { Appear } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { currentOffer, redeemCode, redeemError } from './offer';

/**
 * Redeem, step by step in one native sheet (/redeem, docs/tech/MANAGE.md "Redemption"): how many you are, what that
 * gets you, then the deliberate hold in front of the staff. Success replaces the sheet with the live screen.
 */
export function RedeemSheet() {
  const [offer] = useState(currentOffer);
  const router = useRouter();
  const redeem = useMutation(api.redemptions.redeem);
  const [size, setSize] = useState(offer?.tiers[0]?.minGroupSize ?? 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (!offer) return <Sheet title={t('redeem.action')} body={t('redeem.gone')} />;

  const tier = pickTier(offer.tiers, size);
  const next = offer.tiers.find((x) => x.minGroupSize > size);
  // Not `useRun`: two of the failures are no errors but a redirect, with no error haptic.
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
    <Sheet
      title={t('redeem.title')}
      body={offer.title}
      status={{ text: error, error: true }}
      actions={
        tier ? (
          <Appear>
            <HoldToConfirm
              holdLabel={t('redeem.hold')}
              label={t('redeem.confirm')}
              ask={{ title: t('redeem.confirmTitle'), body: t('redeem.warnBody'), yes: t('redeem.confirmYes'), cancel: t('redeem.cancel') }}
              busy={busy}
              onConfirm={go}
            />
          </Appear>
        ) : undefined
      }>
      <Stepper
        variant="hero"
        value={size}
        max={MAX_GROUP}
        onChange={setSize}
        unit={t('redeem.peopleUnit', { count: size })}
        label={t('redeem.title')}
        fewer={t('redeem.fewer')}
        more={t('redeem.more')}
        disabled={busy}
      />

      <Appear>
        <Card accessible style={{ gap: space.xs }}>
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
        </Card>
      </Appear>

      {tier ? (
        <Appear>
          <Section>
            <ListRow icon="warning" title={t('redeem.warnTitle')} subtitle={t('redeem.warnBody')} />
          </Section>
        </Appear>
      ) : null}
    </Sheet>
  );
}
