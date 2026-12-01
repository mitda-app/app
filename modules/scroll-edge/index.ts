import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { createElement, type ComponentType, type JSX } from 'react';
import { View, type ViewProps } from 'react-native';

// Null on Android, web, in builds made before this module, and before iOS 26: then ScrollEdge is a plain View.
const native = process.env.EXPO_OS === 'ios' ? requireOptionalNativeModule<{ supported: boolean }>('ScrollEdge') : null;
const NativeScrollEdge: ComponentType<ViewProps> | null = native?.supported ? requireNativeView<ViewProps>('ScrollEdge') : null;

/** A view over the top of a scroll view under which iOS 26 draws its scroll edge effect (`UIScrollEdgeElementContainerInteraction`). */
export function ScrollEdge(props: ViewProps): JSX.Element {
  return createElement(NativeScrollEdge ?? View, props);
}
