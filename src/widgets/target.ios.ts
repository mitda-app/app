import { requireOptionalNativeModule } from 'expo';
import type { Widget } from 'expo-widgets';

import { widgetPaint } from '@/constants/theme';

import { HeimwegLive } from '../../modules/heimweg-live';
import { CardLayout, type WidgetProps } from './card';
import type { Card, Kind, Target } from './core';

// iOS: the cards go to the widget extension as a timeline, and iOS switches them with the app closed.
// An app built before expo-widgets was added has no ExpoWidgets module, and importing the package throws on load.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only when the native module exists
const widgets = requireOptionalNativeModule('ExpoWidgets') ? (require('expo-widgets') as typeof import('expo-widgets')) : undefined;

const made = new Map<Kind, Widget<WidgetProps>>();
/** The widget, its layout stored. Until a layout is stored the extension draws an empty box, so this runs before any fetch. */
function widget(kind: Kind, first: Card): Widget<WidgetProps> {
  const known = made.get(kind);
  if (known) return known;
  if (typeof CardLayout !== 'string') throw new Error('widget layout was not compiled as a widget');
  const w = widgets!.createWidget<WidgetProps>(kind, CardLayout as never, { card: first, paint: widgetPaint });
  w.reload();
  made.set(kind, w);
  return w;
}

export const target: Target | undefined = widgets && {
  start: (kind, first) => void widget(kind, first),
  write: (kind, slots, first) => widget(kind, first).updateTimeline(slots.map((s) => ({ date: new Date(s.from), props: { card: s.card, paint: widgetPaint } }))),
  dir: () => widgets.widgetsDirectory ?? undefined,
  // Undefined in a build from before the function: then the widgets are always synced.
  placed: HeimwegLive?.widgetsPlaced && (() => HeimwegLive!.widgetsPlaced!()),
};
