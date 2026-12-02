import { GlassContainer, GlassView } from 'expo-glass-effect';
import { createContext, use, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type ViewStyle } from 'react-native';

import { OnToolbar } from '@/components/fab';
import { IconButton } from '@/components/icon-button';
import { chat, colors, control, liquidGlass, shadow, space, type, useBrand } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** The side margins of the bar, set by the screen that pins it (`ChatFrame`: the tab bar's own, read off the system). */
export const BarInset = createContext<number>(space.md);

const ios = process.env.EXPO_OS === 'ios';
const android = process.env.EXPO_OS === 'android';
// The field's padding around the send button. Android: `IconButton` `sm` brings its own 48 dp target around the disc, which is that padding.
const pad = android ? 0 : space.xs;
// One line of text makes the field exactly as high as the leading button (`control.md`), the send button centred in its end.
const linePad = (control.md - type.body.lineHeight) / 2 - pad;
// A capsule at one line, concentric with the send button inside it (its padding is the difference of the radii).
const capsule: ViewStyle = { borderRadius: control.md / 2, borderCurve: 'continuous' };

/**
 * The bar's surfaces: Liquid Glass on iOS 26 (floating controls over the conversation, PLATFORMS.md "Liquid Glass
 * rules"), a raised solid capsule on older iOS, the plain field surface on Android and the web. No overflow or opacity on it.
 */
function Capsule({ interactive, style, children }: { /** A button: the glass answers the touch. Not the field. */ interactive?: boolean; style?: ViewStyle; children: ReactNode }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  if (liquidGlass)
    return (
      <GlassView isInteractive={interactive} glassEffectStyle="regular" colorScheme={scheme} style={[capsule, style]}>
        {children}
      </GlassView>
    );
  if (ios) return <View style={[capsule, { backgroundColor: colors.surfaceRaised, boxShadow: shadow.floating }, style]}>{children}</View>;
  return <View style={[capsule, { backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator }, style]}>{children}</View>;
}

/**
 * The bar under a conversation: the `leading` button (photos, or a "+" menu of them and the tools), the field that grows
 * to about five lines and then scrolls, and the round send button. `top`: what goes with the message, inside the field
 * over the text (the attached item, photos about to go, answer buttons, a status). `above`: suggestions over the bar
 * (quick replies). The screen pins it to the bottom, above the keyboard, with its side margins in `BarInset`. On iOS the
 * buttons and the field float as capsules (Liquid Glass from iOS 26), the buttons without discs of their own.
 * @use The writing bar of a chat: a venue's conversation with us, our side of it on the phone and at the desk.
 * @not A form line (`Field`). A search (`SearchField`). A comment or note that is saved, not sent (`Field` `multiline`).
 * @limit One per screen, pinned at the bottom. `onSend` only fires with `canSend`; the caller clears the text after a send.
 */
export function MessageBar({
  label,
  placeholder,
  value,
  onChangeText,
  onSend,
  canSend,
  sendLabel,
  leading,
  top,
  above,
  maxLength,
}: {
  /** What a screen reader calls the field. */
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  canSend: boolean;
  sendLabel: string;
  leading?: ReactNode;
  top?: ReactNode;
  above?: ReactNode;
  maxLength?: number;
}) {
  const brand = useBrand();
  const inset = use(BarInset);
  // Neighbouring glass shares one sampling region and melts together when close (rule 4).
  const Row = liquidGlass ? GlassContainer : View;
  return (
    <View style={{ gap: space.sm, paddingHorizontal: inset, paddingTop: above ? space.md : space.sm, paddingBottom: space.sm }}>
      {above}
      <Row style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
        {leading ? (
          ios ? (
            <Capsule interactive style={{ flexDirection: 'row' }}>
              <OnToolbar value>{leading}</OnToolbar>
            </Capsule>
          ) : (
            leading
          )
        ) : null}
        <Capsule style={{ flex: 1, padding: pad }}>
          {/* On the text's left edge, clear of the capsule's corners. */}
          {top ? <View style={{ paddingHorizontal: space.lg - pad, paddingTop: space.md - pad, paddingBottom: space.xs }}>{top}</View> : null}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, paddingLeft: space.lg - pad }}>
            <TextInput
              accessibilityLabel={label}
              value={value}
              onChangeText={onChangeText}
              placeholder={placeholder}
              placeholderTextColor={colors.secondaryLabel}
              multiline
              maxLength={maxLength}
              // Android: the brand's cursor and handles, as in `Field`. iOS keeps its own.
              {...(android && { cursorColor: brand.accent, selectionHandleColor: brand.accent })}
              // Return makes a new line; the button sends. On a hardware keyboard (the desk) Enter sends, Shift+Enter breaks.
              onKeyPress={(e) => {
                const k = e.nativeEvent as { key: string; shiftKey?: boolean };
                if (process.env.EXPO_OS === 'web' && k.key === 'Enter' && !k.shiftKey && canSend) {
                  (e as unknown as { preventDefault: () => void }).preventDefault();
                  onSend();
                }
              }}
              style={[type.body, { flex: 1, color: colors.label, maxHeight: chat.field, paddingVertical: linePad, outlineStyle: 'none' } as object]}
            />
            {/* design-ok: the glyph sits on the button's own accent disc (disabled: IconButton greys it on the fill) */}
            <IconButton
              icon="send"
              size="sm"
              label={sendLabel}
              disabled={!canSend}
              onPress={onSend}
              background={canSend ? brand.accent : colors.fill}
              color={brand.onAccent}
            />
          </View>
        </Capsule>
      </Row>
    </View>
  );
}
