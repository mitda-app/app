import { View, type StyleProp, type ViewStyle } from 'react-native';
import { LayoutAnimationConfig } from 'react-native-reanimated';

import { AvatarStack } from '@/components/avatar-stack';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { people } from '@/utils/people';

/**
 * The crew members one line names. `how`: they have been there and said so the morning after (docs/tech/VISITS.md);
 * unset = they have it "auf dem Schirm". A tag on the array, so everything that hands "the names" on stays as it is.
 */
export type Names = string[] & { how?: 'super' | 'been' };

/**
 * The friend-signal line: "Lena und Max haben’s auf dem Schirm". `compact` for feed cards (one line).
 * @use Which crew members have an event or place on their radar or have been there: on feed and rail cards (`compact`) and in the title block of event and place pages.
 * @not An `AvatarStack` with a hand-written sentence beside it. Signals that are not about the crew: "Neu", "Heute was los" (the card's one label, `ProofSticker`).
 * @limit `CardFrame` already renders it from `signal`: don't add a second. Nothing without names.
 */
export function CrewSignal({ names, compact, style }: { names: Names | undefined; compact?: boolean; /** `compact`: where the line sits in its card. */ style?: StyleProp<ViewStyle> }) {
  const sentence = crewLine(names);
  const line = sentence ? (
    // On a card the sentence is part of what the card reads out: a stop of its own would take it out of the card's label (TalkBack).
    <View {...(compact ? null : { accessible: true, accessibilityRole: 'text', accessibilityLabel: sentence })} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <AvatarStack names={names!} size="sm" max={3} />
      <ThemedText variant={compact ? 'caption' : 'subhead'} tone={compact ? 'secondaryLabel' : 'label'} numberOfLines={compact ? 1 : undefined} style={{ flex: 1 }}>
        {sentence}
      </ThemedText>
    </View>
  ) : null;
  // A page wraps it itself (its title block grows on a spring).
  if (!compact) return line;
  // There with the card it is just there; the crew's answer arriving after the card fades in, and the list's rows slide.
  return <LayoutAnimationConfig skipEntering>{line ? <Appear style={style}>{line}</Appear> : null}</LayoutAnimationConfig>;
}

/** The sentence of the line, for a card that says its own accessibility label. Nothing without names. */
export function crewLine(names: Names | undefined) {
  if (!names?.length) return undefined;
  return t(names.how === 'super' ? 'visits.crew.super' : names.how === 'been' ? 'visits.crew.been' : 'social.crew.signal', { who: people(names), count: names.length });
}
