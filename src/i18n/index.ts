import { getLocales } from 'expo-localization';
import { I18n } from 'i18n-js';

import { savedLanguage } from '@/utils/prefs';

import { de } from './de';
import { en } from './en';

export const i18n = new I18n({ de, en });
i18n.defaultLocale = 'de';
i18n.enableFallback = true;
const chosen = savedLanguage();
i18n.locale = chosen !== 'system' ? chosen : getLocales()[0]?.languageCode === 'en' ? 'en' : 'de';

export const t = i18n.t.bind(i18n);
