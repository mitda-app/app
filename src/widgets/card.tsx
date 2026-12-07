// Web and Android: no widget layout here (card.ios.tsx is iOS's; Android draws its own in modules/mitda-widgets).
// Must stay .tsx: Metro tries `.ts` before `.tsx` and checks the plain `card.ts` before `card.ios.tsx`, so iOS would get this stub and every widget stayed empty.
export type { Paint, WidgetProps } from './card.ios';
export const CardLayout = undefined;
