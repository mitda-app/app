// Web and Android: no widget layout (card.ios.tsx is iOS's).
// Must stay .tsx: Metro tries `.ts` before `.tsx` and checks the plain `card.ts` before `card.ios.tsx`, so iOS would get this stub and every widget stayed empty.
export type { Paint, WidgetProps } from './card.ios';
export const CardLayout = undefined;
