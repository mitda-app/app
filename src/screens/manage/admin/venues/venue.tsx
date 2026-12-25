// A venue's page (docs/tech/ADMIN.md "Rework v4", mock-up admin-rework-2 sections 4 and 6): venue and place are one
// page. Who it is, then what it needs next with its button, its profile as fact cells, its programme, the conversation;
// what only we set sits under "Intern", as rows that open a sheet. A switch between the four.
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Stage } from '@convex/lib/journey';
import { HOUR } from '@convex/lib/time';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, SectionHeader } from '@/components/card';
import { Chip } from '@/components/chip';
import { ListRow, Section } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { Swap } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { StoryCard, type BlobName } from '@/components/story-card';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { countText } from '@/utils/format';

import { PlaceFacts } from '../../facts/place';
import { Actions, Block, NotFound, PageSkeleton, Thumb } from '../../page';
import { ThingHead } from '../../tile';
import { SheetHost } from '../actions';
import { dots, StateBadge, type PaneProps } from '../panes';
import { useOpenThing } from '../thing';
import { ThreadPeek } from '../thread';
import { PlaceSheet } from './assign';
import { Intern } from './intern';
import { Program } from './program';
import { nextStep, reachOf, stuckFor, type Step } from './status';
import { stepDetail, stepWhat, useStepActions } from './step';
import { Journey } from './tile';

type Venue = NonNullable<FunctionReturnType<typeof api.adminContent.venue>>;
type Place = Venue['places'][number];

const TABS = ['overview', 'program', 'talk', 'intern'] as const;
type Tab = (typeof TABS)[number];
// The venue home's friend per step (home.tsx StatusCard), so both sides of a venue wear the same card.
const CREW: Record<Exclude<Step['kind'], 'none'>, readonly BlobName[]> = { place: ['neon'], publish: ['neon'], review: ['cheeky'], answer: ['smiling'], profile: ['calm'], post: ['cheering'] };

/** The venue's status line for us: stage in words, since when it hangs, whose move it is. */
export function statusLine(v: { stage: Stage; stuckDays: number; waitingOn: 'us' | 'venue' | null }) {
  const stuck = stuckFor(v.stage, v.stuckDays);
  return dots(t(`manage.venues.stage.${v.stage}`), stuck && t(`manage.venues.stuck.${stuck.key}`, { count: stuck.count }), v.waitingOn && t(`manage.venues.waitingOn.${v.waitingOn}`));
}

/** The rare things behind ···: the place's own page, the guest page, another place. */
function Menu({ v, place, onAssign, onClose }: { v: Venue; place?: Place; onAssign: () => void; onClose: () => void }) {
  const router = useRouter();
  const go = (path: string) => () => {
    onClose();
    router.push(path as Href);
  };
  return (
    <SheetHost onClose={onClose}>
      <Sheet title={v.name} onClose={onClose}>
        <Section>
          {place ? <ListRow icon="external" title={t('manage.venues.menu.guestPage')} onPress={go(`/p/${place._id}`)} /> : null}
          <ListRow
            icon="place"
            title={t('manage.venues.menu.assign')}
            onPress={() => {
              onClose();
              onAssign();
            }}
          />
          <ListRow icon="add" title={t('manage.venues.menu.newPlace')} onPress={go(`/manage/admin/place/new?venue=${v._id}`)} />
        </Section>
      </Sheet>
    </SheetHost>
  );
}

/** Who it is: picture, name, address and contact person; where it stands as pills; how to reach it. */
function Head({ v, place, onAssign }: { v: Venue; place?: Place; onAssign: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [menu, setMenu] = useState(false);
  const reach = reachOf(v.contact);
  const level = t(`manage.venues.level.${v.trust}`);
  return (
    <View style={{ gap: space.md }}>
      <ThingHead
        leading={<Thumb image={v.image} kind="place" seed={v._id} />}
        title={v.name}
        line={dots(place?.address, v.contactName, v.contact)}
        badge={v.status === 'suspended' ? <StateBadge badge={{ label: t('manage.venues.suspended'), tone: 'alert' }} /> : null}
        menu={<IconButton variant="plain" icon="more" iconSize="body" color={colors.secondaryLabel} label={t('manage.venues.more', { name: v.name })} onPress={() => setMenu(true)} />}
      />
      <Actions>
        {/* On the way by the rule: how far. A set level just says itself. */}
        <Badge label={v.trust === 'new' && !v.trustSet ? t('manage.venues.pill.progress', { level, done: v.approvedCount, total: v.trustAfter }) : level} muted={v.trust === 'new'} />
        <Badge label={t(`manage.venues.pill.${place ? (place.status === 'published' ? 'visible' : 'hidden') : 'noPlace'}`)} muted />
        {v.liveEvents > 0 ? <Badge label={t('manage.venues.pill.events', { count: v.liveEvents })} muted /> : null}
        {v.activeDeals > 0 ? <Badge label={t('manage.venues.pill.deals', { count: v.activeDeals })} muted /> : null}
      </Actions>
      <Actions>
        <Button variant="tonal" icon="store" label={t('manage.venues.open')} onPress={() => router.push(`/manage/${v._id}` as Href)} />
        {reach.tel ? <Button variant="plain" label={t('manage.venues.call')} onPress={() => void Linking.openURL(`tel:${reach.tel}`)} /> : null}
        {reach.mail ? <Button variant="plain" icon="mail" label={t('manage.venues.mail')} onPress={() => void Linking.openURL(`mailto:${reach.mail}`)} /> : null}
        <Button
          variant="plain"
          icon="copy"
          label={t('manage.venues.copyContact')}
          onPress={async () => {
            await Clipboard.setStringAsync(v.contact);
            toast.show(t('manage.venues.contactCopied'));
          }}
        />
      </Actions>
      <Journey journey={v.journey} />
      {menu ? <Menu v={v} place={place} onAssign={onAssign} onClose={() => setMenu(false)} /> : null}
    </View>
  );
}

/** What it needs next, on the venue home's brand card, with the step's buttons acting in place. Gone when nothing is open. */
function Next({ v, onTalk, onAssign }: { v: Venue; onTalk?: () => void; onAssign: () => void }) {
  const step = nextStep(v);
  const actions = useStepActions(v, { onTalk, onAssign });
  if (step.kind === 'none') return null;
  return (
    // The step changes live (we publish, the venue fills in): the card cross-fades, like the venue's own.
    <Swap id={step.kind}>
      <StoryCard crew={CREW[step.kind]} align="start" eyebrow={t(`manage.venues.next.${step.who}`)} title={stepWhat(v)} body={stepDetail(v)}>
        {actions.length > 0 ? (
          <Actions>
            {actions.map((a, i) => (
              <Button key={a.key} variant={i === 0 ? 'filled' : 'tonal'} label={a.label} onPress={a.onPress} />
            ))}
          </Actions>
        ) : null}
      </StoryCard>
    </Swap>
  );
}

/** The profile as fact cells, each filled where it is. Several places: a chip each picks whose profile shows. */
function Profile({ v, place, onPick, onAssign }: { v: Venue; place?: Place; onPick: (id: Place['_id']) => void; onAssign: () => void }) {
  const open = useOpenThing();
  if (!place) {
    return (
      <Block title={t('manage.venues.profile.title')}>
        <Message icon="place" title={t('manage.venues.profile.noPlace')} action={{ label: t('manage.venues.do.assign'), onPress: onAssign }} />
      </Block>
    );
  }
  return (
    <Block title={t('manage.venues.profile.title')} >
      {v.places.length > 1 ? (
        <Actions>
          {v.places.map((p) => (
            <Chip key={p._id} label={p.name} selected={p._id === place._id} onPress={() => onPick(p._id)} />
          ))}
        </Actions>
      ) : null}
      <PlaceFacts key={place._id} placeId={place._id} />
      {/* What only we set (visible or hidden, the site's size, the ranking) is on the place's own page. */}
      <Button variant="plain" icon="place" label={t('manage.venues.profile.place')} onPress={() => open({ kind: 'place', id: place._id, title: place.name, image: v.image })} style={{ alignSelf: 'flex-start' }} />
    </Block>
  );
}

/** The end of the conversation, the composer one tap away. */
function LastMessage({ v, onTalk }: { v: Venue; onTalk: () => void }) {
  const last = v.lastMessage;
  return (
    <Card>
      <SectionHeader title={t('manage.venues.lastMessage')} />
      {last ? <ThemedText numberOfLines={4}>{last.from === 'admin' ? t('manage.venues.fromUs', { text: last.body }) : last.body}</ThemedText> : null}
      <Button variant="tonal" icon="mail" label={t(last ? 'manage.venues.reply' : 'manage.venues.write')} onPress={onTalk} style={{ alignSelf: 'flex-start' }} />
    </Card>
  );
}

function VenuePage({ v }: { v: Venue }) {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.find((x) => x === params.tab) ?? 'overview');
  const [placeId, setPlaceId] = useState(v.places[0]?._id);
  const place = v.places.find((p) => p._id === placeId) ?? v.places[0];
  const reach = v.members.length === 0 ? 'nobody' : v.members.some((m) => m.hasEmail) ? 'mail' : 'app';
  const talk = (
    <Block title={t('manage.venues.talk.title')} hint={t(`manage.venues.talk.${reach}`)}>
      <ThreadPeek target={{ organizerId: v._id }} />
    </Block>
  );
  const [assigning, setAssigning] = useState(false);
  const onAssign = () => setAssigning(true);
  const profile = <Profile v={v} place={place} onPick={setPlaceId} onAssign={onAssign} />;
  const program = <Program v={v} placeId={place?._id} />;

  return (
    <>
      <Head v={v} place={place} onAssign={onAssign} />
      <View accessibilityRole="tablist" accessibilityLabel={t('manage.venues.tabs')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {TABS.map((x) => {
          const label = t(`manage.venues.tab.${x}`);
          return <Chip key={x} label={x === 'talk' && v.unread > 0 ? t('manage.venues.tabUnread', { label, n: countText(v.unread) }) : label} selected={x === tab} onPress={() => setTab(x)} />;
        })}
      </View>
      <Swap id={tab} style={{ gap: pageContent.gap }}>
        {tab === 'overview' ? (
          <>
            <Next v={v} onTalk={() => setTab('talk')} onAssign={onAssign} />
            {profile}
            <LastMessage v={v} onTalk={() => setTab('talk')} />
          </>
        ) : tab === 'program' ? (
          program
        ) : tab === 'talk' ? (
          talk
        ) : (
          <Intern v={v} />
        )}
      </Swap>
      {assigning ? <PlaceSheet account={v} onClose={() => setAssigning(false)} /> : null}
    </>
  );
}

/** /manage/admin/organizer/<id>: one page for a venue and its place. */
export function VenuePane({ id, done }: PaneProps) {
  // Rounded to the hour so the subscription is shared; it ticks, and the last answer stays up meanwhile ("hängt seit" counts whole days).
  const venue = useKept(useQuery(api.adminContent.venue, { organizerId: id, now: queryClock(useNow(), HOUR) }), id);
  if (venue === undefined) return <PageSkeleton />;
  if (!venue) return <NotFound back={t('manage.frame.nav.organizers')} onBack={() => done(true)} />;
  // Mounted once loaded, so "Intern" starts from the stored values.
  return <VenuePage key={venue._id} v={venue} />;
}
