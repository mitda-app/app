import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useContext, useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AWARENESS, type AwarenessKey } from '@convex/lib/awareness';
import { cardSurface } from '@/components/card';
import { useLargeText } from '@/components/card-frame';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { slide } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColors, colors, control, icons, onSoft, radius, space, useBrand } from '@/constants/theme';
import { t } from '@/i18n';

// What a place or an event is like, at a glance (owner, 2026-12-01: the page was a wall of text). The facts are chips in
// the title block and tiles further down; what one means is a tap away, in the /facts sheet, never always on the page.

/** The place tags we have words for, in the order the glance strip picks them: what most decides first. */
const TAGS = ['solo', 'free', 'alcohol_free_friendly', 'student'] as const;
export type TagKey = (typeof TAGS)[number];
const tagIcon: Record<TagKey, keyof typeof icons> = { solo: 'solo', free: 'tickets', alcohol_free_friendly: 'alcoholFree', student: 'student' };
export const awarenessIcon: Record<AwarenessKey, keyof typeof icons> = {
  awareness_team: 'awarenessTeam',
  awareness_concept: 'awarenessConcept',
  queer_friendly: 'queer',
  approachable: 'approachable',
  free_water: 'water',
  quiet_room: 'quietRoom',
};

/** The tags of a place we can show, in glance order; unknown tags stay internal. An event's `solo` is the tag `solo`. */
export const tagKeys = (tags: readonly string[]): TagKey[] => TAGS.filter((k) => tags.includes(k));

const openTag = (tag: TagKey) => router.push({ pathname: '/facts', params: { tag } } as Href);
const openAwareness = (signals: readonly AwarenessKey[]) => router.push({ pathname: '/facts', params: { awareness: signals.join(',') } } as Href);

/** Rows of `n`, the last one filled up with nothing so every tile keeps the same width. */
function rows<T>(items: readonly T[], n: number): (T | null)[][] {
  const out: (T | null)[][] = [];
  for (let i = 0; i < items.length; i += n) out.push([...items.slice(i, i + n), ...Array<null>(Math.max(0, i + n - items.length)).fill(null)]);
  return out;
}

/** One chip of the glance strip: a fact on the title block's colour, which opens what it means. */
function GlanceChip({ icon, label, onPress }: { icon: keyof typeof icons; label: string; onPress: () => void }) {
  const soft = useContext(OnSoft);
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={control.slop}
      onPress={onPress}
      style={{
        minHeight: control.sm,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.xs,
        paddingLeft: space.sm,
        paddingRight: space.md,
        borderRadius: radius.full,
        backgroundColor: soft ? onSoft.fill : colors.fill,
      }}>
      <Icon name={icon} size="inline" color={soft ? onSoft.label : colors.label} />
      <ThemedText variant="label">{label}</ThemedText>
    </Touchable>
  );
}

/**
 * The glance strip: the strongest facts of a place or an event as chips in its title block, so "is this for me?" is
 * answered before the first scroll. Awareness leads when there is any, then the tags in `TAGS` order, four at most.
 * Each chip opens the same sheet as its tile further down (the repeat is on purpose: here to see, there to look up).
 * `extra`: plain facts that come with it and open nothing (an event's age limit, as `Badge`s), after the chips.
 * @use The row of facts in a `DetailPage`'s `head`, after the `DecisionLine`: awareness and the place tags (an event's "Auch solo").
 * @not The full list of facts (`FactTiles`, `AwarenessCard`). A filter (`Chip`). A plain tag that opens nothing (`Badge`). A sticker on the picture (`ProofSticker`).
 * @limit Four chips at most; nothing drawn without a fact. Sits on the title block's soft colour (`OnSoft`).
 */
export function FactChips({ tags, awareness = [], extra }: { tags: TagKey[]; awareness?: AwarenessKey[]; extra?: ReactNode }) {
  const chips = [
    ...(awareness.length
      ? [{ key: 'awareness', icon: 'awarenessTeam' as const, label: awareness.includes('awareness_team') ? t('facts.awarenessTeam') : t('awareness.badge'), onPress: () => openAwareness(awareness) }]
      : []),
    ...tags.map((k) => ({ key: k, icon: tagIcon[k], label: t(`facts.tag.${k}.label`), onPress: () => openTag(k) })),
  ].slice(0, 4);
  if (chips.length === 0 && !extra) return null;
  return (
    // A step more room above than the title block's own gap: the strip is its own line, not part of the deciding one.
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm, paddingTop: space.xs }}>
      {chips.map(({ key, ...chip }) => (
        <GlanceChip key={key} {...chip} />
      ))}
      {extra}
    </View>
  );
}

/**
 * The facts of a place or an event as tiles, two to a row: a filled icon on the page's category colour and a few
 * words. What a fact means is in the sheet a tap opens, not under it on the page.
 * @use The tags of a place (and an event's "Auch solo") on its page, in the chapter "Passt das zu mir?", before the `AwarenessCard`.
 * @not The awareness signals (`AwarenessCard`). Facts with an action of their own, like the address or the website (`Section` + `ListRow`). The glance strip in the title block (`FactChips`).
 * @limit `tint` is the page's category `soft` colour (the title block's). One column at large text. Nothing drawn without a tag.
 */
export function FactTiles({ tags, tint }: { tags: TagKey[]; tint: string }) {
  const large = useLargeText();
  if (tags.length === 0) return null;
  return (
    // It glides when a block above it comes, goes or grows.
    <Animated.View layout={slide} style={{ gap: space.sm }}>
      {rows(tags, large ? 1 : 2).map((row) => (
        <View key={row.join()} style={{ flexDirection: 'row', gap: space.sm }}>
          {row.map((k, i) =>
            k ? (
              <Touchable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={t(`facts.tag.${k}.label`)}
                onPress={() => openTag(k)}
                style={[cardSurface, { flex: 1, padding: space.md, gap: space.sm }]}>
                <View style={{ width: control.sm, height: control.sm, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: tint }}>
                  <Icon name={tagIcon[k]} size="body" color={categoryColors.on} />
                </View>
                <ThemedText variant="headline">{t(`facts.tag.${k}.label`)}</ThemedText>
              </Touchable>
            ) : (
              <View key={`empty${i}`} style={{ flex: 1 }} />
            ),
          )}
        </View>
      ))}
    </Animated.View>
  );
}

/**
 * The awareness signals as one block on the brand surface: a mark and two words for each, and a tap opens what each
 * one means. One promise the place makes, so one block, not six paragraphs.
 * @use The awareness signals on an event or place page, in the chapter "Passt das zu mir?", after the `FactTiles`.
 * @not Feed cards and rows: they carry only the one "Awareness" `Badge`. Other facts (`FactTiles`). The full words of each signal on the page: they are in the sheet.
 * @limit Nothing drawn without a signal. Never glass. Three marks to a row (two at large text). `inert` only inside a sheet (the round page's "Hilfe"): no sheet opens on a sheet.
 */
export function AwarenessCard({ signals = [], inert }: { signals?: AwarenessKey[]; inert?: boolean }) {
  const brand = useBrand();
  const large = useLargeText();
  if (signals.length === 0) return null;
  return (
    // It glides when a block above it comes, goes or grows.
    <Animated.View layout={slide}>
      <Touchable
        accessibilityRole={inert ? 'text' : 'button'}
        accessibilityLabel={[t('awareness.title'), ...signals.map((k) => t(`awareness.signal.${k}.label`))].join(', ')}
        accessibilityHint={inert ? undefined : t('facts.more')}
        disabled={inert}
        ownOff
        onPress={() => openAwareness(signals)}
        style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: brand.accentContainer, padding: space.lg, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <ThemedText variant="headline" tone="onAccentContainer" style={{ flex: 1 }}>
            {t('awareness.title')}
          </ThemedText>
          {inert ? null : (
            <>
              <ThemedText variant="subhead" tone="onAccentContainer">
                {t('facts.more')}
              </ThemedText>
              <Icon name="chevron" size="inline" color={brand.onAccentContainer} />
            </>
          )}
        </View>
        {rows(signals, large ? 2 : 3).map((row) => (
          <View key={row.join()} style={{ flexDirection: 'row', gap: space.sm }}>
            {row.map((k, i) =>
              k ? (
                <View key={k} style={{ flex: 1, alignItems: 'center', gap: space.xs }}>
                  <View style={{ width: control.md, height: control.md, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
                    <Icon name={awarenessIcon[k]} size="button" color={colors.label} />
                  </View>
                  <ThemedText variant="captionStrong" tone="onAccentContainer" style={{ textAlign: 'center' }}>
                    {t(`awareness.signal.${k}.short`)}
                  </ThemedText>
                </View>
              ) : (
                <View key={`empty${i}`} style={{ flex: 1 }} />
              ),
            )}
          </View>
        ))}
      </Touchable>
    </Animated.View>
  );
}

const isTag = (k: string | undefined): k is TagKey => (TAGS as readonly string[]).includes(k ?? '');
const isSignal = (k: string): k is AwarenessKey => (AWARENESS as readonly string[]).includes(k);

/**
 * /facts: what a fact means, opened from a chip or a tile (`?tag=solo`), or every awareness signal of the page with
 * its plain line (`?awareness=awareness_team,free_water`). The keys come from the URL, so unknown ones are dropped.
 * @use The body of the /facts sheet route; opened by `FactChips`, `FactTiles` and `AwarenessCard`, never by hand.
 * @not Explaining anything else (a sheet route of its own with `Sheet`). The words of a fact laid out on the page itself.
 */
export function FactSheet() {
  const close = useGoBack();
  const { tag, awareness } = useLocalSearchParams<{ tag?: string; awareness?: string }>();
  const signals = (awareness ?? '').split(',').filter(isSignal);
  const empty = !isTag(tag) && signals.length === 0;
  useEffect(() => {
    // Opened by a link without anything to explain.
    if (empty) close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (isTag(tag)) return <Sheet title={t(`facts.tag.${tag}.label`)} body={t(`facts.tag.${tag}.hint`)} />;
  if (empty) return null;
  return (
    <Sheet title={t('awareness.title')} footnote={t('awareness.source')}>
      <Section>
        {signals.map((k) => (
          <ListRow key={k} icon={awarenessIcon[k]} title={t(`awareness.signal.${k}.label`)} subtitle={t(`awareness.signal.${k}.hint`)} />
        ))}
      </Section>
    </Sheet>
  );
}
