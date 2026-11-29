import * as Linking from 'expo-linking';
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, control, onPoster, radius, shadow, site, siteShell, space } from '@/constants/theme';
import { visitorPlatform } from '@/utils/app-links';
import { publicUrl } from '@/utils/share';

import { m } from './motion';
import { Band, Faq, P, Pitch, SiteHero, SitePage, Steps } from './shell';

// Apple's TestFlight app in the App Store, and our public beta invite (App Store Connect → TestFlight → public link).
const TESTFLIGHT_APP = 'https://apps.apple.com/app/testflight/id899247664';
const INVITE = process.env.EXPO_PUBLIC_TESTFLIGHT_URL || undefined;

/**
 * /hallo/testflight: how to get the iPhone beta, for testers we hand the link to. Linked from nowhere and never indexed.
 * English on purpose, whatever the browser's language: it is written for English-speaking testers.
 */
export function TestFlight() {
  // Known only after hydration (the server can't see the phone): a desktop gets a code to open this page on the iPhone.
  const platform = useSyncExternalStore(
    () => () => {},
    () => visitorPlatform() ?? 'desktop',
    () => 'ios' as const,
  );
  const open = (url: string) => Linking.openURL(url);

  return (
    <SitePage>
      <SiteHero tone="poster" size="loose" eyebrow="iPhone beta" art={null}>
        <ThemedText {...m('in', 1)} variant="display" accessibilityRole="header" aria-level={1} style={[siteShell.type.statement, { color: onPoster.label }]}>
          Try mitda before everyone else
        </ThemedText>
        <P lead enter={2}>
          {platform === 'android'
            ? 'This beta is for iPhone only, and you are on Android. Open this page on an iPhone, or wait for the Android version.'
            : 'The beta runs through TestFlight, Apple’s free app for testing new apps. Two taps below and you’re in. It takes about two minutes.'}
        </P>
        {platform === 'desktop' ? (
          <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, alignSelf: 'flex-start', padding: space.lg, borderRadius: radius.xxl, backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
            <QrCode value={publicUrl('/hallo/testflight')} label="QR code for this page" />
            <ThemedText style={[brandBodyBold, { color: onPoster.label, maxWidth: site.rail }]}>
              You’re on a computer. Point your iPhone’s camera at this code to open this page there.
            </ThemedText>
          </Appear>
        ) : null}
        {platform === 'android' ? null : (
          <View {...m('in', 3)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            <Button accessibilityRole="link" icon="external" label="1. Get TestFlight" onPress={() => open(TESTFLIGHT_APP)} style={{ minHeight: control.lg }} />
            {INVITE ? (
              <Button accessibilityRole="link" icon="external" label="2. Join the mitda beta" onPress={() => open(INVITE)} style={{ minHeight: control.lg }} />
            ) : (
              <P>The invite link isn’t open yet. Check back here soon.</P>
            )}
          </View>
        )}
      </SiteHero>

      <Band tone="soft">
        <Pitch>Step by step</Pitch>
        <Steps
          steps={[
            {
              title: 'Get TestFlight',
              body: 'Tap “1. Get TestFlight”. The App Store opens. Tap Get (or the cloud icon if you had it before). It’s free and made by Apple.',
              family: 'blue',
            },
            {
              title: 'Join the beta',
              body: 'Come back to this page and tap “2. Join the mitda beta”. TestFlight opens. Tap Accept, then Install.',
              family: 'yellow',
            },
            {
              title: 'Open mitda',
              body: 'mitda is now on your home screen like any other app. Open it and you’re done. From now on TestFlight updates it for you.',
              family: 'green',
            },
          ]}
        />
      </Band>

      <Band>
        <Pitch>Questions</Pitch>
        <Faq
          rows={[
            {
              q: 'Does it cost anything?',
              a: 'No.',
              d: 'TestFlight and the mitda beta are both free. You don’t need a credit card or to sign up for anything new.',
            },
            {
              q: 'Do I need an Apple account?',
              a: 'Only the one already on your iPhone.',
              d: 'TestFlight uses the Apple account you use for the App Store. If the App Store works on your phone, you’re set.',
            },
            {
              q: '“2. Join the mitda beta” opens a web page instead of TestFlight.',
              a: 'Install TestFlight first, then tap it again.',
              d: 'The invite only opens in the TestFlight app. If you just installed it, come back here and tap the second button once more.',
            },
            {
              q: 'It says the beta is full or not accepting testers.',
              a: 'Tell us and we’ll make room.',
              d: 'A beta has a limited number of places. Reply to whoever sent you this link and we’ll sort it out.',
            },
            {
              q: 'How do I get updates?',
              a: 'They come by themselves.',
              d: 'TestFlight lets you know when there is a new version. If you ever see “This beta has expired”, open TestFlight and tap Update or Install on mitda.',
            },
            {
              q: 'How do I send feedback or report a bug?',
              a: 'Take a screenshot in mitda.',
              d: 'Right after a screenshot, iPhone offers “Share Beta Feedback”. Tap it, write a line about what happened, and send. You can also open TestFlight, tap mitda and choose Send Beta Feedback.',
            },
            {
              q: 'The app is in German.',
              a: 'It follows your iPhone’s language.',
              d: 'If your iPhone is set to English, mitda is in English. You can also change it in mitda’s settings.',
            },
            {
              q: 'How do I stop testing?',
              a: 'Delete the app like any other.',
              d: 'Press and hold the mitda icon, then Remove App. You can delete TestFlight the same way if you don’t need it anymore.',
            },
          ]}
        />
      </Band>
    </SitePage>
  );
}
