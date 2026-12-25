// The ways in: the event page's row "Verlosung", and the door list next to tonight's event on "Heute".
import { useRouter, type Href } from 'expo-router';

import { ListRow, Section, type BadgeSpec } from '@/components/form';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { useNow } from '@/hooks/use-now';
import { t } from '@/i18n';
import { useFlag } from '@/utils/flags';

import { Block, ThumbIcon } from '../page';
import { canStart } from './model';
import { useDoors, useGiveaway, whenText, type Door, type VenueGiveaway } from './use';

const x = (key: string, options?: Record<string, unknown>) => t(`manage.giveaway.${key}`, options);
const TONE = { review: 'wait', open: 'live', drawn: 'default', ended: 'muted' } as const;

/** Its state as the row says it: a badge and one line. */
function stateOf({ giveaway: g, refused }: VenueGiveaway, now: number): { badge: BadgeSpec; line: string } | undefined {
  if (refused) return { badge: { label: x('state.refused'), tone: 'alert' }, line: refused.note ?? `${refused.was.count} ${refused.was.prize}` };
  if (!g || g.status === 'off' || g.status === 'rejected') return undefined;
  const when = g.status === 'open' || g.status === 'review' ? x('row.drawAt', { when: whenText(g.drawAt, now) }) : g.confirmBy ? x('row.answerBy', { when: whenText(g.confirmBy, now) }) : null;
  return { badge: { label: x(`state.${g.status}`), tone: TONE[g.status] }, line: [`${g.count} ${g.prize}`, when].filter(Boolean).join(' · ') };
}

/**
 * "Verlosung" on a published event's page, above the form: it saves by itself. Without one it is only there while it can
 * still be set up; the switch `giveaways` hides the offer, never a giveaway that exists.
 */
export function GiveawayRow({ org, event }: { org: string; event: { _id: string; startsAt: number; review?: string | null } }) {
  const router = useRouter();
  const on = useFlag('giveaways');
  const now = useNow();
  const data = useGiveaway(org, event._id);
  const state = data && stateOf(data, now);
  if (!data || (!state && !(on && data.may && !event.review && canStart(now, event.startsAt)))) return null;
  return (
    <Appear>
      <Section>
        <ListRow
          icon="tickets"
          title={x('title')}
          subtitle={state?.line ?? x('row.none')}
          badge={state?.badge}
          trailing={
            state ? undefined : (
              <ThemedText variant="label" tone="accent">
                {x('row.create')}
              </ThemedText>
            )
          }
          onPress={() => router.push(`/manage/${org}/giveaway/${event._id}` as Href)}
        />
      </Section>
    </Appear>
  );
}

const arrived = (d: Door) => {
  const people = d.groups.flatMap((g) => g.people);
  return people.length ? x('door.arrived', { here: people.filter((p) => p.arrivedAt).length, all: people.length }) : x('title');
};

/** The way to an event's door list, a row of a `Section`. `title`: where the event's own row is not right above it. */
export function DoorRow({ org, eventId, door, title }: { org: string; eventId: string; door: Door; title?: string }) {
  const router = useRouter();
  return (
    <ListRow
      leading={<ThumbIcon icon="tickets" family="violet" />}
      title={x('door.title')}
      subtitle={[title, arrived(door)].filter(Boolean).join(' · ')}
      onPress={() => router.push(`/manage/${org}/door/${eventId}` as Href)}
    />
  );
}

/** Staff's "Heute": tonight's door lists. Nothing while there is none. */
export function StaffDoors({ org, now }: { org: string; now: number }) {
  const doors = useDoors(org, now);
  if (doors.size === 0) return null;
  return (
    <Appear>
      <Block title={t('manage.shell.home.tonight')}>
        <Section>
          {[...doors].map(([id, door]) => (
            <DoorRow key={id} org={org} eventId={id} door={door} title={door.title} />
          ))}
        </Section>
      </Block>
    </Appear>
  );
}
