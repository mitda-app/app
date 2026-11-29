import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Clipboard from 'expo-clipboard';
import { useRouter, type Href } from 'expo-router';
import { Fragment, useState } from 'react';
import { Linking, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Stage } from '@convex/lib/journey';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { Appear, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { StoryCard, type BlobName } from '@/components/story-card';
import { useToast } from '@/components/toast';
import { space, usePoster } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';

import { gapLabel } from '../../gaps';
import { Actions, Block, NotFound, PageSkeleton, SegmentedRow } from '../../page';
import { useRowAction } from '../actions';
import { dots, Submit, type PaneProps } from '../panes';
import { AdminThread } from '../thread';
import { reachOf, stuckFor } from './status';

type Venue = NonNullable<FunctionReturnType<typeof api.adminContent.venue>>;
type Level = Venue['trust'];

const LEVELS = (['new', 'trusted', 'partner'] as const).map((value) => ({ value, label: t(`manage.venues.level.${value}`) }));
// The venue home's friend per stage (home.tsx StatusCard), so both sides of a venue wear the same card.
const CREW: Record<Stage, readonly BlobName[]> = { hidden: ['neon'], profile: ['calm'], first: ['cheering'], review: ['cheeky'], trust: ['smiling'], live: ['smiling'] };
const padded = { padding: space.lg } as const;

/** The venue's status line for us: stage in words, since when it hangs, whose move it is. Also the list row's lines. */
export function statusLine(v: { stage: Stage; stuckDays: number; waitingOn: 'us' | 'venue' | null }) {
  const stuck = stuckFor(v.stage, v.stuckDays);
  return dots(t(`manage.venues.stage.${v.stage}`), stuck && t(`manage.venues.stuck.${stuck.key}`, { count: stuck.count }), v.waitingOn && t(`manage.venues.waitingOn.${v.waitingOn}`));
}

/** Where it stands and the next step, on the venue home's brand card: name, status line, "Als Venue öffnen", contact. */
function Status({ v }: { v: Venue }) {
  const router = useRouter();
  const toast = useToast();
  const poster = usePoster();
  const reach = reachOf(v.contact);
  return (
    // Stage, whose move and suspension change live: the card cross-fades, like the venue's own.
    <Swap id={`${v.stage}:${v.waitingOn}:${v.status}:${v.trust}`}>
      <StoryCard
        crew={CREW[v.stage]}
        align="start"
        eyebrow={dots(t(`manage.venues.level.${v.trust}`), v.status === 'suspended' && t('manage.venues.suspended'))}
        title={v.name}
        body={`${statusLine(v)}\n${dots(v.contactName, v.contact)}`}>
        <Actions>
          <Button icon="store" label={t('manage.venues.open')} onPress={() => router.push(`/manage/${v._id}` as Href)} />
          {reach.tel ? <Button variant="tonal" label={t('manage.venues.call')} onPress={() => Linking.openURL(`tel:${reach.tel}`)} /> : null}
          {reach.mail ? <Button variant="tonal" icon="mail" label={t('manage.venues.mail')} onPress={() => Linking.openURL(`mailto:${reach.mail}`)} /> : null}
          <Button
            variant="plain"
            icon="copy"
            color={poster.fg}
            label={t('manage.venues.copyContact')}
            onPress={async () => {
              await Clipboard.setStringAsync(v.contact);
              toast.show(t('manage.venues.contactCopied'));
            }}
          />
        </Actions>
      </StoryCard>
    </Swap>
  );
}

/** "Der Weg": the venue's journey with the same step names it reads, dates where known, and what is missing on the open steps. */
function Way({ v }: { v: Venue }) {
  const router = useRouter();
  const go = (path: string) => () => router.push(path as Href);
  const place = (id: string) => go(`/manage/admin/place/${id}`);
  const withGaps = v.places.filter((p) => p.gaps.length > 0);
  const hidden = v.places.find((p) => p.status !== 'published');
  const missing = (p: (typeof v.places)[number]) => t('manage.shell.journey.missing', { gaps: p.gaps.map(gapLabel).join(', ') });
  // What an open step says and where it leads. Profile gaps of several places get a row each under the step.
  const open: Record<Venue['timeline'][number]['key'], { hint?: string; onPress?: () => void }> = {
    accepted: {},
    profile:
      v.places.length === 0
        ? { hint: t('manage.venues.way.noPlace') }
        : withGaps.length === 1
          ? { hint: missing(withGaps[0]), onPress: place(withGaps[0]._id) }
          : { hint: t('manage.venues.way.placesMissing', { count: withGaps.length }) },
    visible: hidden ? { hint: t('manage.venues.way.publish', { place: hidden.name }), onPress: place(hidden._id) } : { hint: t('manage.venues.way.noPlace') },
    event: { hint: t('manage.venues.way.eventOpen'), onPress: go(`/manage/${v._id}/event/new`) },
    deal: { hint: t('manage.venues.way.dealOpen'), onPress: go(`/manage/${v._id}/deal/new`) },
    trusted: { hint: t('manage.venues.way.trustedHint', { done: v.approvedCount, total: v.trustAfter }) },
  };
  return (
    <Block title={t('manage.venues.way.title')} hint={t('manage.venues.live', { events: v.liveEvents, deals: v.activeDeals })}>
      <Section>
        {v.timeline.map((s) => (
          <Fragment key={s.key}>
            <ListRow
              icon={s.done ? 'checked' : 'unchecked'}
              title={t(s.key === 'trusted' ? 'manage.venues.way.trusted' : `manage.shell.journey.${s.key}`)}
              subtitle={s.done ? (s.at ? t('manage.venues.way.on', { date: formatDate(s.at) }) : t('manage.shell.setup.done')) : open[s.key].hint}
              onPress={s.done ? undefined : open[s.key].onPress}
            />
            {!s.done && s.key === 'profile' && withGaps.length > 1
              ? withGaps.map((p) => <ListRow key={p._id} icon="place" title={p.name} subtitle={missing(p)} onPress={place(p._id)} />)
              : null}
          </Fragment>
        ))}
      </Section>
    </Block>
  );
}

/** Its items waiting for a decision (and live ones not looked at), as one row into the inbox filtered to this venue. */
function Waiting({ v }: { v: Venue }) {
  const router = useRouter();
  const w = v.waitingItems;
  const decide = w.events.length + w.deals.length + w.series.length + w.placeChanges.length + w.awareness.length;
  const unseen = w.unseen.events.length + w.unseen.deals.length + w.unseen.series.length;
  if (decide + unseen === 0) return null;
  const lines = [decide > 0 && t('manage.venues.waiting.decide', { count: decide }), unseen > 0 && t('manage.venues.waiting.unseen', { count: unseen })].filter((x): x is string => !!x);
  return (
    <Appear>
      <Block title={t('manage.venues.waiting.title')}>
        <Section>
          <ListRow icon="inbox" title={lines[0]} subtitle={lines[1]} onPress={() => router.push(`/manage/admin?venue=${v._id}` as Href)} />
        </Section>
      </Block>
    </Appear>
  );
}

/** The three levels as one choice; each change is asked first and the venue hears of it (admin.setTrust). */
function Trust({ v }: { v: Venue }) {
  const act = useRowAction();
  const setTrust = useMutation(api.admin.setTrust);
  // Partner is only ever set by hand: partner without a set level is the house venue (the query has no isHouse).
  const house = v.trust === 'partner' && !v.trustSet;
  const mode = v.trustSet
    ? t('manage.venues.trust.manual')
    : v.approvedCount >= v.trustAfter
      ? t('manage.venues.trust.autoReached', { total: v.trustAfter })
      : t('manage.venues.trust.auto', { done: v.approvedCount, total: v.trustAfter });
  const ask = (trust: Level | null) =>
    confirm({
      title: trust ? t('manage.venues.trust.confirm', { name: v.name, level: t(`manage.venues.level.${trust}`) }) : t('manage.venues.trust.confirmReset', { name: v.name }),
      body: t('manage.venues.trust.confirmBody'),
      action: t('manage.venues.trust.action'),
      destructive: false,
      onConfirm: () => act(() => setTrust({ organizerId: v._id, trust }), t('manage.venues.trust.done')),
    });
  return (
    <Block title={t('manage.venues.trust.title')} hint={house ? t('manage.venues.trust.house') : `${t(`manage.venues.trust.what.${v.trust}`)} ${mode}`}>
      {house ? null : (
        <Section>
          <SegmentedRow options={LEVELS} value={v.trust} onChange={ask} />
          {v.trustSet ? (
            <Appear>
              <Actions style={padded}>
                <Button variant="plain" icon="repeat" label={t('manage.venues.trust.reset')} onPress={() => ask(null)} />
              </Actions>
            </Appear>
          ) : null}
        </Section>
      )}
    </Block>
  );
}

/** Internal note and the contact, saved together (as before). */
function Note({ v }: { v: Venue }) {
  const save = useRun();
  const update = useMutation(api.adminContent.updateOrganizer);
  const [name, setName] = useState(v.name);
  const [contactName, setContactName] = useState(v.contactName);
  const [contact, setContact] = useState(v.contact);
  const [note, setNote] = useState(v.note ?? '');
  const dirty = name !== v.name || contactName !== v.contactName || contact !== v.contact || note !== (v.note ?? '');
  return (
    <Block title={t('manage.venues.noteTitle')}>
      <Section>
        <Field label={t('manage.admin.note')} hint={t('manage.admin.noteHint')} value={note} onChangeText={setNote} multiline maxLength={1000} />
        <Field label={t('manage.admin.venueName')} value={name} onChangeText={setName} maxLength={80} />
        <Field label={t('manage.admin.contactName')} value={contactName} onChangeText={setContactName} maxLength={80} />
        <Field label={t('manage.admin.contact')} value={contact} onChangeText={setContact} autoCapitalize="none" maxLength={120} />
        {dirty ? (
          <Appear style={padded}>
            <Submit
              variant="tonal"
              label={t('manage.shell.save')}
              busy={save.busy}
              error={save.error}
              onPress={() => save.run(() => update({ organizerId: v._id, name, contactName, contact, note }), t('manage.admin.saved'))}
            />
          </Appear>
        ) : null}
      </Section>
    </Block>
  );
}

function VenuePage({ v }: { v: Venue }) {
  const router = useRouter();
  const act = useRowAction();
  const setStatus = useMutation(api.admin.setOrganizerStatus);
  const go = (path: string) => () => router.push(path as Href);
  const reach = v.members.length === 0 ? 'nobody' : v.members.some((m) => m.hasEmail) ? 'mail' : 'app';
  const suspended = v.status === 'suspended';

  return (
    <>
      <Status v={v} />
      <Way v={v} />
      <Waiting v={v} />
      <Block title={t('manage.venues.talk.title')} hint={t(`manage.venues.talk.${reach}`)}>
        <AdminThread target={{ organizerId: v._id }} />
      </Block>
      <Trust v={v} />
      <Note v={v} />

      <Block title={t('manage.venues.teamTitle')}>
        <Section>
          {v.members.length === 0 ? <Message icon="group" title={t('manage.admin.noMembers')} body={t('manage.admin.noMembersHint')} /> : null}
          {v.members.map((m) => (
            <ListRow
              key={m.membershipId}
              icon="person"
              title={m.name ?? t('manage.admin.unknown')}
              subtitle={dots(t(`manage.team.role.${m.role}`, { defaultValue: m.role }), t(m.hasEmail ? 'manage.venues.email' : 'manage.venues.appOnly'))}
            />
          ))}
          <ListRow icon="group" title={t('manage.shell.team')} onPress={go(`/manage/${v._id}/team`)} />
        </Section>
      </Block>

      <Block title={t('manage.venues.placesTitle')}>
        <Section>
          {v.places.map((p) => (
            <ListRow
              key={p._id}
              icon="place"
              title={p.name}
              subtitle={p.address}
              badges={[
                p.gaps.length > 0 && { label: t('manage.venues.gaps', { count: p.gaps.length }), tone: 'default' as const },
                p.pendingChange && { label: t('manage.shell.changePending'), tone: 'default' as const },
                p.status === 'hidden' && { label: t('manage.shell.hidden'), tone: 'muted' as const },
              ].filter((b) => !!b)}
              onPress={go(`/manage/admin/place/${p._id}`)}
            />
          ))}
          {v.places.length === 0 ? <Message icon="place" title={t('manage.admin.noPlaces')} action={{ label: t('manage.admin.newPlace'), onPress: go('/manage/admin/place/new') }} /> : null}
        </Section>
      </Block>

      <Block title={t('manage.venues.moreTitle')}>
        <Section>
          {/* The venue's whole trail (its items too), not only the rows about the venue itself. */}
          <ListRow icon="history" title={t('manage.venues.history')} onPress={go(`/manage/admin/log?organizer=${v._id}`)} />
          <Swap id={v.status} style={padded}>
            {suspended ? (
              <Button
                variant="tonal"
                label={t('manage.admin.reactivate')}
                onPress={() =>
                  confirm({
                    title: t('manage.venues.reactivateConfirm', { name: v.name }),
                    body: t('manage.venues.reactivateBody'),
                    action: t('manage.venues.reactivateAction'),
                    destructive: false,
                    onConfirm: () => act(() => setStatus({ organizerId: v._id, status: 'active' }), t('manage.admin.reactivated')),
                  })
                }
              />
            ) : (
              <View style={{ alignItems: 'flex-start' }}>
                <Button
                  variant="plain"
                  tone="destructive"
                  label={t('manage.admin.suspend')}
                  onPress={() =>
                    confirm({
                      title: t('manage.admin.suspendConfirm', { name: v.name }),
                      body: t('manage.admin.suspendBody'),
                      action: t('manage.admin.suspend'),
                      onConfirm: () => act(() => setStatus({ organizerId: v._id, status: 'suspended' }), t('manage.admin.suspendedDone')),
                    })
                  }
                />
              </View>
            )}
          </Swap>
        </Section>
      </Block>
    </>
  );
}

/** /manage/admin/organizer/<id>: where the venue stands and its next step first, then its way, what waits, the talk, trust, note, team, places. */
export function VenuePane({ id, done }: PaneProps) {
  // Fixed per mount so the subscription isn't recreated every render ("hängt seit" counts whole days).
  const [now] = useState(() => Date.now());
  const venue = useQuery(api.adminContent.venue, { organizerId: id, now });
  if (venue === undefined) return <PageSkeleton />;
  if (!venue) return <NotFound back={t('manage.shell.notice.back')} onBack={() => done(true)} />;
  // Mounted once loaded, so the note fields start from the stored values.
  return <VenuePage key={venue._id} v={venue} />;
}
