import { useEffect } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Poster, PosterBase } from '@/components/poster';
import { useGoBack } from '@/components/sheet';
import { space, usePoster } from '@/constants/theme';
import { guestInterests, setGuestInterests } from '@/hooks/use-interests';
import { t } from '@/i18n';
import { Interests, useInterestPick } from '@/screens/setup';
import { track } from '@/utils/funnel';

/**
 * A guest's interests (/start, opened from Konto's stickers, never by itself: owner, 2026-12-11; docs/tech/AUTH.md
 * "Guest interests"): what are you into, before any account. The picks stay on the phone (`useInterests`), sort the feed at
 * once and become the account's at sign-in, so setup does not ask again. One button: "Mich holt alles raus" until
 * something is picked, then "Zeig mir, was geht".
 */
export function Start() {
  const back = useGoBack();
  const p = usePoster();
  useEffect(() => track('firstShown'), []);
  // Opened again from Konto (a guest's stickers there): the picks so far.
  const pick = useInterestPick(guestInterests() ?? [], (interests) => {
    setGuestInterests(interests);
    track('firstPicked');
    back();
  });
  return (
    <Poster
      base={
        <PosterBase>
          <Button label={pick.picked.length ? t('setup.firstGo') : t('setup.everything')} onPress={pick.go} />
        </PosterBase>
      }>
      <IconButton icon="close" label={t('common.close')} onPress={back} color={p.fg} background={p.card} style={{ alignSelf: 'flex-end' }} />
      <View style={{ flex: 1, gap: space.xl }}>
        <Interests picked={pick.picked} toggle={pick.toggle} />
      </View>
    </Poster>
  );
}
