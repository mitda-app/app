import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, duration, ease, radius, shadow, space, touchTarget, useBrand } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type MenuPillProps = {
  /** What the pill shows: the current choice ("Heute") or the group name ("Extras"). */
  label: string;
  /** Filled in the selected colour: the choice differs from the default. */
  active: boolean;
  sections: readonly { title?: string; options: readonly { value: string; label: string }[] }[];
  selected: readonly string[];
  onSelect: (value: string) => void;
  /** Multi-select menus stay open after a tap. */
  keepOpen?: boolean;
};

const MENU_WIDTH = 240;
const fade = { transitionProperty: 'opacity', transitionDuration: duration.small, transitionTimingFunction: ease.cssOut } as const;
const face = { flexDirection: 'row', alignItems: 'center', gap: space.xs } as const;

/**
 * A filter pill that opens a menu (Entdecken: Wann / Was / Extras). iOS: menu-pill.ios.tsx (SwiftUI Menu).
 * shortcut: Android shares this JS dropdown with web; move to Compose `DropdownMenu` when Android gets its polish pass.
 */
export function MenuPill({ label, active, sections, selected, onSelect, keepOpen }: MenuPillProps) {
  const brand = useBrand();
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const close = () => setAnchor(null);
  const content = (color: ColorValue) => (
    <>
      <ThemedText variant="label" style={{ color }}>
        {label}
      </ThemedText>
      <Icon name="chevronDown" size="inline" color={color} />
    </>
  );

  return (
    <View ref={anchorRef} collapsable={false}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: !!anchor }}
        hitSlop={{ top: control.slop, bottom: control.slop }}
        onPress={() => anchorRef.current?.measureInWindow((x, y, _w, h) => setAnchor({ x, y: y + h + space.xs }))}
        style={{
          minHeight: control.sm,
          paddingLeft: space.lg,
          paddingRight: space.md,
          justifyContent: 'center',
          borderRadius: radius.full,
          backgroundColor: colors.fill,
        }}>
        {/* The selected fill and colours fade over the plain ones (as in Chip); a new choice cross-fades the label. */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius.full, backgroundColor: brand.selected, opacity: active ? 1 : 0 }, fade]} />
        <Swap id={label}>
          <Animated.View style={[face, { opacity: active ? 0 : 1 }, fade]}>{content(colors.label)}</Animated.View>
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, face, { opacity: active ? 1 : 0 }, fade]}>
            {content(brand.onSelected)}
          </Animated.View>
        </Swap>
      </Touchable>
      <Dropdown anchor={anchor} onClose={close}>
        {sections.map((section, i) => (
          <View key={section.title ?? i} style={i > 0 ? { marginTop: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.separator } : undefined}>
            {section.title ? (
              <ThemedText variant="caption" tone="secondaryLabel" style={{ paddingHorizontal: space.lg, paddingBottom: space.xs }}>
                {section.title}
              </ThemedText>
            ) : null}
            {section.options.map((o) => {
              const on = selected.includes(o.value);
              return (
                <Touchable
                  key={o.value}
                  row
                  accessibilityRole="menuitem"
                  accessibilityState={{ checked: on }}
                  onPress={() => {
                    haptic.select();
                    onSelect(o.value);
                    if (!keepOpen) close();
                  }}
                  style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
                  <ThemedText style={{ flex: 1 }}>{o.label}</ThemedText>
                  {/* Always there, so ticking a multi-select option fades the check in instead of popping it. */}
                  <Animated.View style={[{ opacity: on ? 1 : 0 }, fade]}>
                    <Icon name="check" size="inline" color={brand.selected} />
                  </Animated.View>
                </Touchable>
              );
            })}
          </View>
        ))}
      </Dropdown>
    </View>
  );
}

/**
 * The JS menu panel under an anchor point (Android and web; iOS uses the native menu): a dimless modal that a tap
 * outside closes. Shared by `MenuPill` and the page menu (`page-menu.tsx`).
 */
export function Dropdown({ anchor, onClose, children }: { anchor: { x: number; y: number } | null; onClose: () => void; children: ReactNode }) {
  const window = useWindowDimensions();
  return (
    <Modal transparent visible={!!anchor} animationType="fade" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityElementsHidden importantForAccessibility="no" />
      {anchor ? (
        <View
          accessibilityRole="menu"
          style={{
            position: 'absolute',
            top: anchor.y,
            left: Math.max(space.lg, Math.min(anchor.x, window.width - MENU_WIDTH - space.lg)),
            width: MENU_WIDTH,
            paddingVertical: space.sm,
            borderRadius: radius.lg,
            borderCurve: 'continuous',
            backgroundColor: colors.surfaceRaised,
            boxShadow: shadow.floating,
          }}>
          {children}
        </View>
      ) : null}
    </Modal>
  );
}
