// What every inbox tile shares (docs/tech/ADMIN.md "The fact contract"): the keys of the open tile, its decisions in
// the tile, read-only fact cells, and the words asked for with a "no" (a sheet: a tile never grows a field).
import { useQuery } from 'convex/react';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { fill as fillReply } from '@convex/lib/reply';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Field, Section } from '@/components/form';
import { openLink } from '@/components/link-card';
import { Appear } from '@/components/motion';
import { Sheet, SheetHost } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { Actions } from '../../page';
import { Fact, Facts, type FactState } from '../../tile';
import type { Line } from '../panes';
import type { Entry, EntryOf } from './decide';

/** What a key press does on the open tile (wide web). Only the keys the tile offers. */
export type CardKeys = Partial<Record<'approve' | 'return' | 'edit' | 'seen', () => void>>;

export type Props = {
  entry: Entry;
  /** How many items of this venue wait in `review` (event, deal, series): "Alle von … freigeben" from 2. */
  bulk: number;
  /** The admin committed to a decision: the screen moves on to the next entry (before the server answers). */
  onDecided: () => void;
  onKeys: (keys: CardKeys | null) => void;
  /** Wide web: the buttons say their key. */
  wide: boolean;
};
export type KindProps<K extends Entry['kind']> = Omit<Props, 'entry'> & { entry: EntryOf<K>; locked: boolean };

/** What a live tile tells its decisions (`EventTile`, `PlaceTile`): an editor holds unsaved changes; the labels of missing facts. */
export type TileState = { dirty: boolean; missing: string[] };
/** A tile without editors: nothing unsaved, nothing to name. */
export const STILL: TileState = { dirty: false, missing: [] };

export const grow = { flexGrow: 1 } as const;
export const stack = { gap: space.md } as const;
export const category = (c: string) => t(`category.${c}`, { defaultValue: c });
export const web = (url: string) => () => openLink({ url, platform: 'web' });
export const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
export const saved = () => t('manage.admin.saved');

/** The tile's keys, current on every render; gone when the tile closes or is locked. */
export function useKeys(onKeys: Props['onKeys'], keys: CardKeys | null) {
  useEffect(() => onKeys(keys));
  useEffect(() => () => onKeys(null), [onKeys]);
}

/** The quiet line of shortcuts under a tile's buttons, wide web only. */
export function KeyLine({ wide, keys }: { wide: boolean; keys: [keyof CardKeys, string][] }) {
  if (!wide || keys.length === 0) return null;
  const list = keys.map(([k, label]) => `${t(`manage.inbox.keys.hint.${k}`)} ${label}`).join(' · ');
  return (
    <ThemedText variant="caption" tone="tertiaryLabel">
      {t('manage.inbox.keys.line', { list })}
    </ThemedText>
  );
}

export type Cell = { label: string; value: Line; state?: FactState; origin?: string; wide?: boolean; lines?: number; onPress?: () => void };

/** Facts as cells that only say what is there: an empty one stays, marked missing (a tile never leaves a fact out). */
export function Cells({ cells }: { cells: (Cell | false | null | undefined)[] }) {
  return (
    <Facts>
      {cells
        .filter((c): c is Cell => !!c)
        .map((c) => (
          <Fact key={c.label} label={c.label} value={c.value || t('manage.inbox.none')} state={c.value ? (c.state ?? 'ok') : 'missing'} origin={c.origin} wide={c.wide} lines={c.lines} onPress={c.onPress} />
        ))}
    </Facts>
  );
}

type Choice = { label: string; run: () => void };

/**
 * The decisions of a tile, inside the tile. While an editor holds unsaved changes (`state.dirty`) they wait: a decision
 * is about what you see. `gaps`: the main one asks first when facts are missing, and names them. `mainKey` 'seen': the
 * look lane's "Gesehen" (A and S). `no.key` false: only by hand.
 */
export function Decide({
  state = STILL,
  main,
  mainKey = 'approve',
  gaps,
  edit,
  no,
  locked,
  onKeys,
  wide,
  children,
}: {
  state?: TileState;
  main: Choice;
  mainKey?: 'approve' | 'seen';
  gaps?: boolean;
  edit?: Choice;
  no?: Choice & { key?: false };
  locked: boolean;
  children?: ReactNode;
} & Pick<Props, 'onKeys' | 'wide'>) {
  const go = () =>
    gaps && state.missing.length > 0
      ? confirm({ title: t('manage.program.approveGapsTitle'), body: t('manage.inbox.gapsBody', { list: state.missing.join(', ') }), action: t('manage.program.approveAnyway'), destructive: false, onConfirm: main.run })
      : main.run();
  const byKey = no && no.key !== false ? no : undefined;
  useKeys(onKeys, locked || state.dirty ? null : { approve: go, ...(mainKey === 'seen' && { seen: go }), ...(edit && { edit: edit.run }), ...(byKey && { return: byKey.run }) });
  if (locked) return null;
  return (
    <>
      <Actions>
        <Button variant="tonal" icon="check" label={main.label} style={grow} disabled={state.dirty} onPress={go} />
        {edit ? <Button variant="plain" icon="edit" label={edit.label} style={grow} onPress={edit.run} /> : null}
        {no ? <Button variant="plain" tone="destructive" label={no.label} style={grow} disabled={state.dirty} onPress={no.run} /> : null}
      </Actions>
      {state.dirty ? (
        <Appear>
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('manage.inbox.saveFirst')}
          </ThemedText>
        </Appear>
      ) : null}
      {children}
      <KeyLine wide={wide} keys={[[mainKey, main.label], ...(byKey ? [['return', byKey.label] as [keyof CardKeys, string]] : []), ...(edit ? [['edit', edit.label] as [keyof CardKeys, string]] : [])]} />
    </>
  );
}

/**
 * Asks for the words of a decision (return, take down, decline) in a sheet: saved replies above a text field.
 * `required`: the button waits for text. Mount it while it is open, so every use starts empty.
 */
export function WordsSheet({
  title,
  hint,
  action,
  fill,
  required,
  onSubmit,
  onClose,
}: {
  title: string;
  hint: string;
  action: string;
  fill?: { venue?: string; title?: string };
  required?: boolean;
  onSubmit: (reason: string | undefined) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  // The chips only (not `SavedReplies`): its link to the replies page would leave with the sheet still open.
  const replies = useQuery(api.replies.list, { kind: 'return' });
  const reason = text.trim();
  const submit = () => {
    onClose();
    onSubmit(reason || undefined);
  };
  return (
    <SheetHost onClose={onClose}>
      <Sheet title={title} onClose={onClose} actions={<Button variant="plain" tone="destructive" label={action} disabled={required && !reason} onPress={submit} />}>
        {replies && replies.length > 0 ? (
          <Appear>
            <View accessibilityLabel={t('manage.threads.replies.pick')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {replies.map((r) => (
                <Chip key={r._id} label={r.title} selected={false} onPress={() => setText(fillReply(r.body, fill ?? {}))} />
              ))}
            </View>
          </Appear>
        ) : null}
        <Section>
          <Field label={t('manage.inbox.message')} hint={hint} value={text} onChangeText={setText} multiline maxLength={300} />
        </Section>
      </Sheet>
    </SheetHost>
  );
}
