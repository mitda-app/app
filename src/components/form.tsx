/**
 * Form kit for the venue dashboard (docs/tech/MANAGE.md). Contract: src/screens/manage/README.md.
 * Every piece pads itself, so it sits directly inside a `Section` (one grouped surface, hairlines between rows).
 */
import { Host, Switch } from '@expo/ui';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { Stack, usePreventRemove } from 'expo-router';
import { Children, isValidElement, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, TextInput, useWindowDimensions, View, type TextInputProps } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { cardSurface, SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { Icon } from '@/components/icon';
import { Appear, fadeIn, fadeOut, slide, Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Touchable } from '@/components/touchable';
import { colors, control, duration, ease, MaxWideWidth, radius, space, touchTarget, type, type icons, WideBreakpoint } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatEuro, parseEuro } from '@/utils/money';

const os = process.env.EXPO_OS;
const pad = { paddingHorizontal: space.lg, paddingVertical: space.md } as const;

export type BadgeSpec = { label: string; tone: 'default' | 'muted' };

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

/** Labelled text input. */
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
}) {
  return (
    <View style={[flush ? null : pad, { gap: space.xs }]}>
      <ThemedText variant="subhead" tone="secondaryLabel">
        {label}
      </ThemedText>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onBlur={onDone}
        onSubmitEditing={onSubmit ?? onDone}
        placeholder={placeholder}
        placeholderTextColor={colors.tertiaryLabel}
        aria-label={label}
        aria-invalid={!!error}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={autoComplete === 'email' || autoComplete === 'street-address' ? false : undefined}
        maxLength={maxLength}
        style={[
          type.body,
          {
            minHeight: multiline ? touchTarget * 2 : touchTarget,
            paddingHorizontal: space.md,
            paddingVertical: space.sm,
            textAlignVertical: multiline ? 'top' : 'center',
            borderRadius: radius.md,
            borderCurve: 'continuous',
            backgroundColor: colors.fill,
            color: colors.label,
          },
        ]}
      />
      <Caption error={error} hint={hint} />
    </View>
  );
}

/** Euro input ("12,50") ⇄ integer cents. Empty or not a price reports `undefined`. */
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
export function SwitchRow({ label, hint, value, onValueChange }: { label: string; hint?: string; value: boolean; onValueChange: (value: boolean) => void }) {
  return (
    <View style={[pad, { gap: space.xs }]}>
      <Host matchContents={{ vertical: true }} ignoreSafeArea="all" style={{ width: '100%' }}>
        <Switch label={label} value={value} onValueChange={onValueChange} />
      </Host>
      <Caption hint={hint} />
    </View>
  );
}

/** Grouped form section: one surface, hairline between its children. Wrap anything that isn't a kit piece in a padded View. */
export function Section({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  return (
    <LayoutAnimationConfig skipEntering>
      {/* The whole section glides when something above it comes, goes or grows. */}
      <Animated.View layout={slide} style={{ gap: space.sm }}>
        {title ? <SectionHeader title={title} /> : null}
        {/* A row that comes or goes fades, the rows around it slide (MOTION.md "Appear"). Nothing on the first frame. */}
        <Animated.View layout={slide} style={cardSurface}>
          {/* Keyed by the child's own key, so a row added above doesn't remount (and re-stagger) every row below it. */}
          {Children.toArray(children).map((child, i) => (
            <Animated.View
              key={isValidElement(child) && child.key != null ? child.key : i}
              entering={fadeIn}
              exiting={fadeOut}
              layout={slide}>
              {/* A hairline of its own, inset from the edge like a native list. A border on this animated view came out
                  black on iOS (the dynamic colour got lost) and ran edge to edge. */}
              {i === 0 ? null : <View style={{ height: StyleSheet.hairlineWidth, marginLeft: space.lg, backgroundColor: colors.separator }} />}
              {child}
            </Animated.View>
          ))}
        </Animated.View>
        {footer ? (
          <Appear>
            <Swap id={footer}>
              <ThemedText variant="caption" tone="secondaryLabel" style={{ paddingHorizontal: space.xs }}>
                {footer}
              </ThemedText>
            </Swap>
          </Appear>
        ) : null}
      </Animated.View>
    </LayoutAnimationConfig>
  );
}

/**
 * The one list row of the app (COMPONENTS.md "Rows"); pressable with a chevron when `onPress` is set.
 * `leading`: anything in front instead of an icon (avatar, thumbnail, time stub, check mark).
 * `meta`: a quiet line above the title (time · place). `badges`: several tags in a row. `trailing` sits before the
 * chevron (a switch, a button, a price). `selected`: the row of a list-detail layout that is open.
 * `accessory`: the glyph at the end of a pressable row that does something other than open a page (add, external).
 * `longPress`: a second, rarer action (the way home in Google Maps on iOS); screen readers get it as a named action.
 */
export function ListRow({
  title,
  subtitle,
  meta,
  badge,
  badges,
  icon,
  leading,
  onPress,
  trailing,
  accessory = 'chevron',
  selected,
  accessibilityRole = 'button',
  accessibilityLabel,
  above,
  longPress,
}: {
  title: string;
  subtitle?: string;
  meta?: string;
  badge?: BadgeSpec;
  badges?: BadgeSpec[];
  icon?: keyof typeof icons;
  leading?: ReactNode;
  onPress?: () => void;
  trailing?: ReactNode;
  accessory?: keyof typeof icons;
  selected?: boolean;
  accessibilityRole?: 'button' | 'link' | 'checkbox';
  accessibilityLabel?: string;
  /** A block on its own line over the title, e.g. the way home's departure tile. */
  above?: ReactNode;
  longPress?: { label: string; onPress: () => void };
}) {
  const tags = badges ?? (badge ? [badge] : []);
  const content = (
    <>
      {/* The open row of a list-detail layout: its fill fades (a platform colour, so opacity, not colour). */}
      {selected === undefined ? null : (
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.fill, opacity: selected ? 1 : 0, transitionProperty: 'opacity', transitionDuration: duration.small, transitionTimingFunction: ease.cssOut }]}
        />
      )}
      {leading ?? (icon ? <Icon name={icon} color={colors.secondaryLabel} /> : null)}
      <View style={{ flex: 1, gap: space.xxs }}>
        {above ? <View style={{ marginBottom: space.xs }}>{above}</View> : null}
        {meta ? (
          <Swap id={meta}>
            <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
              {meta}
            </ThemedText>
          </Swap>
        ) : null}
        <Swap id={title}>
          <ThemedText variant="headline">{title}</ThemedText>
        </Swap>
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
              <Badge key={b.label} label={b.label} muted={b.tone === 'muted'} />
            ))}
          </Swap>
        ) : null}
      </View>
      {trailing}
      {onPress ? <Icon name={accessory} size="inline" color={colors.tertiaryLabel} /> : null}
    </>
  );
  const style = [pad, { minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md }] as const;
  return onPress ? (
    <Touchable
      row
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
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

/** Multi-select chips; `single` keeps exactly the tapped one. */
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
const two = (n: number) => String(n).padStart(2, '0');
/** Device-local "YYYY-MM-DDTHH:mm", the value format of <input type="datetime-local">. */
const localIso = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
const dateOpts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } as const;
const timeOpts = { hour: '2-digit', minute: '2-digit' } as const;
const showLocal = (ms: number, mode: Mode) =>
  new Intl.DateTimeFormat(i18n.locale, { ...(mode !== 'time' && dateOpts), ...(mode !== 'date' && timeOpts) }).format(ms);

/**
 * Date and/or time as epoch ms. iOS: compact SwiftUI DatePicker; Android: M3 dialogs; web: the browser's input.
 * No clear action: for an optional value, show the field behind a `SwitchRow`.
 */
export function DateTimeField({
  label,
  value,
  onChange,
  mode,
  error,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number) => void;
  mode: Mode;
  error?: string;
}) {
  // shortcut: device-local time (venue timezone = device timezone), upgrade when a second city in another timezone exists.
  const [step, setStep] = useState<'date' | 'time'>(); // Android: which dialog is open
  // Unset: the pickers open at the next full hour (fixed per mount).
  const [fallback] = useState(() => Math.ceil(Date.now() / 3_600_000) * 3_600_000);
  const date = new Date(value ?? fallback);
  const set = (d: Date) => onChange(mode === 'date' ? new Date(d).setHours(0, 0, 0, 0) : d.getTime());

  let picker: ReactNode;
  if (os === 'web') {
    const iso = localIso(date);
    picker = (
      <input
        type={mode === 'datetime' ? 'datetime-local' : mode}
        aria-label={label}
        aria-invalid={!!error}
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
    picker = <DateTimePicker value={date} mode={mode} display="compact" onValueChange={(_, d) => set(d)} />;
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
        <DateTimePicker
          value={date}
          mode={step}
          is24Hour
          onValueChange={(_, d) => {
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
      action: t('manage.content.leave'),
      cancel: t('manage.content.stay'),
      onConfirm: () => {
        setLeft(true);
        repeat();
      },
    });
  });
  return () => {
    setLeft(true);
    disable();
  };
}

/**
 * Form page: sets the Stack title and scrolls with the keyboard. The one filled submit button sits in a bar that
 * stays at the bottom, with the error above it and an optional quiet `secondary` action next to it.
 * `aside` is the live preview: pinned on the right from `WideBreakpoint` on, a foldable block at the top on a phone.
 */
export function FormScreen({
  title,
  children,
  submitLabel,
  onSubmit,
  busy,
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
  /** Submit and `secondary` are greyed, e.g. while a picture uploads. */
  disabled?: boolean;
  error?: string;
  secondary?: { label: string; onPress: () => void };
  aside?: ReactNode;
  asideTitle?: string;
}) {
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= WideBreakpoint && !!aside;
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
      <Animated.View layout={slide}>
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: colors.separator,
            backgroundColor: colors.background,
            paddingHorizontal: pageContent.padding,
            paddingTop: space.md,
            paddingBottom: Math.max(insets.bottom, space.md),
          }}>
          <View style={{ gap: space.sm, maxWidth: pageContent.maxWidth, width: '100%', alignSelf: 'center' }}>
            <StatusLine text={error} error />
            {/* wrap-reverse: when both don't fit in one row, the submit button stays on top. */}
            <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap-reverse', gap: space.sm }}>
              {secondary ? <Button variant="tonal" label={secondary.label} onPress={secondary.onPress} disabled={disabled || busy} style={{ flexGrow: 1 }} /> : null}
              <Button label={busy ? t('manage.shell.saving') : submitLabel} onPress={onSubmit} busy={busy} disabled={disabled} style={{ flexGrow: 1 }} />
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

/** Badge for an item's review / publish state; live items (published, active) get none. */
export function reviewBadge(review: 'pending' | 'rejected' | null | undefined, status: string): BadgeSpec | undefined {
  if (review) return { label: t(`manage.shell.${review}`), tone: 'default' };
  if (status === 'draft' || status === 'paused' || status === 'cancelled' || status === 'hidden') return { label: t(`manage.shell.${status}`), tone: 'muted' };
  return undefined;
}
