import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { ScrollView, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MaxContentWidth, radius, space, usePoster } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { ScrollEdge } from "../../modules/scroll-edge";

/**
 * Full-screen brand poster for sign-in and setup (BRAND.md "Full-screen brand moments"): flamingo with a plum corner
 * (dark: ink with a plum glow). Content scrolls so the largest text sizes still reach the buttons.
 * @use A full-screen brand moment without chrome that is seen once: sign-in (`/welcome`) and setup (`/setup`).
 * @not A page inside the app (`Page`, `TitledScreen`). Brand content inside a native screen (`PosterCard`, `StoryCard`). A sheet (`Sheet`).
 * @limit Posters stay rare: no new one without the owner. Text on it takes its colours from `usePoster()`, not the canvas label.
 */
export function Poster({ children }: { children: ReactNode }) {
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
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          flexGrow: 1,
          gap: space.xl,
          paddingTop: insets.top + space.md,
          paddingBottom: insets.bottom + space.lg,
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
    </View>
  );
}

/**
 * The same poster as a card: brand content inside a native screen (the signed-out account tab).
 * @use The poster as a card inside a native screen: the account tab's card, the age question, the Drop. `StoryCard` is built on it.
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
