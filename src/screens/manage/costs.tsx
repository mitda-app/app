import { useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { AvatarStack } from '@/components/avatar-stack';
import { Card, SectionHeader } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { brandSurface, colors, control, radius, recap as size, space, useBrand, type icons } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDate } from '@/utils/format';

import { Page, PageSkeleton } from './page';
import { TEAM } from './thread/model';

const n = (v: number) => v.toLocaleString(i18n.locale);
const PROMISES = [0, 1, 2, 3] as const;
const STEPS = [0, 1, 2] as const;

/**
 * /manage/[org]/costs, "Was kostet mitda?" (docs/design/mockups/free-to-paid.html, section 2; docs/tech/MANAGE.md
 * "Free now, paid later"): the founding certificate, our four promises, what stays free, the way there, and us.
 * No price, discount size or date: nothing here knows one.
 */
export function ManageCosts({ org }: { org: string }) {
  const router = useRouter();
  const [now] = useState(() => queryClock());
  const data = useQuery(api.recap.forOrganizer, { organizerId: org as Id<'organizers'>, now });
  const title = t('manage.costs.page.title');
  if (data === undefined) {
    return (
      <Page title={title}>
        <PageSkeleton />
        <PageSkeleton />
      </Page>
    );
  }
  // null: the venue's city is gone. The page still holds; only the counts are unknown.
  const { founding = null, followers = 0, events = 0, places = 1 } = data ?? {};
  const tiles: { icon: keyof typeof icons; title: string; hint: string }[] = [
    { icon: 'store', title: places > 1 ? t('manage.costs.page.places', { n: n(places) }) : t('manage.costs.page.place'), hint: t('manage.costs.page.placeHint') },
    { icon: 'following', title: t('manage.costs.page.followers', { count: followers, n: n(followers) }), hint: t('manage.costs.page.followersHint') },
    { icon: 'calendar', title: t('manage.costs.page.events', { count: events, n: n(events) }), hint: t('manage.costs.page.eventsHint') },
    { icon: 'chart', title: t('manage.costs.page.numbers'), hint: t('manage.costs.page.numbersHint') },
  ];
  return (
    <Page title={title}>
      <Certificate founding={founding} />
      <Section title={t('manage.costs.page.promises')}>
        {PROMISES.map((i) => (
          <ListRow
            key={i}
            leading={
              <ThemedText variant="displaySmall" tone="dealText" style={{ minWidth: control.sm / 2, fontVariant: ['tabular-nums'] }}>
                {i + 1}
              </ThemedText>
            }
            title={t(`manage.costs.page.promise.${i}.title`)}
            subtitle={t(`manage.costs.page.promise.${i}.body`)}
          />
        ))}
      </Section>
      <View style={{ gap: space.sm }}>
        <SectionHeader title={t('manage.costs.page.free')} />
        {/* The venue's own things, with real counts: owned things are kept. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
          {tiles.map((tile) => (
            <Card key={tile.icon} accessible style={{ flexGrow: 1, flexBasis: '40%', gap: space.sm }}>
              <View style={{ width: control.sm, height: control.sm, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill }}>
                <Icon name={tile.icon} size="body" />
              </View>
              <View style={{ gap: space.xxs }}>
                <ThemedText variant="headline">{tile.title}</ThemedText>
                <ThemedText variant="caption" tone="secondaryLabel">
                  {tile.hint}
                </ThemedText>
              </View>
            </Card>
          ))}
        </View>
      </View>
      <View style={{ gap: space.sm }}>
        <SectionHeader title={t('manage.costs.page.path')} />
        <Track />
      </View>
      <Section title={t('manage.costs.page.questions')}>
        <ListRow
          leading={<AvatarStack names={TEAM} />}
          title={t('manage.costs.page.write')}
          subtitle={t('manage.costs.page.writeHint')}
          onPress={() => router.push(`/manage/${org}/messages` as Href)}
        />
      </Section>
    </Page>
  );
}

/** Ink with the plum glow, signed by the two of us: it thanks first and opens with people, not a price table. */
function Certificate({ founding }: { founding: { number: number; since: number } | null }) {
  const ink = { color: brandSurface.flamingo };
  const muted = { color: brandSurface.onInkMuted };
  const card = {
    borderRadius: radius.xxl,
    borderCurve: 'continuous',
    overflow: 'hidden',
    padding: space.xl,
    gap: space.sm,
    backgroundColor: brandSurface.ink,
    // RN draws CSS gradients natively since 0.80; the type still lacks them.
    backgroundImage: brandSurface.certGlow,
  } as ViewStyle;
  return (
    <View style={card}>
      {founding ? (
        // Decorative: the eyebrow says the number in words.
        <ThemedText
          variant="poster"
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={{ position: 'absolute', top: space.lg, right: space.lg, color: brandSurface.inkFaint, fontVariant: ['tabular-nums'] }}>
          {String(founding.number).padStart(2, '0')}
        </ThemedText>
      ) : null}
      <ThemedText variant="label" style={ink}>
        {founding ? t('manage.costs.page.eyebrow', { n: founding.number }) : t('manage.costs.page.eyebrowPlain')}
      </ThemedText>
      <ThemedText variant="displaySmall" accessibilityRole="header" style={ink}>
        {t('manage.costs.page.headline')}
      </ThemedText>
      <ThemedText variant="body" style={muted}>
        {founding ? t('manage.costs.page.body') : t('manage.costs.page.bodyPlain')}
      </ThemedText>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: space.md,
          marginTop: space.md,
          paddingTop: space.md,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: brandSurface.onInkMuted,
        }}>
        <View style={{ gap: space.xxs }}>
          {/* shortcut: the names in the display font until the owner sends a scanned signature (SVG) to replace them. */}
          <ThemedText variant="displayStub" style={ink}>
            {t('manage.costs.page.signed')}
          </ThemedText>
          <ThemedText variant="caption" style={muted}>
            {t('manage.costs.page.signedWhere')}
          </ThemedText>
        </View>
        {founding ? (
          <View style={{ alignItems: 'flex-end' }}>
            <ThemedText variant="caption" style={muted}>
              {t('manage.costs.page.since')}
            </ThemedText>
            <ThemedText variant="label" style={muted}>
              {formatDate(founding.since)}
            </ThemedText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** "So läuft's": three stops on one line, the first one plum and marked "Du bist hier". No surprises is the whole message. */
function Track() {
  const brand = useBrand();
  // The line runs from the middle of the first stop to the middle of the last (each stop is a third wide).
  const line = { position: 'absolute', top: (size.node - size.line) / 2, height: size.line, borderRadius: radius.full } as const;
  return (
    <Card>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <View style={{ paddingVertical: space.xxs, paddingHorizontal: space.sm, borderRadius: radius.full, backgroundColor: brand.selected }}>
            <ThemedText variant="captionStrong" style={{ color: brand.onSelected }}>
              {t('manage.costs.page.here')}
            </ThemedText>
          </View>
        </View>
        <View style={{ flex: 2 }} />
      </View>
      <View>
        <View style={[line, { left: '16.7%', right: '16.7%', backgroundColor: colors.separator }]} />
        <View style={[line, { left: '16.7%', width: '12%', backgroundColor: brand.deal }]} />
        <View style={{ flexDirection: 'row' }}>
          {STEPS.map((i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: space.xs, paddingHorizontal: space.xxs }}>
              <View
                style={{
                  width: size.node,
                  height: size.node,
                  borderRadius: radius.full,
                  borderWidth: size.line,
                  borderColor: i === 0 ? brand.deal : colors.separator,
                  backgroundColor: i === 0 ? brand.deal : colors.surface,
                }}
              />
              <ThemedText variant="label" style={{ textAlign: 'center' }}>
                {t(`manage.costs.page.steps.${i}.title`)}
              </ThemedText>
              <ThemedText variant="caption" tone="secondaryLabel" style={{ textAlign: 'center' }}>
                {t(`manage.costs.page.steps.${i}.body`)}
              </ThemedText>
            </View>
          ))}
        </View>
      </View>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {t('manage.costs.page.pathNote')}
      </ThemedText>
    </Card>
  );
}
