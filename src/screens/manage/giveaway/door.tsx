// "Einlass": the door list of a drawn giveaway (docs/design/mockups/giveaways.html §4). Staff may use it.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Card } from '@/components/card';
import { ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { MoreRow, SearchField, useShown } from '../admin/panes';
import { Block, Page, PageSkeleton } from '../page';
import type { Door } from './use';

type Person = Door['groups'][number]['people'][number];
const x = (key: string, options?: Record<string, unknown>) => t(`manage.giveaway.door.${key}`, options);
const nameOf = (p: Person) => p.name ?? x('noName');

/** /manage/[org]/door/[event] */
export function ManageDoor({ org, eventId }: { org: string; eventId: string }) {
  const router = useRouter();
  const door = useQuery(api.giveaways.door, { organizerId: org, eventId });
  return (
    <Page title={x('title')}>
      {door === undefined ? (
        <PageSkeleton />
      ) : door ? (
        <DoorList org={org} eventId={eventId} door={door} />
      ) : (
        <Message icon="calm-blob" title={x('before')} body={x('beforeBody')} action={{ label: x('toToday'), onPress: () => router.dismissTo(`/manage/${org}` as Href) }} />
      )}
    </Page>
  );
}

function DoorList({ org, eventId, door }: { org: string; eventId: string; door: Door }) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const letIn = useMutation(api.giveaways.letIn).withOptimisticUpdate((store, { memberId, arrived }) => {
    const args = { organizerId: org, eventId };
    const cur = store.getQuery(api.giveaways.door, args);
    if (cur) store.setQuery(api.giveaways.door, args, { ...cur, groups: cur.groups.map((g) => ({ ...g, people: g.people.map((p) => (p._id === memberId ? { ...p, arrivedAt: arrived ? Date.now() : null } : p)) })) });
  });
  // Not `useRowAction`: a group walks in, so the next name is tapped before the last answer is back.
  const set = (p: Person, on: boolean) => {
    haptic.success();
    toast.show(x(on ? 'done' : 'undone', { name: nameOf(p) }), on ? { undo: () => set(p, false) } : undefined);
    letIn({ memberId: p._id, arrived: on }).catch((e: unknown) => {
      haptic.error();
      toast.show(errorText(e));
    });
  };
  // The toast is gone after a moment; a wrong name is put back by its own row.
  const undo = (p: Person) => confirm({ title: x('undoTitle'), body: x('undoBody', { name: nameOf(p) }), action: x('undo'), destructive: false, onConfirm: () => set(p, false) });

  const text = search.toLocaleLowerCase();
  // Somebody found brings their whole group: they walk in together.
  const hits = text ? door.groups.filter((g) => g.people.some((p) => p.name?.toLocaleLowerCase().includes(text))) : door.groups;
  const groups = useShown(
    hits.filter((g) => g.people.length > 1),
    10,
  );
  const alone = useShown(hits.filter((g) => g.people.length === 1).map((g) => g.people[0]));
  const row = (p: Person) => <PersonRow key={p._id} p={p} onPress={() => (p.arrivedAt ? undo(p) : set(p, true))} />;

  if (door.groups.length === 0) {
    return (
      <Block title={door.title}>
        <Message icon="calm-blob" title={x(door.done ? 'emptyDone' : 'empty')} body={door.done ? undefined : x('emptyBody')} />
      </Block>
    );
  }
  const people = door.groups.flatMap((g) => g.people);
  const count = x('arrived', { here: people.filter((p) => p.arrivedAt).length, all: people.length });
  return (
    <>
      <Block title={door.title} hint={[count, door.done ? null : x('open')].filter(Boolean).join(' · ')}>
        <SearchField label={x('search')} onSearch={setSearch} autoFocus={false} />
      </Block>
      {hits.length === 0 ? <Message icon="cheeky-blob" title={x('noHit')} body={x('noHitBody')} /> : null}
      {groups.shown.map((g) => {
        const first = g.people.find((p) => p.name)?.name?.split(' ')[0];
        return (
          <Section key={g._id} title={first ? x('group', { name: first }) : x('groupNoName')}>
            {g.people.map(row)}
          </Section>
        );
      })}
      {groups.rest > 0 ? (
        <Section>
          <MoreRow rest={groups.rest} onPress={groups.more} />
        </Section>
      ) : null}
      {alone.shown.length > 0 ? (
        <Section title={x('alone')}>
          {alone.shown.map(row)}
          {alone.rest > 0 ? <MoreRow key="more" rest={alone.rest} onPress={alone.more} /> : null}
        </Section>
      ) : null}
      <Card>
        <ThemedText variant="headline">{door.ageMin ? x('checkAge', { age: door.ageMin }) : x('check')}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {[door.plus && x('plus', { plus: door.plus }), door.extra && x('extra', { extra: door.extra }), x('only')].filter(Boolean).join('\n')}
        </ThemedText>
      </Card>
    </>
  );
}

function PersonRow({ p, onPress }: { p: Person; onPress: () => void }) {
  return (
    <ListRow
      title={nameOf(p)}
      accessory={null}
      accessibilityLabel={`${nameOf(p)}, ${x(p.arrivedAt ? 'in' : 'letIn')}`}
      onPress={onPress}
      trailing={
        <Swap id={p.arrivedAt ? 'in' : 'out'}>
          {p.arrivedAt ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <Icon name="checked" size="body" />
              <ThemedText variant="label">{x('in')}</ThemedText>
            </View>
          ) : (
            <ThemedText variant="label" tone="accent">
              {x('letIn')}
            </ThemedText>
          )}
        </Swap>
      }
    />
  );
}
