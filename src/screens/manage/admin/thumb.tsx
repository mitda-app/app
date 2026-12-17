import type { ComponentProps } from 'react';

import { ThumbIcon as Tile, tileFamily } from '@/components/form';

/**
 * The admin's row tile: the same icon always sits on the same colour, so a list reads by colour before it is read by
 * word. The colours are the app's one map (`tileFamily`, shared with the guest's menus); `family` overrides.
 */
export function ThumbIcon({ icon, family }: ComponentProps<typeof Tile>) {
  return <Tile icon={icon} family={family ?? tileFamily[icon]} />;
}
