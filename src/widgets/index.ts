// Web: no home-screen widgets (feed.ts writes them on iOS and Android).
import type { WidgetViewer } from './feed';

export type { WidgetViewer } from './feed';
export const syncWidgets = (_viewer: WidgetViewer): Promise<void> => Promise.resolve();
