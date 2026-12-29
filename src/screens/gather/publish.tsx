import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { HOME_SEATS, MAX_REPLIES } from '@convex/lib/gathering';
import { isEmail } from '@convex/lib/loginCode';
import { atOn } from '@convex/lib/plan';
import { HOUR, wallClock } from '@convex/lib/time';
import { Button } from '@/components/button';
import { DateTimeField, Field, ListRow, Section, SwitchRow } from '@/components/form';
import { Swap } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { SkeletonRows } from '@/components/skeleton';
import { Stepper } from '@/components/stepper';
import { space } from '@/constants/theme';
import { useMe } from '@/hooks/use-me';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { Track } from '@/screens/plans/sheet';
import { guestToken, savedName } from '@/utils/guest';

import { gatherError } from './sheet';

type Step = 'listing' | 'who' | 'contact' | 'sent';
const PROGRESS = { listing: 0.25, who: 0.5, contact: 0.75, sent: 1 } as const;
const BEFORE: Partial<Record<Step, Step>> = { who: 'listing', contact: 'who' };
const a = (key: string, options?: Record<string, unknown>) => t(`gather.ask.${key}`, options);

/**
 * `/gather-publish?token=<token>`: "In Entdecken zeigen", the host's request to have an invitation that exists listed
 * for everyone (docs/tech/INVITATIONS.md; owner, 2026-12-15: its own flow, never part of making an invitation). Three
 * steps in one sheet hand us what we decide by and how we reach them:
 * 1. how it would stand in Entdecken (name, what it is about, when it ends, a home's part of town),
 * 2. who can come (seats, 18 only; at a home the host's own yes to strangers reading the address: a switch that
 *    states the fact, in place of an "are you sure"),
 * 3. how we reach them (name, mail, phone if they like; they are of age), with who reads it and how long we take.
 * Then "Ist bei uns". Opened again while a request waits or after a no, it starts from what was sent.
 */
export function GatherPublishSheet() {
  const { token } = useLocalSearchParams<{ token?: string }>();
  const back = useGoBack();
  const me = useMe();
  const [device] = useState(guestToken);
  const g = useQuery(api.gatherings.get, token ? { token, guestToken: device } : 'skip');
  const signIns = useQuery(api.users.signIns, me ? {} : 'skip');
  const request = useMutation(api.gatherings.requestPublish);
  const { run, busy, error } = useRun(gatherError);
  const [step, setStep] = useState<Step>('listing');

  // Each answer is the host's own once typed; until then what the invitation, an earlier request or the account says.
  const [typed, setTyped] = useState<{ title?: string; about?: string; endsAt?: number; district?: string; seats?: number; adultsOnly?: boolean; name?: string; email?: string; phone?: string }>({});
  const set = (change: typeof typed) => setTyped((old) => ({ ...old, ...change }));
  // Said anew with every request: they are what the request stands on.
  const [consent, setConsent] = useState(false);
  const [adult, setAdult] = useState(false);

  // Not the host's, or gone: nothing to ask for here.
  const lost = g === null || (g !== undefined && !g.mine);
  useEffect(() => {
    if (lost || !token) back();
  }, [lost, token, back]);
  if (!g || lost)
    return (
      <Sheet title={a('listing.title')}>
        <SkeletonRows lead={null} />
      </Sheet>
    );

  const home = g.where.kind === 'home';
  const sent = g.request;
  const title = typed.title ?? g.title;
  const about = typed.about ?? g.note ?? '';
  const endsAt = typed.endsAt ?? g.endsAt ?? g.startsAt + 3 * HOUR;
  const end = wallClock(endsAt, g.tz);
  const district = typed.district ?? sent?.district ?? '';
  const most = home ? HOME_SEATS : MAX_REPLIES;
  const seats = Math.min(most, typed.seats ?? sent?.maxGuests ?? 10);
  const adultsOnly = typed.adultsOnly ?? sent?.adultsOnly ?? false;
  const name = typed.name ?? sent?.contact?.name ?? me?.name ?? savedName() ?? '';
  const email = typed.email ?? sent?.contact?.email ?? signIns?.find((s) => s.email)?.email ?? '';
  const phone = typed.phone ?? sent?.contact?.phone ?? '';

  const send = async () => {
    const ok = await run(() =>
      request({
        token: g.token,
        guestToken: device,
        title: title.trim(),
        description: about.trim(),
        endsAt,
        maxGuests: seats,
        adultsOnly,
        hostAdult: adult,
        contact: { name: name.trim(), email: email.trim(), ...(phone.trim() && { phone: phone.trim() }) },
        ...(home && { district: district.trim(), homeConsent: consent }),
      }),
    );
    if (ok) setStep('sent');
  };

  const column = { gap: space.lg } as const;
  const info = (icon: 'shield' | 'time' | 'share' | 'mail', key: string) => <ListRow key={key} icon={icon} title={a(key)} subtitle={a(`${key}Body`)} titleLines={2} accessory={null} />;
  const body = {
    listing: {
      title: a('listing.title'),
      action: <Button label={t('gather.next')} disabled={title.trim().length < 2 || about.trim().length < 20 || (home && district.trim().length < 2)} onPress={() => setStep('who')} />,
      children: (
        <Section>
          <Field label={a('listing.name')} value={title} onChangeText={(v) => set({ title: v })} autoCapitalize="sentences" maxLength={60} />
          <Field label={a('listing.about')} value={about} onChangeText={(v) => set({ about: v })} placeholder={a('listing.aboutPlaceholder')} multiline autoCapitalize="sentences" maxLength={200} />
          <DateTimeField
            mode="time"
            label={a('listing.end')}
            // The field speaks device time, the invitation city time (as in ../plans/day-and-time.tsx).
            value={new Date(g.startsAt).setHours(end.h, end.min, 0, 0)}
            // The end is a time of day: on the start's day, or the day after when it is past midnight.
            onChange={(ms) => {
              const on = (day: number) => atOn(g.startsAt, g.tz, day, new Date(ms).getHours(), new Date(ms).getMinutes());
              set({ endsAt: on(0) > g.startsAt ? on(0) : on(1) });
            }}
          />
          {home ? <Field label={a('listing.district')} value={district} onChangeText={(v) => set({ district: v })} placeholder={a('listing.districtPlaceholder')} autoCapitalize="words" maxLength={40} /> : null}
        </Section>
      ),
    },
    who: {
      title: a('who.title'),
      action: <Button label={t('gather.next')} disabled={home && !consent} onPress={() => setStep('contact')} />,
      children: (
        <Section tiles>
          <ListRow
            icon="crew"
            title={a('who.seats')}
            accessory={null}
            trailing={<Stepper value={seats} min={2} max={most} onChange={(v) => set({ seats: v })} label={a('who.seats')} fewer={a('who.fewer')} more={a('who.more')} />}
          />
          <SwitchRow icon="shield" label={a('who.adults')} hint={a('who.adultsBody')} value={adultsOnly} onValueChange={(v) => set({ adultsOnly: v })} />
          {home ? <SwitchRow icon="home" label={a('who.consent')} hint={a('who.consentBody')} value={consent} onValueChange={setConsent} /> : null}
        </Section>
      ),
    },
    contact: {
      title: a('contact.title'),
      action: <Button label={a('contact.send')} busy={busy} disabled={name.trim().length < 2 || !isEmail(email.trim()) || !adult} onPress={send} />,
      children: (
        <View style={column}>
          <Section tiles>
            <Field label={a('contact.name')} value={name} onChangeText={(v) => set({ name: v })} autoCapitalize="words" autoComplete="name" maxLength={60} />
            <Field label={a('contact.email')} value={email} onChangeText={(v) => set({ email: v })} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={254} />
            <Field label={a('contact.phone')} value={phone} onChangeText={(v) => set({ phone: v })} keyboardType="phone-pad" autoComplete="tel" maxLength={30} />
            <SwitchRow icon="person" label={a('contact.adult')} value={adult} onValueChange={setAdult} />
          </Section>
          <Section tiles>
            {info('shield', 'contact.ours')}
            {info('time', 'contact.wait')}
          </Section>
        </View>
      ),
    },
    sent: {
      title: a('sent.title'),
      action: <Button label={t('gather.done')} onPress={back} />,
      children: (
        <Section tiles>
          {info('share', 'sent.link')}
          {info('mail', 'sent.answer')}
        </Section>
      ),
    },
  }[step];
  const before = BEFORE[step];

  return (
    <Sheet title={body.title} status={{ text: error, error: true }} onBack={before ? () => setStep(before) : undefined} actions={<Swap id={step}>{body.action}</Swap>}>
      <Track deal={false} steps={[a('track.made'), a('track.ask'), a('track.shown')]} progress={PROGRESS[step]} />
      <Swap id={step}>{body.children}</Swap>
    </Sheet>
  );
}
