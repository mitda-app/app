import { Link } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import type { GestureResponderEvent } from 'react-native';

/** One quick action of a card's long-press menu. `icon`: an SF Symbol (the iOS menu shows it). */
export type CardAction = {
  title: string;
  icon: ComponentProps<typeof Link.MenuAction>['icon'];
  onPress: () => void;
  /** Web, which has no long-press menu: a long press runs this one ("Verwalten" for admins and teams, src/screens/here). */
  hold?: boolean;
};

/** iOS: the long-press menu beside the peek. A function, not a component: `Link` looks for `Link.Menu` among its own children. */
export const linkMenu = (actions: readonly CardAction[]) =>
  process.env.EXPO_OS === 'ios' ? (
    <Link.Menu>
      {actions.map((a) => (
        <Link.MenuAction key={a.title} title={a.title} icon={a.icon} onPress={a.onPress} />
      ))}
    </Link.Menu>
  ) : null;

/**
 * No long-press menu here: iOS has the native peek and menu (`linkMenu`), on web a right-click is the browser's.
 * Android: card-menu.android.tsx (the Compose menu at the finger). Put `onLongPress` on the card's pressable and
 * render `menu` beside it.
 * Web: an action a card must offer is on the card itself, as its + is. "Warum sehe ich das?" is a pick's reason line,
 * which is a button there (`ReasonLine` in screens/feed/event-card.tsx); share and the route are on the detail page.
 * Only an action marked `hold` runs on a long press there (the press then does not open the card).
 */
export function useCardMenu(actions: readonly CardAction[]): { onLongPress: ((e: GestureResponderEvent) => void) | undefined; menu: ReactNode } {
  const held = process.env.EXPO_OS === 'web' ? actions.find((a) => a.hold) : undefined;
  return { onLongPress: held && (() => held.onPress()), menu: null };
}
