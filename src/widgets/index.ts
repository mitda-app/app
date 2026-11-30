// Web and Android: no home-screen widgets. Android's widgets (expo-widgets) can't open the app on a tap and can't change
// by themselves at a set time: docs/design/SYSTEM_INTEGRATION.md "Home-screen widgets".
import type { WidgetViewer } from './index.ios';

export type { WidgetViewer } from './index.ios';
export const syncWidgets = (_viewer: WidgetViewer): Promise<void> => Promise.resolve();
