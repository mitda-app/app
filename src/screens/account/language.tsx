import { useConvexAuth } from 'convex/react';
import { reloadAppAsync } from 'expo';
import { useLocalSearchParams, usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { useLargeText } from '@/components/card-frame';
import { Icon } from '@/components/icon';
import { Sheet, useGoBack } from '@/components/sheet';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { categoryColors, markSize, moment, radius, space } from '@/constants/theme';
import { i18n, t } from '@/i18n';
import { store } from '@/utils/guest';
import { savedLanguage, saveLanguage, type Language } from '@/utils/prefs';

const web = process.env.EXPO_OS === 'web';

/** Each language in its own words, so it can be found from the other one. */
const TILES = [
  { value: 'de', hello: 'Hallo.', bg: categoryColors.pink.soft },
  { value: 'en', hello: 'Hello.', bg: categoryColors.blue.soft },
] as const;
export const languageName = (language: Language) => (language === 'de' ? 'Deutsch' : language === 'en' ? 'English' : t('settings.system'));

/** Saves the pick and starts again in it: texts and formats are read once at startup. `sheet`: asked in /language, so the web first steps back to the page under it. */
export function switchLanguage(value: Language, sheet?: boolean) {
  saveLanguage(value);
  if (!web) return void reloadAppAsync().catch(() => {});
  // Opened by its address there is nothing to step back to.
  if (!sheet || window.history.length < 2) return window.location.reload();
  window.addEventListener('popstate', () => window.location.reload(), { once: true });
  window.history.back();
}

/**
 * "Deutsch oder English?" (/language), from Konto and, with `?first=1`, on a first visit (`FirstLanguage`). A tap on a
 * tile is the answer: no button to confirm. On a first visit the language already on screen only closes the sheet.
 */
export function LanguageSheet() {
  const first = !!useLocalSearchParams<{ first?: string }>().first;
  const close = useGoBack();
  const large = useLargeText();
  const [picked, setPicked] = useState(savedLanguage);
  const pick = (value: Language) => {
    if (value === picked) return close();
    setPicked(value);
    if (first && value === i18n.locale) {
      saveLanguage(value);
      close();
    } else switchLanguage(value, true);
  };
  return (
    <Sheet
      kind="moment"
      hero={<WavingHand size={markSize.lg} wave={1} />}
      title={t('konto.language.title')}
      body={t(first ? 'konto.language.later' : 'konto.language.body')}
      actions={!first && picked !== 'system' ? <Button variant="plain" label={t(web ? 'konto.language.browser' : 'konto.language.phone')} onPress={() => pick('system')} /> : undefined}>
      <View style={{ flexDirection: large ? 'column' : 'row', gap: space.md }}>
        {TILES.map(({ value, hello, bg }) => (
          <Touchable
            key={value}
            // A screen reader says each tile in its own language.
            {...(web ? ({ lang: value } as object) : { accessibilityLanguage: value })}
            accessibilityRole="button"
            accessibilityLabel={languageName(value)}
            accessibilityState={{ selected: picked === value }}
            onPress={() => pick(value)}
            style={{ flex: large ? undefined : 1, gap: space.xxl, padding: space.lg, borderRadius: radius.xl, backgroundColor: bg }}>
            <OnSoft.Provider value>
              <ThemedText variant="displaySmall">{hello}</ThemedText>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
                <ThemedText variant="headline">{languageName(value)}</ThemedText>
                <Icon name={picked === value ? 'check' : 'chevron'} size="body" color={categoryColors.on} />
              </View>
            </OnSoft.Provider>
          </Touchable>
        ))}
      </View>
    </Sheet>
  );
}

const ASKED = 'mitda.languageAsked';
/** Mid sign-in or shut out: nothing goes on top of these. It asks on the next page instead. */
const HOLD = /^\/(auth|welcome|setup|blocked|banned|language)(\/|$)/;
/** Search engines must see the page, not a sheet over it (the same names as in src/app/+html.tsx); our own screenshot scripts too. */
const robot = () => web && (navigator.webdriver || /bot|crawl|spider|google|lighthouse/i.test(navigator.userAgent));

/**
 * Asks once, on the first visit of a browser or phone set to English, which language they want (docs/tech/SITE.md
 * "Language"): everyone else gets German anyway (owner, 2026-12-26). Not somebody signed in or who has picked one. Waits until the page has stood for a moment and the site's
 * splash is over. Closed without an answer, the language stays the phone's or the browser's. Renders nothing; mounted once in the root layout.
 */
export function FirstLanguage() {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const path = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (isLoading || isAuthenticated || HOLD.test(path) || store.get(ASKED) || savedLanguage() !== 'system' || i18n.locale !== 'en' || robot()) return;
    const timer = setInterval(() => {
      if (web && (document.documentElement.dataset.splash || document.querySelector('dialog[open]'))) return;
      clearInterval(timer);
      store.set(ASKED, '1');
      router.push('/language?first=1' as Href);
    }, moment.alone);
    return () => clearInterval(timer);
  }, [isLoading, isAuthenticated, path, router]);
  return null;
}
