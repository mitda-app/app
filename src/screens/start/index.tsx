import { useEffect } from 'react';
import { View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { Poster } from '@/components/poster';
import { useGoBack } from '@/components/sheet';
import { space, usePoster } from '@/constants/theme';
import { guestInterests, setGuestInterests } from '@/hooks/use-interests';
import { t } from '@/i18n';
import { InterestsStep } from '@/screens/setup';
import { track } from '@/utils/funnel';

/**
 * A guest's interests (/start, opened from Konto's stickers, never by itself: owner, 2026-12-11; docs/tech/AUTH.md
 * "Guest interests"): what are you into, before any account. The picks stay on the phone (`useInterests`), sort the feed at
 * once and become the account's at sign-in, so setup does not ask again. "Mich holt alles raus" is the way past it.
 */
export function Start() {
  const back = useGoBack();
  const p = usePoster();
  useEffect(() => track('firstShown'), []);
  return (
    <Poster>
      <IconButton icon="close" label={t('common.close')} onPress={back} color={p.fg} background={p.card} style={{ alignSelf: 'flex-end' }} />
      <View style={{ flex: 1, gap: space.xl }}>
        <InterestsStep
          // Opened again from Konto (a guest's stickers there): the picks so far.
          initial={guestInterests() ?? []}
          hint={t('setup.firstHint')}
          cta={t('setup.firstGo')}
          onDone={(interests) => {
            setGuestInterests(interests);
            if (interests.length) track('firstPicked');
            back();
          }}
        />
      </View>
    </Poster>
  );
}
