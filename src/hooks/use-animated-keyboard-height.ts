import { useAnimatedKeyboard } from 'react-native-reanimated';

/**
 * How much of the screen the keyboard takes, frame by frame (0 while it is closed), for a bar that rides on it: Android
 * draws edge to edge, so nothing resizes for the keyboard by itself.
 * Reanimated 4.7 calls its hook deprecated in favour of react-native-keyboard-controller; when it goes, only this changes.
 */
export const useAnimatedKeyboardHeight = () => useAnimatedKeyboard().height;
