import { getLocales } from 'expo-localization';
import { I18n } from 'i18n-js';

import { savedLanguage } from '@/utils/prefs';

import { de } from './de';
import { en } from './en';

export const i18n = new I18n({ de, en });
i18n.defaultLocale = 'de';
i18n.enableFallback = true;

/**
 * Web: the server always renders German (it renders in Node, and one page serves every visitor). The browser's
 * language is decided before any script runs, by the inline script in src/app/+html.tsx (`pageLanguage`), which sets
 * `<html lang>` and skips hydration when it is not German. Reading it back here keeps one rule for both.
 */
const web = process.env.EXPO_OS === 'web';
const chosen = savedLanguage();
i18n.locale = web
  ? typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'de'
  : chosen !== 'system' ? chosen : getLocales()[0]?.languageCode === 'en' ? 'en' : 'de';

export const t = i18n.t.bind(i18n);

/** The language on screen, as the key of a text kept in both. */
export const appLang = () => (i18n.locale === 'en' ? 'en' : 'de');
