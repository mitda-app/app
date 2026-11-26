// Shared by the event, deal and series forms.
import { useQuery } from 'convex/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { ChoiceChips, Field, MoneyField, Section, SwitchRow } from '@/components/form';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { ThemedText } from '@/components/themed-text';
import { colors, radius, space } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { Page } from '../page';

/** The organizer's places for the place chips; undefined while loading. */
export function usePlaces(org: string) {
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  return useQuery(api.manage.home, { organizerId: org, now })?.places;
}
export type Places = NonNullable<ReturnType<typeof usePlaces>>;

export function confirm(question: string, action: string, onConfirm: () => void) {
  if (process.env.EXPO_OS === 'web') {
    if (window.confirm(question)) onConfirm();
    return;
  }
  Alert.alert(question, undefined, [
    { text: t('account.cancel'), style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

/** Busy / error state of a form plus `run`: a mutation with the usual haptics and error text. Resolves to whether it worked. */
export function useRun() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async <T,>(call: () => Promise<T>, then?: (result: T) => void) => {
    setBusy(true);
    setError(undefined);
    try {
      const result = await call();
      haptic.success();
      then?.(result);
      return true;
    } catch (e) {
      haptic.error();
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };
  /** A check the form fails before calling the server. */
  const fail = (message: string) => {
    haptic.error();
    setError(message);
  };
  return { busy, error, setError, run, fail };
}

/** Whether the form differs from what it started with; `snapshot` is its state as one string. Feeds `useLeaveGuard`. */
export function useDirty(snapshot: string) {
  const [initial] = useState(snapshot);
  return snapshot !== initial;
}

/**
 * Top of a form whose item is in review or was rejected: the admin's reason and what happens next.
 * Saving a rejected item resubmits it (convex/manage.ts), so the form's submit button is the action.
 */
export function ReviewNotice({ review, note }: { review: 'pending' | 'rejected' | null | undefined; note?: string | null }) {
  if (!review) return null;
  const rejected = review === 'rejected';
  return (
    <View
      accessibilityRole={rejected ? 'alert' : undefined}
      style={{
        flexDirection: 'row',
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.surface,
        borderWidth: rejected ? 1 : 0,
        borderColor: colors.destructive,
      }}>
      <Icon name={rejected ? 'warning' : 'time'} color={rejected ? colors.destructive : colors.secondaryLabel} />
      <View style={{ flex: 1, gap: space.xs }}>
        <ThemedText variant="headline" accessibilityRole="header">
          {t(rejected ? 'manage.content.rejectedTitle' : 'manage.content.pendingTitle')}
        </ThemedText>
        {rejected && note ? <ThemedText>{note}</ThemedText> : null}
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t(rejected ? 'manage.content.rejectedHint' : 'manage.content.pendingHint')}
        </ThemedText>
      </View>
    </View>
  );
}

export type Outcome = 'published' | 'pending' | 'draft';
/** What a create / update mutation's return means for the venue. */
export const outcomeOf = (r: { status?: string; review: string | null }): Outcome =>
  r.review === 'pending' ? 'pending' : r.status === 'draft' ? 'draft' : 'published';

/** Shown instead of the form after a submit: live, waiting for review, or saved as draft. */
export function Done({ outcome }: { outcome: Outcome }) {
  const router = useRouter();
  return (
    <Page title="">
      <Message
        icon={outcome === 'pending' ? 'time' : 'checked'}
        title={t(`manage.content.done.${outcome}`)}
        body={t(`manage.content.doneBody.${outcome}`)}
        action={{ label: t('manage.content.ok'), onPress: () => router.back() }}
      />
    </Page>
  );
}

/** Optional single choice: tapping the selected chip clears it. */
export function PickOne<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
}) {
  return <ChoiceChips options={options} value={value === undefined ? [] : [value]} onChange={(v) => onChange(v.at(-1))} />;
}

/** Single choice among the organizer's places. */
export function PlaceChips({ places, value, onChange }: { places: Places; value: string | undefined; onChange: (placeId: string) => void }) {
  return (
    <Section title={t('manage.content.place')}>
      <ChoiceChips
        single
        options={places.map((p) => ({ value: p._id as string, label: p.name }))}
        value={value === undefined ? [] : [value]}
        onChange={([placeId]) => onChange(placeId)}
      />
    </Section>
  );
}

// --- The fields an event and a series share ---

type Setting = 'indoor' | 'outdoor' | 'mixed';
export type Details = {
  title: string;
  placeId: string | undefined;
  categories: string[];
  setting: Setting;
  isFree: boolean;
  priceMin: number | undefined;
  priceMax: number | undefined;
  ageMin: number | undefined;
  ageMax: number | undefined;
  ticketUrl: string;
};
type Source = {
  title: string;
  placeId?: string | null;
  categories: string[];
  setting: Setting;
  isFree: boolean;
  priceMin?: number | null;
  priceMax?: number | null;
  ageMin?: number | null;
  ageMax?: number | null;
  ticketUrl?: string | null;
};

/** Form state from an existing event / series (queries carry null for unset fields), or the empty form. */
export const detailsOf = (s: Source | undefined, places: Places): Details => ({
  title: s?.title ?? '',
  // Only a new item gets the single place preselected; an existing one without a place keeps none.
  placeId: s ? (s.placeId ?? undefined) : places.length === 1 ? places[0]._id : undefined,
  categories: s?.categories ?? [],
  setting: s?.setting ?? 'indoor',
  isFree: s?.isFree ?? false,
  priceMin: s?.priceMin ?? undefined,
  priceMax: s?.priceMax ?? undefined,
  ageMin: s?.ageMin ?? undefined,
  ageMax: s?.ageMax ?? undefined,
  ticketUrl: s?.ticketUrl ?? '',
});

/** Mutation args: unset optionals are undefined, which Convex leaves out. */
/** The age range is upside down: the forms fail with 'manage.error.badAge' before calling the server. */
export const badAges = (d: Details) => d.ageMin !== undefined && d.ageMax !== undefined && d.ageMax < d.ageMin;

export const detailArgs = (d: Details) => ({ ...d, ticketUrl: d.ticketUrl.trim() || undefined });

const CATEGORIES = ['quiz', 'music', 'party', 'culture', 'sport', 'games', 'activity', 'market'];
const SETTINGS = (['indoor', 'outdoor', 'mixed'] as const).map((value) => ({ value, label: t(`setting.${value}`) }));
const AGES = [16, 18, 21];
const MAX_AGES = [15, 17, 20];

/** The optional event fields behind "Mehr Angaben". */
export function MoreDetails({ d, set }: { d: Details; set: (patch: Partial<Details>) => void }) {
  // Known values plus what the item already has, so saving never drops one we have no chip for.
  const categories = [...new Set([...CATEGORIES, ...d.categories])].map((value) => ({ value, label: t(`category.${value}`, { defaultValue: value }) }));
  const ages = [...new Set([...AGES, ...(d.ageMin === undefined ? [] : [d.ageMin])])].map((age) => ({ value: age, label: t('feed.age', { age }) }));
  const maxAges = [...new Set([...MAX_AGES, ...(d.ageMax === undefined ? [] : [d.ageMax])])].map((age) => ({ value: age, label: t('manage.content.ageTo', { age }) }));
  return (
    <>
      <Section title={t('manage.content.categories')}>
        <ChoiceChips options={categories} value={d.categories} onChange={(next) => set({ categories: next })} />
      </Section>
      <Section title={t('manage.content.setting')}>
        <View style={{ padding: space.lg }}>
          <Segmented options={SETTINGS} value={d.setting} onChange={(setting) => set({ setting })} />
        </View>
      </Section>
      <Section title={t('manage.content.entry')}>
        <SwitchRow label={t('manage.content.free')} value={d.isFree} onValueChange={(isFree) => set({ isFree })} />
        {d.isFree ? null : <MoneyField label={t('manage.content.priceMin')} cents={d.priceMin} onChange={(priceMin) => set({ priceMin })} />}
        {d.isFree ? null : <MoneyField label={t('manage.content.priceMax')} cents={d.priceMax} onChange={(priceMax) => set({ priceMax })} />}
      </Section>
      <Section title={t('manage.content.ageMin')}>
        <PickOne options={ages} value={d.ageMin} onChange={(ageMin) => set({ ageMin })} />
      </Section>
      <Section title={t('manage.content.ageMax')}>
        <PickOne options={maxAges} value={d.ageMax} onChange={(ageMax) => set({ ageMax })} />
      </Section>
      <Section>
        <Field
          label={t('manage.content.ticketUrl')}
          value={d.ticketUrl}
          onChangeText={(ticketUrl) => set({ ticketUrl })}
          placeholder="https://"
          keyboardType="url"
          autoCapitalize="none"
          maxLength={500}
        />
      </Section>
    </>
  );
}
