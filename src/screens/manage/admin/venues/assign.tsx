// Place and Place-Konto brought together (docs/tech/ADMIN.md "Place and Place-Konto"): a listed Place gets the account
// that runs it, from either side. One sheet per side, with steps: find, then say what it means, then do it.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { matches } from '@convex/lib/search';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { SkeletonRow } from '@/components/skeleton';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';

import { PlacePicker } from '../../place-picker';
import { InviteReady } from '../../team-sheets';

const a = (key: string, options?: Record<string, unknown>) => t(`manage.venues.assign.${key}`, options);
const SHOWN = 6; // accounts a sheet lists at once; the search finds the rest

type Place = Pick<NonNullable<FunctionReturnType<typeof api.adminContent.place>>, '_id' | 'cityId' | 'name' | 'organizerId' | 'organizerName' | 'isHouse'>;
/** `null`: back to the editorial. */
type Target = { _id: Id<'organizers'>; name: string } | null;

/** The last step of both sheets: who gets it, who loses it, what comes along. */
function Sure({ place, to, onBack, onClose }: { place: Place; to: Target; onBack: () => void; onClose: () => void }) {
  const assign = useMutation(api.adminContent.assignPlace);
  const { busy, error, run } = useRun();
  const same = !!to && place.organizerId === to._id;
  const loses = place.organizerId && !place.isHouse && !same;
  const submit = async () => {
    if (await run(() => assign({ placeId: place._id, organizerId: to?._id ?? null }), a('done', { place: place.name }))) onClose();
  };
  return (
    <Sheet
      title={to ? a('sureTitle', { place: place.name, name: to.name }) : a('backTitle', { place: place.name })}
      body={same ? a('same') : loses ? a('loses', { name: place.organizerName }) : a('free')}
      footnote={same ? undefined : a('along')}
      status={{ text: error, error: true }}
      onBack={onBack}
      actions={<Button label={a(to ? 'action' : 'backAction')} busy={busy} disabled={same} onPress={submit} />}
    />
  );
}

/** A new account for this Place: who it is, then the owner's invite link to hand over. */
function NewAccount({ place, onBack }: { place: Place; onBack: () => void }) {
  const create = useMutation(api.adminContent.createOrganizer);
  const { busy, error, run } = useRun();
  const [loses] = useState(place.organizerId && !place.isHouse ? place.organizerName : null);
  const [name, setName] = useState(place.name);
  const [contactName, setContactName] = useState('');
  const [contact, setContact] = useState('');
  const [token, setToken] = useState<string>();
  if (token) return <InviteReady token={token} />;
  return (
    <Sheet
      grows
      title={a('newTitle', { place: place.name })}
      body={loses ? a('loses', { name: loses }) : a('along')}
      status={{ text: error, error: true }}
      onBack={onBack}
      actions={
        <Button
          label={t('manage.admin.createVenue')}
          busy={busy}
          disabled={!name.trim() || !contactName.trim() || !contact.trim()}
          onPress={() => run(async () => setToken((await create({ name, contactName, contact, placeId: place._id })).inviteToken))}
        />
      }>
      <Section>
        <Field label={t('manage.admin.venueName')} value={name} onChangeText={setName} maxLength={80} />
        <Field label={t('manage.admin.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} />
        <Field label={t('manage.admin.contact')} hint={t('manage.admin.contactHint')} value={contact} onChangeText={setContact} autoCapitalize="none" maxLength={120} />
      </Section>
    </Sheet>
  );
}

/** From a Place: which account runs it. One we have, a new one, or none (the editorial). */
export function AccountSheet({ place, onClose }: { place: Place; onClose: () => void }) {
  const accounts = useQuery(api.admin.organizers);
  const [search, setSearch] = useState('');
  const [step, setStep] = useState<'pick' | 'new' | { to: Target }>('pick');
  const back = () => setStep('pick');
  const owned = !!place.organizerId && !place.isHouse;
  const fits = (accounts ?? []).filter((o) => o.cityId === place.cityId && !o.isHouse && o.status === 'active' && o._id !== place.organizerId && matches(search, [o.name, o.contactName, o.contact]));
  return (
    <RouteSheet onClose={onClose}>
      {step === 'new' ? (
        <NewAccount place={place} onBack={back} />
      ) : step !== 'pick' ? (
        <Sure place={place} to={step.to} onBack={back} onClose={onClose} />
      ) : (
        <Sheet grows title={a('accountTitle', { place: place.name })} body={owned ? a('now', { name: place.organizerName }) : a('nobody')}>
          <Section>
            <ListRow icon="add" title={a('new')} subtitle={a('newHint')} onPress={() => setStep('new')} />
            {owned ? <ListRow icon="repeat" title={a('back')} subtitle={a('backHint')} onPress={() => setStep({ to: null })} /> : null}
          </Section>
          <Section title={a('existing')} footer={accounts && fits.length === 0 ? a('none') : fits.length > SHOWN ? a('more', { count: fits.length - SHOWN }) : undefined}>
            <Field label={t('manage.admin.search.organizers')} value={search} onChangeText={setSearch} autoCapitalize="none" maxLength={60} />
            {accounts ? null : [0, 1, 2].map((i) => <SkeletonRow key={`wait${i}`} row={i} />)}
            {fits.slice(0, SHOWN).map((o) => (
              <ListRow key={o._id} icon="store" title={o.name} subtitle={o.contactName} onPress={() => setStep({ to: o })} />
            ))}
          </Section>
        </Sheet>
      )}
    </RouteSheet>
  );
}

/** From an account: which listed Place it runs. */
export function PlaceSheet({ account, onClose }: { account: { _id: Id<'organizers'>; cityId: Id<'cities'>; name: string }; onClose: () => void }) {
  const [picked, setPicked] = useState<{ _id: Id<'places'>; name: string } | null>(null);
  const place = useQuery(api.adminContent.place, picked ? { placeId: picked._id } : 'skip');
  return (
    <RouteSheet onClose={onClose}>
      {place && picked ? (
        <Sure place={place} to={account} onBack={() => setPicked(null)} onClose={onClose} />
      ) : (
        <Sheet grows title={a('placeTitle', { name: account.name })} body={a('placeHint')}>
          <Section>
            <PlacePicker cityId={account.cityId} value={picked} onChange={setPicked} />
          </Section>
        </Sheet>
      )}
    </RouteSheet>
  );
}
