import * as Linking from 'expo-linking';
import { useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { ThemedText } from '@/components/themed-text';
import { brandBodyBold, control, onPoster, radius, shadow, site, siteShell, space } from '@/constants/theme';
import { t } from '@/i18n';
import { visitorPlatform } from '@/utils/app-links';
import { publicUrl } from '@/utils/share';

import { m } from './motion';
import { Band, Faq, P, Pitch, SiteHero, SitePage, Steps } from './shell';

// Apple's TestFlight app in the App Store, and our public beta invite (App Store Connect → TestFlight → public link).
const TESTFLIGHT_APP = 'https://apps.apple.com/app/testflight/id899247664';
const INVITE = process.env.EXPO_PUBLIC_TESTFLIGHT_URL || undefined;

const FAQ = ['cost', 'account', 'web', 'full', 'updates', 'feedback', 'language', 'stop'] as const;

/** /hallo/testflight: how to get the iPhone beta, for testers we send the link to. Linked from nowhere and never indexed. */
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
      <SiteHero tone="poster" size="loose" eyebrow={t('site.beta.pageTitle')} art={null}>
        <ThemedText {...m('in', 1)} variant="display" accessibilityRole="header" aria-level={1} style={[siteShell.type.statement, { color: onPoster.label }]}>
          {t('site.beta.title')}
        </ThemedText>
        <P lead enter={2}>
          {t(platform === 'android' ? 'site.beta.android' : 'site.beta.lead')}
        </P>
        {platform === 'desktop' ? (
          <Appear style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg, alignSelf: 'flex-start', padding: space.lg, borderRadius: radius.xxl, backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
            <QrCode value={publicUrl('/hallo/testflight')} label={t('site.beta.qr')} />
            <ThemedText style={[brandBodyBold, { color: onPoster.label, maxWidth: site.rail }]}>{t('site.beta.scan')}</ThemedText>
          </Appear>
        ) : null}
        {platform === 'android' ? null : (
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
          steps={[
            { title: t('site.beta.steps.get.title'), body: t('site.beta.steps.get.body'), family: 'blue' },
            { title: t('site.beta.steps.join.title'), body: t('site.beta.steps.join.body'), family: 'yellow' },
            { title: t('site.beta.steps.open.title'), body: t('site.beta.steps.open.body'), family: 'green' },
          ]}
        />
      </Band>

      <Band>
        <Pitch>{t('site.beta.faqTitle')}</Pitch>
        <Faq rows={FAQ.map((k) => ({ q: t(`site.beta.faq.${k}.q`), a: t(`site.beta.faq.${k}.a`), d: t(`site.beta.faq.${k}.d`) }))} />
      </Band>
    </SitePage>
  );
}
