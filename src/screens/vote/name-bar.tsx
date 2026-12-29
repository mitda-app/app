import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Field } from '@/components/form';
import { Appear } from '@/components/motion';
import { brandSurface, colors, MaxContentWidth, space } from '@/constants/theme';
import { useAnimatedKeyboardHeight } from '@/hooks/use-animated-keyboard-height';
import { t } from '@/i18n';

import { web, type useVote } from './options';

/**
 * "Wie heißt du?": the one thing a guest without a name is asked, and only after their first tap (SHARING.md "Voting
 * v4"). Mounted below the page's scroll view while an answer waits for a name, so it is pinned to the bottom and covers
 * nothing; it rides on the keyboard and clears the home indicator. A question, never an error.
 * shortcut: on web the browser brings the focused field above its keyboard itself (the bar is the last thing on the
 * page); follow `visualViewport` if a browser turns up that leaves it covered.
 */
export function NameBar({ vote }: { vote: ReturnType<typeof useVote> }) {
  const insets = useSafeAreaInsets();
  const keyboard = useAnimatedKeyboardHeight();
  const lift = useAnimatedStyle(() => ({ paddingBottom: Math.max(keyboard.value, insets.bottom) }));
  return (
    <Appear style={{ borderTopWidth: 1, borderTopColor: colors.separator, backgroundColor: web ? brandSurface.flamingo : colors.background }}>
      <Animated.View accessibilityLiveRegion="polite" style={lift}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' }}>
          <View style={{ flex: 1 }}>
            <Field
              label={t('vote.askName')}
              value={vote.name}
              onChangeText={vote.setName}
              onDone={vote.submitName}
              placeholder={t('vote.namePlaceholder')}
              autoCapitalize="words"
              maxLength={30}
            />
          </View>
          {/* In line with the field, which pads itself. */}
          <Button label={t('common.done')} disabled={!vote.name.trim()} onPress={vote.submitName} style={{ marginRight: space.lg, marginBottom: space.md }} />
        </View>
      </Animated.View>
    </Appear>
  );
}
