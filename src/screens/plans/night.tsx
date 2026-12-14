// The picture with its title on it, shared by Pläne's two cards that are about one night: the hero and "Wie war's?".
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Media, type Credit, type Kind } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { space, visitCard } from '@/constants/theme';
import type { Crop } from '@/utils/photo-fit';

export type NightPicture = { image: string | null; credit?: Credit | null; crop?: Crop | null; kind: Kind; seed: string; categories: string[] };

/**
 * The night's picture (the photo, or the category's brand art) with a line, the title and what follows (`children`) on
 * it, white on an ink fade. At least `minHeight` high; large text makes it taller, so the picture is measured to fill it.
 * The credit sits at the top, clear of the text.
 */
export function Night({ picture, eyebrow, title, minHeight = visitCard.picture, children }: { picture: NightPicture; eyebrow?: string | null; title: string; minHeight?: number; children?: ReactNode }) {
  const [aspect, setAspect] = useState<number>(visitCard.aspect);
  return (
    <View onLayout={({ nativeEvent: { layout } }) => layout.height > 0 && setAspect(layout.width / layout.height)} style={{ minHeight, justifyContent: 'flex-end' }}>
      <View style={StyleSheet.absoluteFill}>
        <Media image={picture.image} credit={picture.credit} creditTop crop={picture.crop} kind={picture.kind} seed={picture.seed} categories={picture.categories} aspect={aspect} />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundImage: visitCard.scrim } as ViewStyle]} />
      <View style={{ padding: space.lg, gap: space.xxs }}>
        {eyebrow ? (
          <ThemedText variant="subhead" style={{ color: visitCard.meta }}>
            {eyebrow}
          </ThemedText>
        ) : null}
        <ThemedText variant="displaySmall" style={{ color: visitCard.title }}>
          {title}
        </ThemedText>
        {children}
      </View>
    </View>
  );
}
