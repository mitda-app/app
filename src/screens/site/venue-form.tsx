// The one action of /for-places (docs/tech/SITE.md, docs/tech/MANAGE.md "Public join form"): a venue applies without an
// account. The account comes on approval, through an invite link we mail. Sits on the closing poster band.
import { isEmail } from '@convex/lib/waitlist';
import { useMutation } from 'convex/react';
import { Link } from 'expo-router';
import { Children, useState, type ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, control, onPoster, radius, shadow, site, sitePicks, space, type } from '@/constants/theme';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';
import { VENUE_KINDS } from '@/utils/categories';
import { errorCode } from '@/utils/manage-error';
import { track } from '@/utils/funnel';

type Key = 'venue' | 'address' | 'name' | 'email' | 'phone' | 'message';
type Form = Record<Key, string>;
const EMPTY: Form = { venue: '', address: '', name: '', email: '', phone: '', message: '' };
// "other" sends nothing.
const KINDS = [...VENUE_KINDS, 'other'] as const;
type Kind = (typeof KINDS)[number];

// The server's limits (convex/requests.ts `apply`), checked here first so a typo shows at its field.
const CHECKS: Partial<Record<Key, (v: string) => boolean>> = {
  venue: (v) => v.trim().length >= 2,
  address: (v) => v.trim().length >= 5,
  name: (v) => v.trim().length >= 2,
  email: (v) => isEmail(v.trim().toLowerCase()),
};

const SERVER: Record<string, string> = {
  'bad email': 'auth.errorEmail',
  'disposable email': 'auth.errorDisposable',
  'rate limited': 'auth.errorTooMany',
  'too many requests': 'auth.errorTooMany',
};

export function VenueForm({ id }: { id?: string }) {
  const apply = useMutation(api.requests.apply);
  const [form, setForm] = useState(EMPTY);
  const [kind, setKind] = useState<Kind>();
  const [trap, setTrap] = useState('');
  const [shown, setShown] = useState(false); // field errors only after the first try, never while typing the first time
  const [sent, setSent] = useState<string>();
  const { busy, error, run } = useRun((e) => t(SERVER[errorCode(e)] ?? 'site.venues.form.error'));

  const bad = (k: Key) => shown && CHECKS[k] && !CHECKS[k](form[k]);
  const set = (k: Key) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const send = async () => {
    if (busy) return;
    setShown(true);
    if ((Object.keys(CHECKS) as Key[]).some((k) => !CHECKS[k]!(form[k]))) return haptic.error();
    haptic.tap();
    const ok = await run(() =>
      apply({
        // The site is Chemnitz's.
        citySlug: DEFAULT_CITY,
        venueName: form.venue,
        address: form.address,
        category: kind === 'other' ? undefined : kind,
        contactName: form.name,
        email: form.email,
        phone: form.phone || undefined,
        message: form.message || undefined,
        website: trap || undefined,
      }),
    );
    if (!ok) return;
    track('venueJoin');
    setSent(form.email.trim());
  };

  const field = (k: Key, props: TextInputProps = {}) => (
    <Field
      key={k}
      label={t(`site.venues.form.${k}`)}
      value={form[k]}
      onChangeText={set(k)}
      error={bad(k) ? t(`site.venues.form.errors.${k}`) : undefined}
      {...props}
    />
  );

  return (
    <View nativeID={id} style={{ width: '100%', maxWidth: site.wide * 1.6, alignSelf: 'center' }}>
      {sent ? (
        <Appear style={{ gap: space.xs, padding: space.xl, borderRadius: radius.xxl, backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
          <ThemedText variant="headline" accessibilityRole="header" aria-level={3} accessibilityLiveRegion="polite" style={[brandBodyBold, { color: onPoster.label }]}>
            {t('site.venues.form.sentTitle')}
          </ThemedText>
          <ThemedText style={[brandBody, { color: onPoster.secondaryLabel }]}>{t('site.venues.form.sent', { email: sent })}</ThemedText>
        </Appear>
      ) : (
        <View role="form" style={{ gap: space.lg, padding: space.xl, borderRadius: radius.xxl, backgroundColor: onPoster.card, boxShadow: shadow.floating }}>
          <Pair>
            {field('venue', { placeholder: t('site.venues.form.venueHint'), autoComplete: 'organization' })}
            {field('address', { placeholder: t('site.venues.form.addressHint'), autoComplete: 'street-address' })}
          </Pair>
          <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel, marginTop: -space.sm }]}>
            {t('site.venues.form.listed')}
          </ThemedText>
          <Kinds value={kind} onChange={setKind} />
          <Pair>
            {field('name', { autoComplete: 'name' })}
            {field('email', { inputMode: 'email', keyboardType: 'email-address', autoComplete: 'email', autoCapitalize: 'none', autoCorrect: false })}
          </Pair>
          {field('phone', { inputMode: 'tel', keyboardType: 'phone-pad', autoComplete: 'tel' })}
          {field('message', { placeholder: t('site.venues.form.messageHint'), multiline: true, numberOfLines: 3, style: { minHeight: control.lg * 2, textAlignVertical: 'top' } })}
          {/* Honeypot: off screen and out of the tab order, so only a bot fills it (convex/requests.ts). */}
          <TextInput
            value={trap}
            onChangeText={setTrap}
            aria-hidden
            tabIndex={-1}
            autoComplete="off"
            {...({ name: 'website' } as object)}
            style={{ position: 'absolute', left: -10_000, width: 1, height: 1, opacity: 0 }}
          />
          <StatusLine text={error} error />
          <Button label={t('site.venues.form.send')} onPress={send} busy={busy} style={{ minHeight: control.lg }} />
          {/* Art. 13 DSGVO: the privacy text where the details are given (docs/tech/LEGAL.md). */}
          <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel, textAlign: 'center' }]}>
            <Link href="/legal/privacy" style={{ textDecorationLine: 'underline' }}>
              {t('site.venues.form.privacy')}
            </Link>
          </ThemedText>
        </View>
      )}
    </View>
  );
}

/** Two fields side by side when there is room, stacked on a phone. */
function Pair({ children }: { children: ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
      {Children.map(children, (child) => (
        // `rail` wide: two fit side by side in the card on a tablet, a phone stacks them.
        <View style={{ flexGrow: 1, flexBasis: site.rail }}>{child}</View>
      ))}
    </View>
  );
}

/** The kind of place, optional: one of a few pills in the fields' own look (the app's `Chip` wears the app's colours, not the poster's). */
function Kinds({ value, onChange }: { value: Kind | undefined; onChange: (kind: Kind) => void }) {
  const label = t('site.venues.form.kind');
  return (
    <View style={{ gap: space.xs }}>
      <ThemedText variant="subhead" style={[brandBodyBold, { color: onPoster.label }]}>
        {label}
      </ThemedText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {KINDS.map((k) => {
          const on = value === k;
          return (
            <Touchable
              key={k}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => {
                haptic.select();
                onChange(k);
              }}
              // Picked is ink (BRAND.md rule 7): the field colours, turned around.
              style={{
                minHeight: control.md,
                justifyContent: 'center',
                paddingHorizontal: space.lg,
                borderRadius: radius.full,
                borderWidth: sitePicks.edge,
                borderColor: on ? onPoster.label : onPoster.secondaryLabel,
                backgroundColor: on ? onPoster.label : onPoster.fill,
              }}>
              <ThemedText style={[brandBody, { color: on ? onPoster.bg : onPoster.label }]}>{k === 'other' ? t('site.venues.form.kindOther') : t(`category.${k}`)}</ThemedText>
            </Touchable>
          );
        })}
      </View>
    </View>
  );
}

function Field({ label, error, style, ...input }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <ThemedText variant="subhead" style={[brandBodyBold, { color: onPoster.label }]}>
        {label}
      </ThemedText>
      <TextInput
        accessibilityLabel={label}
        aria-invalid={!!error}
        placeholderTextColor={onPoster.secondaryLabel}
        {...input}
        style={[
          type.body,
          brandBody,
          { minHeight: control.lg, paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.lg, borderWidth: sitePicks.edge, borderColor: onPoster.secondaryLabel, backgroundColor: onPoster.fill, color: onPoster.label },
          style,
        ]}
      />
      {error ? <StatusLine text={error} error /> : null}
    </View>
  );
}
