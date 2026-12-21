// /for-places/start (docs/tech/SITE.md "The lead flow", docs/tech/MANAGE.md "Lead flow"): how a venue becomes a lead.
// It starts from the Place, not the person: type the name, pick the listing, see it as guests do, leave one address.
// That is the lead (`requests.start`). A name, a phone number and a time to call are asked afterwards and may be skipped
// (`requests.more`). No account; "Sie" throughout.
import { isEmail } from '@convex/lib/waitlist';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { Link, useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, control, onPoster, radius, shadow, site, siteType, space } from '@/constants/theme';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { track } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { SiteImg } from './img';
import { Band, CONTACT, SiteLink, SiteNav, SitePage } from './shell';
import { Pill, pillWidth } from './venue-search';

type Listing = FunctionReturnType<typeof api.requests.lookup>[number];
type IconName = Parameters<typeof Icon>[0]['name'];
const k = (key: string, vars?: object) => t(`site.venues.start.${key}`, vars);

export const SERVER: Record<string, string> = {
  'bad email': 'auth.errorEmail',
  'disposable email': 'auth.errorDisposable',
  'rate limited': 'auth.errorTooMany',
  'too many requests': 'auth.errorTooMany',
  'already claimed': 'site.venues.start.errors.claimed',
};
const THUMB = control.lg + space.lg;
// One card on this page: this corner, and a picture inside it follows the corner at the card's padding.
export const CARD = { borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: onPoster.card, boxShadow: shadow.floating } as const;
const STEPS = ['find', 'ask', 'wait'] as const;
const PAUSE = 250; // ms after the last key before the name is looked up

export function VenueStart() {
  const params = useLocalSearchParams<{ q?: string; place?: string }>();
  const [text, setText] = useState(params.q ?? '');
  const [asked, setAsked] = useState(text.trim());
  useEffect(() => {
    const id = setTimeout(() => setAsked(text.trim()), PAUSE);
    return () => clearTimeout(id);
  }, [text]);
  const found = useQuery(api.requests.lookup, asked.length >= 2 ? { citySlug: DEFAULT_CITY, text: asked } : 'skip');
  // The last answer stays while the next one is on its way: the list never blinks between two letters.
  const [rows, setRows] = useState<Listing[]>();
  if (found && found !== rows) setRows(found);
  const linked = useQuery(api.requests.listing, params.place ? { placeId: params.place } : 'skip');
  // undefined: nothing chosen here yet (a link's `place` counts). null: back to the search.
  const [pick, setPick] = useState<Listing | 'new' | null>();
  const chosen = pick === undefined ? (linked ?? null) : pick;
  const [sent, setSent] = useState<{ id: string | null; email: string }>();

  const step = sent ? 'sent' : chosen === 'new' ? 'new' : chosen ? 'entry' : 'find';
  const name = chosen && chosen !== 'new' ? chosen.name : asked;
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(k('mailSubject', { name: name || k('mailPlace') }))}&body=${encodeURIComponent(k('mailBody', { name: name || k('mailPlace') }))}`;

  return (
    <SitePage curtain>
      {/* The frame of /for-places' hero: the nav, the step on the left edge, what comes next beside it (under it on a phone). The band is as tall as the longest step, so the footer stays put from step to step; spare room falls below both blocks. */}
      <Band tone="poster" grow style={{ paddingTop: space.lg, gap: space.xxl, minHeight: site.measure }}>
        <SiteNav />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: space.xxl }}>
          <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: site.wide }}>
            {step === 'find' ? (
              <Step key="find" title={k('findTitle')}>
                <Pill tone="poster" label={k('venue')} value={text} onChangeText={setText} placeholder={k('venue')} autoFocus autoComplete="organization" autoCorrect={false} enterKeyHint="search" />
                {asked.length < 2 ? (
                  <Note>{k('findBody')}</Note>
                ) : (
                  <View style={{ gap: space.sm }}>
                    {(rows ?? []).map((p) => (
                      <Row key={p._id} title={p.name} sub={p.taken ? `${k('takenTag')} · ${p.address}` : p.address} image={p.image} onPress={() => setPick(p)} />
                    ))}
                    {rows ? <Row title={k('fresh', { name: asked })} sub={k('freshSub')} fresh onPress={() => setPick('new')} /> : null}
                  </View>
                )}
              </Step>
            ) : null}
            {step === 'entry' && chosen && chosen !== 'new' ? (
              <Step key="entry" title={chosen.taken ? k('takenTitle', { name: chosen.name }) : k('entryTitle', { name: chosen.name })}>
                <Entry place={chosen} />
                {chosen.taken ? <Note>{k('takenBody')}</Note> : <Ask placeId={chosen._id} onSent={setSent} />}
                <Plain label={k('other')} onPress={() => setPick(null)} />
              </Step>
            ) : null}
            {step === 'new' ? (
              <Step key="new" title={k('freshTitle')}>
                <Note>{k('freshBody')}</Note>
                <Ask fresh={asked} onSent={setSent} />
                <Plain label={k('other')} onPress={() => setPick(null)} />
              </Step>
            ) : null}
            {sent ? <Sent key="sent" {...sent} /> : null}
          </View>
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, gap: space.md }}>
            <Way at={step === 'find' ? 0 : sent ? 2 : 1} />
            {sent ? null : <SiteLink href={mail} label={k('write')} chevron />}
          </View>
        </View>
      </Band>
    </SitePage>
  );
}

/** Where the venue is and what comes after: the flow's three steps, the same card on every step. */
export function Way({ at, steps = STEPS.map((key) => k(`way.${key}`)) }: { at: number; /** Another flow's own steps (/claim). */ steps?: readonly string[] }) {
  return (
    <View style={[CARD, { gap: space.md, padding: space.lg }]}>
      <ThemedText variant="subhead" accessibilityRole="header" aria-level={2} style={[brandBodyBold, { color: onPoster.secondaryLabel }]}>
        {k('way.title')}
      </ThemedText>
      {steps.map((label, i) => (
        <View key={i} {...(i === at ? ({ 'aria-current': 'step' } as object) : null)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <View style={{ width: control.sm, height: control.sm, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: onPoster.fill }}>
            {i < at ? (
              <Icon name="checked" size="body" color={onPoster.label} />
            ) : (
              <ThemedText variant="subhead" style={[brandBodyBold, { color: i === at ? onPoster.label : onPoster.secondaryLabel }]}>
                {i + 1}
              </ThemedText>
            )}
          </View>
          <ThemedText style={[i === at ? brandBodyBold : brandBody, { flex: 1, color: i === at ? onPoster.label : onPoster.secondaryLabel }]}>{label}</ThemedText>
        </View>
      ))}
    </View>
  );
}

/** One step: its question as the page's headline, then what answers it. Steps fade through each other (`Appear`). */
export function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Appear style={{ gap: space.xl }}>
      <ThemedText variant="display" accessibilityRole="header" aria-level={1} accessibilityLiveRegion="polite" style={[siteType.pitch, { color: onPoster.label }]}>
        {title}
      </ThemedText>
      {/* Fields, cards and notes share one width and one left edge (the hero's field on /for-places is as wide). */}
      <View style={{ maxWidth: pillWidth, gap: space.xl }}>{children}</View>
    </Appear>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <ThemedText style={[brandBody, { color: onPoster.secondaryLabel }]}>{children}</ThemedText>;
}

/** A quiet second action under a step ("Anderen Place suchen"). */
export function Plain({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Touchable accessibilityRole="button" onPress={onPress} style={{ alignSelf: 'flex-start', minHeight: control.md, justifyContent: 'center' }}>
      <ThemedText variant="label" style={[brandBodyBold, { color: onPoster.label, textDecorationLine: 'underline' }]}>
        {label}
      </ThemedText>
    </Touchable>
  );
}

/** The Place's picture, or the store sign where it has none. */
function Thumb({ image, alt, fresh, icon }: { image?: string | null; alt: string; fresh?: boolean; icon?: IconName }) {
  return image ? (
    <SiteImg source={{ uri: image }} alt={alt} size={[THUMB, THUMB]} style={{ width: THUMB, height: THUMB, borderRadius: radius.xl }} />
  ) : (
    <View style={{ width: THUMB, height: THUMB, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center', backgroundColor: onPoster.fill }}>
      <Icon name={icon ?? (fresh ? 'add' : 'store')} size="body" color={onPoster.label} />
    </View>
  );
}

/** A Place in one line: picture, name, where. The same in the list and on its card. */
export function Line({ title, sub, image, fresh, icon, lines }: { title: string; sub: string; image?: string | null; fresh?: boolean; /** The tile's glyph while there is no picture; default the store sign. */ icon?: IconName; lines?: number }) {
  return (
    <>
      <Thumb image={image} alt="" fresh={fresh} icon={icon} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <ThemedText numberOfLines={lines} style={[brandBodyBold, { color: onPoster.label }]}>
          {title}
        </ThemedText>
        <ThemedText variant="subhead" numberOfLines={lines} style={[brandBody, { color: onPoster.secondaryLabel }]}>
          {sub}
        </ThemedText>
      </View>
    </>
  );
}

/** A found Place (or "neu eintragen"): one tap picks it. */
function Row({ onPress, ...line }: { title: string; sub: string; image?: string | null; fresh?: boolean; onPress: () => void }) {
  return (
    <Touchable
      accessibilityRole="button"
      onPress={() => {
        haptic.select();
        onPress();
      }}
      style={[CARD, { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm, paddingRight: space.lg }]}>
      <Line {...line} lines={1} />
      <Icon name="chevron" size="inline" color={onPoster.label} />
    </Touchable>
  );
}

export const GAP_ICONS = { hours: 'time', picture: 'image', description: 'edit' } as const;

/** The listing as guests see it, and what they miss on it: the reason to take it over, shown instead of claimed. */
function Entry({ place }: { place: Listing }) {
  return (
    <View style={[CARD, { gap: space.md, padding: space.sm, paddingBottom: space.lg }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingRight: space.sm }}>
        <Line title={place.name} sub={[place.category ? t(`category.${place.category}`, { defaultValue: '' }) : '', place.address].filter(Boolean).join(' · ')} image={place.image} />
      </View>
      {place.taken ? null : place.gaps.length ? (
        <View style={{ gap: space.sm, paddingHorizontal: space.sm }}>
          <ThemedText variant="subhead" style={[brandBodyBold, { color: onPoster.label }]}>
            {k('gapsTitle')}
          </ThemedText>
          {place.gaps.map((g) => (
            <View key={g} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Icon name={GAP_ICONS[g]} size="body" color={onPoster.secondaryLabel} />
              <ThemedText style={[brandBody, { color: onPoster.label }]}>{k(`gaps.${g}`)}</ThemedText>
            </View>
          ))}
          <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }]}>
            {k('gapsFix')}
          </ThemedText>
        </View>
      ) : (
        <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel, paddingHorizontal: space.sm }]}>
          {k('complete')}
        </ThemedText>
      )}
    </View>
  );
}

/**
 * The one thing asked: where the access goes. `placeId`: a listed Place. `fresh`: a Place that is not listed yet, with
 * its name (as typed in the search) and a town or street. Sending stores the lead.
 */
function Ask({ placeId, fresh, onSent }: { placeId?: string; fresh?: string; onSent: (sent: { id: string | null; email: string }) => void }) {
  const start = useMutation(api.requests.start);
  const [venue, setVenue] = useState(fresh ?? '');
  const [where, setWhere] = useState('');
  const [email, setEmail] = useState('');
  const [trap, setTrap] = useState('');
  const [shown, setShown] = useState(false); // field errors only after the first try, never while typing the first time
  const { busy, error, run } = useRun((e) => t(SERVER[errorCode(e)] ?? 'site.venues.start.error'));
  const isNew = fresh !== undefined;
  const bad = {
    venue: isNew && venue.trim().length < 2,
    where: isNew && where.trim().length < 2,
    email: !isEmail(email.trim().toLowerCase()),
  };

  const send = async () => {
    if (busy) return;
    setShown(true);
    if (bad.venue || bad.where || bad.email) return haptic.error();
    haptic.tap();
    let id: string | null = null;
    const ok = await run(async () => {
      id = await start({ citySlug: DEFAULT_CITY, email, ...(isNew ? { venueName: venue, where } : { placeId }), website: trap || undefined });
    });
    if (!ok) return;
    track('venueJoin');
    onSent({ id, email: email.trim() });
  };

  return (
    <View style={{ gap: space.md }}>
      {isNew ? (
        <>
          <Field label={k('venue')} value={venue} onChangeText={setVenue} autoComplete="organization" error={shown && bad.venue ? k('errors.venue') : undefined} />
          <Field label={k('where')} value={where} onChangeText={setWhere} placeholder={k('whereHint')} autoComplete="street-address" error={shown && bad.where ? k('errors.where') : undefined} />
        </>
      ) : null}
      {/* Beside two other fields it is the third field's label; alone under the listing it is the step's question. */}
      <ThemedText variant={isNew ? 'subhead' : 'headline'} accessibilityRole="header" aria-level={2} style={[brandBodyBold, { color: onPoster.label }]}>
        {k('askTitle')}
      </ThemedText>
      <Pill
        tone="poster"
        value={email}
        onChangeText={setEmail}
        onSubmit={send}
        busy={busy}
        label={k('emailLabel')}
        placeholder={k('emailHint')}
        cta={k('send')}
        autoFocus={!isNew}
        inputMode="email"
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        enterKeyHint="send"
      />
      {/* Honeypot: off screen and out of the tab order, so only a bot fills it (convex/requests.ts). */}
      <TextInput value={trap} onChangeText={setTrap} aria-hidden tabIndex={-1} autoComplete="off" {...({ name: 'website' } as object)} style={{ position: 'absolute', left: -10_000, width: 1, height: 1, opacity: 0 }} />
      <StatusLine text={error ?? (shown && bad.email ? k('errors.email') : undefined)} error />
      {/* What happens next, in one line. Art. 13 DSGVO: the privacy text where the address is given (docs/tech/LEGAL.md). */}
      <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }]}>
        {k('fine')}{' '}
        <Link href="/legal/privacy" style={{ textDecorationLine: 'underline' }}>
          {k('privacy')}
        </Link>
      </ThemedText>
    </View>
  );
}

/** The lead is stored. What would make the call easier is asked now, in one go, and may be left alone. */
function Sent({ id, email }: { id: string | null; email: string }) {
  const more = useMutation(api.requests.more);
  const [form, setForm] = useState({ contactName: '', phone: '', message: '' });
  const [done, setDone] = useState(false);
  const { busy, error, run } = useRun(() => k('moreError'));
  const set = (key: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [key]: v }));
  const filled = Object.values(form).some((v) => v.trim());

  const send = async () => {
    if (busy || !filled) return;
    haptic.tap();
    // No id: nothing was stored (the honeypot's answer), so there is nothing to add to.
    if (!id || (await run(() => more({ id, email, contactName: form.contactName || undefined, phone: form.phone || undefined, message: form.message || undefined })))) setDone(true);
  };

  return (
    <Step title={k('sentTitle')}>
      <Note>{k('sent', { email })}</Note>
      {done ? (
        <Appear>
          <ThemedText accessibilityLiveRegion="polite" style={[brandBodyBold, { color: onPoster.label }]}>
            {k('moreDone')}
          </ThemedText>
        </Appear>
      ) : (
        <View style={{ gap: space.md }}>
          <ThemedText variant="headline" accessibilityRole="header" aria-level={2} style={[brandBodyBold, { color: onPoster.label }]}>
            {k('moreTitle')}
          </ThemedText>
          <Field label={k('name')} value={form.contactName} onChangeText={set('contactName')} autoComplete="name" />
          <Field label={k('phone')} value={form.phone} onChangeText={set('phone')} inputMode="tel" keyboardType="phone-pad" autoComplete="tel" />
          <Field label={k('note')} value={form.message} onChangeText={set('message')} placeholder={k('noteHint')} />
          <StatusLine text={error} error />
          <Button variant="tonal" label={k('moreSend')} onPress={send} busy={busy} disabled={!filled} style={{ minHeight: control.lg }} />
        </View>
      )}
    </Step>
  );
}

/** A labelled field of the flow: the pill without a button, so every field on these pages is one shape. */
export function Field({ label, error, ...input }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <ThemedText variant="subhead" style={[brandBodyBold, { color: onPoster.label }]}>
        {label}
      </ThemedText>
      <Pill tone="poster" label={label} aria-invalid={!!error} {...input} />
      {error ? <StatusLine text={error} error /> : null}
    </View>
  );
}
