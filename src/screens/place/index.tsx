import { useQuery } from 'convex/react';
import { Link, Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor, fitsAge } from '@convex/lib/age';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { DealBox } from '@/components/deal-box';
import { Icon } from '@/components/icon';
import { DealSticker, KindPill, Media, PhotoCredit } from '@/components/media';
import { DetailState } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, MaxContentWidth, radius, space, touchTarget, unfitOpacity } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { t } from '@/i18n';
import { de, type Strings } from '@/i18n/de';
import { formatDate, formatPrice, formatShort } from '@/utils/format';
import { openInMaps, shareLink } from '@/utils/share';

export function PlaceDetail({ id }: { id: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const place = useQuery(api.places.get, { id, now });
  const [copied, setCopied] = useState(false);
  const { age } = useAge();
  if (!place) {
    return (
      <DetailState
        loading={place === undefined}
        notFound={{ title: t('common.notFound'), back: t('common.back'), onBack: () => router.replace('/') }}
      />
    );
  }

  // Only tags we have copy for; unknown tags stay internal.
  // The sticker follows what the deal box shows this viewer (docs/tech/AGE.md).
  const deal = place.deal ? dealFor(place.deal, age)?.deal : undefined;
  const tier = deal ? [...deal.tiers].sort((x, y) => x.minGroupSize - y.minGroupSize)[0] : undefined;
  const tags = place.tags.filter((tag): tag is keyof Strings['tag'] => tag in de.tag);

  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title: place.name, headerTitle: '' }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, gap: space.xl, maxWidth: MaxContentWidth, width: '100%', alignSelf: 'center' }}>
        {/* Same order as the card: picture → name → where → small facts, then the deal before the buttons. */}
        {place.noImage ? null : (
          <Media image={place.image} credit={place.credit} kind="place" seed={place._id} categories={place.categories} aspect={16 / 9} rounded>
            <KindPill kind="place" onMedia />
            {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
          </Media>
        )}
        <View style={{ gap: space.md }}>
          {place.noImage ? <KindPill kind="place" /> : null}
          <ThemedText variant="display" accessibilityRole="header">
            {place.name}
          </ThemedText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="place" color={colors.secondaryLabel} />
            <ThemedText variant="headline" selectable style={{ flex: 1 }}>
              {place.address}
            </ThemedText>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            <Badge label={t(`setting.${place.setting}`)} />
            <Badge label={'€'.repeat(place.priceLevel)} />
            {place.categories.map((c) => (
              <Badge key={c} label={t(`category.${c as keyof Strings['category']}`, { defaultValue: c })} muted />
            ))}
          </View>
        </View>

        {place.deal ? <DealBox deal={place.deal} /> : null}

        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button icon="directions" label={t('action.route')} style={{ flex: 1 }} onPress={() => openInMaps(place.address)} />
          <Button
            variant="tonal"
            icon={copied ? 'link' : 'share'}
            label={copied ? t('action.copied') : t('action.share')}
            style={{ flex: 1 }}
            onPress={async () => setCopied((await shareLink(`/p/${place._id}`, place.name)) === 'copied')}
          />
        </View>
        {/* Kneipentour stays subtle (PRODUCT §7): a plain link on bar pages, no own entry anywhere else. */}
        {place.categories.includes('bar') ? (
          <Button
            variant="plain"
            icon="drop"
            label={t('surprise.makeTour')}
            accessibilityRole="link"
            onPress={() => router.push(`/surprise?tour=1&start=${place._id}` as Href)}
          />
        ) : null}

        {tags.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <ThemedText variant="title" accessibilityRole="header">
              {t('place.features')}
            </ThemedText>
            {tags.map((tag) => (
              <ThemedText key={tag}>{t(`tag.${tag}`)}</ThemedText>
            ))}
          </View>
        ) : null}

        <View style={{ gap: space.sm }}>
          <ThemedText variant="title" accessibilityRole="header">
            {t('place.upcoming')}
          </ThemedText>
          {place.events.length === 0 ? <ThemedText tone="secondaryLabel">{t('place.noEvents')}</ThemedText> : null}
          {/* Grouped rows: one surface, hairline separators (not a card per row). */}
          {place.events.length > 0 ? (
            <View style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.surface }}>
              {place.events.map((e, i) => (
                <Link key={e._id} href={{ pathname: '/e/[id]', params: { id: e._id } }} asChild>
                  <Touchable
                    row
                    accessibilityRole="link"
                    accessibilityLabel={fitsAge(e, age) ? undefined : [e.title, formatShort(e.startsAt), t('feed.ageNoFit')].join(', ')}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: space.md,
                      paddingVertical: space.md,
                      paddingHorizontal: space.lg,
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: colors.separator,
                    }}>
                    {/* Outside the viewer's age: greyed, with the badge saying why (docs/tech/AGE.md). */}
                    <View style={{ flex: 1, gap: space.xxs, opacity: fitsAge(e, age) ? 1 : unfitOpacity }}>
                      <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                        {formatShort(e.startsAt)}
                      </ThemedText>
                      <ThemedText variant="headline">{e.title}</ThemedText>
                      {fitsAge(e, age) ? null : (
                        <View style={{ flexDirection: 'row', gap: space.xs }}>
                          {e.ageMin != null ? <Badge label={t('feed.age', { age: e.ageMin })} /> : null}
                          {e.ageMax != null ? <Badge label={t('feed.ageMax', { age: e.ageMax })} /> : null}
                        </View>
                      )}
                    </View>
                    <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                      {formatPrice(e) ?? ''}
                    </ThemedText>
                    <Icon name="chevron" size="inline" color={colors.tertiaryLabel} />
                  </Touchable>
                </Link>
              ))}
            </View>
          ) : null}
        </View>

        <ThemedText variant="caption" tone="secondaryLabel">
          {t('event.verified', { date: formatDate(place.verifiedAt) })}
        </ThemedText>
        {place.credit && !place.noImage ? <PhotoCredit credit={place.credit} /> : null}
        <ClaimLink id={place._id} />
      </ScrollView>
    </ThemedView>
  );
}

/** Way into the venue dashboard for the owner. Kept quiet: most visitors are guests. */
function ClaimLink({ id }: { id: string }) {
  const state = useQuery(api.requests.claimState, { placeId: id });
  if (state === 'pending') {
    return (
      <ThemedText variant="caption" tone="secondaryLabel">
        {t('manage.requests.claimPending')}
      </ThemedText>
    );
  }
  if (state !== 'claimable' && state !== 'mine') return null;
  return (
    <Link href={(state === 'mine' ? '/manage' : `/manage/claim/${id}`) as Href} asChild>
      <Touchable accessibilityRole="link" style={{ alignSelf: 'flex-start', minHeight: touchTarget, justifyContent: 'center' }}>
        <ThemedText variant="caption" tone="secondaryLabel" style={{ textDecorationLine: 'underline' }}>
          {t(state === 'mine' ? 'manage.requests.claimManage' : 'manage.requests.claimLink')}
        </ThemedText>
      </Touchable>
    </Link>
  );
}
