/**
 * Form kit for the venue dashboard (docs/tech/MANAGE.md). Contract: src/screens/manage/README.md.
 * Every piece pads itself, so it sits directly inside a `Section` (one grouped surface, hairlines between rows).
 */
import { Host, Switch } from '@expo/ui';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { Stack, usePreventRemove, type Href } from 'expo-router';
import { Children, createContext, isValidElement, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type TextInputProps } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedKeyboard, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HOUR } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { cardSurface, SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { DateDialog } from '@/components/date-dialog';
import { Icon } from '@/components/icon';
import { Appear, fadeIn, fadeOut, slide, Swap, useHydrated } from '@/components/motion';
import { pageContent } from '@/components/page';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { categoryColors, colors, control, iconSize, lightColors, manageLayout, MaxWideWidth, outlinedField, radius, selectFade, space, spring, touchTarget, type, type CategoryFamily, type icons, type Light, unfitOpacity, useBrand, WideBreakpoint } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDayMonth } from '@/utils/format';
import { toHHMM, toYmd } from '@/utils/manage-dates';
import { formatEuro, parseEuro } from '@/utils/money';

const os = process.env.EXPO_OS;
const pad = { paddingHorizontal: space.lg, paddingVertical: space.md } as const;

/** `live`, `wait`, `alert`: a state in the dashboard's lists, in colour (green, yellow, orange). `ki`: the KI says so, nobody checked it (violet). */
export type BadgeSpec = { label: string; tone: 'default' | 'muted' | 'live' | 'wait' | 'alert' | 'ki' };
const BADGE_FAMILY = { live: 'green', wait: 'yellow', alert: 'orange', ki: 'violet' } as const;

/**
 * What a kind of thing looks like in a row's tile in the admin area: the icon says the kind, the kind has one colour.
 * The guest's menus keep the quiet tile and colour only a state (`light`; owner, 2026-12-17).
 */
export const tileFamily: Partial<Record<keyof typeof icons, CategoryFamily>> = {
  // You and what is yours: the account, what you saved, your deals.
  person: 'pink',
  account: 'pink',
  idCard: 'pink',
  saved: 'pink',
  deal: 'pink',
  drop: 'pink',
  qr: 'pink',
  // People and places.
  crew: 'green',
  group: 'green',
  following: 'green',
  place: 'green',
  home: 'green',
  where: 'green',
  power: 'green',
  solo: 'green',
  // Ways there and back, and what a place is like.
  transit: 'green',
  taxi: 'green',
  directions: 'green',
  map: 'green',
  skyClear: 'green',
  catFood: 'green',
  awarenessTeam: 'green',
  awarenessConcept: 'green',
  queer: 'green',
  approachable: 'green',
  water: 'green',
  quietRoom: 'green',
  same: 'green',
  repair: 'green',
  // Plans, dates and messages (feedback and a rating are messages to us).
  calendar: 'blue',
  plans: 'blue',
  vote: 'blue',
  morning: 'blue',
  mail: 'blue',
  replies: 'blue',
  feedback: 'blue',
  rate: 'blue',
  thanks: 'blue',
  time: 'blue',
  tickets: 'blue',
  call: 'blue',
  thumbDown: 'blue',
  translate: 'blue',
  edit: 'blue',
  // Notices, and the place's owner.
  bell: 'yellow',
  store: 'yellow',
  costs: 'yellow',
  // The app and its tools.
  phone: 'violet',
  ai: 'violet',
  language: 'violet',
  haptics: 'violet',
  chart: 'violet',
  shuffle: 'violet',
  admin: 'violet',
  link: 'violet',
  list: 'violet',
  share: 'violet',
  eye: 'violet',
  eyeOff: 'violet',
  // Rules, warnings and ways out.
  terms: 'orange',
  partnerTerms: 'orange',
  file: 'orange',
  signOut: 'orange',
  shield: 'orange',
  flag: 'orange',
  warning: 'orange',
  repeat: 'orange',
  search: 'orange',
  help: 'orange',
};

/** The square a row leads with (`ThumbIcon`, the dashboard's pictures and its add tile). */
export const thumbTile = { width: control.lg, height: control.lg, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderCurve: 'continuous' } as const;
const miniTile = { width: manageLayout.mini, height: manageLayout.mini, borderRadius: radius.sm } as const;
const smallTile = { width: control.sm, height: control.sm, borderRadius: radius.sm } as const;

/**
 * A row's leading tile: a filled icon on the quiet fill. `light` colours it as a traffic light (`lightColors`: `ok`
 * green, `wait` yellow, `act` red) when the row's state matters; `family` is the dashboard's colour for a kind.
 * @use The leading of a menu or dashboard row that has no picture: through `Section` `tiles` (quiet, or the row's `light`), or as `ListRow` `leading` with the `family` said (the dashboard). The mark of a card that asks for something, with `light`.
 * @not A row that has a picture, a time or a face (`Thumb`, `Stub`, `AvatarStack`). A button (`IconButton`). A colour picked for looks: on the guest side a colour is a state, and the row's line says the same in words.
 * @limit One size (`control.lg`); `small` (`control.sm`) only in a table row or the page list at the desk. `light` only for a state that is true right now; `act` only while the person can do something about it.
 */
export function ThumbIcon({ icon, family, light, small }: { icon: keyof typeof icons; family?: CategoryFamily; light?: Light; small?: boolean | 'mini' }) {
  const bg = light ? lightColors[light] : family ? categoryColors[family].soft : undefined;
  return (
    <View style={[thumbTile, small === 'mini' ? miniTile : small ? smallTile : null, { backgroundColor: bg ?? colors.fill }]}>
      <Icon name={icon} size={small === 'mini' ? 'inline' : small ? 'body' : 'button'} color={bg ? categoryColors.on : colors.secondaryLabel} />
    </View>
  );
}

/** Set by `Section` `tiles`: its rows draw their `icon` as a tile. */
const Tiles = createContext(false);

/** An error comes and goes with a fade, and replaces the hint by cross-fading; a hint there from the start is just there. */
function Caption({ error, hint }: { error?: string; hint?: string }) {
  const text = error ?? hint;
  return (
    <LayoutAnimationConfig skipEntering>
      {text ? (
        <Appear>
          <Swap id={text}>
            <ThemedText variant="caption" tone={error ? 'destructive' : 'secondaryLabel'} accessibilityLiveRegion={error ? 'polite' : 'none'}>
              {text}
            </ThemedText>
          </Swap>
        </Appear>
      ) : null}
    </LayoutAnimationConfig>
  );
}

// The floated label is M3's bodySmall over the resting bodyLarge; the outline's notch opens `space.xs` either side of it.
const floatScale = type.caption.fontSize / type.body.fontSize;
const notchStart = space.lg - space.xs;

/**
 * Android: the M3 outlined text field around `Field`'s input. The label rests inside like a placeholder and floats into a
 * notch in the outline on focus or once filled (`spring.fast`; instant under Reduce Motion). The notch is the outline drawn
 * three times, clipped (left of the notch, right of it, under it), so it works on any surface: no backdrop colour to match.
 */
function Outline({ label, floated, focused, error, children }: { label: string; floated: boolean; focused: boolean; error: boolean; children: ReactNode }) {
  const brand = useBrand();
  const reduce = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  const [labelWidth, setLabelWidth] = useState(0);
  const p = useSharedValue(floated ? 1 : 0);
  useEffect(() => {
    p.value = reduce ? (floated ? 1 : 0) : withSpring(floated ? 1 : 0, spring.fast);
  }, [floated, reduce, p]);
  // Resting, the label is the input's first line (same type, same inset); floated, its middle sits on the outline.
  const lift = space.lg + (type.body.lineHeight * fontScale) / 2;
  const gap = labelWidth * floatScale + space.xs * 2;
  const labelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift * p.value }, { scale: 1 - (1 - floatScale) * p.value }] }));
  const rightClip = useAnimatedStyle(() => ({ left: notchStart + gap * p.value }));
  const rightLine = useAnimatedStyle(() => ({ left: -(notchStart + gap * p.value) }));
  const underClip = useAnimatedStyle(() => ({ width: gap * p.value }));
  const underLine = useAnimatedStyle(() => ({ width: notchStart + gap * p.value + space.lg }));
  const width = focused ? outlinedField.focusLine : outlinedField.line;
  const line = {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: radius.xs,
    borderWidth: width,
    borderColor: error ? colors.destructive : focused ? brand.accent : colors.tertiaryLabel,
  } as const;
  const clip = { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' } as const;
  return (
    // Room above for the floated label's upper half, there from the start so nothing shifts when it floats.
    <View style={{ marginTop: (type.caption.lineHeight * fontScale) / 2 }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[clip, { left: 0, width: notchStart }]}>
          <View style={[line, { left: 0, width: notchStart + space.lg }]} />
        </View>
        <Animated.View style={[clip, { right: 0 }, rightClip]}>
          <Animated.View style={[line, { right: 0 }, rightLine]} />
        </Animated.View>
        <Animated.View style={[clip, { left: notchStart, top: width }, underClip]}>
          <Animated.View style={[line, { left: -notchStart, top: -width }, underLine]} />
        </Animated.View>
      </View>
      {children}
      {/* Seen, not read: the input carries the label for screen readers. Taps go through to the input. */}
      <Animated.View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        style={[{ position: 'absolute', top: space.lg, left: space.lg, right: space.lg, flexDirection: 'row', transformOrigin: 'left center' }, labelStyle]}>
        <ThemedText
          numberOfLines={1}
          tone={error ? 'destructive' : focused ? 'accent' : 'secondaryLabel'}
          onLayout={(e) => setLabelWidth(e.nativeEvent.layout.width)}
          style={{ flexShrink: 1 }}>
          {label}
        </ThemedText>
      </Animated.View>
    </View>
  );
}

/**
 * Labelled text input.
 * @use Typed text with its label above it, one line or `multiline`: a name, an email, a title, a description. In a `Section`, a `Sheet` or a pinned bar.
 * @not A price (`MoneyField`). A date or time (`DateTimeField`). One of a few options (`ChoiceChips`). The search tab's field (`SearchField`). A bare `TextInput` in a screen: extend this instead.
 * @limit `error` and `hint` are about this field and show under it. An error of the whole form goes in a `StatusLine` above the action. `hideLabel` only where a title right above already names the field (the place sheet's search); `icon`, `hideLabel` and `bare` are iOS and web: Android keeps its outlined field. `bare` only for a letter (a mail's head and text). A `multiline` field is as tall as its text, never a box that scrolls inside itself.
 */
export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  hint,
  multiline,
  keyboardType,
  autoCapitalize,
  maxLength,
  onDone,
  onSubmit,
  autoComplete,
  flush,
  hideLabel,
  icon,
  bare,
  rows,
  inputProps,
  inputRef,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  /** The person is done typing: return key, or the field loses focus. May fire twice. */
  onDone?: () => void;
  /** The return key alone (a form that sends): leaving the field does nothing. */
  onSubmit?: () => void;
  placeholder?: string;
  error?: string;
  hint?: string;
  multiline?: boolean;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  maxLength?: number;
  autoComplete?: TextInputProps['autoComplete'];
  /** Inside a surface that pads itself (a card): no padding of its own. */
  flush?: boolean;
  /** iOS and web: no visible label above the field, where the sheet's title already says it (a screen reader still reads it). Android keeps its label inside the outline. */
  hideLabel?: boolean;
  /** iOS and web: a glyph at the start of the field (a magnifier on a search field). */
  icon?: keyof typeof icons;
  /** iOS and web: a line of a letter, no box of its own: the label leads on the same line ("An", "Betreff"), the text stands on the section. */
  bare?: boolean;
  /** `multiline`: the lines it shows while empty (default 2); it grows with the text from there. */
  rows?: number;
  /** What an editor needs from the input itself: the selection and key presses (the mail composer's marks). */
  inputProps?: Pick<TextInputProps, 'selection' | 'onSelectionChange' | 'onKeyPress' | 'inputAccessoryViewID'>;
  /** The input, to put the cursor back into it after a press beside it (the composer's toolbar). */
  inputRef?: RefObject<ComponentRef<typeof TextInput> | null>;
}) {
  const brand = useBrand();
  // Android draws the M3 outlined text field: the label rests inside and floats into the outline (`Outline`).
  const outlined = os === 'android';
  const [focused, setFocused] = useState(false);
  const floated = focused || value !== '';
  const minHeight = multiline ? Math.max(touchTarget * 2, (rows ?? 0) * type.body.lineHeight) : touchTarget;
  // Web: a textarea keeps the height it was given and scrolls inside itself; set to its text's height after every
  // change, it grows and shrinks with it as the native inputs do by themselves.
  // shortcut: measured on a change of the text, not of the width; a resized window fits on the next key.
  const own = useRef<ComponentRef<typeof TextInput>>(null);
  const ref = inputRef ?? own;
  useLayoutEffect(() => {
    const el = os === 'web' && multiline ? (ref.current as unknown as HTMLTextAreaElement | null) : null;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value, multiline, ref]);
  const input = (
    <TextInput
      ref={ref}
      {...inputProps}
      value={value}
      onChangeText={onChangeText}
      onFocus={outlined ? () => setFocused(true) : undefined}
      onBlur={
        outlined
          ? () => {
              setFocused(false);
              onDone?.();
            }
          : onDone
      }
      onSubmitEditing={onSubmit ?? onDone}
      // M3: while the label rests inside the field, it is the placeholder; the hint shows once the label has floated.
      placeholder={outlined && !floated ? undefined : placeholder}
      placeholderTextColor={colors.tertiaryLabel}
      aria-label={label}
      aria-invalid={!!error}
      multiline={multiline}
      keyboardType={keyboardType}
      autoCapitalize={autoCapitalize}
      autoComplete={autoComplete}
      autoCorrect={autoComplete === 'email' || autoComplete === 'street-address' ? false : undefined}
      maxLength={maxLength}
      // Android: the brand's cursor and handles, not the system theme's teal. iOS keeps its own.
      {...(os === 'android' && { cursorColor: brand.accent, selectionHandleColor: brand.accent })}
      style={[
        type.body,
        outlined
          ? {
              minHeight,
              padding: space.lg,
              textAlignVertical: multiline ? 'top' : 'center',
              // No EditText underline: `Outline` draws the field.
              backgroundColor: 'transparent',
              color: colors.label,
            }
          : {
              minHeight,
              paddingHorizontal: space.md,
              paddingVertical: space.sm,
              textAlignVertical: multiline ? 'top' : 'center',
              borderRadius: radius.md,
              borderCurve: 'continuous',
              backgroundColor: colors.fill,
              color: colors.label,
            },
        // The glyph's row draws the fill and the corners.
        !outlined && icon ? { flex: 1, paddingLeft: 0, backgroundColor: 'transparent' } : null,
        // A letter's line: the section is the surface.
        !outlined && bare ? { flex: 1, paddingHorizontal: 0, backgroundColor: 'transparent' } : null,
      ]}
    />
  );
  if (outlined) {
    return (
      <View style={[flush ? null : pad, { gap: space.xs }]}>
        <Outline label={label} floated={floated} focused={focused} error={!!error}>
          {input}
        </Outline>
        {/* M3 supporting text lines up with the text inside the field. */}
        <View style={{ paddingHorizontal: space.lg }}>
          <Caption error={error} hint={hint} />
        </View>
      </View>
    );
  }
  const box = icon ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.md, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.fill }}>
      <Icon name={icon} size="inline" color={colors.secondaryLabel} />
      {input}
    </View>
  ) : (
    input
  );
  const field = bare ? (
    <View style={{ flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', gap: space.md }}>
      {hideLabel ? null : (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ minWidth: control.lg }}>
          {label}
        </ThemedText>
      )}
      {input}
    </View>
  ) : (
    <>
      {hideLabel ? null : (
        <ThemedText variant="subhead" tone="secondaryLabel">
          {label}
        </ThemedText>
      )}
      {box}
    </>
  );
  return (
    <View style={[flush ? null : pad, { gap: space.xs }]}>
      {/* Web: a real <label> around the field, so a click on the label focuses it. */}
      {os === 'web' ? <View {...({ role: 'label' } as object)} style={{ gap: space.xs }}>{field}</View> : field}
      <Caption error={error} hint={hint} />
    </View>
  );
}

/**
 * Euro input ("12,50") ⇄ integer cents. Empty or not a price reports `undefined`.
 * @use A price in euros in a dashboard form (a deal's price, an entry fee): typed as "12,50", reported as integer cents.
 * @not A count (`Stepper`). Any other typed value (`Field`). Showing a price: that is text (`ThemedText`).
 * @limit The text is seeded once: mount the form after its data has loaded.
 */
export function MoneyField({ label, cents, onChange }: { label: string; cents: number | undefined; onChange: (cents: number | undefined) => void }) {
  // shortcut: the text is seeded once, so a later change of `cents` from outside isn't shown; mount the form after its data has loaded.
  const [text, setText] = useState(cents === undefined ? '' : formatEuro(cents));
  return (
    <Field
      label={`${label} (€)`}
      value={text}
      onChangeText={(next) => {
        setText(next);
        onChange(parseEuro(next));
      }}
      placeholder="0,00"
      keyboardType="decimal-pad"
      maxLength={9}
      error={text.trim() && parseEuro(text) === undefined ? t('manage.shell.badMoney') : undefined}
    />
  );
}

/** Native switch (SwiftUI Toggle / M3 Switch) with its label; the whole row toggles. */
// The native switch has no accessibilityLabel prop: a modifier per platform, required there only (each loads its native module).
/* eslint-disable @typescript-eslint/no-require-imports -- loaded only on their platform */
// iOS also hides the Toggle's own (empty) label, so it takes only the switch's width beside our words.
const switchLabel = (label: string) =>
  os === 'ios'
    ? (({ accessibilityLabel, labelsHidden }) => [labelsHidden(), accessibilityLabel(label)])(require('@expo/ui/swift-ui/modifiers') as typeof import('@expo/ui/swift-ui/modifiers'))
    : os === 'android'
      ? [(require('@expo/ui/jetpack-compose/modifiers') as typeof import('@expo/ui/jetpack-compose/modifiers')).semantics({ contentDescription: label })]
      : undefined;
/* eslint-enable @typescript-eslint/no-require-imports */

/**
 * `accessibilityLabel` = what the switch turns on, when the visible label alone doesn't say (e.g. one per deal).
 * @use An on/off setting with its label in a `Section`: a notification, "Ich bin heute unterwegs", the switch an optional form field sits behind.
 * @not One of several options (`ChoiceChips`, `Segmented`). A toggle that is an action on a person or thing, like follow or "Bin dabei" (`Button`, `tonal`). A hand-built switch: the native one is the only one.
 * @limit The native switch brings the system's haptic: callers add none.
 */
export function SwitchRow({
  label,
  hint,
  value,
  onValueChange,
  accessibilityLabel,
  icon,
  light,
  leading,
  flush,
  disabled,
}: {
  label: string;
  hint?: string;
  icon?: keyof typeof icons;
  /** In front instead of an icon: the dashboard's coloured tile (`ThumbIcon`), as in `ListRow`. */
  leading?: ReactNode;
  /** The tile's traffic light in a `tiles` group, for a state that matters now. */
  light?: Light;
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel?: string;
  /** Can't be changed right now (its value still loads, or the phone doesn't allow what it switches): dimmed, keeps its state. */
  disabled?: boolean;
  /** Inside a surface that pads itself (a tile's cell): no padding of its own. */
  flush?: boolean;
}) {
  // The words in the row's own type (`ListRow`: headline over subhead), the native switch alone at the end. The whole
  // row toggles; a screen reader reaches the switch, which carries the label.
  const tiles = useContext(Tiles);
  return (
    <Touchable row accessible={false} disabled={disabled} onPress={() => onValueChange(!value)} style={[flush ? null : pad, { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
      {leading ?? (icon ? tiles ? <ThumbIcon icon={icon} light={light} /> : <Icon name={icon} size="button" /> : null)}
      <View style={{ flex: 1, gap: space.xxs }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <ThemedText variant="headline">{label}</ThemedText>
        {hint ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {hint}
          </ThemedText>
        ) : null}
      </View>
      <Toggle label={accessibilityLabel ?? label} value={value} onValueChange={onValueChange} disabled={disabled} />
    </Touchable>
  );
}

/**
 * The native switch alone, for a row whose press does something else (`ListRow` `trailing`).
 * @use The on/off of a thing in a list whose row opens that thing: a rule the model learned.
 * @not A setting (`SwitchRow`, whose whole row toggles).
 * @limit `label` says what it turns on: nothing visible belongs to it. It takes its own touch, the row's press does not fire.
 */
export function Toggle({ label, value, onValueChange, disabled }: { label: string; value: boolean; onValueChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    // Its own touch (native: the responder; web: the click, which bubbled up twice, from the label and from its input):
    // without this the row's press fired too, and one tap called the handler up to three times (unseen while each sets
    // the same value; a handler that asks first opened its sheet as often).
    <View onStartShouldSetResponder={() => true} {...(os === 'web' ? ({ role: 'group', 'aria-label': label, onClick: (e: { stopPropagation: () => void }) => e.stopPropagation() } as object) : null)}>
      <Host matchContents ignoreSafeArea="all">
        <Switch value={value} onValueChange={onValueChange} disabled={disabled} modifiers={switchLabel(label)} />
      </Host>
    </View>
  );
}

/**
 * Grouped form section: one surface, hairline between its children. Wrap anything that isn't a kit piece in a padded View.
 * @use A group of rows, settings or form fields on one surface with hairlines between them, with an optional `group` title above and a footnote below.
 * @not A padded box around a prompt, an info or a result (`Card`). A box per row ("Everything's a Card"): the rows share one `Section`. A content section under a display-font title (`SectionHeader`, `editorial`, over its own content).
 * @limit Children are kit pieces (`ListRow`, `Field`, `SwitchRow`, `ChoiceChips`, `DateTimeField`); anything else goes in a padded `View`. `tiles`: a group of the guest side, whose rows draw their `icon` as a quiet tile (`ThumbIcon`), coloured only by a row's `light`; a row there with `leading` (a picture, a face, a time) keeps it. No hairline under `ChoiceChips`: the chips and the field after them are one question. It glides by itself when something above it changes: no `layout` around it. `bare` for a control that is its own surface (a `Segmented`): title and footnote, no card and no hairlines, the control straight on the page.
 */
export function Section({ title, footer, bare, tiles = false, children }: { title?: string; footer?: string; bare?: boolean; tiles?: boolean; children: ReactNode }) {
  // Web: no `entering` in the server's HTML (it would hide the rows until hydration; `useHydrated`).
  const hydrated = useHydrated();
  return (
    <Tiles.Provider value={tiles}>
    <LayoutAnimationConfig skipEntering>
      {/* The whole section glides when something above it comes, goes or grows. */}
      <Animated.View layout={slide} style={{ gap: space.sm }}>
        {title ? <SectionHeader title={title} /> : null}
        {/* A row that comes or goes fades, the rows around it slide (MOTION.md "Appear"). Nothing on the first frame. */}
        <Animated.View layout={slide} style={bare ? null : cardSurface}>
          {/* Keyed by the child's own key, so a row added above doesn't remount (and re-stagger) every row below it. */}
          {Children.toArray(children).map((child, i, all) => (
            <Animated.View
              key={isValidElement(child) && child.key != null ? child.key : i}
              entering={hydrated ? fadeIn : undefined}
              exiting={fadeOut}
              layout={slide}>
              {/* A hairline of its own, inset from the edge like a native list. A border on this animated view came out
                  black on iOS (the dynamic colour got lost) and ran edge to edge. */}
              {/* None under a row of chips: the chips and the field after them are one question and its note (the report form). */}
              {bare || i === 0 || isChips(all[i - 1]) ? null :<View style={{ height: StyleSheet.hairlineWidth, marginLeft: rowInset(child, tiles), backgroundColor: colors.separator }} />}
              {child}
            </Animated.View>
          ))}
        </Animated.View>
        {footer ? (
          <Appear>
            <Swap id={footer}>
              <ThemedText variant="caption" tone="secondaryLabel">
                {footer}
              </ThemedText>
            </Swap>
          </Appear>
        ) : null}
      </Animated.View>
    </LayoutAnimationConfig>
    </Tiles.Provider>
  );
}

const isChips = (node: ReactNode) => isValidElement(node) && node.type === ChoiceChips;

/** Where a hairline above a row starts: at its words when it leads with an icon (the icon column stays one column), as in a native list. */
const rowInset = (child: ReactNode, tiles: boolean) =>
  isValidElement<{ icon?: unknown }>(child) && (child.type === ListRow || child.type === SwitchRow) && child.props.icon ? (tiles ? tileIndent : rowIndent) : space.lg;

/** Where the words of a row with an icon start: a block that belongs to such a row (an unfolded week) lines up with them. */
export const rowIndent = space.lg + iconSize.button + space.md;
/** The same in a `Section` `tiles`, whose rows lead with the wider tile. */
export const tileIndent = space.lg + thumbTile.width + space.md;

/**
 * The one list row of the app (COMPONENTS.md "Rows"); pressable with a chevron when `onPress` is set.
 * `leading`: anything in front instead of an icon (avatar, thumbnail, time stub, check mark).
 * `meta`: a quiet line above the title (time · place). `badges`: several tags in a row. `trailing` sits before the
 * chevron (a switch, a short control, a price); `below` sits under the words, for a button with a label, so the title and
 * line keep the row's width. `selected`: the row of a list-detail layout that is open.
 * `accessory`: the glyph at the end of a pressable row that does something other than open a page (add, external);
 * `null` for a row that acts in place (a reset, a toggle): the chevron promises a page.
 * `longPress`: a second, rarer action (the way home in Google Maps on iOS); screen readers get it as a named action.
 * @use A row in a `Section`: a setting, a fact with one action, a form line, a person, an entry of a short list.
 * @not A feed entry with a picture (`FeedRow`). Running text (`ThemedText`). An empty state (`Message`): never a row used as text. A row hand-built from `View` and `Touchable`: extend this instead.
 * @limit One action per row; a rarer second one goes in `longPress`. Min height is the touch target.
 */
export function ListRow({
  title,
  subtitle,
  meta,
  badge,
  badges,
  icon,
  light,
  leading,
  onPress,
  href,
  trailing,
  accessory = 'chevron',
  selected,
  expanded,
  checked,
  accessibilityRole = href ? 'link' : 'button',
  accessibilityLabel,
  above,
  below,
  faded,
  longPress,
  titleLines,
}: {
  /** Leave out only when `above` says it all (the way home's walk). */
  title?: string;
  /** Clamp the title, as a card does: a list of events in a sheet, which must not outgrow the screen. A page's own rows never cut. */
  titleLines?: number;
  subtitle?: string;
  meta?: string;
  badge?: BadgeSpec;
  badges?: BadgeSpec[];
  icon?: keyof typeof icons;
  /** The tile's traffic light in a `tiles` group (`ok`, `wait`, `act`), for a state that matters now; the line says it in words too. */
  light?: Light;
  leading?: ReactNode;
  onPress?: () => void;
  /** Where the row leads: a real link on the web (new tab, copy link), opened on press on native (`Touchable` `href`). */
  href?: Href;
  trailing?: ReactNode;
  accessory?: keyof typeof icons | null;
  selected?: boolean;
  /** A row that unfolds more under it (the place page's hours): open or not, for screen readers. */
  expanded?: boolean;
  /** With the role `checkbox`: ticked or not, for screen readers (the mark itself is `trailing`). */
  checked?: boolean;
  accessibilityRole?: 'button' | 'link' | 'checkbox';
  accessibilityLabel?: string;
  /** A block on its own line over the title, e.g. the way home's departure tile. */
  above?: ReactNode;
  /** A block under the words: a labelled button ("Bin dabei") that would squeeze them as `trailing`. */
  below?: ReactNode;
  /** Switched off, still there: its tile and words step back, its switch does not. Leave it out where a row is never off. */
  faded?: boolean;
  longPress?: { label: string; onPress: () => void };
}) {
  const tags = badges ?? (badge ? [badge] : []);
  const tiles = useContext(Tiles);
  const lead = leading ?? (icon ? tiles ? <ThumbIcon icon={icon} light={light} /> : <Icon name={icon} size="button" /> : null);
  const content = (
    <>
      {/* The open row of a list-detail layout: its fill fades (a platform colour, so opacity, not colour). */}
      {selected === undefined ? null : (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.fill, opacity: selected ? 1 : 0 }, selectFade]}
        />
      )}
      {faded === undefined ? lead : <Animated.View style={[{ opacity: faded ? unfitOpacity : 1 }, selectFade]}>{lead}</Animated.View>}
      <Animated.View style={[{ flex: 1, gap: space.xxs }, faded === undefined ? null : [{ opacity: faded ? unfitOpacity : 1 }, selectFade]]}>
        {above ? <View style={title ? { marginBottom: space.xs } : undefined}>{above}</View> : null}
        {meta ? (
          <Swap id={meta}>
            <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
              {meta}
            </ThemedText>
          </Swap>
        ) : null}
        {title ? (
          <Swap id={title}>
            <ThemedText variant="headline" numberOfLines={titleLines}>
              {title}
            </ThemedText>
          </Swap>
        ) : null}
        {subtitle ? (
          <Swap id={subtitle}>
            <ThemedText variant="subhead" tone="secondaryLabel">
              {subtitle}
            </ThemedText>
          </Swap>
        ) : null}
        {tags.length ? (
          // A new review state ("Wartet" → "Abgelehnt") cross-fades.
          <Swap id={tags.map((b) => b.label).join()} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
            {tags.map((b) => (
              <Badge key={b.label} label={b.label} muted={b.tone === 'muted'} family={b.tone === 'default' || b.tone === 'muted' ? undefined : BADGE_FAMILY[b.tone]} />
            ))}
          </Swap>
        ) : null}
        {below ? <View style={{ flexDirection: 'row', marginTop: space.xs }}>{below}</View> : null}
      </Animated.View>
      {trailing}
      {(onPress || href) && accessory ? <Icon name={accessory} size="inline" color={colors.tertiaryLabel} /> : null}
    </>
  );
  const style = [pad, { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md }] as const;
  return onPress || href ? (
    <Touchable
      row
      href={href}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined && expanded === undefined && checked === undefined ? undefined : { selected, expanded, checked }}
      onPress={onPress}
      onLongPress={longPress?.onPress}
      accessibilityActions={longPress ? [{ name: 'longPress', label: longPress.label }] : undefined}
      onAccessibilityAction={longPress ? (e) => e.nativeEvent.actionName === 'longPress' && longPress.onPress() : undefined}
      style={style}>
      {content}
    </Touchable>
  ) : (
    <View style={style}>{content}</View>
  );
}

/**
 * Multi-select chips; `single` keeps exactly the tapped one.
 * @use Picking one (`single`) or several of a few short options in a form or sheet: categories, weekdays, a reason. They wrap onto more lines.
 * @not A filter over a list, or one chip alone (`Chip`). On/off (`SwitchRow`). Switching between views of a list (`Segmented`). The day of a tab root (`DayStrip`).
 * @limit `Chip` owns the haptic: callers add none.
 */
export function ChoiceChips<T extends string | number>({
  options,
  value,
  onChange,
  single,
}: {
  options: readonly { value: T; label: string }[];
  value: T[];
  onChange: (value: T[]) => void;
  single?: boolean;
}) {
  return (
    <View style={[pad, { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }]}>
      {options.map((o) => {
        const selected = value.includes(o.value);
        return (
          <Chip
            key={o.value}
            label={o.label}
            selected={selected}
            onPress={() => onChange(single ? [o.value] : selected ? value.filter((v) => v !== o.value) : [...value, o.value])}
          />
        );
      })}
    </View>
  );
}

type Mode = 'date' | 'time' | 'datetime';
/** Device-local "YYYY-MM-DDTHH:mm", the value format of <input type="datetime-local">. */
const localIso = (d: Date) => `${toYmd(d.getTime())}T${toHHMM(d.getTime())}`;
const dateOpts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } as const;
const timeOpts = { hour: '2-digit', minute: '2-digit' } as const;
// Built once per mode (device time, as the pickers are).
const showFmts = new Map<Mode, Intl.DateTimeFormat>();
const showLocal = (ms: number, mode: Mode) => {
  let f = showFmts.get(mode);
  if (!f) showFmts.set(mode, (f = new Intl.DateTimeFormat(i18n.locale, { ...(mode !== 'time' && dateOpts), ...(mode !== 'date' && timeOpts) })));
  return f.format(ms);
};

/**
 * Date and/or time as epoch ms. iOS: compact SwiftUI DatePicker; Android: M3 dialogs; web: the browser's input.
 * No clear action: for an optional value, show the field behind a `SwitchRow`.
 * @use A date, a time or both in a form, with its label: an event's start, a deal's window, the time of a plan.
 * @not Picking one of the next days (`DayStrip`). A date typed into a `Field`. Showing a date: that is text (`ThemedText`, `StubTile`).
 * @limit No clear action: an optional value sits behind a `SwitchRow`. iOS shows the compact native picker, Android M3 dialogs, web the browser's input.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  mode,
  error,
  min,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number) => void;
  mode: Mode;
  error?: string;
  /** Nothing before this can be picked: the pickers hide it where the platform can (Android's clock cannot), and an earlier pick becomes this. */
  min?: number;
}) {
  // shortcut: device-local time (venue timezone = device timezone), upgrade when a second city in another timezone exists.
  const [step, setStep] = useState<'date' | 'time'>(); // Android: which dialog is open
  // Unset: the pickers open at the next full hour (fixed per mount).
  const [fallback] = useState(() => Math.ceil(Date.now() / HOUR) * HOUR);
  const date = new Date(value ?? fallback);
  const set = (d: Date) => onChange(Math.max(mode === 'date' ? new Date(d).setHours(0, 0, 0, 0) : d.getTime(), min ?? -Infinity));
  const minimumDate = min === undefined ? undefined : new Date(min);

  let picker: ReactNode;
  if (os === 'web') {
    const iso = localIso(date);
    picker = (
      <input
        type={mode === 'datetime' ? 'datetime-local' : mode}
        aria-label={label}
        aria-invalid={!!error}
        min={minimumDate && (mode === 'date' ? localIso(minimumDate).slice(0, 10) : mode === 'time' ? localIso(minimumDate).slice(11) : localIso(minimumDate))}
        value={value === undefined ? '' : mode === 'date' ? iso.slice(0, 10) : mode === 'time' ? iso.slice(11) : iso}
        onChange={(e) => {
          const v = e.target.value;
          // Local wall-clock strings parse as device-local time. A cleared input is ignored (no clear action, see above).
          const next = new Date(mode === 'date' ? `${v}T00:00` : mode === 'time' ? `${iso.slice(0, 10)}T${v}` : v);
          if (v && !Number.isNaN(next.getTime())) set(next);
        }}
        style={{
          minHeight: control.md,
          padding: `0 ${space.md}px`,
          border: 'none',
          borderRadius: radius.md,
          backgroundColor: colors.fill as string,
          color: colors.label as string,
          fontFamily: 'inherit',
          fontSize: type.body.fontSize,
        }}
      />
    );
  } else if (os === 'ios' && value !== undefined) {
    picker = <DateTimePicker value={date} mode={mode} display="compact" minimumDate={minimumDate} onValueChange={(_, d) => set(d)} />;
  } else {
    picker = (
      <Button
        variant="tonal"
        label={value === undefined ? t('manage.shell.pick') : showLocal(value, mode)}
        onPress={() => (os === 'ios' ? set(date) : setStep(mode === 'time' ? 'time' : 'date'))}
      />
    );
  }

  return (
    <View style={[pad, { gap: space.xs }]}>
      <View style={{ minHeight: control.md, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
        <ThemedText>{label}</ThemedText>
        {/* iOS: the first tap turns the button into the system's picker, cross-faded in place. */}
        <Swap id={os === 'ios' && value !== undefined ? 'picker' : 'button'}>{picker}</Swap>
      </View>
      <Caption error={error} />
      {os === 'android' && step ? (
        <DateDialog
          value={date}
          mode={step}
          minimumDate={minimumDate}
          onPick={(d) => {
            set(d);
            // Android has no combined picker: the date dialog is followed by the time dialog.
            setStep(step === 'date' && mode === 'datetime' ? 'time' : undefined);
          }}
          onDismiss={() => setStep(undefined)}
        />
      ) : null}
    </View>
  );
}

/**
 * Asks before a form with unsaved changes is left: back button, swipe and hardware back, and closing the tab on web
 * (`usePreventRemove` brings the browser's own prompt). Returns `allow`: call it right before leaving on purpose (after a save or a delete).
 */
export function useLeaveGuard(dirty: boolean) {
  const [left, setLeft] = useState(false);
  const disable = usePreventRemove(dirty && !left, ({ repeat }) => {
    confirm({
      title: t('manage.content.leaveConfirm'),
      action: t('common.discard'),
      cancel: t('manage.content.stay'),
      onConfirm: () => {
        setLeft(true);
        repeat();
      },
    });
  });
  // What `leaving` asks about: a form in the pane beside a list goes without a navigation, so the guard above never hears of it.
  const open = dirty && !left;
  useEffect(() => {
    if (!open) return;
    unsaved++;
    return () => void unsaved--;
  }, [open]);
  return () => {
    setLeft(true);
    disable();
  };
}

let unsaved = 0;
/** Another row, or the pane's ×, while a form beside the list has unsaved changes: asks first (`useLeaveGuard` covers real navigation). */
export function leaving(go: () => void) {
  if (!unsaved) return go();
  confirm({ title: t('manage.content.leaveConfirm'), action: t('common.discard'), cancel: t('manage.content.stay'), onConfirm: go });
}

/**
 * Form page: sets the Stack title and scrolls with the keyboard. The one filled submit button sits in a bar that
 * stays at the bottom, with the error above it and an optional quiet `secondary` action next to it.
 * `aside` is the live preview: pinned on the right from `WideBreakpoint` on, a foldable block at the top on a phone.
 * @use A whole form page of the dashboard (an event, a deal, a place, a claim): the bar title, the fields in `Section`s, and the one filled submit pinned at the bottom with its error above it.
 * @not A consumer page (`Page`). A short question with one or two inputs (`Sheet`, `ask`). A page that only shows things (`Page` in `screens/manage/page.tsx`).
 * @limit One filled submit and at most one quiet `secondary`. `aside` is the live preview and nothing else.
 */
export function FormScreen({
  title,
  children,
  submitLabel,
  onSubmit,
  busy,
  busyLabel,
  disabled,
  error,
  secondary,
  aside,
  asideTitle,
}: {
  title: string;
  children: ReactNode;
  submitLabel: string;
  onSubmit: () => void;
  busy?: boolean;
  /** What the button says while it runs, when it does not save (default "Wird gespeichert …"). */
  busyLabel?: string;
  /** Submit and `secondary` are greyed, e.g. while a picture uploads. */
  disabled?: boolean;
  error?: string;
  secondary?: { label: string; onPress: () => void };
  aside?: ReactNode;
  asideTitle?: string;
}) {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WideBreakpoint && !!aside;
  // Android draws edge to edge, so the window no longer shrinks for the keyboard: the bar rises with it, and the form
  // above (a flex child) shrinks, which scrolls the focused field into view. iOS insets the scroll view itself.
  const keyboard = useAnimatedKeyboard();
  const bottom = Math.max(insets.bottom, space.md);
  const lift = useAnimatedStyle(() => (os === 'android' ? { paddingBottom: Math.max(0, keyboard.height.value - bottom) } : {}));
  const [folded, setFolded] = useState(false);
  const fold = (
    <Button
      variant="plain"
      icon={folded ? 'eye' : 'eyeOff'}
      label={t(folded ? 'manage.content.previewShow' : 'manage.content.previewHide')}
      accessibilityState={{ expanded: !folded }}
      onPress={() => setFolded(!folded)}
    />
  );

  const form = (
    <View style={{ flex: wide ? 3 : 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={pageContent}>
        {aside && !wide ? (
          <View style={{ gap: space.sm }}>
            {asideTitle ? <SectionHeader title={asideTitle} accessory={fold} /> : <View style={{ alignItems: 'flex-end' }}>{fold}</View>}
            {/* Folded and shown again it fades; with the page it is just there. */}
            <LayoutAnimationConfig skipEntering>{folded ? null : <Appear>{aside}</Appear>}</LayoutAnimationConfig>
          </View>
        ) : null}
        {/* One block, so the form glides up and down when the preview folds instead of jumping. */}
        <Animated.View layout={slide} style={{ gap: pageContent.gap }}>
          {children}
        </Animated.View>
      </ScrollView>
      {/* An error makes the bar taller: its top edge glides up over the form while the buttons glide down inside it by
          as much, so they stay where they are. The border stays on a plain view (its platform colour, as in `Section`). */}
      <Animated.View layout={slide} style={lift}>
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: colors.separator,
            backgroundColor: colors.background,
            paddingHorizontal: pageContent.padding,
            paddingTop: space.md,
            paddingBottom: bottom,
          }}>
          <View style={{ gap: space.sm, maxWidth: pageContent.maxWidth, width: '100%', alignSelf: 'center' }}>
            <StatusLine text={error} error />
            {/* wrap-reverse: when both don't fit in one row, the submit button stays on top. */}
            <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap-reverse', gap: space.sm }}>
              {secondary ? <Button variant="tonal" label={secondary.label} onPress={secondary.onPress} disabled={disabled || busy} style={{ flexGrow: 1 }} /> : null}
              <Button label={busy ? (busyLabel ?? t('manage.shell.saving')) : submitLabel} onPress={onSubmit} busy={busy} disabled={disabled} style={{ flexGrow: 1 }} />
            </Animated.View>
          </View>
        </View>
      </Animated.View>
    </View>
  );

  return (
    <ThemedView style={{ flex: 1 }}>
      <Stack.Screen options={{ title }} />
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', width: '100%', maxWidth: MaxWideWidth, alignSelf: 'center' }}>
          {form}
          <ScrollView style={{ flex: 2 }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: pageContent.padding, gap: space.sm }}>
            {asideTitle ? <SectionHeader title={asideTitle} /> : null}
            {aside}
          </ScrollView>
        </View>
      ) : (
        form
      )}
    </ThemedView>
  );
}

/**
 * Badge for an item's review / publish state. Live items (published, active) get none, unless `live`: a venue's own
 * lists say "Live" too, so every row has its state. `publishAt`: a draft that goes live by itself then says when.
 */
export function reviewBadge(review: 'pending' | 'rejected' | null | undefined, status: string, live = false, publishAt?: number | null): BadgeSpec | undefined {
  if (!review && status === 'draft' && publishAt) return { label: t('manage.shell.scheduled', { date: formatDayMonth(publishAt) }), tone: 'default' };
  if (review) return { label: t(`manage.shell.${review}`), tone: review === 'pending' ? 'wait' : 'alert' };
  if (status === 'draft' || status === 'paused' || status === 'cancelled' || status === 'hidden') return { label: t(`manage.shell.${status}`), tone: 'muted' };
  return live ? { label: t('manage.shell.placeTab.live'), tone: 'live' } : undefined;
}
