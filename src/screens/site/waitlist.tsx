// The start page's action before launch (docs/tech/SITE.md "Before launch"): an address for the one mail when the app
// is in the stores. Sits on a poster band (hero, closing), so it takes the poster's colours by the clock.
import { useMutation } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, control, onPoster, radius, site, space, type } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

const ERRORS: Record<string, string> = { 'bad email': 'auth.errorEmail', 'disposable email': 'auth.errorDisposable', 'rate limited': 'auth.errorTooMany' };

/** One field and one button; once sent, "check your inbox" in their place. `center`: the closing poster's. */
export function Waitlist({ center }: { center?: boolean }) {
  const join = useMutation(api.waitlist.join);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string>();
  const align = center ? ({ alignSelf: 'center', textAlign: 'center' } as const) : null;

  const send = async () => {
    if (busy || !email.trim()) return;
    haptic.tap();
    setBusy(true);
    setError(undefined);
    try {
      await join({ email });
      haptic.success();
      setSent(true);
    } catch (e) {
      haptic.error();
      setError(t(ERRORS[e instanceof ConvexError ? String(e.data) : ''] ?? 'site.wait.error'));
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <Appear style={{ gap: space.xs, maxWidth: site.measure, ...(center ? { alignSelf: 'center' } : null) }}>
        <ThemedText variant="headline" accessibilityRole="header" aria-level={3} accessibilityLiveRegion="polite" style={[brandBodyBold, { color: onPoster.label }, align]}>
          {t('site.wait.sentTitle')}
        </ThemedText>
        <ThemedText style={[brandBody, { color: onPoster.secondaryLabel }, align]}>{t('site.wait.sent')}</ThemedText>
      </Appear>
    );
  return (
    <View style={{ gap: space.sm, width: '100%', maxWidth: site.wide * 2, ...(center ? { alignSelf: 'center' } : null) }}>
      <ThemedText variant="subhead" style={[brandBodyBold, { color: onPoster.label }, align]}>
        {t('site.wait.soon')}
      </ThemedText>
      <StatusLine text={error} error align={center ? 'center' : 'left'} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, justifyContent: center ? 'center' : undefined }}>
        <TextInput
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={send}
          accessibilityLabel={t('site.wait.label')}
          placeholder={t('site.wait.placeholder')}
          placeholderTextColor={onPoster.secondaryLabel}
          inputMode="email"
          keyboardType="email-address"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          enterKeyHint="send"
          style={[type.body, brandBody, { flexGrow: 2, flexShrink: 1, flexBasis: site.column, minHeight: control.lg, paddingHorizontal: space.lg, borderRadius: radius.full, backgroundColor: onPoster.card, color: onPoster.label }]}
        />
        <Button label={t('site.wait.cta')} onPress={send} busy={busy} style={{ flexGrow: 1, flexBasis: site.column / 2, minHeight: control.lg }} />
      </View>
      <ThemedText variant="caption" style={[brandBody, { color: onPoster.secondaryLabel }, align]}>
        {t('site.wait.fine')}
      </ThemedText>
    </View>
  );
}
