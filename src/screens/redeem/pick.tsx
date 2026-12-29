import { useMutation } from 'convex/react';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { api } from '@convex/_generated/api';
import { MAX_GROUP, pickTier } from '@convex/lib/redeem';
import { Button } from '@/components/button';
import { CampaignLogo } from '@/components/campaign';
import { DealTiers } from '@/components/deal-box';
import { ListRow, Section } from '@/components/form';
import { Sheet } from '@/components/sheet';
import { Stepper } from '@/components/stepper';
import { useGate } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { deviceId } from '@/utils/device';
import { trackUse } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { currentOffer, redeemError } from './offer';

/**
 * Claim a deal (/redeem, docs/tech/MANAGE.md "Redemption"; owner, 2026-12-01): a neutral question as the title and the
 * deal's name under it, both fixed, so a pick never resizes the sheet (owner: not the deal's name as the title). The
 * deal's tiers are the picker (the one you get turns plum, the ones above your group step back, a tap on one sets the
 * group to its size), the group size under them, then "Deal sichern". Claiming holds a spot for 15 minutes from anywhere,
 * so a plain button is enough; the deliberate hold comes at the bar. Success replaces the sheet with the claim screen.
 */
export function RedeemSheet() {
  const [offer] = useState(currentOffer);
  const { at } = useLocalSearchParams<{ at?: string }>();
  const router = useRouter();
  const claim = useMutation(api.redemptions.claim);
  const gate = useGate();
  const [size, setSize] = useState(offer?.tiers[0]?.minGroupSize ?? 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [wasTop, setWasTop] = useState(false);
  const [cheer, setCheer] = useState(0);
  // Its own haptic follows the step's select tick, in the frame the light starts across the row.
  useEffect(() => {
    if (cheer) haptic.crowd();
  }, [cheer]);
  // A deal was opened to redeem; claiming it is counted from its own row (`trackUse`: once per session).
  useEffect(() => {
    if (offer) trackUse('dealOpen');
  }, [offer]);

  if (!offer) {
    // Only an event's or a place's own page, never any path a link could carry.
    const back = at && /^\/[ep]\/[\w-]+$/.test(at) ? at : null;
    return (
      <Sheet
        title={t('redeem.goneTitle')}
        body={t('redeem.gone')}
        actions={<Button label={t(back ? 'redeem.goneBack' : 'common.toFeed')} icon="deal" onPress={() => router.replace((back ?? '/') as Href)} />}
      />
    );
  }

  const tier = pickTier(offer.tiers, size);
  // "Ganze Bande": the group just stepped up onto the top tier of a deal with more than one.
  const top = offer.tiers.length > 1 && tier?.minGroupSize === Math.max(...offer.tiers.map((x) => x.minGroupSize));
  if (top !== wasTop) {
    setWasTop(top);
    if (top) setCheer(cheer + 1);
  }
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
      const code = errorCode(e);
      // The age sheet fixes it; the guest comes back through the deal.
      if (code === 'age needed') return router.replace('/age?from=deal' as Href);
      // The session ended while the sheet was open: sign in over it, then tap again.
      if (code === 'not signed in') {
        setBusy(false);
        gate('deal');
        return;
      }
      haptic.error();
      setError(redeemError(code));
      setBusy(false);
    }
  };
  // A tap on a tier is the same step as the stepper's: one selection haptic.
  const pick = (next: number) => {
    // The tier the group already gets: a tap on it never shrinks the group to its minimum.
    if (busy || next === size || next === tier?.minGroupSize) return;
    haptic.select();
    setSize(next);
  };

  return (
    <Sheet
      // Fixed words: the plum row says what the group gets, and only colours change on a pick.
      title={t('redeem.title')}
      // A brand's round: its logo beside the question, and who pays after the deal's name.
      art={offer.brand ? <CampaignLogo look={offer.brand} size="lg" /> : undefined}
      body={offer.brand ? `${offer.title} · ${t('campaign.guest.by', { brand: offer.brand.name })}` : offer.title}
      // A group below the first tier: why the button is off, on the line the sheet keeps free anyway.
      status={error ? { text: error, error: true } : { text: tier ? undefined : t('redeem.tooSmall', { count: offer.tiers[0]?.minGroupSize ?? 0 }) }}
      actions={<Button label={t('redeem.action')} icon="deal" disabled={!tier} busy={busy} onPress={go} />}
      footnote={[t('redeem.hold'), offer.terms.join(' · '), offer.finePrint].filter(Boolean).join('\n')}>
      <DealTiers tiers={offer.ad ? offer.tiers.map((x) => ({ ...x, pill: t('campaign.guest.ad') })) : offer.tiers} picked={tier?.minGroupSize} reach={size} onPick={pick} cheer={cheer} look={offer.brand} />
      <Section>
        <ListRow
          title={t('redeem.group')}
          trailing={
            <Stepper
              value={size}
              max={MAX_GROUP}
              onChange={setSize}
              label={t('redeem.title')}
              fewer={t('redeem.fewer')}
              more={t('redeem.more')}
              disabled={busy}
            />
          }
        />
      </Section>
    </Sheet>
  );
}
