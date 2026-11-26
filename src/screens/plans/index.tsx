import { useConvexAuth, useQuery } from 'convex/react';
import { Link, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Badge } from '@/components/badge';
import { Icon } from '@/components/icon';
import { Message } from '@/components/screen-state';
import { ScreenTitle, useTitleInset } from '@/components/screen-title';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, MaxContentWidth, radius, space, tabBarInset } from '@/constants/theme';
import { t } from '@/i18n';
import { formatShort } from '@/utils/format';
import { rememberedPlans } from '@/utils/guest';

/** "Pläne" tab: plans you started, with live vote counts. Works without an account (tokens kept on the device). */
export function PlansScreen() {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const paddingTop = useTitleInset();
  // Tabs stay mounted, so re-read on focus to pick up a plan made in the feed meanwhile.
  const [tokens, setTokens] = useState(rememberedPlans);
  useFocusEffect(
    useCallback(() => {
      const next = rememberedPlans();
      setTokens((prev) => (prev.join() === next.join() ? prev : next));
    }, []),
  );
  const plans = useQuery(api.plans.mine, { tokens });

  return (
    <ThemedView style={{ flex: 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, paddingTop, paddingBottom: space.lg + tabBarInset, gap: space.lg, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        <ScreenTitle>{t('plans.hero')}</ScreenTitle>

        {plans === undefined ? (
          <View style={{ gap: space.md }}>
            <Skeleton height={72} />
            <Skeleton height={72} />
          </View>
        ) : plans.length === 0 ? (
          <Message
            icon="hand"
            title={t('plans.emptyTitle')}
            body={t('plans.empty')}
            action={{ label: t('plans.toFeed'), onPress: () => router.navigate('/') }}
          />
        ) : (
          // Grouped rows: one surface, hairline separators (not a card per row).
          <View style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.surface }}>
            {plans.map((plan, i) => (
              <Link key={plan.token} href={{ pathname: '/v/[token]', params: { token: plan.token } }} asChild>
                <Touchable
                  row
                  accessibilityRole="link"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space.md,
                    paddingVertical: space.md,
                    paddingHorizontal: space.lg,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: colors.separator,
                  }}>
                  <View style={{ flex: 1, gap: space.xxs }}>
                    <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                      {[plan.options[0] ? formatShort(plan.options[0].startsAt) : null, t('plans.voters', { count: plan.voters })]
                        .filter(Boolean)
                        .join(' · ')}
                    </ThemedText>
                    <ThemedText variant="headline" numberOfLines={2}>
                      {plan.options.map((o) => o.title).join(' · ')}
                    </ThemedText>
                  </View>
                  {plan.status === 'locked' ? <Badge label={t('plans.closed')} muted /> : null}
                  <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
                </Touchable>
              </Link>
            ))}
          </View>
        )}

        {plans && plans.length > 0 && !isAuthenticated ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('plans.signInHint')}
          </ThemedText>
        ) : null}
      </ScrollView>
    </ThemedView>
  );
}
