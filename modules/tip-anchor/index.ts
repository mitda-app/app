import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { createElement, Fragment, type ComponentType, type JSX, type ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';

type TipSpec = { id: string; title: string; message: string; /** SF Symbol (iOS) */ symbol: string };
export type TipAnchorProps = ViewProps & {
  tip: TipSpec;
  /** Present while true; JS decides when (one at a time). */
  visible: boolean;
  /** Arrow edge preference; default: system chooses. */
  arrowEdge?: 'top' | 'bottom' | 'leading' | 'trailing';
  /** iOS: the tip's symbol and close button colour; default: the system tint. */
  tint?: string;
  /** Called once when the user dismisses it (close button, tap outside) or the system removes it. */
  onDismiss?: () => void;
  children: React.ReactNode;
};

// Null on web, in builds made before this module, and on iOS < 17 (no TipKit): then TipAnchor is a plain View.
const native = requireOptionalNativeModule<{ supported: boolean; textTheme?: boolean }>('TipAnchor');
const NativeTipAnchor: ComponentType<TipAnchorProps> | null = native?.supported
  ? requireNativeView<TipAnchorProps>('TipAnchor')
  : null;

export function TipAnchor(props: TipAnchorProps): JSX.Element {
  if (NativeTipAnchor) return createElement(NativeTipAnchor, props);
  const { tip: _tip, visible: _visible, arrowEdge: _arrowEdge, tint: _tint, onDismiss: _onDismiss, children, ...rest } = props;
  return createElement(View, rest, children);
}

// Android only. Null in builds made before this view: then Material's text stays in the system font.
const NativeTextTheme: ComponentType<{ children?: ReactNode }> | null = native?.textTheme ? requireNativeView('TipAnchor', 'TextThemeView') : null;

/** Around a Material component that takes no font (a dialog, the snackbar), right inside its `Host`: its text in the app's font. */
export function TextTheme({ children }: { children: ReactNode }): JSX.Element {
  return createElement(NativeTextTheme ?? Fragment, null, children);
}
