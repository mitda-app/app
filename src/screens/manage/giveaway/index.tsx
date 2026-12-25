// "Verlosung" (docs/tech/GIVEAWAYS.md, docs/design/mockups/giveaways.html §4): setting one up for an event, and what may
// still change once it runs.
import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { checkGiveaway, MAX_COUNT, MAX_GROUP } from '@convex/lib/giveaway';
import { Button } from '@/components/button';
import { DateTimeField, Field, FormScreen, ListRow, Section, useLeaveGuard } from '@/components/form';
import { MenuPill } from '@/components/menu-pill';
import { Appear } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Sheet } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { Stepper } from '@/components/stepper';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { errorCode } from '@/utils/manage-error';

import { guessAgeMin } from '@convex/lib/alcohol';
import { ageOptions, useDirty } from '../content/shared';
import { DangerButton, InfoCard, Page, PageState, Submit, ThumbIcon } from '../page';
import { canStart, drawProblem, firstDraw, groupMax, soonestDraw, suggestedGroup } from './model';
import { giveawayError, whenText, type Giveaway, type VenueGiveaway } from './use';

const x = (key: string, options?: Record<string, unknown>) => t(`manage.giveaway.${key}`, options);
const ageText = (age: number | null) => (age ? t('feed.age', { age }) : x('noAge'));
const typedCount = (text: string) => (/^\d{1,3}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= MAX_COUNT ? Number(text) : undefined);
const Value = ({ children }: { children: string }) => <ThemedText tone="secondaryLabel">{children}</ThemedText>;

/** /manage/[org]/giveaway/[event] */
export function ManageGiveaway({ org, eventId }: { org: string; eventId: string }) {
  const router = useRouter();
  const data = useQuery(api.giveaways.forVenue, { organizerId: org, eventId });
  if (!data) return <PageState title={x('title')} loading={data === undefined} back={x('toEvents')} onBack={() => router.replace(`/manage/${org}/events` as Href)} />;
  return <Loaded key={eventId} org={org} data={data} />;
}

/** What the page opened as, it stays: starting or ending one leaves the page, and it must not change on the way out. */
function Loaded({ org, data }: { org: string; data: VenueGiveaway }) {
  const router = useRouter();
  const g = useKept(data.giveaway ?? undefined);
  const [setsUp] = useState(!data.giveaway);
  const [fits] = useState(() => data.event.status === 'published' && canStart(Date.now(), data.event.startsAt));
  if (setsUp && !data.may)
    return (
      <Page title={x('title')}>
        <Message icon="calm-blob" title={x('notYet')} body={x('notYetBody')} action={{ label: x('toEvents'), onPress: () => router.dismissTo(`/manage/${org}/events` as Href) }} />
      </Page>
    );
  if (!setsUp) return g ? <Running org={org} event={data.event} g={g} /> : null;
  if (fits) return <SetUp org={org} event={data.event} refused={data.refused} />;
  return (
    <Page title={x('title')}>
      <Message icon="calm-blob" title={x('tooLate')} body={x('tooLateBody')} action={{ label: x('toEvents'), onPress: () => router.dismissTo(`/manage/${org}/events` as Href) }} />
    </Page>
  );
}

type Draft = { prize: string; detail: string; plus: string; extra: string; count: number };

function SetUp({ org, event, refused }: { org: string; event: VenueGiveaway['event']; refused: VenueGiveaway['refused'] }) {
  const router = useRouter();
  const create = useMutation(api.giveaways.create);
  const { busy, error, run, fail } = useRun(giveawayError);
  const now = useNow();
  const was = refused?.was;
  const [g, setG] = useState<Draft>({ prize: was?.prize ?? '', detail: was?.detail ?? '', plus: was?.plus ?? '', extra: was?.extra ?? '', count: was?.count ?? 10 });
  const set = (patch: Partial<Draft>) => setG((prev) => ({ ...prev, ...patch }));
  // Unset, both follow what they are suggested from: the count, and the event's age with what the prize is.
  const [ownGroup, setOwnGroup] = useState(was?.maxGroup);
  const [ownAge, setOwnAge] = useState(was?.ageMin ?? undefined);
  const soonest = soonestDraw(now, event.startsAt);
  const [drawAt, setDrawAt] = useState(() => (was && was.drawAt >= soonest && !drawProblem(was.drawAt, now, event.startsAt) ? was.drawAt : firstDraw(now, event.startsAt)));
  const [editing, setEditing] = useState<'prize' | 'plus' | 'extra'>();
  const allowLeave = useLeaveGuard(useDirty(JSON.stringify([g, ownGroup, ownAge, drawAt])));

  const group = Math.min(ownGroup ?? suggestedGroup(g.count), groupMax(g.count));
  const alcohol = guessAgeMin([g.prize, g.detail, g.plus, g.extra].join(' '));
  // Nobody younger than the event, the house and the law for what is in the prize allow; the server holds the same line.
  const youngest = Math.max(event.ageMin, alcohol ?? 0);
  const age = Math.max(ownAge ?? 0, youngest);
  const ages = ageOptions('min', youngest).filter((o) => o.value >= youngest);
  const problem = drawProblem(drawAt, now, event.startsAt);

  const submit = () => {
    const giveaway = {
      prize: g.prize,
      detail: g.detail.trim() || undefined,
      plus: g.plus.trim() || undefined,
      extra: g.extra.trim() || undefined,
      count: g.count,
      maxGroup: group,
      ageMin: age,
      drawAt,
    };
    try {
      checkGiveaway(giveaway, event.startsAt, Date.now());
    } catch (e) {
      return fail(giveawayError(e));
    }
    void run(
      () => create({ organizerId: org, eventId: event._id, giveaway }),
      (r) => {
        allowLeave();
        router.back();
        return x(`done.${r}`);
      },
      { hand: true },
    );
  };

  return (
    <FormScreen title={x('title')} submitLabel={x(refused ? 'again' : 'submit')} onSubmit={submit} busy={busy} error={error}>
      {refused ? <InfoCard alert icon="warning" title={x('state.refused')} body={refused.note} hint={x('refusedHint')} /> : null}
      <Section title={x('what')}>
        <ListRow title={g.prize.trim() || x('prize')} subtitle={g.detail.trim() || (g.prize.trim() ? undefined : x('prizeEmpty'))} onPress={() => setEditing('prize')} />
        <ListRow title={x('count')} trailing={<Stepper value={g.count} max={MAX_COUNT} onChange={(count) => set({ count })} label={x('count')} fewer={x('fewer')} more={x('more')} />} />
        <ListRow title={x('plus')} subtitle={g.plus.trim() || x('plusEmpty')} onPress={() => setEditing('plus')} />
      </Section>
      <Section title={x('who')} footer={x('drawHint')}>
        <ListRow
          title={x('group')}
          subtitle={group === 1 ? x('groupHint.alone') : group === g.count ? x('groupHint.all') : x(group === MAX_GROUP ? 'groupHint.cap' : 'groupHint.most', { max: MAX_GROUP })}
          trailing={<Stepper value={group} max={groupMax(g.count)} onChange={setOwnGroup} label={x('group')} fewer={x('fewer')} more={x('more')} />}
        />
        <ListRow
          title={x('age')}
          subtitle={age > youngest ? undefined : x(youngest > event.ageMin ? 'ageAlcohol' : 'ageEvent')}
          trailing={
            <MenuPill
              label={ageText(age)}
              active={false}
              sections={[{ options: ages.map((o) => ({ value: String(o.value), label: o.label })) }]}
              selected={[String(age)]}
              onSelect={(v) => setOwnAge(Number(v))}
            />
          }
        />
        <DateTimeField label={x('draw')} mode="datetime" value={drawAt} min={soonest} onChange={setDrawAt} error={problem && x(`drawBad.${problem}`)} />
      </Section>
      <Section title={x('lost')} footer={x('extraHint')}>
        <ListRow title={g.extra.trim() || x('extra')} subtitle={g.extra.trim() ? undefined : x('extraEmpty')} onPress={() => setEditing('extra')} />
      </Section>
      {editing ? (
        // Typed into the form's draft: nothing is saved until the form is.
        <RouteSheet onClose={() => setEditing(undefined)}>
          <Sheet title={x(editing === 'prize' ? 'what' : editing === 'plus' ? 'plus' : 'lost')} actions={<Button label={t('common.done')} onPress={() => setEditing(undefined)} />}>
            {editing === 'prize' ? (
              <Section>
                <Field label={x('prizeLabel')} value={g.prize} onChangeText={(prize) => set({ prize })} placeholder={x('prizePlaceholder')} maxLength={30} />
                <CountField count={g.count} onChange={(count) => set({ count })} />
                <Field label={x('detail')} value={g.detail} onChangeText={(detail) => set({ detail })} placeholder={x('detailPlaceholder')} maxLength={80} />
              </Section>
            ) : (
              <Section>
                <Field label={x(`${editing}Label`)} value={g[editing]} onChangeText={(text) => set({ [editing]: text })} placeholder={x(`${editing}Placeholder`)} maxLength={80} />
              </Section>
            )}
          </Sheet>
        </RouteSheet>
      ) : null}
    </FormScreen>
  );
}

/** The count typed: fifty tickets are not forty taps on a plus. Text that is no count leaves the last one. */
function CountField({ count, onChange }: { count: number; onChange: (count: number) => void }) {
  const [text, setText] = useState(String(count));
  return (
    <Field
      label={x('count')}
      value={text}
      onChangeText={(next) => {
        setText(next);
        const n = typedCount(next);
        if (n) onChange(n);
      }}
      keyboardType="number-pad"
      maxLength={3}
      error={text.trim() && !typedCount(text) ? x('countBad', { max: MAX_COUNT }) : undefined}
    />
  );
}

/** Where a giveaway stands, in one card. */
function Now({ g, now }: { g: Giveaway; now: number }) {
  if (g.status === 'off' || g.status === 'rejected') return null;
  const key = g.status === 'drawn' && g.confirmBy ? 'answers' : g.status;
  const when = whenText(key === 'open' ? g.drawAt : key === 'answers' ? g.confirmBy! : g.lastCall, now);
  return <InfoCard icon={key === 'ended' ? 'checked' : key === 'drawn' ? 'tickets' : 'time'} title={x(`now.${key}.title`, { when })} hint={x(`now.${key}.hint`, { when })} />;
}

function Running({ org, event, g }: { org: string; event: VenueGiveaway['event']; g: Giveaway }) {
  const router = useRouter();
  const now = useNow();
  const raise = useMutation(api.giveaways.raise);
  const stop = useMutation(api.giveaways.stop);
  const raising = useRun(giveawayError);
  const stopping = useRun(giveawayError);
  // People are in: only we can end it now (convex/giveaways.ts `stop`).
  const [locked, setLocked] = useState(false);
  const [picked, setPicked] = useState(g.count);
  const count = Math.max(g.count, picked); // raised by a colleague meanwhile
  const open = g.status === 'open';

  const end = () =>
    stopping.run(
      async () => {
        try {
          await stop({ giveawayId: g._id });
        } catch (e) {
          if (errorCode(e) === 'has entries') setLocked(true);
          throw e;
        }
      },
      () => {
        router.back();
        return x('stopped');
      },
    );

  return (
    <Page title={x('title')}>
      <Now g={g} now={now} />
      {g.status === 'drawn' || g.status === 'ended' ? (
        <Section>
          <ListRow leading={<ThumbIcon icon="tickets" family="violet" />} title={x('door.title')} subtitle={x('door.row')} onPress={() => router.push(`/manage/${org}/door/${event._id}` as Href, { withAnchor: true })} />
        </Section>
      ) : null}
      <View style={{ gap: space.md }}>
        <Section title={x('what')} footer={open ? x('raiseHint') : undefined}>
          <ListRow title={g.prize} subtitle={g.detail ?? undefined} />
          <ListRow
            title={x('count')}
            trailing={open ? <Stepper value={count} min={g.count} max={MAX_COUNT} onChange={setPicked} label={x('count')} fewer={x('fewer')} more={x('more')} /> : <Value>{String(g.count)}</Value>}
          />
          {g.plus ? <ListRow title={x('plus')} subtitle={g.plus} /> : null}
        </Section>
        {open && count > g.count ? (
          <Appear>
            <Submit label={x('raise', { count })} busy={raising.busy} error={raising.error} onPress={() => raising.run(() => raise({ giveawayId: g._id, count }), x('raised', { count }))} />
          </Appear>
        ) : null}
      </View>
      <Section title={x('who')}>
        <ListRow title={x('group')} trailing={<Value>{g.maxGroup === 1 ? x('groupHint.alone') : String(g.maxGroup)}</Value>} />
        <ListRow title={x('age')} trailing={<Value>{ageText(g.ageMin)}</Value>} />
        <ListRow title={x('draw')} trailing={<Value>{whenText(g.drawAt, now)}</Value>} />
      </Section>
      {g.extra ? (
        <Section title={x('lost')}>
          <ListRow title={g.extra} />
        </Section>
      ) : null}
      {locked ? (
        <Appear>
          <InfoCard
            icon="mail"
            title={x('locked.title')}
            body={x('locked.body')}
            action={{ label: x('locked.action'), onPress: () => router.push(`/manage/${org}/messages?about=event:${event._id}&title=${encodeURIComponent(event.title)}` as Href, { withAnchor: true }) }}
          />
        </Appear>
      ) : g.status === 'ended' ? null : (
        <View style={{ gap: space.sm }}>
          <StatusLine text={stopping.error} error />
          <DangerButton icon="cancelled" label={x('stop')} onPress={() => confirm({ title: x('stopConfirm'), body: x('stopBody'), action: x('stop'), onConfirm: () => void end() })} />
        </View>
      )}
    </Page>
  );
}
