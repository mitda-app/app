import { type Href } from 'expo-router';
import { useState } from 'react';
import { View, type ColorValue } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { groupIcons } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColors, groupFamily, colors, marquee, radius, space, stickerTilt } from '@/constants/theme';
import { t } from '@/i18n';
import { groupsOf, type Category, type Group } from '@/utils/categories';

const pill = { flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xs, paddingHorizontal: space.md, borderRadius: radius.full, borderWidth: 2 } as const;

/** One interest (a group, as setup asks them) as a small tilted sticker in its colour; the ink edge keeps it a shape on any ground. */
function Tag({ group, index }: { group: Group; index: number }) {
  return (
    <View style={[pill, { backgroundColor: categoryColors[groupFamily[group]].soft, borderColor: categoryColors.on, transform: [{ rotate: stickerTilt[index % stickerTilt.length] }] }]}>
      <Icon name={groupIcons[group]} size="inline" color={categoryColors.on} />
      <ThemedText variant="label" style={{ color: categoryColors.on }}>
        {t(`group.${group}`)}
      </ThemedText>
    </View>
  );
}

/** The empty sticker at the end of the row: it says the row can be changed. */
function EditTag({ color }: { color?: ColorValue }) {
  return (
    <View style={[pill, { borderColor: color ?? colors.separator, borderStyle: 'dashed' }]}>
      <Icon name="edit" size="inline" color={color ?? colors.secondaryLabel} />
      <ThemedText variant="label" tone="secondaryLabel" style={color ? { color } : undefined}>
        {t('konto.editInterests')}
      </ThemedText>
    </View>
  );
}

const say = (interests: Category[]) => `${t('konto.interestsLabel')}: ${groupsOf(interests).map((g) => t(`group.${g}`)).join(', ')}`;

/**
 * The person's interests in one line under their name, with the "Ändern" sticker last; the whole line opens the
 * interests sheet. If they don't fit, they drift by as an endless marquee, edge to edge of the page. Reduce Motion: they
 * wrap onto more lines instead.
 */
export function InterestStrip({ interests, on }: { interests: Category[]; /** The "Ändern" sticker's colour on a surface that is not the canvas (Konto's stage). */ on?: ColorValue }) {
  const reduce = useReducedMotion();
  const [boxWidth, setBoxWidth] = useState(0);
  const [setWidth, setSetWidth] = useState(0);
  const moving = !reduce && boxWidth > 0 && setWidth > boxWidth - space.lg * 2;
  const stickers = (copy: boolean) => (
    <View
      onLayout={copy ? undefined : (e) => setSetWidth(e.nativeEvent.layout.width)}
      style={{ flexDirection: 'row', flexWrap: reduce ? 'wrap' : 'nowrap', flexShrink: reduce ? 1 : 0, gap: space.sm, paddingRight: space.sm }}>
      {groupsOf(interests).map((c, i) => (
        <Tag key={c} group={c} index={i} />
      ))}
      <EditTag color={on} />
    </View>
  );
  return (
    <Touchable
      href={'/profile-interests' as Href}
      accessibilityRole="button"
      accessibilityLabel={say(interests)}
      onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}
      // Bleeds to the page's edges; vertical room for the tilted corners.
      style={{ marginHorizontal: -space.lg, paddingVertical: space.xs, overflow: 'hidden' }}>
      <Animated.View
        // One label for the line: the stickers themselves are not read one by one, and the copy only closes the loop.
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[
          { flexDirection: 'row', paddingLeft: space.lg, paddingRight: moving ? 0 : space.lg },
          moving && {
            animationName: { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: -setWidth }] } },
            animationDuration: (setWidth / marquee.speed) * 1000,
            animationIterationCount: 'infinite',
            animationTimingFunction: 'linear',
          },
        ]}>
        {stickers(false)}
        {moving ? stickers(true) : null}
      </Animated.View>
    </Touchable>
  );
}

/** The same stickers standing still and wrapped, on the "Für dich" page: all of them at a glance, one tap to change. */
export function InterestWall({ interests, href = '/profile-interests' as Href }: { interests: Category[]; /** A guest's picks are changed on the interest poster. */ href?: Href }) {
  return (
    <Touchable href={href} accessibilityRole="button" accessibilityLabel={say(interests)} style={{ gap: space.md }}>
      {interests.length ? null : <ThemedText tone="secondaryLabel">{t('account.interestsEmpty')}</ThemedText>}
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingVertical: space.xs }}>
        {groupsOf(interests).map((c, i) => (
          <Tag key={c} group={c} index={i} />
        ))}
        <EditTag />
      </View>
    </Touchable>
  );
}
