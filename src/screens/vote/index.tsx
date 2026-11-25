import { useMutation, useQuery } from 'convex/react';
import { Stack, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { DetailState } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, MaxContentWidth, radius, space, touchTarget, type, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { formatPrice, formatShort } from '@/utils/format';
import { guestToken, saveName, savedName } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { shareLink } from '@/utils/share';

/** Guest vote page (docs/tech/SHARING.md, option A). Works on web without an account or install. */
export function VotePage({ token }: { token: string }) {
  const router = useRouter();
  const brand = useBrand();
  const [me] = useState(guestToken);
  const plan = useQuery(api.plans.get, { token, guestToken: me });
  const castVote = useMutation(api.plans.vote);
  const [name, setName] = useState(savedName);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);

  if (!plan) {
    return (
      <DetailState
        loading={plan === undefined}
        notFound={{ title: t('vote.notFound'), back: t('common.back'), onBack: () => router.replace('/') }}
      />
    );
  }

  const open = plan.status === 'open';
  const vote = async (eventId: Id<'events'>) => {
    if (!open) return;
    if (!name.trim()) {
      haptic.error();
      setMessage({ text: t('vote.nameMissing'), error: true });
      return nameRef.current?.focus();
    }
    haptic.select();
    try {
      await castVote({ token, guestToken: me, displayName: name, eventId });
      saveName(name.trim());
      setMessage({ text: t('vote.voted') });
    } catch {
      haptic.error();
      setMessage({ text: t('vote.error'), error: true });
    }
  };

  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title: t('vote.title'), headerTitle: '' }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.xl, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        <View style={{ gap: space.sm }}>
          <ThemedText variant="display" accessibilityRole="header">
            {t('vote.headline')}
          </ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel">
            {open ? t('vote.intro') : t('vote.closed')}
          </ThemedText>
        </View>

        {open ? (
          <View style={{ gap: space.xs }}>
            <ThemedText variant="label" nativeID="vote-name">
              {t('vote.name')}
            </ThemedText>
            <TextInput
              ref={nameRef}
              value={name}
              onChangeText={setName}
              placeholder={t('vote.namePlaceholder')}
              placeholderTextColor={colors.tertiaryLabel}
              accessibilityLabelledBy="vote-name"
              aria-label={t('vote.name')}
              autoComplete="given-name"
              autoCapitalize="words"
              maxLength={30}
              returnKeyType="done"
              style={[
                type.body,
                {
                  minHeight: touchTarget,
                  paddingHorizontal: space.lg,
                  borderRadius: radius.md,
                  borderCurve: 'continuous',
                  backgroundColor: colors.fill,
                  color: colors.label,
                },
              ]}
            />
          </View>
        ) : null}

        <View style={{ gap: space.md }}>
          {plan.options.map((o) => {
            const mine = plan.myVote === o._id;
            const price = formatPrice(o);
            return (
              <Touchable
                key={o._id}
                onPress={() => vote(o._id)}
                disabled={!open}
                accessibilityRole="radio"
                accessibilityState={{ checked: mine, disabled: !open }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  padding: space.lg,
                  borderRadius: radius.xl,
                  borderCurve: 'continuous',
                  backgroundColor: mine ? brand.accentContainer : colors.surface,
                }}>
                <View style={{ flex: 1, gap: space.xs }}>
                  <ThemedText variant="subhead" tone={mine ? 'onAccentContainer' : 'secondaryLabel'} style={{ fontVariant: ['tabular-nums'] }}>
                    {[formatShort(o.startsAt), o.placeName].filter(Boolean).join(' · ')}
                  </ThemedText>
                  <ThemedText
                    variant="headline"
                    tone={mine ? 'onAccentContainer' : 'label'}
                    style={o.cancelled ? { textDecorationLine: 'line-through' } : undefined}>
                    {o.title}
                  </ThemedText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                    {o.cancelled ? <Badge label={t('event.cancelled')} /> : null}
                    {price != null ? <Badge label={price} /> : null}
                    {o.deal ? <Badge label={t('feed.deal', { count: o.deal.minGroupSize, perk: o.deal.perk })} /> : null}
                  </View>
                  <ThemedText variant="caption" tone={mine ? 'onAccentContainer' : 'secondaryLabel'}>
                    {o.voters.length ? `${o.voters.length} · ${o.voters.join(', ')}` : t('vote.noVotes')}
                  </ThemedText>
                </View>
                <Icon name={mine ? 'checked' : 'unchecked'} color={mine ? brand.accent : colors.tertiaryLabel} />
              </Touchable>
            );
          })}
        </View>

        {message ? (
          <ThemedText variant="subhead" tone={message.error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion="polite">
            {message.text}
          </ThemedText>
        ) : null}

        <Button variant="tonal" icon="share" label={t('action.share')} onPress={() => shareLink(`/v/${token}`, t('vote.shareTitle'))} />
      </ScrollView>
    </ThemedView>
  );
}
