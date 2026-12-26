import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { control, onPoster, space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { START_PATH } from '@/utils/start';

import { Band, P, Pitch, SiteLink, SitePage } from './shell';

/**
 * /mail-off?t=…: the "Diese Mails abbestellen" link of a mail (convex/lib/mailOff.ts). It asks first, because mail programs
 * open links to check them. Nobody signs in: the link is the proof.
 */
export function MailOff() {
  const { t: token = '' } = useLocalSearchParams<{ t?: string }>();
  const state = useQuery(api.mails.offState, { token });
  const setOff = useMutation(api.mails.setOff);
  const { busy, error, run } = useRun(() => t('site.mailOff.error'));
  const at = state === null ? 'none' : state?.off ? 'off' : 'on';
  return (
    <SitePage>
      <Band nav tone="poster" size="loose" grow style={{ paddingTop: space.lg, gap: space.xxxl }}>
        {state === undefined ? null : (
          <Appear key={at} style={{ gap: space.lg }}>
            <Pitch level={1}>{t(`site.mailOff.${at}Title`)}</Pitch>
            <P lead>{state ? t(`site.mailOff.${at}.${state.kind}`) : t('site.mailOff.none')}</P>
            <StatusLine text={error} error />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xl }}>
              {state && !state.off ? <Button label={t('site.mailOff.stop')} busy={busy} onPress={() => void run(() => setOff({ token, off: true }))} style={{ minHeight: control.lg }} /> : null}
              {state?.off ? <Button variant="plain" color={onPoster.secondaryLabel as string} label={t('site.mailOff.back')} busy={busy} onPress={() => void run(() => setOff({ token, off: false }))} /> : null}
              {state && !state.off ? null : <SiteLink href={START_PATH} label={t('site.wait.home')} chevron />}
            </View>
          </Appear>
        )}
      </Band>
    </SitePage>
  );
}
