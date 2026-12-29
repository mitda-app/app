// "Heute anders" on the tab "Heute" (docs/tech/MANAGE.md "Tonight is different"): tonight's hours of a place as a row,
// and the one sheet that changes them for tonight alone, together with what can't happen when the place stays shut.
import { useMutation } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Range } from '@convex/lib/hours';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section, SwitchRow } from '@/components/form';
import { Appear } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { formatTime } from '@/utils/format';
import { errorText } from '@/utils/manage-error';

import { rangesText, spanRows } from './hours';
import { ThumbIcon } from './page';

type Home = FunctionReturnType<typeof api.manage.home>;
type Place = Home['places'][number];
type Mode = 'usual' | 'closed' | 'other';

const h = (key: string, options?: Record<string, unknown>) => t(`hours.tonight.${key}`, options);
const EVENING: Range[] = [{ from: 18 * 60, to: 60 }]; // to start from where nobody entered the usual times

/** Tonight's hours of each public place, a row each; a tap changes them for tonight. `events` / `deals`: what is on tonight and running. */
export function TonightHours({ org, places, events, deals }: { org: string; places: Place[]; events: Home['events']; deals: Home['deals'] }) {
  const [open, setOpen] = useState<string>();
  const place = places.find((p) => p._id === open);
  return (
    <>
      <Section>
        {places.map((p) => {
          const { own, usual, eventsOnly } = p.today;
          const now = own ?? usual;
          return (
            <ListRow
              key={p._id}
              leading={<ThumbIcon icon="time" family="orange" />}
              meta={places.length > 1 ? p.name : undefined}
              title={!now ? (eventsOnly ? t('hours.eventsOnly') : h('unknown')) : now.length ? h('open', { times: rangesText(now) }) : h('closed')}
              subtitle={h(own ? 'own' : 'hint')}
              onPress={() => setOpen(p._id)}
            />
          );
        })}
      </Section>
      {place ? <TonightSheet org={org} place={place} events={events.filter((e) => e.placeId === place._id)} deals={deals.filter((d) => d.placeId === place._id)} onClose={() => setOpen(undefined)} /> : null}
    </>
  );
}

export function TonightSheet({ org, place, events, deals, onClose }: { org: string; place: Place; events: Home['events']; deals: Home['deals']; onClose: () => void }) {
  const toast = useToast();
  const setToday = useMutation(api.manage.setToday);
  const { busy, error, run } = useRun();
  const { own, usual } = place.today;
  const [mode, setMode] = useState<Mode>(!own ? 'usual' : own.length ? 'other' : 'closed');
  const [ranges, setRanges] = useState<Range[]>(own?.length ? own : usual?.length ? usual : EVENING);
  // Shut means nothing takes place there: everything is ticked, and each can be left on.
  const [stays, setStays] = useState<string[]>([]);
  const [reason, setReason] = useState('');
  const off = (id: string) => mode === 'closed' && !stays.includes(id);
  const flip = (id: string) => (on: boolean) => setStays((list) => (on ? list.filter((x) => x !== id) : [...list, id]));
  const cancel = events.filter((e) => off(e._id)).map((e) => e._id);
  const pause = deals.filter((d) => off(d._id)).map((d) => d._id);

  const save = async () => {
    const next = mode === 'usual' ? null : mode === 'closed' ? [] : ranges;
    const got: { before: Range[] | null } = { before: null }; // not a `let`: the React Compiler skips a component that destructures into one
    const ok = await run(async () => {
      got.before = (await setToday({ organizerId: org, placeId: place._id, ranges: next, cancel, pause, reason: cancel.length ? reason : undefined })).before;
    });
    if (!ok) return;
    onClose();
    const undo = () => void setToday({ organizerId: org, placeId: place._id, ranges: got.before }).catch((e) => toast.show(errorText(e)));
    // A cancelled event is told to people: that is taken back on the event, not by a toast.
    toast.show(h(next === null ? 'doneUsual' : next.length ? 'doneOpen' : 'doneClosed'), cancel.length || pause.length ? undefined : { undo });
  };

  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={h('title')}
        body={h('body', { place: place.name })}
        status={{ text: error, error: true }}
        actions={<Button label={busy ? t('manage.shell.saving') : h(cancel.length ? 'saveCancel' : 'save', { count: cancel.length })} busy={busy} onPress={save} />}>
        <Section>
          <ChoiceChips
            single
            options={(['usual', 'closed', 'other'] as const).map((value) => ({ value, label: value === 'usual' && usual ? h('usualTimes', { times: rangesText(usual) }) : h(value) }))}
            value={[mode]}
            onChange={([next]) => setMode(next)}
          />
          {mode === 'other' ? spanRows('tonight', ranges, setRanges) : null}
        </Section>
        {mode === 'closed' && events.length + deals.length > 0 ? (
          <Appear>
            <Section title={h('planned')} footer={h('plannedHint')}>
              {events.map((e) => (
                <SwitchRow key={e._id} label={h('cancel', { title: e.title })} hint={formatTime(e.startsAt)} value={off(e._id)} onValueChange={flip(e._id)} />
              ))}
              {deals.map((d) => (
                <SwitchRow key={d._id} label={h('pause', { title: d.title })} hint={h('pauseHint')} value={off(d._id)} onValueChange={flip(d._id)} />
              ))}
              {cancel.length ? <Field label={t('changes.reasonLabel')} hint={t('changes.reasonHint')} value={reason} onChangeText={setReason} placeholder={t('changes.reasonPlaceholder')} maxLength={140} /> : null}
            </Section>
          </Appear>
        ) : null}
      </Sheet>
    </RouteSheet>
  );
}
