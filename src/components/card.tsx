import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { useLargeText } from '@/components/card-frame';
import { Appear, slide, Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { colors, liveStyle, radius, space } from '@/constants/theme';

/** The one content surface: cards, grouped rows, info boxes. Spread it where a pressable has to be the surface itself. */
export const cardSurface = liveStyle({
  borderRadius: radius.xl,
  borderCurve: 'continuous',
  overflow: 'hidden',
  get backgroundColor() {
    return colors.surface; // read on use: Android's value follows the scheme
  },
} as const);

/**
 * A padded surface for a few lines of content (an info box, a prompt, a result). Rows go in a `Section`, not here.
 * @use A few lines that belong together on one surface: an info box, a prompt, a result.
 * @not Rows (`Section` + `ListRow`). A feed entry with a picture (`EventCard`, `PlaceCard`, `FeedRow`). A brand moment that explains or invites (`StoryCard`). A pressable surface: spread `cardSurface` on the `Touchable`.
 * @limit One radius (`xl`) and one padding (`lg`). Never glass. Not one box per detail fact: facts are grouped rows.
 */
export function Card({ children, style, ...rest }: { children: ReactNode; style?: StyleProp<ViewStyle> } & ViewProps) {
  return (
    <View {...rest} style={[cardSurface, { padding: space.lg, gap: space.md }, style]}>
      {children}
    </View>
  );
}

/**
 * The label above a group. Two levels, nothing else (owner, 2026-11-26):
 * `editorial`: display font, for the sections of a content page (feed, place, surprise, a dashboard overview).
 * `group`: plain headline, for grouped rows, settings and forms (`Section` renders this one itself).
 * @use The label above a group of content: `editorial` above a section of a content page, `group` above rows, settings, forms or a `Card`.
 * @not A page's title (`PageTitle`, `TitledScreen`). A `Section` that has a `title`: it renders the `group` header itself. A header styled by hand from `ThemedText`, or a third level.
 * @limit Two levels only. An event or place page has at most one or two `editorial` headers. The accessory takes at most half the row and stacks under the title at large text.
 */
export function SectionHeader({ title, level = 'group', accessory }: { title: string; level?: 'editorial' | 'group'; accessory?: ReactNode }) {
  // Large text: the accessory goes under the title instead of squeezing it onto three lines.
  const stack = useLargeText() && !!accessory;
  return (
    <View
      style={[
        // Both levels on the content's edge, with the cards, titles and chips: an inset of its own read as a slip.
        { gap: space.md },
        stack ? { alignItems: 'flex-start', gap: space.xs } : { flexDirection: 'row', alignItems: 'center' },
      ]}>
      {/* A count or a name that changes while it is showing cross-fades. */}
      <Swap id={title} style={stack ? { alignSelf: 'stretch' } : { flex: 1 }}>
        {/* Web: an <h2> under the page's title (react-native-web makes every header without a level an <h1>). */}
        <ThemedText variant={level === 'editorial' ? 'displaySmall' : 'headline'} accessibilityRole="header" {...({ 'aria-level': 2 } as object)}>
          {title}
        </ThemedText>
      </Swap>
      {/* An accessory that comes or goes later ("In der Nähe" once answered) fades; one there from the start is just there. */}
      {/* Beside the title at most half the row, so it never pushes the title; a long label truncates (Button `truncate`). */}
      <LayoutAnimationConfig skipEntering>{accessory ? <Appear style={stack ? undefined : { flexShrink: 1, maxWidth: '50%' }}>{accessory}</Appear> : null}</LayoutAnimationConfig>
    </View>
  );
}

/**
 * A titled part of a page: the title in the display font above its card or rows (`SectionHeader` `editorial`), an
 * optional quiet line under it.
 * @use A titled block of a tab root, a menu or settings page, or a dashboard overview: "Deins", "Du", "Deine Leute", over a `Section`, a `Card` or a rail.
 * @not A chapter of an event or place page (`DetailChapter`). A `Section` `title` on these pages: the block carries the title. The page's own title.
 * @limit A few words. It glides by itself when something above it changes. `accessory`: one small control for the block ("Alle").
 */
export function Block({ title, hint, accessory, children }: { title: string; hint?: string; accessory?: ReactNode; children: ReactNode }) {
  return (
    // A block above that comes, goes or grows (a late query, a live list): this one glides to its new place.
    <Animated.View layout={slide} style={{ gap: space.md }}>
      <View style={{ gap: space.xxs }}>
        <SectionHeader title={title} level="editorial" accessory={accessory} />
        {hint ? (
          <Swap id={hint}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {hint}
            </ThemedText>
          </Swap>
        ) : null}
      </View>
      {children}
    </Animated.View>
  );
}
