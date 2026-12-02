import { useMutation } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { onPoster, space } from '@/constants/theme';
import { t } from '@/i18n';
import { Band, P, Pitch, SiteLink, SiteNav, SitePage } from '@/screens/site/shell';
import { planToken } from '@/utils/app-links';
import { START_PATH } from '@/utils/start';

export function generateMetadata() {
  return { title: `${t('site.wait.pageTitle')} · mitda`, robots: 'noindex' };
}

// `none`: a link without its token (cut off, mistyped): it never was one, so it did not run out either.
type Result = 'ok' | 'left' | 'gone' | 'none';

/** The links in the waitlist mail (convex/waitlist.ts): confirms the address, or with `stop=1` takes it off again. */
export default function WaitlistRoute() {
  const params = useLocalSearchParams<{ t?: string; stop?: string }>();
  const token = planToken(params.t);
  const stop = params.stop === '1';
  const confirm = useMutation(api.waitlist.confirm);
  const [answer, setResult] = useState<Result>();
  const result = token ? answer : 'none';
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return;
    // Idempotent: confirming twice (dev's double mount) is the same as once.
    confirm({ token, leave: stop }).then(setResult, () => setResult('gone'));
  }, [token, stop, confirm]);

  const leave = async () => {
    setBusy(true);
    setResult(await confirm({ token: token!, leave: true }).finally(() => setBusy(false)));
  };

  return (
    <SitePage>
      <Band tone="poster" size="loose" grow style={{ paddingTop: space.lg, gap: space.xxxl }}>
        <SiteNav />
        {result ? (
          <Appear key={result} style={{ gap: space.lg }}>
            <Pitch level={1}>{t(`site.wait.${result}Title`)}</Pitch>
            <P lead>{t(`site.wait.${result}`)}</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xl }}>
              <SiteLink href={START_PATH} label={t('site.wait.home')} chevron />
              {result === 'ok' ? <Button variant="plain" color={onPoster.secondaryLabel as string} label={t('site.wait.leave')} busy={busy} onPress={leave} /> : null}
            </View>
          </Appear>
        ) : null}
      </Band>
    </SitePage>
  );
}
