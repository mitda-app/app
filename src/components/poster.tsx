import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { ScrollView, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedKeyboard, useAnimatedStyle, type AnimatedProps } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { OnSoft } from "@/components/themed-text";
import { MaxContentWidth, radius, space, usePoster } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { ScrollEdge } from "../../modules/scroll-edge";

/**
 * Full-screen brand poster for sign-in and setup (BRAND.md "Full-screen brand moments"): flamingo with a plum corner
 * (dark: ink with a plum glow). Content scrolls so the largest text sizes still reach the buttons.
 * @use A full-screen brand moment without chrome that is seen once: sign-in (`/welcome`) and setup (`/setup`).
 * @not A page inside the app (`Page`, `TitledScreen`). Brand content inside a native screen (`PosterCard`, `StoryCard`). A sheet (`Sheet`).
 * @limit Posters stay rare: no new one without the owner. Text on it takes its colours from `usePoster()`, not the canvas label. The screen's action goes in `base` (a `PosterBase`), not at the end of the content.
 */
export function Poster({ children, base }: { children: ReactNode; /** The ink base with the screen's action (`PosterBase`). It stays put under the scrolling content and rides on the keyboard. */ base?: ReactNode }) {
  const p = usePoster();
  const insets = useSafeAreaInsets();
  // RN renders CSS gradients natively since 0.80; the type still lacks them.
  const bg = {
    backgroundColor: p.bg,
    backgroundImage: p.gradient,
  } as ViewStyle;
  return (
    // The gradient sits on a plain View: Android's ScrollView doesn't draw one.
    <View style={[{ flex: 1 }, bg]}>
      <ScrollView
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        // With a base the whole poster makes room for the keyboard (`KeyboardRoom`), so the action stays above it.
        automaticallyAdjustKeyboardInsets={!base}
        contentContainerStyle={{
          flexGrow: 1,
          gap: space.xl,
          paddingTop: insets.top + space.md,
          paddingBottom: base ? space.lg : insets.bottom + space.lg,
          paddingHorizontal: space.xl,
          width: "100%",
          maxWidth: MaxContentWidth,
          alignSelf: "center",
        }}
      >
        <StatusBar style={useColorScheme() === "dark" ? "light" : "dark"} />
        {children}
      </ScrollView>
      {/* iOS 26: the system's scroll edge effect under the status bar once the content scrolls up into it. */}
      <ScrollEdge pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, height: insets.top }} />
      {base}
      {base ? <KeyboardRoom /> : null}
    </View>
  );
}

/** As tall as the keyboard, under the base: the base and its button ride on it (Android edge-to-edge resizes nothing by itself). */
function KeyboardRoom() {
  const keyboard = useAnimatedKeyboard();
  const room = useAnimatedStyle(() => ({ height: keyboard.height.value }));
  const p = usePoster();
  return <Animated.View style={[{ backgroundColor: p.base }, room]} />;
}

/**
 * The ink base of a full-screen poster (owner, 2026-12-17, mock-up `mockups/setup-rework.html`): a band at the thumb
 * that holds the screen's one action, so blue sits on ink and every poster has the same place to tap. Text in it turns
 * flamingo by itself (`OnSoft` `'ink'`). `entering`, `exiting`: for a base that arrives after the screen and leaves before it (setup's ending).
 * @use The action of a `Poster` screen, passed as its `base`: the sign-in buttons, a setup step's button.
 * @not A pinned bar on a page or in a sheet (`Dock`, the sheet's own actions). A dark card inside content.
 * @limit Only as a `Poster`'s `base`. One filled button; a second action is `plain` in `brandSurface.flamingo`. Provider buttons in it take `scheme="dark"`.
 */
export function PosterBase({ children, entering, exiting }: { children: ReactNode; entering?: AnimatedProps<ViewStyle>["entering"]; exiting?: AnimatedProps<ViewStyle>["exiting"] }) {
  const insets = useSafeAreaInsets();
  const p = usePoster();
  return (
    <Animated.View
      entering={entering}
      exiting={exiting}
      style={{ backgroundColor: p.base, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, borderCurve: "continuous", paddingTop: space.lg, paddingBottom: insets.bottom + space.lg, paddingHorizontal: space.xl }}
    >
      <View style={{ gap: space.md, width: "100%", maxWidth: MaxContentWidth, alignSelf: "center" }}>
        <OnSoft.Provider value="ink">{children}</OnSoft.Provider>
      </View>
    </Animated.View>
  );
}

/**
 * The same poster as a card: brand content inside a native screen (the signed-out account tab).
 * @use The poster as a card inside a native screen: the age question, the Drop. `StoryCard` is built on it.
 * @not A card that explains or invites (`StoryCard`). An info box, a prompt or a result (`Card`). Content (`PickCard`, `EventCard`, `PlaceCard`).
 * @limit Posters stay rare: no new one without the owner. Text on it takes its colours from `usePoster()`, not the canvas label.
 */
export function PosterCard({ children }: { children: ReactNode }) {
  const p = usePoster();
  const bg = {
    backgroundColor: p.bg,
    backgroundImage: p.gradient,
  } as ViewStyle;
  return (
    <View
      style={[
        {
          padding: space.xl,
          gap: space.lg,
          borderRadius: radius.xxl,
          borderCurve: "continuous",
          overflow: "hidden",
        },
        bg,
      ]}
    >
      {children}
    </View>
  );
}
