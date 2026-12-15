import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { androidHaptic, type AndroidHaptic } from './haptics-android';
import { hapticsOn } from './prefs';

// Rules (docs/design/MOTION.md §5): one per user action, same frame as the visual, never the only feedback.
// Android uses system haptic constants: crisp, no VIBRATE permission. impact/notification would be buzzy there.
// Which constant exists depends on the API level (haptics-android.ts); a rejection must never reach the caller.
const os = process.env.EXPO_OS;

const droid = (kind: AndroidHaptic) =>
  Haptics.performAndroidHapticsAsync(androidHaptic(kind, Number(Platform.Version)) as Haptics.AndroidHaptics).catch(() => {});

const later = (ms: number, fn: () => unknown) => setTimeout(fn, ms);

const all = {
  /** Button press on brand screens (sign-in, setup). Native controls bring their own. */
  tap: () =>
    os === 'ios'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : os === 'android' && droid('tap'),
  /** Signature of the one big moment ("Lena ist mitda."): three soft pulses timed to the waving hand (WavingHand, `handWave`): its two turns at the right and its landing. */
  wave: () => {
    if (os === 'ios') {
      later(400, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));
      later(900, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));
      later(1350, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    } else if (os === 'android') {
      later(400, () => droid('tick'));
      later(900, () => droid('tick'));
      later(1350, () => droid('success'));
    }
  },
  /**
   * "Ganze Bande": the group reached a deal's top tier. It follows the select tick of the step that got there (the
   * stepper's or the tier's own), so the three read as one rising pattern: tick, a firmer tap, success. Timed to the
   * light that sweeps the row (`glint`).
   */
  crowd: () => {
    if (os === 'ios') {
      later(180, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
      later(360, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    } else if (os === 'android') {
      later(180, () => droid('tick'));
      later(360, () => droid('success'));
    }
  },
  select: () =>
    os === 'ios' ? Haptics.selectionAsync() : os === 'android' && droid('select'),
  toggle: (on: boolean) =>
    os === 'ios'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : os === 'android' && droid(on ? 'toggleOn' : 'toggleOff'),
  success: () =>
    os === 'ios'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : os === 'android' && droid('success'),
  error: () =>
    os === 'ios'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      : os === 'android' && droid('error'),
};

// Einstellungen → Haptik off silences ours; native controls bring their own and follow the system setting.
let on = hapticsOn();
export const setHapticsEnabled = (value: boolean) => (on = value);
export const haptic = Object.fromEntries(
  Object.entries(all).map(([k, fn]) => [k, (...a: never[]) => (on ? (fn as (...a: never[]) => unknown)(...a) : undefined)]),
) as typeof all;
