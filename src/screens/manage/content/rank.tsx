import { useMutation, useQuery } from 'convex/react';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { OVERRIDES, type Hype, type HypeOverride } from '@convex/lib/hype';
import { TIERS, type Tier } from '@convex/lib/rank';
import { Button } from '@/components/button';
import { Field, Section } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { slide } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

const OPTIONS = [{ options: (['place', ...TIERS] as const).map((value) => ({ value, label: t(`manage.admin.tier.${value}`) })) }];
export const HYPE_OPTIONS = [{ options: (['auto', ...OVERRIDES] as const).map((value) => ({ value, label: t(`manage.admin.hype.${value}`) })) }];
const age = (text: string) => (text.trim() === '' ? null : Number(text));

/**
 * Admins only, inside the event form: the event's own tier and the ages it suits best (docs/tech/RANKING.md).
 * Saved on its own (admin.rankEvent), so a venue's save never touches it.
 */
export function RankSection({
  event,
}: {
  event: { _id: string; tier: Tier | null; fitAgeMin: number | null; fitAgeMax: number | null; hype: Hype | null; hypeOverride: HypeOverride | null };
}) {
  const isAdmin = useQuery(api.manage.myOrganizers)?.isAdmin;
  const rankEvent = useMutation(api.admin.rankEvent);
  const [tier, setTier] = useState<Tier | 'place'>(event.tier ?? 'place');
  const [from, setFrom] = useState(event.fitAgeMin?.toString() ?? '');
  const [to, setTo] = useState(event.fitAgeMax?.toString() ?? '');
  const [hype, setHype] = useState<HypeOverride | 'auto'>(event.hypeOverride ?? 'auto');
  const { busy, error, run } = useRun();
  if (!isAdmin) return null;

  const save = () => run(() => rankEvent({ eventId: event._id as Id<'events'>, tier: tier === 'place' ? null : tier, fitAgeMin: age(from), fitAgeMax: age(to), hypeOverride: hype === 'auto' ? null : hype }), t('manage.admin.saved'));
  const edit = (set: (v: string) => void) => (v: string) => set(v.replace(/\D/g, ''));

  return (
    <>
      <Section title={t('manage.admin.tier.title')} footer={t('manage.admin.tier.hint')}>
        <View style={{ padding: space.lg, alignItems: 'flex-start' }}>
          <MenuPill
            label={t(`manage.admin.tier.${tier}`)}
            active={tier !== 'place'}
            sections={OPTIONS}
            selected={[tier]}
            onSelect={(v) => setTier(v as Tier | 'place')}
          />
        </View>
      </Section>
      <Section title={t('manage.admin.tier.fitAge')} footer={t('manage.admin.tier.fitAgeHint')}>
        <Field label={t('manage.admin.tier.fitAgeMin')} value={from} onChangeText={edit(setFrom)} keyboardType="number-pad" maxLength={2} />
        <Field label={t('manage.admin.tier.fitAgeMax')} value={to} onChangeText={edit(setTo)} keyboardType="number-pad" maxLength={2} />
      </Section>
      <HypeSection computed={event.hype} value={hype} onChange={setHype} />
      <View style={{ gap: space.sm }}>
        <StatusLine text={error} error />
        {/* An error line makes room above: the button glides down instead of jumping. */}
        <Animated.View layout={slide}>
          <Button variant="tonal" label={t('manage.admin.tier.save')} onPress={save} busy={busy} />
        </Animated.View>
      </View>
    </>
  );
}

/** Admins only: the social-proof label, automatic or forced (docs/tech/HYPE.md). Shared by the event and the place form. */
export function HypeSection({ computed, value, onChange }: { computed: Hype | null; value: HypeOverride | 'auto'; onChange: (v: HypeOverride | 'auto') => void }) {
  return (
    <Section title={t('manage.admin.hype.title')} footer={t('manage.admin.hype.hint', { now: t(`manage.admin.hype.${computed ?? 'none'}`) })}>
      <View style={{ padding: space.lg, alignItems: 'flex-start' }}>
        <MenuPill label={t(`manage.admin.hype.${value}`)} active={value !== 'auto'} sections={HYPE_OPTIONS} selected={[value]} onSelect={(v) => onChange(v as HypeOverride | 'auto')} />
      </View>
    </Section>
  );
}
