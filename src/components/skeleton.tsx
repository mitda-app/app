import { useState } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated from 'react-native-reanimated';

import { cardSurface } from '@/components/card';
import { useHydrated } from '@/components/motion';
import { Sheen } from '@/components/sheen';
import { avatar, colors, control, duration, loading, radius, space, timelineRow, touchTarget, type } from '@/constants/theme';

const arrive = { from: { opacity: 0 }, to: { opacity: 1 } } as const;

/**
 * Placeholder block in the place of what is on its way, with a light passing over it (`Sheen`). It fades in after a
 * moment, so an answer that is there at once never shows one.
 * @use The loading state of a data screen, shaped like the content: `line` for a line of text (its role, so nothing shifts), `aspect` for a picture, `height` for a button or tile.
 * @not A spinner, "Loading" text or `null` while loading. Rows of a list (`SkeletonRows`). An event or place page (`DetailSkeleton`). A list asked again for another day or filter (`useFadeThrough`, which shows the skeleton only when the answer is slow). Offline after 8 s
 *   (`OfflineMessage`).
 * @limit `row`: its place from the top, so the light runs down the page. On a card, stand it on `cardSurface`; a whole card as one grey block is not the shape of anything.
 */
export function Skeleton({
  width = '100%',
  height,
  line,
  aspect,
  round,
  corner,
  row = 0,
}: {
  width?: DimensionValue;
  height?: number;
  /** Stands for one line of this text role: as tall as the line, drawn as tall as its letters. */
  line?: keyof typeof type;
  /** A picture: width / height. */
  aspect?: number;
  /** A circle's place (the deal's time ring, a face, the +). */
  round?: boolean;
  /** Its corner; 0 for a picture its card clips. */
  corner?: number;
  row?: number;
}) {
  // What the server's HTML already shows must not fade out and in again.
  const hydrated = useHydrated();
  const [fades] = useState(hydrated);
  const curve = round || line ? radius.full : (corner ?? radius.md);
  const block = (
    <Animated.View
      style={[
        { width: line ? '100%' : width, height: line ? Math.round(type[line].fontSize * loading.bar) : height, aspectRatio: aspect, overflow: 'hidden', borderRadius: curve, borderCurve: 'continuous', backgroundColor: colors.fill },
        fades && { animationName: arrive, animationDuration: duration.small, animationDelay: loading.wait, animationFillMode: 'backwards' },
      ]}>
      <Sheen delay={row * loading.step} />
    </Animated.View>
  );
  return line ? <View style={{ width, height: type[line].lineHeight, justifyContent: 'center' }}>{block}</View> : block;
}

/** What a row leads with: an icon tile, a picture, a face, or nothing. */
type Lead = 'tile' | 'thumb' | 'face' | null;
// Rows of one length read as a table; words differ.
const WIDTHS = [['62%', '40%'], ['48%', '56%'], ['70%', '34%'], ['54%', '46%']] as const;

/**
 * One row of a `Section` on its way, as tall as a `ListRow` with a title and a line.
 * @use Among real rows of a `Section`: hits under a search field, the rows of a group whose other rows are there.
 * @not A whole group on its way (`SkeletonRows`, which brings the card).
 */
export function SkeletonRow({ lead = 'tile', lines = 2, row = 0 }: { lead?: Lead; lines?: 1 | 2; row?: number }) {
  const [title, sub] = WIDTHS[row % WIDTHS.length];
  return (
    <View style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
      {lead === 'tile' ? <Skeleton width={control.lg} height={control.lg} row={row} /> : null}
      {lead === 'thumb' ? <Skeleton width={timelineRow.thumb} height={timelineRow.thumb} corner={radius.sm} row={row} /> : null}
      {lead === 'face' ? <Skeleton width={avatar.size.lg} height={avatar.size.lg} round row={row} /> : null}
      <View style={{ flex: 1, gap: space.xxs }}>
        <Skeleton line="headline" width={title} row={row} />
        {lines === 2 ? <Skeleton line="subhead" width={sub} row={row} /> : null}
      </View>
    </View>
  );
}

/**
 * A group of rows on its way: the card of a `Section` with its rows, under its title.
 * @use The loading state of any `Section` of `ListRow`s: `rows` as many as usually come, `lead` what they lead with, `title` the size of the header above them.
 * @not Rows among real ones (`SkeletonRow`). Cards with a picture on top (`EventCardSkeleton`). The feed's rows (`FeedRowSkeleton`).
 * @limit At most what fits on the screen; more only runs lights nobody sees.
 */
export function SkeletonRows({ rows = 3, title, ...row }: { rows?: number; title?: 'editorial' | 'group'; lead?: Lead; lines?: 1 | 2 }) {
  return (
    <View style={{ gap: title === 'editorial' ? space.md : space.sm }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {title ? <Skeleton line={title === 'editorial' ? 'displaySmall' : 'headline'} width="42%" /> : null}
      <View style={cardSurface}>
        {Array.from({ length: rows }, (_, i) => (
          <SkeletonRow key={i} {...row} row={i} />
        ))}
      </View>
    </View>
  );
}
