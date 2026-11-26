import { useQuery } from 'convex/react';
import { Link, Stack, useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { DealBox } from '@/components/deal-box';
import { Icon } from '@/components/icon';
import { DealSticker, KindPill, Media, PhotoCredit } from '@/components/media';
import { DetailState } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, MaxContentWidth, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { formatDate, formatLong, formatPrice } from '@/utils/format';
import { usePlanTray } from '@/utils/plan-tray';
import { openInMaps, shareLink } from '@/utils/share';
import { addToPlan } from '@/screens/feed/event-card';

export function EventDetail({ id }: { id: string }) {
  const router = useRouter();
  const event = useQuery(api.events.get, { id });
  const [copied, setCopied] = useState(false);
  const inPlan = usePlanTray().includes(id);
  const { age } = useAge();
  if (!event) {
    return (
      <DetailState
        loading={event === undefined}
        notFound={{ title: t('common.notFound'), back: t('common.back'), onBack: () => router.replace('/') }}
      />
    );
  }

  const price = formatPrice(event);
  const source = event.source === 'sample' ? t('event.sourceSample') : event.source;
  const live = !event.cancelled;
  // The sticker follows what the deal box shows this viewer (docs/tech/AGE.md).
  const deal = event.deal ? dealFor(event.deal, age)?.deal : undefined;
  const tier = deal ? [...deal.tiers].sort((x, y) => x.minGroupSize - y.minGroupSize)[0] : undefined;

  return (
    <ThemedView style={{ flex: 1 }}>
      {/* Title stays set for back labels and the web tab; the content hero shows it instead of the bar. */}
      <Stack.Screen options={{ title: event.title, headerTitle: '' }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, gap: space.xl, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        {/* Same order as the card: picture → title → when and where → small facts. */}
        {event.noImage ? null : (
          <Media image={event.image} credit={event.credit} kind="event" seed={event._id} categories={event.categories} aspect={16 / 9} rounded>
            <KindPill kind="event" onMedia />
            {tier && live ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
          </Media>
        )}
        <View style={{ gap: space.md }}>
          {event.noImage ? <KindPill kind="event" /> : null}
          {event.cancelled ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="cancelled" size="inline" color={colors.destructive} />
              <ThemedText variant="label" tone="destructive">
                {t('event.cancelled')}
              </ThemedText>
            </View>
          ) : null}
          <ThemedText
            variant="display"
            accessibilityRole="header"
            style={event.cancelled ? { textDecorationLine: 'line-through' } : undefined}>
            {event.title}
          </ThemedText>
          <View style={{ gap: space.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget - space.md }}>
              <Icon name="calendar" color={colors.secondaryLabel} />
              <ThemedText variant="headline" selectable style={{ flex: 1 }}>
                {formatLong(event.startsAt)}
              </ThemedText>
            </View>
            {event.place ? (
              <Link href={{ pathname: '/p/[id]', params: { id: event.place._id } }} asChild>
                <Touchable accessibilityRole="link" style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget }}>
                  <Icon name="place" color={colors.secondaryLabel} />
                  <View style={{ flex: 1 }}>
                    <ThemedText variant="headline">{event.place.name}</ThemedText>
                    <ThemedText variant="subhead" tone="secondaryLabel">
                      {event.place.address}
                    </ThemedText>
                  </View>
                  <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
                </Touchable>
              </Link>
            ) : null}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {price != null ? <Badge label={price} /> : null}
            {event.ageMin != null ? <Badge label={t('feed.age', { age: event.ageMin })} /> : null}
            {event.ageMax != null ? <Badge label={t('feed.ageMax', { age: event.ageMax })} /> : null}
            <Badge label={t(`setting.${event.setting}`)} />
            {event.categories.map((c) => (
              <Badge key={c} label={t(`category.${c as keyof Strings['category']}`, { defaultValue: c })} muted />
            ))}
          </View>
        </View>

        {/* The deal is the reason to go as a group: it comes before the buttons. */}
        {event.deal && live ? <DealBox deal={event.deal} /> : null}

        <View style={{ gap: space.sm }}>
          {event.ticketUrl && live ? (
            <Button label={t('event.tickets')} icon="tickets" accessibilityRole="link" onPress={() => openBrowserAsync(event.ticketUrl!)} />
          ) : null}
          {live ? (
            <Button
              // The plan is the main action unless there are tickets (max one filled button per screen).
              variant={event.ticketUrl ? 'tonal' : 'filled'}
              icon={inPlan ? 'inPlan' : 'addToPlan'}
              label={inPlan ? t('plan.inPlan') : t('plan.add')}
              accessibilityState={{ checked: inPlan }}
              onPress={() => addToPlan(event._id)}
            />
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button
              variant="tonal"
              icon={copied ? 'link' : 'share'}
              label={copied ? t('action.copied') : t('action.share')}
              style={{ flex: 1 }}
              onPress={async () => setCopied((await shareLink(`/e/${event._id}`, event.title)) === 'copied')}
            />
            {event.place ? (
              <Button
                variant="tonal"
                icon="directions"
                label={t('action.route')}
                style={{ flex: 1 }}
                onPress={() => openInMaps(event.place!.address)}
              />
            ) : null}
          </View>
        </View>

        <View style={{ gap: space.xxs }}>
          {event.sourceUrl ? (
            <Touchable accessibilityRole="link" onPress={() => openBrowserAsync(event.sourceUrl!)} hitSlop={space.md} style={{ alignSelf: 'flex-start' }}>
              <ThemedText variant="caption" tone="secondaryLabel" style={{ textDecorationLine: 'underline' }}>
                {t('event.source', { source })}
              </ThemedText>
            </Touchable>
          ) : (
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('event.source', { source })}
            </ThemedText>
          )}
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('event.verified', { date: formatDate(event.verifiedAt) })}
          </ThemedText>
          {event.credit && !event.noImage ? <PhotoCredit credit={event.credit} /> : null}
        </View>
      </ScrollView>
    </ThemedView>
  );
}
