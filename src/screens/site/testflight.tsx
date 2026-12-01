import * as Linking from 'expo-linking';
import { Stack } from 'expo-router';
import { useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Appear, fadeOut, Swap } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, control, onPoster, radius, shadow, site, siteShell, space, WideBreakpoint } from '@/constants/theme';
import { t } from '@/i18n';
import { visitorPlatform } from '@/utils/app-links';
import { publicUrl } from '@/utils/share';

import { m } from './motion';
import { Band, Faq, P, Pitch, SiteHero, SitePage, Steps } from './shell';

// Apple's TestFlight app in the App Store, and our public beta invite (App Store Connect → TestFlight → public link).
const TESTFLIGHT_APP = 'https://apps.apple.com/app/testflight/id899247664';
const INVITE = process.env.EXPO_PUBLIC_TESTFLIGHT_URL || undefined;
// Android has no TestFlight: testers install our own APK, served from wherever this points (.env.example).
const APK = process.env.EXPO_PUBLIC_ANDROID_APK_URL || undefined;

const web = process.env.EXPO_OS === 'web';

const FAQ = ['cost', 'account', 'web', 'full', 'updates', 'feedback', 'language', 'stop'] as const;
const DROID_FAQ = ['safe', 'updates', 'full', 'stop'] as const;

/**
 * /hallo/testflight: how to get the beta, for testers we send the link to. iPhone: through TestFlight; Android: our APK.
 * Linked from nowhere and never indexed.
 */
export function TestFlight() {
  // Known only after hydration (the server can't see the phone): a desktop gets a code to open this page on the iPhone.
  const platform = useSyncExternalStore(
    () => () => {},
    () => visitorPlatform() ?? 'desktop',
    () => 'ios' as const,
  );
  const open = (url: string) => Linking.openURL(url);
  const [intro, setIntro] = useState(true);
  const android = platform === 'android';

  const showIntro = intro && platform !== 'desktop';

  return (
    <SitePage overlay={showIntro ? <Intro android={android} open={open} done={() => setIntro(false)} /> : null}>
      {/* The intro is full screen: in the app the bar steps aside for it, the intro keeps its own Skip. */}
      {web ? null : <Stack.Screen options={{ headerShown: !showIntro }} />}
      <SiteHero tone="poster" size="loose" eyebrow={t(android ? 'site.beta.droid.pageTitle' : 'site.beta.pageTitle')} art={null}>
        <ThemedText {...m('in', 1)} variant="display" accessibilityRole="header" aria-level={1} style={[siteShell.type.statement, { color: onPoster.label }]}>
          {t('site.beta.title')}
        </ThemedText>
        <P lead enter={2}>
          {t(android ? 'site.beta.droid.lead' : 'site.beta.lead')}
        </P>
        {platform === 'desktop' ? (
          <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, alignSelf: 'flex-start', padding: space.lg, borderRadius: radius.xxl, backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
            <QrCode value={publicUrl('/hallo/testflight')} label={t('site.beta.qr')} />
            <ThemedText style={[brandBodyBold, { color: onPoster.label, maxWidth: site.rail }]}>{t('site.beta.scan')}</ThemedText>
          </Appear>
        ) : null}
        {android ? (
          <View {...m('in', 3)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {APK ? <Button accessibilityRole="link" icon="external" label={t('site.beta.droid.getApp')} onPress={() => open(APK)} style={{ minHeight: control.lg }} /> : <P>{t('site.beta.droid.noApk')}</P>}
          </View>
        ) : (
          <View {...m('in', 3)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Button accessibilityRole="link" icon="external" label={t('site.beta.getApp')} onPress={() => open(TESTFLIGHT_APP)} style={{ minHeight: control.lg }} />
            {INVITE ? (
              <Button accessibilityRole="link" icon="external" label={t('site.beta.join')} onPress={() => open(INVITE)} style={{ minHeight: control.lg }} />
            ) : (
              <P>{t('site.beta.noInvite')}</P>
            )}
          </View>
        )}
      </SiteHero>

      <Band tone="soft">
        <Pitch>{t('site.beta.stepsTitle')}</Pitch>
        <Steps
          steps={(android ? (['get', 'allow', 'open'] as const).map((k) => `site.beta.droid.steps.${k}`) : (['get', 'join', 'open'] as const).map((k) => `site.beta.steps.${k}`)).map((k, i) => ({
            title: t(`${k}.title`),
            body: t(`${k}.body`),
            family: (['blue', 'yellow', 'green'] as const)[i],
          }))}
        />
      </Band>

      <Band>
        <Pitch>{t('site.beta.faqTitle')}</Pitch>
        <Faq rows={(android ? DROID_FAQ.map((k) => `site.beta.droid.faq.${k}`) : FAQ.map((k) => `site.beta.faq.${k}`)).map((k) => ({ q: t(`${k}.q`), a: t(`${k}.a`), d: t(`${k}.d`) }))} />
      </Band>
    </SitePage>
  );
}

/**
 * Full-screen onboarding over the page on a phone, one step at a time: what mitda is, then iPhone: get TestFlight, tap
 * the invite; Android: get our APK, allow the install. Then (or on Skip) the page itself, with the FAQ.
 * Shortcut: the step lives in memory, a reload starts over.
 */
function Intro({ android, open, done }: { android: boolean; open: (url: string) => void; done: () => void }) {
  const [step, setStep] = useState(0);
  const INTRO = android ? (['what', 'get', 'allow'] as const) : (['what', 'get', 'join'] as const);
  const key = INTRO[step];
  const text = key === 'what' ? 'site.beta.intro.what' : android ? `site.beta.droid.intro.${key}` : `site.beta.intro.${key}`;
  const next = () => (step === INTRO.length - 1 ? done() : setStep(step + 1));
  const action = key !== 'get' ? (key === 'join' ? INVITE : undefined) : android ? APK : TESTFLIGHT_APP;
  const missing = android ? key === 'get' && !APK && 'site.beta.droid.noApk' : key === 'join' && !INVITE && 'site.beta.noInvite';
  const insets = useSafeAreaInsets();

  return (
    <Animated.View
      exiting={fadeOut}
      role="dialog"
      aria-modal
      aria-label={t('site.beta.pageTitle')}
      style={[StyleSheet.absoluteFill, { zIndex: 20, backgroundColor: onPoster.bg, backgroundImage: onPoster.glow } as object]}>
      {/* Native: the app's column and clear of the status bar and home indicator. */}
      <View
        style={[
          { flex: 1, width: '100%', maxWidth: site.wide, alignSelf: 'center', padding: space.lg, gap: space.xl },
          web ? null : { maxWidth: WideBreakpoint, paddingTop: space.lg + insets.top, paddingBottom: space.lg + insets.bottom },
        ]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View accessible aria-label={t('site.beta.intro.step', { n: step + 1, count: INTRO.length })} style={{ flexDirection: 'row', gap: space.xs }}>
            {INTRO.map((k, i) => (
              <View key={k} style={{ width: i === step ? space.xl : space.sm, height: space.sm, borderRadius: radius.full, backgroundColor: i <= step ? onPoster.label : onPoster.fill }} />
            ))}
          </View>
          <Button variant="plain" color={onPoster.label as string} label={t('site.beta.intro.skip')} onPress={done} />
        </View>

        <Swap id={key} dx={space.xl} style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
          <ThemedText variant="display" accessibilityRole="header" aria-level={1} style={[siteShell.type.statement, { color: onPoster.label }]}>
            {t(`${text}.title`)}
          </ThemedText>
          <P lead color={onPoster.label}>
            {t(`${text}.body`)}
          </P>
          {missing ? <P color={onPoster.label}>{t(missing)}</P> : null}
        </Swap>

        <View style={{ gap: space.sm }}>
          {key === 'what' ? (
            <Button label={t('site.beta.intro.what.cta')} onPress={next} style={{ minHeight: control.lg }} />
          ) : (
            <>
              {action ? <Button accessibilityRole="link" icon="external" label={t(`${text}.cta`)} onPress={() => open(action)} style={{ minHeight: control.lg }} /> : null}
              <Button variant="tonal" label={t('site.beta.intro.done')} onPress={next} style={{ minHeight: control.lg }} />
            </>
          )}
        </View>
      </View>
    </Animated.View>
  );
}
