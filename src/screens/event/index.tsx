import { useQuery } from 'convex/react';
import { Link, Stack, useRouter } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor } from '@convex/lib/age';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { DealBox } from '@/components/deal-box';
import { Icon } from '@/components/icon';
import { ReportLink } from '@/components/legal';
import { DealSticker, KindPill, Media, PhotoCredit } from '@/components/media';
import { Page, PageTitle } from '@/components/page';
import { DetailState } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { colors, control, space, touchTarget } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useSeen } from '@/hooks/use-seen';
import { t } from '@/i18n';
import type { Strings } from '@/i18n/de';
import { formatDate, formatLong, formatPrice } from '@/utils/format';
import { usePlanTray } from '@/utils/plan-tray';
import { openInMaps, shareLink } from '@/utils/share';
import { CrewSignal, useSignals } from '@/screens/crew';
import { addToPlan } from '@/screens/feed/event-card';
import { SaveButton } from '@/screens/list';
import { RoundSection } from '@/screens/round';

/**
 * "Teilen" on event and place pages: the system share sheet. Where there is none (web without the Share API) the link
 * is copied instead: a toast says so, with the success haptic from `copyLink`.
 */
export function ShareButton({ path, title }: { path: string; title: string }) {
  const toast = useToast();
  return (
    <Button
      variant="tonal"
      icon="share"
      label={t('action.share')}
      style={{ flex: 1 }}
      onPress={async () => {
        if ((await shareLink(path, title)) === 'copied') toast.show(t('action.copied'));
      }}
    />
  );
}

export function EventDetail({ id }: { id: string }) {
  const router = useRouter();
  const event = useQuery(api.events.get, { id });
  const inPlan = usePlanTray().includes(id);
  const { age } = useAge();
  const signals = useSignals();
  useSeen(event?._id);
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
    // The page's title is below the picture, so `Page` gets none and the bar is blanked here.
    <Page>
      {/* Title stays set for back labels and the web tab; the content hero shows it instead of the bar. */}
      <Stack.Screen options={{ title: event.title, headerTitle: '' }} />
      {/* Same order as the card: picture → title → when and where → small facts. */}
      {event.noImage ? null : (
        // iOS: the card's picture zooms into this one.
        <Link.AppleZoomTarget>
          <View>
            <Media image={event.image} credit={event.credit} kind="event" seed={event._id} categories={event.categories} aspect={16 / 9} rounded>
              <KindPill kind="event" onMedia />
              {tier && live ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
            </Media>
          </View>
        </Link.AppleZoomTarget>
      )}
      <PageTitle
        title={event.title}
        titleStyle={event.cancelled ? { textDecorationLine: 'line-through' } : undefined}
        eyebrow={
          <>
            {event.noImage ? <KindPill kind="event" /> : null}
            {event.cancelled ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                <Icon name="cancelled" size="inline" color={colors.destructive} />
                <ThemedText variant="label" tone="destructive">
                  {t('event.cancelled')}
                </ThemedText>
              </View>
            ) : null}
          </>
        }>
        <View style={{ gap: space.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: control.sm }}>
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
          {event.proof && live ? <Badge label={t(`proof.${event.proof}`)} /> : null}
          {price != null ? <Badge label={price} /> : null}
          {event.ageMin != null ? <Badge label={t('feed.age', { age: event.ageMin })} /> : null}
          {event.ageMax != null ? <Badge label={t('feed.ageMax', { age: event.ageMax })} /> : null}
          {event.solo ? <Badge label={t('feed.solo')} /> : null}
          <Badge label={t(`setting.${event.setting}`)} />
          {event.categories.map((c) => (
            <Badge key={c} label={t(`category.${c as keyof Strings['category']}`, { defaultValue: c })} muted />
          ))}
        </View>
        <CrewSignal names={signals.events[event._id]} />
      </PageTitle>

      {/* The deal is the reason to go as a group: it comes before the buttons. */}
      {event.deal && live ? <DealBox deal={event.deal} /> : null}

      <View style={{ gap: space.sm }}>
        {event.ticketUrl && live ? (
          <Button label={t('event.tickets')} icon="tickets" accessibilityRole="link" onPress={() => openBrowserAsync(event.ticketUrl!)} />
        ) : null}
        {live ? (
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Button
              // One filled button per page: tickets if there are any, otherwise the plan.
              variant={event.ticketUrl ? 'tonal' : 'filled'}
              icon={inPlan ? 'inPlan' : 'addToPlan'}
              label={inPlan ? t('plan.inPlan') : t('plan.add')}
              accessibilityState={{ checked: inPlan }}
              style={{ flex: 1 }}
              onPress={() => addToPlan(event._id)}
            />
            <SaveButton kind="event" id={event._id} />
          </View>
        ) : null}
        {/* Same order as on a place page: Route, then Share. */}
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {event.place ? (
            <Button
              variant="tonal"
              icon="directions"
              label={t('action.route')}
              style={{ flex: 1 }}
              onPress={() => openInMaps(event.place!.address)}
            />
          ) : null}
          <ShareButton path={`/e/${event._id}`} title={event.title} />
        </View>
      </View>

      {/* Going alone or short of people for the deal: groups that take people in (docs/tech/SOCIAL.md). */}
      {live ? <RoundSection eventId={event._id} startsAt={event.startsAt} deal={tier ? { minGroupSize: tier.minGroupSize, perk: tier.perk } : null} /> : null}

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
        <ReportLink title={event.title} path={`/e/${event._id}`} />
      </View>
    </Page>
  );
}
