import { useMutation } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import { MAX_GROUP, pickTier } from '@convex/lib/redeem';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { Sheet } from '@/components/sheet';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { deviceId } from '@/utils/device';
import { trackUse } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';

import { currentOffer, redeemCode, redeemError } from './offer';

/**
 * Claim a deal (/redeem, docs/tech/MANAGE.md "Redemption"): how many you are, what that gets you, then "Deal sichern".
 * Claiming holds a spot for 15 minutes from anywhere, so a plain button is enough; the deliberate hold comes at the bar.
 * Success replaces the sheet with the claim screen.
 */
export function RedeemSheet() {
  const [offer] = useState(currentOffer);
  const { at } = useLocalSearchParams<{ at?: string }>();
  const router = useRouter();
  const claim = useMutation(api.redemptions.claim);
  const [size, setSize] = useState(offer?.tiers[0]?.minGroupSize ?? 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  // A deal was opened to redeem; claiming it is counted from its own row (`trackUse`: once per session).
  useEffect(() => {
    if (offer) trackUse('dealOpen');
  }, [offer]);

  if (!offer) {
    // Only an event's or a place's own page, never any path a link could carry.
    const back = at && /^\/[ep]\/[\w-]+$/.test(at) ? at : null;
    return (
      <Sheet
        title={t('redeem.action')}
        body={t('redeem.gone')}
        actions={<Button label={t(back ? 'redeem.goneBack' : 'redeem.goneFeed')} icon="deal" onPress={() => router.replace((back ?? '/') as Href)} />}
      />
    );
  }

  const tier = pickTier(offer.tiers, size);
  const next = offer.tiers.find((x) => x.minGroupSize > size);
  // Not `useRun`: two of the failures are no errors but a redirect, with no error haptic.
  const go = async () => {
    if (busy || !tier) return;
    setBusy(true);
    setError(undefined);
    try {
      const id = await claim({ dealId: offer.dealId, groupSize: size, deviceId: deviceId(), platform: process.env.EXPO_OS });
      haptic.success();
      router.replace(`/redeem/${id}` as Href);
    } catch (e) {
      const code = redeemCode(e);
      // Both have their own sheet that fixes it; the guest comes back through the deal.
      if (code === 'age needed') return router.replace('/age?from=deal' as Href);
      if (code === 'not signed in') return router.replace((process.env.EXPO_OS === 'web' ? '/welcome?from=deal' : '/nudge?from=deal') as Href);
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
      actions={<Button label={t('redeem.action')} icon="deal" disabled={!tier} busy={busy} onPress={go} />}
      footnote={[offer.terms.join(' · '), offer.finePrint].filter(Boolean).join('\n') || undefined}>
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
        <Card accessible>
          {/* A step into another tier cross-fades what you get. */}
          <Swap id={tier ? `${tier.minGroupSize}` : 'none'} style={{ gap: space.xs }}>
            {tier ? (
              <>
                <ThemedText variant="caption" tone="secondaryLabel">
                  {t('redeem.youGet')}
                </ThemedText>
                <ThemedText variant="title" tone="dealText">
                  {tier.perk}
                </ThemedText>
                {tier.condition ? <ThemedText variant="subhead">{tier.condition}</ThemedText> : null}
              </>
            ) : (
              <ThemedText variant="headline">{t('redeem.tooSmall', { count: offer.tiers[0]?.minGroupSize ?? 0 })}</ThemedText>
            )}
            {tier && next ? (
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t('redeem.nextTier', { count: next.minGroupSize, perk: next.perk })}
              </ThemedText>
            ) : null}
          </Swap>
        </Card>
      </Appear>

      {tier ? (
        <Appear>
          <Section>
            <ListRow icon="time" title={t('redeem.holdTitle')} subtitle={t('redeem.holdBody')} />
          </Section>
        </Appear>
      ) : null}
    </Sheet>
  );
}
