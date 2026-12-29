// /for-places/start (docs/tech/SITE.md "The lead flow", docs/tech/MANAGE.md "Lead flow"): how a venue becomes a lead.
// It starts from the Place, not the person: type the name, pick the listing, see it as guests do, then a few questions
// (ask.tsx) that end with the address. Sending is the lead (`requests.start`). No account; "Sie" throughout.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { View, type TextInputProps } from 'react-native';

import { api } from '@convex/_generated/api';
import { Icon } from '@/components/icon';
import { Appear } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandBody, brandBodyBold, control, onPoster, radius, shadow, site, siteType, space } from '@/constants/theme';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { t } from '@/i18n';
import { track } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';

import { Ask } from './ask';
import { CONTACT as CONTACT_STEP, type AskStep } from './ask-note';
import { SiteImg } from './img';
import { Band, CONTACT, SiteLink, SitePage } from './shell';
import { Pill, pillWidth } from './venue-search';

type Listing = FunctionReturnType<typeof api.requests.lookup>[number];
type IconName = Parameters<typeof Icon>[0]['name'];
const k = (key: string, vars?: object) => t(`site.venues.start.${key}`, vars);

const THUMB = control.lg + space.lg;
// One card on this page: this corner, and a picture inside it follows the corner at the card's padding.
export const CARD = { borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: onPoster.card, boxShadow: shadow.floating } as const;
const STEPS = ['find', 'ask', 'wait'] as const;
const QUESTIONS: AskStep[] = [
  { id: 'role', options: ['owner', 'lead', 'team', 'marketing'] },
  { id: 'evenings', options: ['d1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'], multi: true, small: true },
  { id: 'offer', options: ['round', 'table', 'snack', 'entry', 'listing', 'open'], multi: true },
  { ...CONTACT_STEP, fields: [...CONTACT_STEP.fields, { id: 'call', optional: true }] },
];
// A Place that is not listed yet says first what it is called and where it is.
const FRESH: AskStep[] = [{ id: 'spot', fields: [{ id: 'venue' }, { id: 'where' }] }, ...QUESTIONS];
const PAUSE = 250; // ms after the last key before the name is looked up

export function VenueStart() {
  const params = useLocalSearchParams<{ q?: string; place?: string; day?: string }>();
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
  const [sent, setSent] = useState(false);
  const start = useMutation(api.requests.start);

  const step = chosen === 'new' ? 'new' : chosen ? 'entry' : 'find';
  const name = chosen && chosen !== 'new' ? chosen.name : asked;
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(k('mailSubject', { name: name || k('mailPlace') }))}&body=${encodeURIComponent(k('mailBody', { name: name || k('mailPlace') }))}`;

  const ask = (placeId?: string) => (
    <Ask
      flow="place"
      steps={placeId ? QUESTIONS : FRESH}
      start={params.day ? { evenings: [`d${params.day}`] } : undefined}
      fields={{ venue: asked }}
      send={async ({ form, note, website }) => {
        await start({ citySlug: DEFAULT_CITY, email: form.email, ...(placeId ? { placeId } : { venueName: form.venue, where: form.where }), contactName: form.name, phone: form.phone, note, website });
        track('venueJoin');
        setSent(true);
      }}
    />
  );

  return (
    <SitePage curtain>
      {/* The frame of /for-places' hero: the nav, the step on the left edge, what comes next beside it (under it on a phone). The band is as tall as the longest step, so the footer stays put from step to step; spare room falls below both blocks. */}
      <Band nav tone="poster" grow style={{ paddingTop: space.lg, gap: space.xxl, minHeight: site.measure }}>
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
                {chosen.taken ? <Note>{k('takenBody')}</Note> : ask(chosen._id)}
                {sent ? null : <Plain label={k('other')} onPress={() => setPick(null)} />}
              </Step>
            ) : null}
            {step === 'new' ? (
              <Step key="new" title={k('freshTitle')}>
                <Note>{k('freshBody')}</Note>
                {ask()}
                {sent ? null : <Plain label={k('other')} onPress={() => setPick(null)} />}
              </Step>
            ) : null}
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

const GAP_ICONS = { hours: 'time', picture: 'image', description: 'edit' } as const;

/** What guests miss on a listing, a row each. */
export const Gaps = ({ gaps }: { gaps: readonly (keyof typeof GAP_ICONS)[] }) =>
  gaps.map((g) => (
    <View key={g} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Icon name={GAP_ICONS[g]} size="body" color={onPoster.secondaryLabel} />
      <ThemedText style={[brandBody, { color: onPoster.label }]}>{k(`gaps.${g}`)}</ThemedText>
    </View>
  ));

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
          <Gaps gaps={place.gaps} />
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
