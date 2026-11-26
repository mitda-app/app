import { useAuthToken } from '@convex-dev/auth/react';
import { useConvexAuth, useQuery } from 'convex/react';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View, type TextStyle, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import type { Id } from '@convex/_generated/dataModel';
import { Badge } from '@/components/badge';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { Field, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { LegalNote } from '@/components/legal';
import { pageContent, PageTitle } from '@/components/page';
import { DetailState } from '@/components/screen-state';
import { SignUpPrompt } from '@/components/sign-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { BRAND_BODY_FONT, BRAND_BODY_FONT_BOLD, brandSurface, colors, radius, space, useBrand } from '@/constants/theme';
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

/** Guest vote page (docs/tech/SHARING.md, option A). Works on web without an account or install. */
export function VotePage({ token }: { token: string }) {
  const router = useRouter();
  const brand = useBrand();
  const toast = useToast();
  const [me] = useState(guestToken);
  const plan = useQuery(api.plans.get, { token, guestToken: me });
  const { isAuthenticated } = useConvexAuth();
  const accessToken = useAuthToken();
  const [name, setName] = useState(savedName);
  const [nameMissing, setNameMissing] = useState(false);
  const [error, setError] = useState<string>();
  const [voted, setVoted] = useState(false);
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
    setError(undefined);
    if (!name.trim()) {
      haptic.error();
      return setNameMissing(true);
    }
    const failed = await postVote({ token, guestToken: me, displayName: name, eventId }, accessToken);
    if (failed) {
      haptic.error();
      return setError(failed === 'rate limited' ? t('vote.rateLimited') : failed === 'plan closed' ? t('vote.closed') : t('vote.error'));
    }
    // One haptic per vote, when it has landed and the check moves.
    haptic.success();
    saveName(name.trim());
    setVoted(true);
    toast.show(t('vote.voted'));
    nudge('vote');
  };
  const share = async () => {
    // `shareLink` fires the haptic of a copy itself.
    if ((await shareLink(`/v/${token}`, t('vote.shareTitle'))) === 'copied') toast.show(t('action.copied'));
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
      {/* Not `Page`: the poster background sits behind the scroll view. Same column as every page. */}
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={pageContent}>
        <PageTitle
          title={t('vote.headline')}
          eyebrow={
            web ? (
              <Touchable accessibilityRole="link" accessibilityLabel="mitda" onPress={() => router.push('/')} style={{ alignSelf: 'flex-start', marginBottom: space.lg }}>
                {/* The poster is always flamingo, so always the light (ink) wordmark. */}
                <BrandMark kind="wordmark" size={112} scheme="light" />
              </Touchable>
            ) : undefined
          }>
          <ThemedText tone="secondaryLabel" style={body}>
            {open ? t('vote.intro') : t('vote.closed')}
          </ThemedText>
        </PageTitle>

        {open ? (
          <Section>
            <Field
              label={t('vote.name')}
              value={name}
              onChangeText={(next) => {
                setName(next);
                setNameMissing(false);
              }}
              placeholder={t('vote.namePlaceholder')}
              autoCapitalize="words"
              maxLength={30}
              error={nameMissing ? t('vote.nameMissing') : undefined}
            />
          </Section>
        ) : null}

        <View style={{ gap: space.md }}>
          <StatusLine text={error} error />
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
                  // `Touchable` fades the background, so the pick changes colour instead of snapping.
                  style={[cardSurface, { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, backgroundColor: mine ? selectedBg : colors.surface }]}>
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
        </View>

        {/* Web keeps the inline prompt; the app shows the nudge sheet instead (useNudge). */}
        {web && (voted || plan.myVote) && !isAuthenticated ? (
          <SignUpPrompt
            title={t('vote.promptTitle')}
            lines={[t('vote.promptResult'), t('vote.promptCrew'), t('vote.promptDeals')]}
            cta={t('vote.promptCta')}
            fonts={{ body, bold }}
          />
        ) : null}

        <Button variant={web ? 'filled' : 'tonal'} icon="share" label={t('action.share')} onPress={share} />
        {/* Guests type their name here without an account: say where the data rules are. */}
        <LegalNote style={body} />
      </ScrollView>
    </ThemedView>
  );
}
