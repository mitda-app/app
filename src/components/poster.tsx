import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { ScrollView, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MaxContentWidth, radius, space, usePoster } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

/**
 * Full-screen brand poster for sign-in and setup (BRAND.md "Full-screen brand moments"): flamingo with a plum corner
 * (dark: ink with a plum glow). Content scrolls so the largest text sizes still reach the buttons.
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
    </View>
  );
}

/** The same poster as a card: brand content inside a native screen (the signed-out account tab). */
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
