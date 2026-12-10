import { Stack } from 'expo-router';
import type { ReactElement } from 'react';

import { icons } from '@/constants/theme';

/**
 * The leading button of a native bar that has no back entry of its own (a stack's first page, a modal page). iOS: the
 * bar's own button (round, on glass from iOS 26), which only a screen can set, so it is rendered inside the page.
 * A JS button in `headerLeft` is stretched into a wide glass capsule there. Elsewhere it renders nothing and
 * `headerLeft` draws ours.
 * @use iOS: close or back in the native bar of a modal page or of a stack's first page, rendered inside that page.
 * @not A pushed page: the bar brings its back button. Android and web (`headerLeft` with a plain `IconButton`). An `IconButton` in `headerLeft` on iOS.
 * @limit iOS only: it renders nothing elsewhere. One per page.
 */
export function BarLeading({ icon, label, onPress, beside }: { icon: 'back' | 'close'; label: string; onPress: () => void; beside?: ReactElement }) {
  if (process.env.EXPO_OS !== 'ios') return null;
  return (
    <Stack.Toolbar placement="left">
      <Stack.Toolbar.Button icon={icons[icon].ios} accessibilityLabel={label} onPress={onPress} />
      {/* Beside the button, without glass of its own: a picture, not a control (the chat's faces). */}
      {beside ? <Stack.Toolbar.View hidesSharedBackground>{beside}</Stack.Toolbar.View> : null}
    </Stack.Toolbar>
  );
}
