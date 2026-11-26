import { useQuery } from 'convex/react';
import { Link, Stack, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { dealFor, fitsAge } from '@convex/lib/age';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { DealBox } from '@/components/deal-box';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { ReportLink } from '@/components/legal';
import { DealSticker, KindPill, Media, PhotoCredit } from '@/components/media';
import { Page, PageTitle } from '@/components/page';
import { DetailState, Message } from '@/components/screen-state';
import { StaggerIn } from '@/components/stagger-in';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, space, touchTarget, unfitOpacity } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useSeen } from '@/hooks/use-seen';
import { t } from '@/i18n';
import { de, type Strings } from '@/i18n/de';
import { formatDate, formatPrice, formatShort } from '@/utils/format';
import { CrewSignal, FollowButton, useSignals } from '@/screens/crew';
import { ShareButton } from '@/screens/event';
import { SaveButton } from '@/screens/list';
import { openInMaps } from '@/utils/share';

export function PlaceDetail({ id }: { id: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const place = useQuery(api.places.get, { id, now });
  const { age } = useAge();
  const signals = useSignals();
  useSeen(place?._id);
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
    // The page's title is below the picture, so `Page` gets none and the bar is blanked here.
    <Page>
      <Stack.Screen options={{ title: place.name, headerTitle: '' }} />
      {/* Same order as the card: picture → name → where → small facts, then the deal before the buttons. */}
      {place.noImage ? null : (
        // iOS: the card's picture zooms into this one.
        <Link.AppleZoomTarget>
          <View>
            <Media image={place.image} credit={place.credit} kind="place" seed={place._id} categories={place.categories} aspect={16 / 9} rounded>
              <KindPill kind="place" onMedia />
              {tier ? <DealSticker minGroupSize={tier.minGroupSize} /> : null}
            </Media>
          </View>
        </Link.AppleZoomTarget>
      )}
      <PageTitle title={place.name} eyebrow={place.noImage ? <KindPill kind="place" /> : null}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon name="place" color={colors.secondaryLabel} />
          <ThemedText variant="headline" selectable style={{ flex: 1 }}>
            {place.address}
          </ThemedText>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {place.proof ? <Badge label={t(`proof.${place.proof}`)} /> : null}
          <Badge label={t(`setting.${place.setting}`)} />
          <Badge label={'€'.repeat(place.priceLevel)} />
          {place.categories.map((c) => (
            <Badge key={c} label={t(`category.${c as keyof Strings['category']}`, { defaultValue: c })} muted />
          ))}
        </View>
        <CrewSignal names={signals.places[place._id]} />
      </PageTitle>

      {place.deal ? <DealBox deal={place.deal} /> : null}

      {/* One filled button per page: the way there. Then Share, in the same order as on an event page. */}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button icon="directions" label={t('action.route')} style={{ flex: 1 }} onPress={() => openInMaps(place.address)} />
        <ShareButton path={`/p/${place._id}`} title={place.name} />
      </View>
      {/* Follow = one push per new event and deal here; the bookmark saves it to a list (docs/tech/SOCIAL.md). */}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <FollowButton placeId={place._id} style={{ flex: 1 }} />
        <SaveButton kind="place" id={place._id} />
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
          <SectionHeader level="editorial" title={t('place.features')} />
          {tags.map((tag) => (
            <ThemedText key={tag}>{t(`tag.${tag}`)}</ThemedText>
          ))}
        </View>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader level="editorial" title={t('place.upcoming')} />
        {place.events.length === 0 ? (
          <Message icon="empty" title={t('place.noEvents')} />
        ) : (
          <Section>
            {place.events.map((e, i) => {
              const fits = fitsAge(e, age);
              const price = formatPrice(e);
              return (
                <StaggerIn key={e._id} index={i}>
                  {/* Outside the viewer's age: greyed, with the badge saying why (docs/tech/AGE.md). */}
                  <View style={fits ? undefined : { opacity: unfitOpacity }}>
                    <ListRow
                      accessibilityRole="link"
                      accessibilityLabel={fits ? undefined : [e.title, formatShort(e.startsAt), t('feed.ageNoFit')].join(', ')}
                      meta={formatShort(e.startsAt)}
                      title={e.title}
                      badges={
                        fits
                          ? undefined
                          : [
                              ...(e.ageMin != null ? [{ label: t('feed.age', { age: e.ageMin }), tone: 'default' as const }] : []),
                              ...(e.ageMax != null ? [{ label: t('feed.ageMax', { age: e.ageMax }), tone: 'default' as const }] : []),
                            ]
                      }
                      trailing={
                        price ? (
                          <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                            {price}
                          </ThemedText>
                        ) : undefined
                      }
                      onPress={() => router.push({ pathname: '/e/[id]', params: { id: e._id } })}
                    />
                  </View>
                </StaggerIn>
              );
            })}
          </Section>
        )}
      </View>

      <ThemedText variant="caption" tone="secondaryLabel">
        {t('event.verified', { date: formatDate(place.verifiedAt) })}
      </ThemedText>
      {place.credit && !place.noImage ? <PhotoCredit credit={place.credit} /> : null}
      <ClaimLink id={place._id} />
      <ReportLink title={place.name} path={`/p/${place._id}`} />
    </Page>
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
