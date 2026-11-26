import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, shadow, space, touchTarget, useBrand } from '@/constants/theme';
import { haptic } from '@/utils/haptics';

export type MenuPillProps = {
  /** What the pill shows: the current choice ("Heute") or the group name ("Extras"). */
  label: string;
  /** Filled in the action colour: the choice differs from the default. */
  active: boolean;
  sections: readonly { title?: string; options: readonly { value: string; label: string }[] }[];
  selected: readonly string[];
  onSelect: (value: string) => void;
  /** Multi-select menus stay open after a tap. */
  keepOpen?: boolean;
};

const MENU_WIDTH = 240;

/**
 * A filter pill that opens a menu (Entdecken: Wann / Was / Extras). iOS: menu-pill.ios.tsx (SwiftUI Menu).
 * shortcut: Android shares this JS dropdown with web; move to Compose `DropdownMenu` when Android gets its polish pass.
 */
export function MenuPill({ label, active, sections, selected, onSelect, keepOpen }: MenuPillProps) {
  const brand = useBrand();
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const window = useWindowDimensions();
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const close = () => setAnchor(null);
  const fg = active ? brand.onAccent : colors.label;

  return (
    <View ref={anchorRef} collapsable={false}>
      <Touchable
        accessibilityRole="button"
        accessibilityState={{ expanded: !!anchor }}
        hitSlop={{ top: control.slop, bottom: control.slop }}
        onPress={() => anchorRef.current?.measureInWindow((x, y, _w, h) => setAnchor({ x, y: y + h + space.xs }))}
        style={{
          minHeight: control.sm,
          paddingLeft: space.lg,
          paddingRight: space.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xs,
          borderRadius: radius.full,
          backgroundColor: active ? brand.accent : colors.fill,
        }}>
        <ThemedText variant="label" style={{ color: fg }}>
          {label}
        </ThemedText>
        <Icon name="chevronDown" size="inline" color={fg} />
      </Touchable>
      <Modal transparent visible={!!anchor} animationType="fade" onRequestClose={close}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityElementsHidden importantForAccessibility="no" />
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
                      {on ? <Icon name="check" size="inline" color={brand.accent} /> : null}
                    </Touchable>
                  );
                })}
              </View>
            ))}
          </View>
        ) : null}
      </Modal>
    </View>
  );
}
