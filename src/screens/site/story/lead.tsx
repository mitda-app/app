// The one thing the partner pages ask for: an address (docs/tech/SITE.md "The partner pages"). A brand's enquiry lands in
// the inbox as a mail we answer (convex/enquiries.ts); an organizer's is a request for access (`requests.organizer`), and
// its name is asked once the address is stored, so nothing is lost by leaving early.
import { isEmail } from '@convex/lib/waitlist';
import { useMutation } from 'convex/react';
import { Link } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, space } from '@/constants/theme';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { track } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { Pill, pillWidth, type PillTone } from '../venue-search';
import { SERVER } from '../venue-start';

/** What a brand can give away, in the order of the theme's `siteStory.kinds`. */
export const KINDS = ['drink', 'food', 'goodie'] as const;

/** `about`: what the page already knows: the brand and what it gives away, or the organizer's next event. */
export function Lead({ about, tone }: { about: { brand: string; give: (typeof KINDS)[number] } | { event: string }; tone: PillTone }) {
  const k = 'brand' in about ? 'partners.brand' : 'partners.org';
  const enquire = useMutation(api.enquiries.brand);
  const request = useMutation(api.requests.organizer);
  const [email, setEmail] = useState('');
  const [trap, setTrap] = useState('');
  const [shown, setShown] = useState(false); // the field's error only after the first try
  const [sent, setSent] = useState<{ email: string; id: string | null }>();
  const { busy, error, run } = useRun((e) => t(SERVER[errorCode(e)] ?? 'site.venues.start.error'));
  const bad = !isEmail(email.trim().toLowerCase());

  const send = async () => {
    if (busy) return;
    setShown(true);
    if (bad) return haptic.error();
    haptic.tap();
    let id: string | null = null;
    const website = trap || undefined;
    const ok = await run(async () => {
      if ('brand' in about) await enquire({ email, brand: about.brand, give: about.give, website });
      else id = await request({ citySlug: DEFAULT_CITY, email, event: about.event || undefined, website });
    });
    if (!ok) return;
    if ('event' in about) track('venueJoin');
    setSent({ email: email.trim(), id });
  };

  return (
    <View style={{ width: '100%', maxWidth: pillWidth, alignSelf: 'center', gap: space.md }}>
      {sent ? (
        <Appear style={{ gap: space.lg }}>
          <ThemedText accessibilityLiveRegion="polite" style={[brandBodyBold, { textAlign: 'center' }]}>
            {t(`${k}.sent`, { email: sent.email })}
          </ThemedText>
          {'event' in about && sent.id ? <Name id={sent.id} email={sent.email} tone={tone} /> : null}
        </Appear>
      ) : (
        <>
          <Pill
            tone={tone}
            value={email}
            onChangeText={setEmail}
            onSubmit={send}
            busy={busy}
            label={t('partners.mail')}
            placeholder={t('partners.mail')}
            cta={t(`${k}.cta`)}
            inputMode="email"
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            enterKeyHint="send"
          />
          {/* Honeypot: off screen and out of the tab order, so only a bot fills it. */}
          <TextInput value={trap} onChangeText={setTrap} aria-hidden tabIndex={-1} autoComplete="off" {...({ name: 'website' } as object)} style={{ position: 'absolute', left: -10_000, width: 1, height: 1, opacity: 0 }} />
          <StatusLine text={error ?? (shown && bad ? t('site.venues.start.errors.email') : undefined)} error />
          {/* Art. 13 DSGVO: the privacy text where the address is given (docs/tech/LEGAL.md). */}
          <ThemedText variant="subhead" tone="secondaryLabel" style={[brandBody, { textAlign: 'center' }]}>
            {t(`${k}.fine`)}{' '}
            <Link href="/legal/privacy" style={{ textDecorationLine: 'underline' }}>
              {t('site.venues.start.privacy')}
            </Link>
          </ThemedText>
        </>
      )}
    </View>
  );
}

/** After the request is stored: what the organizer is called. May be left alone. */
function Name({ id, email, tone }: { id: string; email: string; tone: PillTone }) {
  const more = useMutation(api.requests.more);
  const [name, setName] = useState('');
  const [done, setDone] = useState(false);
  const { busy, error, run } = useRun(() => t('site.venues.start.moreError'));
  const send = async () => {
    if (busy || name.trim().length < 2) return;
    haptic.tap();
    if (await run(() => more({ id, email, venueName: name.trim() }))) setDone(true);
  };
  if (done) {
    return (
      <Appear>
        <ThemedText accessibilityLiveRegion="polite" style={[brandBody, { textAlign: 'center' }]}>
          {t('partners.org.whoDone')}
        </ThemedText>
      </Appear>
    );
  }
  return (
    <View style={{ gap: space.md }}>
      <Pill
        tone={tone}
        value={name}
        onChangeText={setName}
        onSubmit={send}
        busy={busy}
        label={t('partners.org.who')}
        placeholder={t('partners.org.whoAsk')}
        cta={t('partners.org.whoCta')}
        maxLength={80}
        autoComplete="organization"
        enterKeyHint="send"
      />
      <StatusLine text={error} error />
    </View>
  );
}
