// What every inbox tile shares (docs/tech/ADMIN.md "The fact contract"): the keys of the open tile, its decisions in
// the tile, read-only fact cells, and the words asked for with a "no" (a sheet: a tile never grows a field).
import { useQuery } from 'convex/react';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { api } from '@convex/_generated/api';
import { fill as fillReply } from '@convex/lib/reply';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Field, Section } from '@/components/form';
import { openLink } from '@/components/link-card';
import { Appear } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { colors, lightColors, onSoft, radius, space } from '@/constants/theme';
import { t } from '@/i18n';

import { InPane } from '../../page';
import { Fact, Facts, type FactState } from '../../tile';
import { Icon } from '@/components/icon';
import { Block } from '@/components/card';

import { Dock, type Line } from '../panes';
import type { Entry, EntryOf } from './decide';

/** What a key press does on the open tile (wide web). Only the keys the tile offers. */
export type CardKeys = Partial<Record<'approve' | 'return' | 'edit' | 'seen' | 'first' | 'second', () => void>>;

export type Props = {
  entry: Entry;
  /** How many items of this venue wait in `review` (event, deal, series): "Alle von … freigeben" from 2. */
  bulk: number;
  /** The admin committed to a decision: the screen moves on to the next entry (before the server answers). */
  onDecided: () => void;
  /** "Zurück" in the toast of a decision: this entry opens again. */
  onBack: (key: string) => void;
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

/**
 * Facts that only say what is there. An empty one is never left out: a cell marked missing, in the admin's panel all of
 * them in one quiet line under the rows, so what is there can be read.
 */
export function Cells({ cells }: { cells: (Cell | false | null | undefined)[] }) {
  const inPane = !!useContext(InPane);
  const all = cells.filter((c): c is Cell => !!c);
  if (inPane) {
    const there = all.filter((c) => c.value || c.onPress);
    const none = all.filter((c) => !there.includes(c));
    return (
      <View style={{ gap: space.sm }}>
        {there.length > 0 ? (
          <Facts>
            {there.map((c) => (
              <Fact key={c.label} {...c} value={c.value || t('manage.inbox.none')} state={c.value ? (c.state ?? 'ok') : 'missing'} />
            ))}
          </Facts>
        ) : null}
        {none.length > 0 ? (
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('manage.inbox.without', { list: none.map((c) => c.label).join(', ') })}
          </ThemedText>
        ) : null}
      </View>
    );
  }
  return (
    <Facts>
      {all
        .map((c) => (
          <Fact key={c.label} label={c.label} value={c.value || t('manage.inbox.none')} state={c.value ? (c.state ?? 'ok') : 'missing'} origin={c.origin} wide={c.wide} lines={c.lines} onPress={c.onPress} />
        ))}
    </Facts>
  );
}

const box: ViewStyle = { flex: 1, gap: space.xxs, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous' };
/** A value on its own quiet or, where it differs, yellow ground. `was`: struck through, it goes. */
export function Value({ label, value, differs, was }: { label: string; value: string; differs?: boolean; was?: boolean }) {
  return (
    <View style={[box, { backgroundColor: differs ? lightColors.wait : colors.surface }]}>
      <ThemedText variant="caption" style={{ color: differs ? onSoft.secondaryLabel : colors.secondaryLabel }}>
        {label}
      </ThemedText>
      <ThemedText variant={was ? 'body' : 'headline'} style={differs ? { color: onSoft.label } : was ? { color: colors.secondaryLabel, textDecorationLine: 'line-through' } : undefined}>
        {value}
      </ThemedText>
    </View>
  );
}

const SIDE = 60; // a longer value gets the panel's width
/** What a yes changes, one block per fact: how it is, and how it will be. */
export function BeforeAfter({ rows, from, to }: { rows: { label: string; from: string; to: string }[]; from: string; to: string }) {
  return rows.map((r) => {
    const beside = r.from.length <= SIDE && r.to.length <= SIDE;
    return (
      <Block key={r.label} title={r.label}>
        <View accessible accessibilityLabel={`${r.label}: ${r.from} → ${r.to}`} style={{ flexDirection: beside ? 'row' : 'column', alignItems: beside ? 'center' : 'stretch', gap: space.sm }}>
          <Value label={from} value={r.from} was />
          {beside ? <Icon name="chevron" size="inline" color={colors.secondaryLabel} /> : null}
          <Value label={to} value={r.to} differs />
        </View>
      </Block>
    );
  });
}

/** Somebody's own words, in full and selectable, and whose they are. */
export function Quote({ text, by }: { text: string; by?: string }) {
  return (
    <View style={{ gap: space.sm, padding: space.lg, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: colors.surface }}>
      <ThemedText selectable>{text}</ThemedText>
      {by ? (
        <ThemedText variant="subhead" tone="secondaryLabel">
          {by}
        </ThemedText>
      ) : null}
    </View>
  );
}

type Choice = { label: string; run: () => void };

/**
 * The decisions of a tile, in the pinned bar of its page or pane (`Dock`). While an editor holds unsaved changes (`state.dirty`) they wait: a decision
 * is about what you see. `gaps`: while facts are missing the main one is no blue button but "Trotzdem …" (owner,
 * 2026-12-25); what is missing stands over it, and it can be taken back, so nothing asks again. `mainKey` 'seen': the
 * look lane's "Gesehen" (A and S). `no.key` false: only by hand. `lead`: what the KI advises instead of `main` is the
 * filled button, so nobody releases a flagged thing on autopilot (docs/design/mockups/ai-admin.html §2); keys stay.
 */
export function Decide({
  state = STILL,
  main,
  mainKey = 'approve',
  gaps,
  edit,
  no,
  lead,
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
  lead?: 'edit' | 'no';
  locked: boolean;
  children?: ReactNode;
} & Pick<Props, 'onKeys' | 'wide'>) {
  const go = main.run;
  const lacks = !!gaps && state.missing.length > 0;
  const byKey = no && no.key !== false ? no : undefined;
  useKeys(onKeys, locked || state.dirty ? null : { approve: go, ...(mainKey === 'seen' && { seen: go }), ...(edit && { edit: edit.run }), ...(byKey && { return: byKey.run }) });
  if (locked) return null;
  const first =
    lead === 'edit' && edit ? <Button icon="edit" label={edit.label} onPress={edit.run} /> : lead === 'no' && no ? <Button label={no.label} disabled={state.dirty} onPress={no.run} /> : undefined;
  return (
    <>
      {/* Pinned under the tile's column: the decision never scrolls away (owner, 2026-12-15). */}
      <Dock state={state.dirty ? t('manage.inbox.saveFirst') : undefined} main={first ?? <Button variant={lacks ? 'tonal' : 'filled'} icon={lacks ? undefined : 'check'} label={lacks ? t('manage.program.approveAnyway') : main.label} disabled={state.dirty} onPress={go} />}>
        {edit && lead !== 'edit' ? <Button variant="plain" icon="edit" label={edit.label} onPress={edit.run} /> : null}
        {no && lead !== 'no' ? <Button variant="tonal" label={no.label} disabled={state.dirty} onPress={no.run} /> : null}
        {first ? <Button variant="tonal" label={lead === 'no' ? t('manage.program.approveAnyway') : main.label} disabled={state.dirty} onPress={go} /> : null}
      </Dock>
      {children}
      <KeyLine wide={wide} keys={[[mainKey, main.label], ...(byKey ? [['return', byKey.label] as [keyof CardKeys, string]] : []), ...(edit ? [['edit', edit.label] as [keyof CardKeys, string]] : [])]} />
    </>
  );
}

/**
 * Asks for the words of a decision (return, take down, decline) in a sheet: saved replies above a text field.
 * `required`: the button waits for text. `start`: words to begin with. Mount it while it is open, so every use starts empty.
 */
export function WordsSheet({
  title,
  hint,
  action,
  fill,
  required,
  start = '',
  onSubmit,
  onClose,
}: {
  title: string;
  hint: string;
  action: string;
  fill?: { venue?: string; title?: string };
  required?: boolean;
  start?: string;
  onSubmit: (reason: string | undefined) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(start);
  // The chips only (not `SavedReplies`): its link to the replies page would leave with the sheet still open.
  const replies = useQuery(api.replies.list, { kind: 'return' });
  const reason = text.trim();
  const submit = () => {
    onClose();
    onSubmit(reason || undefined);
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet title={title} actions={<Button label={action} disabled={required && !reason} onPress={submit} />}>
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
    </RouteSheet>
  );
}
