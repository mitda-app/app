// mitda.de/claim/<code> (docs/tech/OUTREACH.md "The page"): a Place opens its own link, sees its listing, answers the
// picture release (docs/tech/LEGAL.md "Bildfreigabe") and asks for its account. Built in the lead flow's frame with the
// lead flow's parts (venue-start.tsx, docs/tech/SITE.md "One frame, one of each"). "Sie" throughout.
// `Claim` holds the data and the mutations; `ClaimView` is the page for given data, so every state can be looked at.
import { RELEASE_VERSION } from '@convex/lib/outreach';
import { isEmail } from '@convex/lib/waitlist';
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { ConvexError } from 'convex/values';
import { Link } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { TextInput, View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { MailTypo, useMailTypo } from '@/components/mail-typo';
import { Appear, Fold } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { brandBody, brandBodyBold, brandSurface, control, onPoster, radius, site, siteType, space } from '@/constants/theme';
import { DEFAULT_CITY } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDate, formatShort } from '@/utils/format';
import { track } from '@/utils/funnel';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';

import { Lost } from './lost';
import { Band, CONTACT, onInk, SiteLink, SitePage } from './shell';
import { Pill, pillWidth } from './venue-search';
import { SERVER } from './ask';
import { CARD, Field, GAP_ICONS, Line, Note, Plain, Step, Way } from './venue-start';

export type ClaimData = NonNullable<FunctionReturnType<typeof api.outreach.page>>;
/** The account was asked for: the lead's id (null: nothing was stored) and where the receipt went. */
export type ClaimSent = { id: string | null; email: string };
type Answer = (a: { yes: boolean; name?: string; photographer?: string; reason?: string }) => Promise<unknown>;
type Start = (email: string, trap: string) => Promise<string | null>;
type IconName = Parameters<typeof Icon>[0]['name'];

const c = (key: string, vars?: object) => t(`claim.${key}`, vars);
const k = (key: string, vars?: object) => t(`site.venues.start.${key}`, vars); // what the lead flow already says

// The lead flow's server errors, plus the release's own. The limit's line is said again here: the shared one says "du".
const ERRORS: Record<string, string> = {
  ...SERVER,
  'bad name': 'claim.errors.name',
  'bad photographer': 'claim.errors.photographer',
  'bad reason': 'claim.errors.reason',
  'stale text': 'claim.errors.stale',
  'no page': 'claim.errors.gone',
  'rate limited': 'claim.errors.tooMany',
  'too many requests': 'claim.errors.tooMany',
};
const fail = (e: unknown) => t(ERRORS[errorCode(e)] ?? 'site.venues.start.error');

const SUMMARY = [['image', 'points.own'], ['eye', 'points.use'], ['undo', 'points.back']] as const;
const DECLINED = [['calendar', 'noPoints.events'], ['eyeOff', 'noPoints.pictures']] as const;
const REASONS = [['settings', 'reasons.show'], ['group', 'reasons.groups'], ['chart', 'reasons.numbers']] as const;
const ROW = { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingRight: space.sm } as const;

/** The page with its data: the query, the first opening, the release and the lead flow's two mutations. */
export function Claim({ code }: { code: string }) {
  const [now] = useState(() => queryClock()); // one clock per visit: a new one would ask again and blank the page
  const page = useQuery(api.outreach.page, { code, now });
  const opened = useMutation(api.outreach.opened);
  const answer = useMutation(api.outreach.answer);
  const start = useMutation(api.requests.start);
  const more = useMutation(api.requests.more);
  const found = !!page;
  useEffect(() => {
    if (found) opened({ code }).catch(() => {}); // a missing stamp is fine
  }, [found, code, opened]);

  return (
    <ClaimView
      page={page}
      onAnswer={(a) => answer({ code, version: page?.version ?? RELEASE_VERSION, ...a })}
      onStart={async (email, trap) => {
        if (!page) return null;
        const id = await start({ citySlug: page.citySlug || DEFAULT_CITY, email, placeId: page.placeId, website: trap || undefined });
        track('venueJoin');
        // Who signed the release is who asks: the lead gets the name without asking for it again.
        if (id && page.signer) more({ id, email, contactName: page.signer }).catch(() => {});
        return id;
      }}
      onMore={more}
    />
  );
}

/**
 * The page for given data. `page`: undefined while it loads, null for a dead link. The callbacks throw what the
 * backend throws (`ConvexError` with its code); the view says it in the page's words. `sent`: opens on the ending.
 */
export function ClaimView({ page, onAnswer, onStart, onMore, sent: sentAtFirst }: { page: ClaimData | null | undefined; onAnswer: Answer; onStart: Start; onMore: (a: { id: string; email: string; phone: string }) => Promise<unknown>; sent?: ClaimSent }) {
  const [sent, setSent] = useState(sentAtFirst);
  const [again, setAgain] = useState(false); // "Doch freigeben": the question once more after a no
  if (page === null) return <Lost kind="missing" />;

  const released = page?.answer === 'yes';
  const step = !page ? 'wait' : sent ? 'sent' : page.taken ? 'taken' : released ? 'yes' : page.answer === 'no' && !again ? 'no' : 'open';
  const answer: Answer = async (a) => {
    await onAnswer(a);
    setAgain(false);
  };
  // The first step is done before the Place does anything. An account asked for without a release has no pictures step.
  const steps = [c('way.listed'), ...(sent && !released ? [] : [c(released ? 'way.released' : 'way.release')]), c(sent ? 'way.asked' : 'way.take'), ...(sent ? [k('way.wait')] : [])];
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent(c('mailSubject', { name: page?.name ?? '' }))}`;

  return (
    <SitePage curtain>
      <Band nav tone="poster" grow style={{ paddingTop: space.lg, gap: space.xxl, minHeight: site.measure }}>
        {page ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: space.xxl }}>
              <View style={{ flexGrow: 2, flexShrink: 1, flexBasis: site.wide }}>
                {step === 'open' ? (
                  <Step key="open" title={c('openTitle', { name: page.name })}>
                    <Lead>{c(page.events.length ? 'openLead' : 'openLeadPlain')}</Lead>
                    <Listing page={page} />
                    <Release page={page} onAnswer={answer} />
                  </Step>
                ) : null}
                {step === 'yes' ? (
                  <Step key="yes" title={c('yesTitle')}>
                    <Listing page={page} gaps />
                    <Section>
                      <Head>{c('takeTitle')}</Head>
                      <Access onStart={onStart} onSent={setSent} />
                      <Fine>{c('takeFine')}</Fine>
                    </Section>
                    <Withdraw page={page} onAnswer={answer} />
                  </Step>
                ) : null}
                {step === 'no' ? (
                  <Step key="no" title={c('noTitle')}>
                    <Points rows={DECLINED} />
                    <Section>
                      <Head>{c('ownTitle')}</Head>
                      <Note>{c('ownBody')}</Note>
                      <Access onStart={onStart} onSent={setSent} />
                      <Fine>{k('fine')}</Fine>
                    </Section>
                    <Why onAnswer={answer} />
                    <Plain label={c('again')} onPress={() => setAgain(true)} />
                  </Step>
                ) : null}
                {step === 'taken' ? (
                  <Step key="taken" title={c('takenTitle', { name: page.name })}>
                    <Lead>{k('takenBody')}</Lead>
                    <Listing page={page} />
                  </Step>
                ) : null}
                {sent ? <Asked key="sent" sent={sent} onMore={onMore} /> : null}
              </View>
              <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: site.column, gap: space.md }}>
                {step === 'taken' ? null : <Way at={sent ? steps.length - 1 : released ? 2 : 1} steps={steps} />}
                <SiteLink href={mail} label={c('write')} chevron />
              </View>
            </View>
            <About />
          </>
        ) : null}
      </Band>
    </SitePage>
  );
}

// Three levels and no more (owner, 2026-12-21: "no real reading flow and hierarchy"): the step's headline, a section's
// headline in the display face, then running text. A section is one headline with what belongs to it, set apart from
// the next by more room than anything inside it.

/** A section's headline. */
function Head({ children }: { children: ReactNode }) {
  return (
    <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2} style={{ color: onPoster.label }}>
      {children}
    </ThemedText>
  );
}

/** One thought of the page: its headline and what belongs to it. */
function Section({ children }: { children: ReactNode }) {
  return <View style={{ gap: space.md, paddingTop: space.lg }}>{children}</View>;
}

/** The one paragraph under the step's headline. */
function Lead({ children }: { children: ReactNode }) {
  return <ThemedText style={[brandBody, siteType.lead, { color: onPoster.label }]}>{children}</ThemedText>;
}

/** A card's label. */
function Label({ children }: { children: ReactNode }) {
  return (
    <ThemedText variant="subhead" accessibilityRole="header" aria-level={3} style={[brandBodyBold, { color: onPoster.secondaryLabel }]}>
      {children}
    </ThemedText>
  );
}

/** Fine print where a name or an address is given, with the privacy text (Art. 13 DSGVO, docs/tech/LEGAL.md). */
function Fine({ children }: { children: ReactNode }) {
  return (
    <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }]}>
      {children}{' '}
      <Link href="/legal/privacy" style={{ textDecorationLine: 'underline' }}>
        {c('privacy')}
      </Link>
    </ThemedText>
  );
}

/** A few points in one card, each a glyph, a line and what it means. */
function Points({ title, rows, children }: { title?: string; rows: readonly (readonly [IconName, string])[]; children?: ReactNode }) {
  return (
    <View style={[CARD, { gap: space.md, padding: space.lg }]}>
      {title ? <Label>{title}</Label> : null}
      {rows.map(([icon, key]) => (
        <View key={key} style={{ flexDirection: 'row', gap: space.md }}>
          <Icon name={icon} size="body" color={onPoster.label} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText style={[brandBodyBold, { color: onPoster.label }]}>{c(`${key}.title`)}</ThemedText>
            <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }]}>
              {c(`${key}.body`)}
            </ThemedText>
          </View>
        </View>
      ))}
      {children}
    </View>
  );
}

/** The listing as guests see it: the Place, its next events, and (`gaps`) what guests still miss. Pictures come with the yes; until then quiet tiles. */
function Listing({ page, gaps }: { page: ClaimData; gaps?: boolean }) {
  const missing = gaps ? page.gaps : [];
  return (
    <View style={[CARD, { gap: space.md, padding: space.sm, paddingBottom: missing.length ? space.lg : space.sm }]}>
      <View style={ROW}>
        <Line title={page.name} sub={[page.category ? t(`category.${page.category}`, { defaultValue: '' }) : '', page.address].filter(Boolean).join(' · ')} image={page.image} />
      </View>
      {page.events.length ? (
        <View style={{ paddingHorizontal: space.sm }}>
          <Label>{c('eventsTitle')}</Label>
        </View>
      ) : null}
      {page.events.map((e) => (
        <View key={e._id} style={ROW}>
          <Line title={e.title} sub={formatShort(e.startsAt)} image={e.image} icon="calendar" />
        </View>
      ))}
      {missing.length ? (
        <View style={{ gap: space.sm, paddingHorizontal: space.sm }}>
          <Label>{k('gapsTitle')}</Label>
          {missing.map((g) => (
            <View key={g} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Icon name={GAP_ICONS[g]} size="body" color={onPoster.secondaryLabel} />
              <ThemedText style={[brandBody, { color: onPoster.label }]}>{k(`gaps.${g}`)}</ThemedText>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** The one question: the summary, the whole text behind it, who says yes, and the two answers. */
function Release({ page, onAnswer }: { page: ClaimData; onAnswer: Answer }) {
  const [name, setName] = useState(page.signer ?? '');
  const [photographer, setPhotographer] = useState('');
  const [whole, setWhole] = useState(false);
  const [credit, setCredit] = useState(false); // the photographer's field, only for who wants one named
  const [shown, setShown] = useState(false); // the field's error only after the first try
  const { busy, error, run } = useRun(fail);
  const bad = name.trim().length < 2;

  const yes = () => {
    setShown(true);
    if (bad) return haptic.error();
    void run(async () => {
      // The text on this page is the one this build carries: when the server has a newer one, a yes here would be to the wrong words.
      if (page.version !== RELEASE_VERSION) throw new ConvexError('stale text');
      await onAnswer({ yes: true, name, photographer: photographer.trim() || undefined });
    });
  };

  return (
    <Section>
      <Head>{c('askTitle')}</Head>
      <Points rows={SUMMARY}>
        <Plain label={c(whole ? 'readLess' : 'readAll')} onPress={() => setWhole(!whole)} />
        <Fold gap={space.md}>
          {whole ? (
            <View style={{ gap: space.sm }}>
              <Label>{c('termsTitle')}</Label>
              {(t('claim.terms') as unknown as string[]).map((point, i) => (
                <ThemedText key={i} variant="subhead" style={[brandBody, { color: onPoster.label }]}>
                  {i + 1}. {point}
                </ThemedText>
              ))}
            </View>
          ) : null}
        </Fold>
      </Points>
      <Field label={c('name')} value={name} onChangeText={setName} autoComplete="name" error={shown && bad ? c('errors.name') : undefined} />
      {credit ? null : <Plain label={c('photographer')} onPress={() => setCredit(true)} />}
      <Fold>{credit ? <Field label={c('photographerName')} value={photographer} onChangeText={setPhotographer} autoComplete="off" autoFocus /> : null}</Fold>
      <Fine>{c('note', { name: page.name })}</Fine>
      <StatusLine text={error} error />
      <Button label={c('yes')} icon="check" onPress={yes} busy={busy} style={{ minHeight: control.lg }} />
      <Plain label={c('no')} onPress={() => void run(() => onAnswer({ yes: false }))} />
    </Section>
  );
}

/** Where the access goes: the lead flow's one field. Sending stores the lead. */
function Access({ onStart, onSent }: { onStart: Start; onSent: (sent: ClaimSent) => void }) {
  const [email, setEmail] = useState('');
  const [trap, setTrap] = useState('');
  const [shown, setShown] = useState(false);
  const { busy, error, run } = useRun(fail);
  const bad = !isEmail(email.trim().toLowerCase());
  const typo = useMailTypo(email, setEmail);

  const send = async () => {
    if (busy) return;
    setShown(true);
    if (bad) return haptic.error();
    if (typo.held()) return;
    let id: string | null = null;
    const ok = await run(async () => {
      id = await onStart(email, trap);
    });
    if (ok) onSent({ id, email: email.trim() });
  };

  return (
    <>
      <Pill
        tone="poster"
        value={email}
        onChangeText={setEmail}
        onSubmit={send}
        busy={busy}
        label={k('emailLabel')}
        placeholder={k('emailHint')}
        cta={k('send')}
        inputMode="email"
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        enterKeyHint="send"
      />
      <MailTypo typo={typo} color={onPoster.label as string} />
      {/* Honeypot: off screen and out of the tab order, so only a bot fills it (convex/requests.ts). */}
      <TextInput value={trap} onChangeText={setTrap} aria-hidden tabIndex={-1} autoComplete="off" {...({ name: 'website' } as object)} style={{ position: 'absolute', left: -10_000, width: 1, height: 1, opacity: 0 }} />
      <StatusLine text={error ?? (shown && bad ? k('errors.email') : undefined)} error />
    </>
  );
}

/** After a yes: when and by whom, and the way back. The question before taking it back opens in place. */
function Withdraw({ page, onAnswer }: { page: ClaimData; onAnswer: Answer }) {
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useRun(fail);
  return (
    <View>
      {page.answeredAt ? (
        <ThemedText variant="subhead" style={[brandBody, { color: onPoster.secondaryLabel }]}>
          {page.signer ? c('released', { date: formatDate(page.answeredAt), signer: page.signer }) : c('releasedPlain', { date: formatDate(page.answeredAt) })}
        </ThemedText>
      ) : null}
      <Plain label={c('withdraw')} onPress={() => setAsking(!asking)} />
      <Fold>
        {asking ? (
          <View style={{ gap: space.md, paddingTop: space.sm }}>
            <ThemedText accessibilityLiveRegion="polite" style={[brandBodyBold, { color: onPoster.label }]}>
              {c('withdrawAsk')}
            </ThemedText>
            <StatusLine text={error} error />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.lg }}>
              <Button variant="tonal" label={c('withdrawYes')} onPress={() => void run(() => onAnswer({ yes: false }))} busy={busy} style={{ minHeight: control.lg }} />
              <Plain label={c('withdrawNo')} onPress={() => setAsking(false)} />
            </View>
          </View>
        ) : null}
      </Fold>
    </View>
  );
}

/** After a no: what bothers them, if they care to say. The no already stands; this adds its reason to it. */
function Why({ onAnswer }: { onAnswer: Answer }) {
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(false);
  const { busy, error, run } = useRun(fail);
  const send = async () => {
    if (reason.trim() && (await run(() => onAnswer({ yes: false, reason })))) setDone(true);
  };
  return done ? (
    <Appear>
      <ThemedText accessibilityLiveRegion="polite" style={[brandBodyBold, { color: onPoster.label }]}>
        {c('reasonDone')}
      </ThemedText>
    </Appear>
  ) : (
    <View style={{ gap: space.md }}>
      <Field label={c('reason')} value={reason} onChangeText={setReason} maxLength={300} />
      <StatusLine text={error} error />
      <Button variant="tonal" label={c('reasonSend')} onPress={send} busy={busy} disabled={!reason.trim()} style={{ minHeight: control.lg }} />
    </View>
  );
}

/** The lead flow's ending. The name is known from the release, so only the phone is asked, and may be left alone. */
function Asked({ sent, onMore }: { sent: ClaimSent; onMore: (a: { id: string; email: string; phone: string }) => Promise<unknown> }) {
  const [phone, setPhone] = useState('');
  const [done, setDone] = useState(false);
  const { busy, error, run } = useRun(() => k('moreError'));
  const send = async () => {
    const { id, email } = sent;
    if (!phone.trim()) return;
    // No id: nothing was stored (the honeypot's answer), so there is nothing to add to.
    if (!id || (await run(() => onMore({ id, email, phone })))) setDone(true);
  };
  return (
    <Step title={k('sentTitle')}>
      <Note>{k('sent', { email: sent.email })}</Note>
      {done ? (
        <Appear>
          <ThemedText accessibilityLiveRegion="polite" style={[brandBodyBold, { color: onPoster.label }]}>
            {k('moreDone')}
          </ThemedText>
        </Appear>
      ) : (
        <View style={{ gap: space.md, paddingTop: space.lg }}>
          <Head>{k('moreTitle')}</Head>
          <Field label={k('phone')} value={phone} onChangeText={setPhone} inputMode="tel" keyboardType="phone-pad" autoComplete="tel" />
          <StatusLine text={error} error />
          <Button variant="tonal" label={k('moreSend')} onPress={send} busy={busy} disabled={!phone.trim()} style={{ minHeight: control.lg }} />
        </View>
      )}
    </Step>
  );
}

/** Under every step: what mitda is, why take the listing over, the founding partners (the page's one dark surface), and who signs. */
function About() {
  return (
    <View style={{ maxWidth: pillWidth, gap: space.xl }}>
      <Section>
        <Head>{c('aboutTitle')}</Head>
        <Lead>{c('about')}</Lead>
      </Section>
      <Section>
        <Head>{c('reasonsTitle')}</Head>
        <Points rows={REASONS} />
      </Section>
      {/* The cost and who stands behind it, as one closing card: the answer in the display face, then who signs. */}
      <View style={{ gap: space.md, padding: space.lg, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: brandSurface.ink }}>
        <ThemedText variant="displaySmall" accessibilityRole="header" aria-level={2} style={{ color: onInk.fg }}>
          {c('foundingTitle')}
        </ThemedText>
        <ThemedText style={[brandBody, { color: onInk.muted }]}>
          {t('site.venues.cost.foundingLine')} {c('foundingKeep')}
        </ThemedText>
        <View style={{ gap: space.xxs, paddingTop: space.sm }}>
          <ThemedText style={[brandBodyBold, { color: onInk.fg }]}>{t('site.venues.cost.sign')}</ThemedText>
          <ThemedText variant="subhead" style={[brandBody, { color: onInk.muted }]}>
            {t('site.venues.cost.signLine')}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}
