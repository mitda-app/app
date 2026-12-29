// "Aufnehmen mit Notiz" (docs/tech/AI.md "Notes"): the sheet the note is written in, and over the Eingang's list what the
// KI made of the admin's notes, until they put them away.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { ConvexError } from 'convex/values';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { NOTE_MAX } from '@convex/lib/facts';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Block } from '@/components/card';
import { Field, ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { useNow } from '@/hooks/use-now';
import { useRowAction } from '@/hooks/use-row-action';
import { t } from '@/i18n';
import { errorText } from '@/utils/manage-error';

import { label } from '../../facts/kit';

const n = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.note.${key}`, options);
type Told = FunctionReturnType<typeof api.placeNote.list>[number];
const SHOWN = 3;
const LOST_MS = 10 * 60_000; // an action ends by then: a note still running was cut off by a restart

export function NoteSheet({ title, start = '', again, onClose, onSend }: { title: string; start?: string; /** One that did not work, sent once more: the place is in already. */ again?: { why: string; onPlace: () => void }; onClose: () => void; onSend: (note: string) => void }) {
  const [text, setText] = useState(start);
  const send = () => {
    onClose();
    onSend(text.trim());
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={again ? n('againTitle') : n('title')}
        body={again ? `${title}. ${again.why}` : title}
        actions={
          <>
            <Button icon="ai" label={n(again ? 'again' : 'send')} disabled={text.trim().length < 2} onPress={send} />
            {again ? <Button variant="plain" label={n('toPlace')} onPress={() => (onClose(), again.onPlace())} /> : null}
          </>
        }>
        <Section>
          <Field label={n('label')} hint={again ? undefined : n('hint')} placeholder={n('placeholder')} value={text} onChangeText={setText} multiline maxLength={NOTE_MAX} />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

const names = (facts: string[]) => facts.map((f) => (f === 'rule' ? n('rule') : label(f))).join(', ');
/** What became of it, in one line. */
function outcome(x: Told, lost: boolean) {
  if (x.state === 'failed' || lost) return lost || x.error === 'ai failed' ? n('failed') : errorText(new ConvexError(x.error ?? ''));
  if (x.state === 'running') return n('running');
  const said = [x.did.length > 0 && n('did', { list: names(x.did) }), x.rules.length > 0 && n('rules', { list: x.rules.join(' ') }), x.undone.length > 0 && n('undone', { list: names(x.undone) }), x.left].filter(Boolean);
  return said.join(' ') || n('nothing');
}

export function PlaceNotes() {
  const router = useRouter();
  const run = useRowAction();
  const now = useNow();
  const notes = useQuery(api.placeNote.list, {});
  const seen = useMutation(api.placeNote.seen);
  const again = useMutation(api.placeNote.again);
  const [open, setOpen] = useState<Told>();
  const over = (x: Told) => x.state !== 'running' || now - x.at > LOST_MS;
  const ended = (notes ?? []).filter(over);
  // The list below is the page's work: only a few stand over it, what still wants something first.
  const wants = (x: Told) => over(x) && (x.state !== 'done' || x.undone.length > 0 || !!x.left);
  const shown = [...(notes ?? [])].sort((a, b) => Number(wants(b)) - Number(wants(a))).slice(0, SHOWN);
  const toPlace = (x: Told) => {
    void seen({ findIds: [x._id] });
    if (x.placeId) router.push(`/manage/admin/place/${x.placeId}` as Href);
  };
  return (
    <>
      {notes && notes.length > 0 ? (
        <Appear>
          <Block title={n('list')} accessory={ended.length > 0 ? <Button variant="plain" label={n('clear')} onPress={() => void run(() => seen({ findIds: ended.map((x) => x._id) }))} /> : undefined}>
            <Section>
              {shown.map((x) => {
                const lost = x.state === 'running' && over(x);
                const failed = x.state === 'failed' || lost;
                const partly = x.state === 'done' && (x.undone.length > 0 || !!x.left);
                return (
                  <ListRow
                    key={x._id}
                    icon="ai"
                    title={x.name}
                    subtitle={outcome(x, lost)}
                    trailing={failed ? <Badge light="act" label={n('again')} /> : partly ? <Badge light="wait" label={n('partly')} /> : undefined}
                    onPress={failed || partly ? () => setOpen(x) : x.state === 'running' ? undefined : () => toPlace(x)}
                  />
                );
              })}
            </Section>
          </Block>
        </Appear>
      ) : null}
      {open ? (
        <NoteSheet
          title={open.name}
          start={open.text}
          again={{ why: outcome(open, open.state === 'running'), onPlace: () => toPlace(open) }}
          onClose={() => setOpen(undefined)}
          onSend={(text) => void run(() => again({ findId: open._id, text }))}
        />
      ) : null}
    </>
  );
}
