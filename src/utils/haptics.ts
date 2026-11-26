import * as Haptics from 'expo-haptics';

// Rules (docs/design/MOTION.md §5): one per user action, same frame as the visual, never the only feedback.
// Android uses system haptic constants: crisp, no VIBRATE permission. impact/notification would be buzzy there.
const os = process.env.EXPO_OS;

const later = (ms: number, fn: () => unknown) => setTimeout(fn, ms);

export const haptic = {
  /** Button press on brand screens (sign-in, setup). Native controls bring their own. */
  tap: () =>
    os === 'ios'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : os === 'android' && Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Virtual_Key),
  /** Signature of the one big moment ("Lena ist mitda."): three soft pulses timed to the waving hand (WavingHand). */
  wave: () => {
    if (os === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
      later(180, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft));
      later(360, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
    } else if (os === 'android') {
      Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Frequent_Tick);
      later(180, () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Frequent_Tick));
      later(360, () => Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm));
    }
  },
  select: () =>
    os === 'ios' ? Haptics.selectionAsync() : os === 'android' && Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Segment_Tick),
  toggle: (on: boolean) =>
    os === 'ios'
      ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      : os === 'android' && Haptics.performAndroidHapticsAsync(on ? Haptics.AndroidHaptics.Toggle_On : Haptics.AndroidHaptics.Toggle_Off),
  success: () =>
    os === 'ios'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : os === 'android' && Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm),
  error: () =>
    os === 'ios'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      : os === 'android' && Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Reject),
};
