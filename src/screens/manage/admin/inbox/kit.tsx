// What every inbox tile shares (docs/tech/ADMIN.md "The fact contract"): the keys of the open tile, its decisions in
// the tile, read-only fact cells, and the words asked for with a "no".
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { Field, Section } from '@/components/form';
import { openLink } from '@/components/link-card';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { Actions } from '../../page';
import { Fact, Facts, type FactState } from '../../tile';
import type { Line } from '../panes';
import { SavedReplies } from '../replies';
import type { Entry, EntryOf } from './decide';

/** What a key press does on the open tile (wide web). Only the keys the tile offers. */
export type CardKeys = Partial<Record<'approve' | 'return' | 'edit' | 'seen', () => void>>;

export type Props = {
  entry: Entry;
  /** How many items of this venue wait in `review` (event, deal, series): "Alle von … freigeben" from 2. */
  bulk: number;
  /** The admin committed to a decision: the screen moves on to the next entry (before the server answers). */
  onDecided: () => void;
  /** A join became a venue: the screen offers the way to its page. */
  onJoined: (venue: { organizerId: string; name: string }) => void;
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

/** A form piece pads itself for a `Section`; inside a tile it gives the tile's own padding back. */
export function Inset({ children }: { children: ReactNode }) {
  return <View style={{ marginHorizontal: -space.lg }}>{children}</View>;
}

export type Cell = { label: string; value: Line; state?: FactState; origin?: string; wide?: boolean; lines?: number; open?: boolean; onPress?: () => void };

/** Facts as cells that only say what is there: an empty one stays, marked missing (a tile never leaves a fact out). */
export function Cells({ cells }: { cells: (Cell | false | null | undefined)[] }) {
  return (
    <Facts>
      {cells
        .filter((c): c is Cell => !!c)
        .map((c) => (
          <Fact key={c.label} label={c.label} value={c.value || t('manage.inbox.none')} state={c.value ? (c.state ?? 'ok') : 'missing'} origin={c.origin} wide={c.wide} lines={c.lines} open={c.open} onPress={c.onPress} />
        ))}
    </Facts>
  );
}

type Choice = { label: string; run: () => void };

/**
 * The decisions of a tile, inside the tile. While an editor holds unsaved changes (`state.dirty`) they wait: a decision
 * is about what you see. `gaps`: the main one asks first when facts are missing, and names them. `mainKey` 'seen': the
 * look lane's "Gesehen" (A and S). `no.key` false: only by hand. `hidden`: its words are being asked for below the tile.
 */
export function Decide({
  state = STILL,
  main,
  mainKey = 'approve',
  gaps,
  edit,
  no,
  hidden,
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
  hidden?: boolean;
  locked: boolean;
  children?: ReactNode;
} & Pick<Props, 'onKeys' | 'wide'>) {
  const go = () =>
    gaps && state.missing.length > 0
      ? confirm({ title: t('manage.admin.finds.approveGaps'), body: t('manage.inbox.gapsBody', { list: state.missing.join(', ') }), action: main.label, destructive: false, onConfirm: main.run })
      : main.run();
  const byKey = no && no.key !== false ? no : undefined;
  useKeys(onKeys, locked || state.dirty ? null : { approve: go, ...(mainKey === 'seen' && { seen: go }), ...(edit && { edit: edit.run }), ...(byKey && { return: byKey.run }) });
  if (locked || hidden) return null;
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
 * Asks for the words of a decision (return, take down, decline): saved replies above a text field. `required`: the
 * button waits for text. Mounted while open, so every use starts empty. Sits under its tile.
 */
export function ReasonBox({
  title,
  hint,
  action,
  fill,
  required,
  onSubmit,
  onCancel,
}: {
  title: string;
  hint: string;
  action: string;
  fill?: { venue?: string; title?: string };
  required?: boolean;
  onSubmit: (reason: string | undefined) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState('');
  const reason = text.trim();
  return (
    <Appear style={stack}>
      <Section title={title}>
        <View style={{ paddingHorizontal: space.lg, paddingTop: space.lg }}>
          <SavedReplies kind="return" fill={fill} onPick={setText} />
        </View>
        <Field label={t('manage.inbox.message')} hint={hint} value={text} onChangeText={setText} multiline maxLength={300} />
      </Section>
      <Actions>
        <Button variant="tonal" tone="destructive" label={action} style={grow} disabled={required && !reason} onPress={() => onSubmit(reason || undefined)} />
        <Button variant="plain" label={t('manage.inbox.cancel')} style={grow} onPress={onCancel} />
      </Actions>
    </Appear>
  );
}
