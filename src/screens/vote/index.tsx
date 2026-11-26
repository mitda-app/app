import { useAuthToken } from '@convex-dev/auth/react';
import { useConvexAuth, useQuery } from 'convex/react';
import { Stack, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import type { Id } from '@convex/_generated/dataModel';
import { Badge } from '@/components/badge';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { DetailState } from '@/components/screen-state';
import { SignIn } from '@/components/sign-in';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import {
  BRAND_BODY_FONT,
  BRAND_BODY_FONT_BOLD,
  brandSurface,
  colors,
  MaxContentWidth,
  radius,
  space,
  touchTarget,
  type,
  useBrand,
} from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useNudge } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { formatPrice, formatShort } from '@/utils/format';
import { guestToken, saveName, savedName } from '@/utils/guest';
import { haptic } from '@/utils/haptics';
import { shareLink } from '@/utils/share';
import { postVote } from '@/utils/site';

// Web is a brand surface (BRAND.md "Reference look": flamingo poster, DM Sans body). In the app the screen stays native.
const web = process.env.EXPO_OS === 'web';
const body: TextStyle | undefined = web ? { fontFamily: BRAND_BODY_FONT } : undefined;
const bold: TextStyle | undefined = web ? { fontFamily: BRAND_BODY_FONT_BOLD } : undefined;
// Plain web CSS: react-native-web passes it through. Typed loosely because RN's ViewStyle has no gradients.
const webOnly = (style: Record<string, unknown>) => style as ViewStyle;

/** Soft sign-up prompt after voting (SHARING.md): concrete benefits, never a wall. */
function SignUpPrompt() {
  const [open, setOpen] = useState(false);
  return (
    <View
      style={{
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.surface,
      }}>
      <ThemedText variant="headline" style={bold}>
        {t('vote.promptTitle')}
      </ThemedText>
      {[t('vote.promptResult'), t('vote.promptReminder'), t('vote.promptDeals')].map((line) => (
        <View key={line} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <Icon name="checked" size="inline" color={colors.secondaryLabel} />
          <ThemedText variant="subhead" style={[body, { flex: 1 }]}>
            {line}
          </ThemedText>
        </View>
      ))}
      {open ? <SignIn /> : <Button variant="tonal" icon="account" label={t('vote.promptCta')} onPress={() => setOpen(true)} />}
    </View>
  );
}

/** Guest vote page (docs/tech/SHARING.md, option A). Works on web without an account or install. */
export function VotePage({ token }: { token: string }) {
  const router = useRouter();
  const brand = useBrand();
  const [me] = useState(guestToken);
  const plan = useQuery(api.plans.get, { token, guestToken: me });
  const { isAuthenticated } = useConvexAuth();
  const accessToken = useAuthToken();
  const [name, setName] = useState(savedName);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [voted, setVoted] = useState(false);
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null);
  const nudge = useNudge();
  const { age } = useAge();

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
    const error = await postVote({ token, guestToken: me, displayName: name, eventId }, accessToken);
    if (error) {
      haptic.error();
      setMessage({ text: error === 'rate limited' ? t('vote.rateLimited') : error === 'plan closed' ? t('vote.closed') : t('vote.error'), error: true });
      return;
    }
    saveName(name.trim());
    setVoted(true);
    setMessage({ text: t('vote.voted') });
    nudge('vote');
  };

  const selectedBg = web ? brandSurface.cardSelected : brand.accentContainer;
  const selectedFg = web ? 'label' : 'onAccentContainer';
  const checkColor = web ? brandSurface.blue : brand.accent;

  return (
    <ThemedView
      style={[{ flex: 1 }, web && webOnly({ backgroundImage: brandSurface.gradient, backgroundColor: brandSurface.flamingo, overflow: 'hidden' })]}
      // @ts-expect-error react-native-web prop: sets data-brand, which switches semantic colours to ink-on-pink (global.css)
      dataSet={web ? { brand: 'surface' } : undefined}>
      {/* The web page is the poster: no app header on top of it. Browser back works. */}
      <Stack.Screen options={{ title: t('vote.title'), headerTitle: '', headerShown: !web }} />
      {web ? (
        <>
          <View
            aria-hidden
            pointerEvents="none"
            style={webOnly({ position: 'absolute', right: -80, top: -100, width: 320, height: 320, borderRadius: radius.full, backgroundImage: brandSurface.sphere })}
          />
          <View
            aria-hidden
            pointerEvents="none"
            style={webOnly({ position: 'absolute', right: '12%', bottom: 40, width: 96, height: 96, borderRadius: radius.full, backgroundImage: brandSurface.sphereBlue })}
          />
        </>
      ) : null}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: space.lg,
          paddingTop: web ? space.xxl : space.lg,
          paddingBottom: space.xxxl,
          gap: space.xl,
          maxWidth: MaxContentWidth,
          width: '100%',
          alignSelf: 'center',
        }}>
        <View style={{ gap: space.sm }}>
          {web ? (
            <Touchable accessibilityRole="link" accessibilityLabel="mitda" onPress={() => router.push('/')} style={{ alignSelf: 'flex-start', marginBottom: space.lg }}>
              {/* The poster is always flamingo, so always the light (ink) wordmark. */}
              <BrandMark kind="wordmark" size={112} scheme="light" />
            </Touchable>
          ) : null}
          <ThemedText variant="display" accessibilityRole="header">
            {t('vote.headline')}
          </ThemedText>
          <ThemedText variant={web ? 'body' : 'subhead'} tone="secondaryLabel" style={body}>
            {open ? t('vote.intro') : t('vote.closed')}
          </ThemedText>
        </View>

        {open ? (
          <View style={{ gap: space.xs }}>
            <ThemedText variant="label" nativeID="vote-name" style={bold}>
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
                body,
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

        <View style={{ gap: space.md }} accessibilityRole="radiogroup">
          {plan.options.map((o) => {
            const mine = plan.myVote === o._id;
            const price = formatPrice(o);
            // The plan's deal follows its planner; a guest known to be too young gets the alcohol-free variant.
            const deal = o.deal && dealFor(o.deal, age)?.deal;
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
                  backgroundColor: mine ? selectedBg : colors.surface,
                }}>
                <View style={{ flex: 1, gap: space.xs }}>
                  <ThemedText variant="subhead" tone={mine ? selectedFg : 'secondaryLabel'} style={[body, { fontVariant: ['tabular-nums'] }]}>
                    {[formatShort(o.startsAt), o.placeName].filter(Boolean).join(' · ')}
                  </ThemedText>
                  <ThemedText
                    variant="headline"
                    tone={mine ? selectedFg : 'label'}
                    style={[bold, o.cancelled ? { textDecorationLine: 'line-through' } : undefined]}>
                    {o.title}
                  </ThemedText>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
                    {o.cancelled ? <Badge label={t('event.cancelled')} /> : null}
                    {price != null ? <Badge label={price} /> : null}
                    {deal ? <Badge label={t('feed.deal', { count: deal.minGroupSize, perk: deal.perk })} /> : null}
                  </View>
                  <ThemedText variant="caption" tone={mine ? selectedFg : 'secondaryLabel'} style={body}>
                    {o.voters.length ? `${o.voters.length} · ${o.voters.join(', ')}` : t('vote.noVotes')}
                  </ThemedText>
                </View>
                <Icon name={mine ? 'checked' : 'unchecked'} color={mine ? checkColor : colors.tertiaryLabel} />
              </Touchable>
            );
          })}
        </View>

        {message ? (
          <ThemedText variant="subhead" tone={message.error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion="polite" style={body}>
            {message.text}
          </ThemedText>
        ) : null}

        {/* Web keeps the inline prompt; the app shows the nudge sheet instead (useNudge). */}
        {web && (voted || plan.myVote) && !isAuthenticated ? <SignUpPrompt /> : null}

        <Button
          variant={web ? 'filled' : 'tonal'}
          icon="share"
          label={t('action.share')}
          onPress={() => shareLink(`/v/${token}`, t('vote.shareTitle'))}
        />
      </ScrollView>
    </ThemedView>
  );
}
