import type { ReactElement } from 'react';

export type ShareMenuProps = {
  /** The share button itself (`ShareButton`'s icon or tonal form), drawn with the press that opens the menu. */
  trigger: (onPress: () => void, expanded?: boolean) => ReactElement;
  /** The trigger is the tonal button that fills its row. */
  stretch?: boolean;
  onLink: () => void;
  onStory: () => void;
};

/**
 * "Teilen" as the platform's own menu with two choices, "Link senden" and "In deine Story" (docs/tech/SHARING.md
 * "Story"). iOS: share-menu.ios.tsx (SwiftUI menu); Android: share-menu.android.tsx (the Compose menu). Web: never a
 * story (no Instagram hand-over), so the button shares the link.
 * @use Inside `ShareButton` only, when it has a `story` and Instagram can take one.
 * @not In a screen (`ShareButton` with `story`). A page's other actions (`PageMenu`). A share sheet of our own: the system's share sheet stays the way to send a link.
 * @limit Two items, always these. The trigger keeps the share button's look; the system brings the menu's motion.
 */
export function ShareMenu({ trigger, onLink }: ShareMenuProps) {
  return trigger(onLink);
}
