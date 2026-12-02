import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { createElement, type ComponentType, type JSX } from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';

// Null on Android, web, in builds made before this module, and before iOS 26: then ScrollEdge is a plain View.
const native = process.env.EXPO_OS === 'ios' ? requireOptionalNativeModule<{ supported: boolean }>('ScrollEdge') : null;
const NativeScrollEdge: ComponentType<ViewProps> | null = native?.supported ? requireNativeView<ViewProps>('ScrollEdge') : null;

/** A view over the top of a scroll view under which iOS 26 draws its scroll edge effect (`UIScrollEdgeElementContainerInteraction`). */
export function ScrollEdge(props: ViewProps): JSX.Element {
  return createElement(NativeScrollEdge ?? View, props);
}

export type TabBarShape = { left: number; right: number; width: number; height: number };
// Null on Android, web and in builds made before it: then nothing reports, and callers keep their own margins.
const NativeTabBarGuide: ComponentType<ViewProps & { onTabBar: (e: { nativeEvent: TabBarShape }) => void }> | null =
  process.env.EXPO_OS === 'ios' && requireOptionalNativeModule('TabBarGuide') ? requireNativeView('TabBarGuide') : null;

/**
 * An invisible view that reports where its screen's tab bar is drawn (window points): a bar pinned over it lines up
 * with it, on any device, without guessing the system's margins. Renders nothing where it cannot tell.
 */
export function TabBarGuide({ onTabBar }: { onTabBar: (shape: TabBarShape) => void }): JSX.Element | null {
  if (!NativeTabBarGuide) return null;
  return createElement(NativeTabBarGuide, { pointerEvents: 'none', style: StyleSheet.absoluteFill /* re-lays out with the screen: rotation, split view */, onTabBar: (e) => onTabBar(e.nativeEvent) });
}
