import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
// design-ok: Modal is the layer of our own Dropdown on Android and web, where there is no native menu
import { Modal, Pressable, StyleSheet, useWindowDimensions, View, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, selectFade as fade, shadow, space, touchTarget, useBrand } from '@/constants/theme';
import { arrowFocus, type KeyEvent } from '@/utils/arrow-keys';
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

export const MENU_WIDTH = 240;
const web = process.env.EXPO_OS === 'web';
const face = { flexDirection: 'row', alignItems: 'center', gap: space.xs } as const;

/**
 * A filter pill that opens a menu (the dashboard's list filters, the surprise page). iOS: menu-pill.ios.tsx (SwiftUI Menu).
 * shortcut: Android shares this JS dropdown with web; move to Compose `DropdownMenu` when Android gets its polish pass.
 * @use A pill that shows a filter's current choice and opens a menu to change it: the dashboard's list filters, the choices of the surprise page.
 * @not A toggle without a menu (`Chip`). A few views of one list (`Segmented`). The day of a tab root (`DayStrip`). A page's ··· (`PageMenu`).
 * @limit Owns its haptic. `active` only when the choice differs from the default. iOS: the native menu; Android and web: `Dropdown`.
 */
export function MenuPill({ label, active, sections, selected, onSelect, keepOpen }: MenuPillProps) {
  const brand = useBrand();
  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const [anchor, setAnchor] = useState<MenuAnchor | null>(null);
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
    // Android takes no touch outside the parent, so the pill's hitSlop needs a parent of the full target (48 dp).
    <View ref={anchorRef} collapsable={false} style={process.env.EXPO_OS === 'android' ? { minHeight: touchTarget, justifyContent: 'center' } : undefined}>
      <Touchable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ expanded: !!anchor }}
        hitSlop={{ top: control.slop, bottom: control.slop }}
        ripple={active ? brand.onSelected : colors.label}
        onPress={() => anchorRef.current?.measureInWindow((x, y, _w, h) => setAnchor(below(x, y, h)))}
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
                  // Web: a ticked item is a checkbox (multi-select) or a radio (one choice) of the menu.
                  {...(web ? ({ role: keepOpen ? 'menuitemcheckbox' : 'menuitemradio' } as object) : null)}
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

/** Where a menu opens for a trigger measured in the window: under it (`y`), or over it (`top`, from `below`) when there is no room below. */
export type MenuAnchor = { x: number; y: number; top?: number };
export const below = (x: number, y: number, h: number): MenuAnchor => ({ x, y: y + h + space.xs, top: y - space.xs });

/**
 * The JS menu panel under an anchor point (Android and web; iOS uses the native menu): a dimless modal that a tap
 * outside closes. Shared by `MenuPill` and the page menu (`page-menu.tsx`). It opens upward when there is no room
 * below and always stays inside the window. Web: the first item takes the focus, arrow keys move it, Escape closes
 * and the focus goes back to the trigger (the modal's own focus trap).
 * @use The menu panel of a shared control on Android and web, under its measured trigger: `MenuPill`, `PageMenu`, a card's long-press menu (`card-menu.tsx`).
 * @not iOS: the native menu there. A menu built in a consumer screen (`MenuPill`, `PageMenu`). Picking or composing something bigger than a menu (`Sheet`).
 * @limit The caller measures the trigger (`below`), gives its items the `menuitem` role and fires the selection haptic of a pick.
 */
export function Dropdown({ anchor, onClose, children }: { anchor: MenuAnchor | null; onClose: () => void; children: ReactNode }) {
  const window = useWindowDimensions();
  // Measured per opening: a menu that opens again is placed anew.
  const [measured, setMeasured] = useState<{ anchor: MenuAnchor; height: number }>();
  const height = anchor && measured?.anchor === anchor ? measured.height : undefined;
  const menu = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (!web || height === undefined) return;
    const el = menu.current as unknown as HTMLElement | null;
    // The ticked item if there is one, else the first.
    (el?.querySelector<HTMLElement>('[role^=menuitem][aria-checked=true]') ?? el?.querySelector<HTMLElement>('[role^=menuitem]'))?.focus();
  }, [height]);
  const room = window.height - space.lg;
  const top = !anchor || height === undefined ? 0 : anchor.y + height <= room ? anchor.y : anchor.top !== undefined && anchor.top - height >= space.lg ? anchor.top - height : Math.max(space.lg, room - height);
  return (
    <Modal transparent visible={!!anchor} animationType="fade" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityElementsHidden importantForAccessibility="no" {...(web ? ({ 'aria-hidden': true, tabIndex: -1 } as object) : null)} />
      {anchor ? (
        <View
          ref={menu}
          accessibilityRole="menu"
          onLayout={(e) => setMeasured({ anchor, height: e.nativeEvent.layout.height })}
          {...(web ? ({ onKeyDown: (e: KeyEvent) => arrowFocus(e, '[role^=menuitem]', 'y') } as object) : null)}
          style={{
            position: 'absolute',
            top,
            left: Math.max(space.lg, Math.min(anchor.x, window.width - MENU_WIDTH - space.lg)),
            width: MENU_WIDTH,
            // Placed once measured, so it never shows a frame in the wrong spot.
            opacity: height === undefined ? 0 : 1,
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
