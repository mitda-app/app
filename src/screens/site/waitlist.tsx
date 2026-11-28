// The start page's action before launch (docs/tech/SITE.md "Before launch"): an address for the one mail when the app
// is in the stores. Sits on a poster band (hero, closing), so it takes the poster's colours by the clock.
import { useMutation } from 'convex/react';
import { Link } from 'expo-router';
import { ConvexError } from 'convex/values';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, control, onPoster, radius, shadow, site, siteShell, space, type } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { Css, m } from './motion';

const ERRORS: Record<string, string> = { 'bad email': 'auth.errorEmail', 'disposable email': 'auth.errorDisposable', 'rate limited': 'auth.errorTooMany' };

// Below this window width the field and the button stack: side by side the button would squeeze the address.
const STACK = 359;

/**
 * One field and one button in a pill, three ticks under it; once sent, "check your inbox" in their place. `center`: the
 * closing poster's. `id`: where the start page's sticky button jumps to (join-bar.tsx).
 */
export function Waitlist({ center, id }: { center?: boolean; id?: string }) {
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
    <View nativeID={id} style={{ gap: space.md, width: '100%', maxWidth: site.wide * 1.6, ...(center ? { alignSelf: 'center' } : null) }}>
      <Css css={CSS} />
      <StatusLine text={error} error align={center ? 'center' : 'left'} />
      {/* One pill: the field with the button inside it. A narrow window stacks them (CSS below). */}
      <View {...m('wait-row')} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, padding: space.xs, borderRadius: radius.full, backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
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
          {...m('wait-field')}
          style={[type.body, brandBody, { flex: 1, minWidth: 0, minHeight: control.lg, paddingHorizontal: space.lg, color: onPoster.label }]}
        />
        <Button label={t('site.wait.cta')} onPress={send} busy={busy} style={{ minHeight: control.lg }} />
      </View>
      {/* What the address is for, as three ticks instead of fine print. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg, rowGap: space.xs, justifyContent: center ? 'center' : undefined, paddingHorizontal: space.sm }}>
        {(['free', 'once', 'gone'] as const).map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <Icon name="check" size="inline" color={onPoster.label} />
            <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }]}>
              {t(`site.wait.trust.${k}`)}
            </ThemedText>
          </View>
        ))}
      </View>
      {/* Art. 13 DSGVO: the privacy text right where the address is given (docs/tech/LEGAL.md). */}
      <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel, paddingHorizontal: space.sm }, align]}>
        <Link href="/legal/privacy" style={{ textDecorationLine: 'underline' }}>
          {t('site.wait.privacy')}
        </Link>
      </ThemedText>
    </View>
  );
}

// The pill keeps the focus ring (the field inside has none of its own); below `stack` px field and button stack.
const CSS = `
[data-m=wait-row]:focus-within{outline:${siteShell.ring.width}px solid var(--site-fg);outline-offset:${siteShell.ring.offset}px}
[data-m=site] [data-m=wait-field]:focus-visible{outline:none}
@media (max-width:${STACK}px){div[data-m=wait-row]{flex-direction:column!important;align-items:stretch!important;border-radius:${radius.xxl}px!important}}
`;
