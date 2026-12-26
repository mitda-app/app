import { useState } from 'react';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/button';
import { fadeIn, fadeOut, slide } from '@/components/motion';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { mailTypo } from '@/utils/mail-typo';

/** The question about a mistyped address. `held()` goes first in a form's send: true once per address that looks wrong, and the form waits. Sending again takes it as typed. */
export function useMailTypo(email: string, onChange: (email: string) => void) {
  const [asked, setAsked] = useState<string>();
  const meant = mailTypo(email);
  return {
    meant: asked === email ? meant : undefined,
    held: () => {
      if (!meant || asked === email) return false;
      haptic.error();
      setAsked(email);
      return true;
    },
    take: () => {
      haptic.select();
      if (meant) onChange(meant);
    },
  };
}

/**
 * "Meintest du lena@gmail.com?" under an email field: one tap puts the address right.
 * @use Directly under the one email field of a form, with `useMailTypo` for that field.
 * @not An address that is no address at all (the form's own error line, `StatusLine`).
 * @limit One per form. It never stops anyone: sending a second time keeps what was typed. `color`: the surface's text colour on a poster.
 */
export function MailTypo({ typo, color }: { typo: ReturnType<typeof useMailTypo>; color?: string }) {
  if (!typo.meant) return null;
  return (
    <Animated.View layout={slide} entering={fadeIn} exiting={fadeOut} accessibilityLiveRegion="polite" style={{ alignItems: 'flex-start' }}>
      <Button variant="plain" icon="edit" color={color} label={t('auth.typo', { email: typo.meant })} onPress={typo.take} />
    </Animated.View>
  );
}
