// The start page's action before launch (docs/tech/SITE.md "Before launch"): an address for the one mail when the app
// is in the stores. Sits on a poster band (hero, closing), so it takes the poster's colours by the clock.
import { useMutation } from 'convex/react';
import { Link } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { BlobDuo } from '@/components/blob';
import { MailTypo, useMailTypo } from '@/components/mail-typo';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { blob, brandBody, onPoster, site, space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { Pill, pillWidth } from './venue-search';

const ERRORS: Record<string, string> = { 'bad email': 'auth.errorEmail', 'disposable email': 'auth.errorDisposable', 'rate limited': 'auth.errorTooMany' };

/**
 * One field and one button in a pill, one line under it (what the address is for, the age, the privacy text); once sent, two friends high-fiving over "check your inbox" in their place. `center`: the
 * closing poster's. `id`: where the start page's sticky button jumps to (join-bar.tsx).
 */
export function Waitlist({ center, id }: { center?: boolean; id?: string }) {
  const join = useMutation(api.waitlist.join);
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useRun((e) => t(ERRORS[errorCode(e)] ?? 'site.wait.error'));
  const align = center ? ({ alignSelf: 'center', textAlign: 'center' } as const) : null;

  const typo = useMailTypo(email, setEmail);
  const send = async () => {
    if (busy || !email.trim() || typo.held()) return;
    haptic.tap();
    if (await run(() => join({ email, lang: i18n.locale }))) setSent(true);
  };

  // The sticky pill (join-bar.tsx) watches the node with `id`: one node through both states, so a sent form is not
  // swapped out from under it (the pill would come back with nowhere to jump to).
  const held = (body: ReactNode) => (id ? <View nativeID={id} style={{ width: '100%' }}>{body}</View> : body);
  if (sent)
    return held(
      <Appear style={{ gap: space.xs, maxWidth: site.measure, ...(center ? { alignSelf: 'center' } : null) }}>
        {/* Two friends high-five once over the lines, then idle: someone just joined. Centred also where the text is not. */}
        <View style={{ alignSelf: 'center' }}>
          <BlobDuo size={blob.size.duo} />
        </View>
        <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={3} accessibilityLiveRegion="polite" style={[{ color: onPoster.label }, align]}>
          {t('site.wait.sentTitle')}
        </ThemedText>
        <ThemedText style={[brandBody, { color: onPoster.secondaryLabel }, align]}>{t('site.wait.sent')}</ThemedText>
      </Appear>,
    );
  return held(
    <View style={{ gap: space.md, width: '100%', maxWidth: pillWidth, ...(center ? { alignSelf: 'center' } : null) }}>
      <StatusLine text={error} error align={center ? 'center' : 'left'} />
      <Pill
        tone="poster"
        value={email}
        onChangeText={setEmail}
        onSubmit={send}
        busy={busy}
        label={t('site.wait.label')}
        placeholder={t('site.wait.placeholder')}
        cta={t('site.wait.cta')}
        inputMode="email"
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        enterKeyHint="send"
      />
      <MailTypo typo={typo} color={onPoster.label as string} />
      {/* What the address is for, in one line: four reassurances under one field read as doubt. Art. 8 DSGVO: consent counts from 16, said where it is given. Art. 13: the privacy text right there too (docs/tech/LEGAL.md). */}
      <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }, align]}>
        {t('site.wait.fine')}{' '}
        <Link href="/legal/privacy" style={{ textDecorationLine: 'underline' }}>
          {t('site.wait.privacy')}
        </Link>
      </ThemedText>
    </View>
  );
}
