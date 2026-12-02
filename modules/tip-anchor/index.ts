import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { createElement, type ComponentType, type JSX } from 'react';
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
const native = requireOptionalNativeModule<{ supported: boolean }>('TipAnchor');
const NativeTipAnchor: ComponentType<TipAnchorProps> | null = native?.supported
  ? requireNativeView<TipAnchorProps>('TipAnchor')
  : null;

export function TipAnchor(props: TipAnchorProps): JSX.Element {
  if (NativeTipAnchor) return createElement(NativeTipAnchor, props);
  const { tip: _tip, visible: _visible, arrowEdge: _arrowEdge, tint: _tint, onDismiss: _onDismiss, children, ...rest } = props;
  return createElement(View, rest, children);
}
