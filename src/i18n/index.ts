import { getLocales } from 'expo-localization';
import { I18n } from 'i18n-js';

import { savedLanguage } from '@/utils/prefs';

import { de } from './de';
import { en } from './en';

export const i18n = new I18n({ de, en });
i18n.defaultLocale = 'de';
i18n.enableFallback = true;
const chosen = savedLanguage();
// Web pages are pre-rendered in Node, whose navigator.language is the build machine's (en-US): render German there, the default.
const rendering = process.env.EXPO_OS === 'web' && typeof window === 'undefined';
i18n.locale = chosen !== 'system' ? chosen : !rendering && getLocales()[0]?.languageCode === 'en' ? 'en' : 'de';

export const t = i18n.t.bind(i18n);
