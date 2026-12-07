import { Appearance as RNAppearance } from 'react-native';

import { store } from './guest';

// Einstellungen kept on the device, not the account: they belong to this phone (src/screens/account/mine.tsx).

export type Appearance = 'system' | 'light' | 'dark';
export type Language = 'system' | 'de' | 'en';

const pick = <T extends string>(value: string | null, options: readonly T[], fallback: T) =>
  options.includes(value as T) ? (value as T) : fallback;

export const savedAppearance = () => pick(store.get('mitda.appearance'), ['system', 'light', 'dark'] as const, 'system');
export const savedLanguage = () => pick(store.get('mitda.language'), ['system', 'de', 'en'] as const, 'system');
export const hapticsOn = () => store.get('mitda.haptics') !== 'off';

/** Light/dark for the whole app, native chrome included. shortcut: native only; web follows the browser until its CSS variables can be switched. */
export function applyAppearance(value: Appearance) {
  if (process.env.EXPO_OS !== 'web') RNAppearance.setColorScheme(value === 'system' ? 'unspecified' : value);
}

export function saveAppearance(value: Appearance) {
  store.set('mitda.appearance', value);
  applyAppearance(value);
}

/** Read at startup (src/i18n): the caller reloads the app so every text, date and number format switches. */
export function saveLanguage(value: Language) {
  store.set('mitda.language', value);
  store.set(PICKED, '1');
}

// The person picked a language on this device and the account has not been told yet (src/components/device-sync.tsx).
const PICKED = 'mitda.languagePicked';
export const languagePicked = () => store.get(PICKED) === '1';
export const languageTold = () => store.set(PICKED, '');

export const saveHaptics = (on: boolean) => store.set('mitda.haptics', on ? 'on' : 'off');
