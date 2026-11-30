// The cells of a thing and the one editor under them (docs/tech/ADMIN.md "The fact contract"). A place and an event
// differ only in their list of facts (`Spec`): what a cell says, and the control its editor shows. The frame, the
// draft, the save with `expect`, the undo and "inzwischen geändert" are here, once.
import { useEffect, useEffectEvent, useState, type ComponentType } from 'react';
import { View } from 'react-native';

import { expectOf, type FactInfo, type Side } from '@convex/lib/facts';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { Skeleton } from '@/components/skeleton';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { colors, control, manageLayout, radius, space, touchTarget } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { errorCode, errorText } from '@/utils/manage-error';

import { Actions } from '../page';
import { Fact, Facts } from '../tile';
import { isWide, missingFacts, same } from './model';

type CardBase = { side: Side; facts: Record<string, FactInfo> };
type PatchBase = { expect?: string; confirm?: string[] };
/** `waiting` (a place) / `review` (an event): the patch waits for our review. */
export type Patch<A> = (args: A) => Promise<{ waiting?: boolean; review?: boolean }>;

/** What a fact's control gets. `set`: the draft changed. `save`: a single choice, sent on the tap. */
export type ControlProps<C, D> = { card: C; draft: D; set: (next: D | ((prev: D) => D)) => void; save: (draft: D) => void };

/** How one fact is edited. `D` is its draft: plain data, compared as JSON. */
export type Edit<C, A, D> = {
  /** The card keys the editor shows, for `expectOf`. None: not compared (a picture). */
  keys: readonly string[];
  /** The stored value as a draft: what the editor opens with, and what undo patches back. */
  initial: (card: C) => D;
  /** A change that waits for review: the editor opens with it instead. */
  proposed?: (card: C) => D | undefined;
  Control: ComponentType<ControlProps<C, D>>;
  /** The patch of this fact, and of nothing else. */
  args: (draft: D, card: C) => A;
  /** Not ready to send (an upload still runs, an age range upside down). */
  bad?: (draft: D) => boolean;
  /** A single choice: the control saves on the tap, there is no "Speichern". */
  instant?: boolean;
  /** The control carries the fact's label itself (a labelled field, a titled section). */
  ownTitle?: boolean;
  /** `false`: the old value cannot be patched back (a replaced upload is deleted). */
  undo?: false;
};

/** One fact of a tile. `value`: the cell's text, undefined when there is none. Without `edit` the cell only tells. */
export type Spec<C, A> = {
  fact: string;
  value: (card: C) => string | undefined;
  /** What a tap on the missing cell does: its value. */
  verb: 'fillIn' | 'add' | 'pick' | 'write';
  /** A row of its own; by default a long value takes one. */
  wide?: boolean;
  /** This side may not edit it: the cell stays, read-only. */
  locked?: (card: C) => boolean;
  // `any`: each fact has its own draft type, and the list holds them all.
  edit?: Edit<C, A, any>;
};

/** Types one entry of a fact list, so `initial`, `Control` and `args` agree on the draft. */
export const fact = <C, A, D>(spec: Omit<Spec<C, A>, 'edit'> & { edit?: Edit<C, A, D> }): Spec<C, A> => spec;

const f = (key: string) => t(`manage.facts.${key}`);
const label = (name: string) => f(`label.${name}`);
const e = (key: string, options?: Record<string, unknown>) => t(`manage.facts.edit.${key}`, options);
const OK: FactInfo = { state: 'ok' };

/**
 * The state of one open editor. The draft starts from the card it opened with (`opened`); a save sends `expect` built
 * from that card. The card is live: while the draft is untouched the editor follows it, once touched a change
 * underneath makes it `stale` ("inzwischen geändert": save anyway, without `expect`, or discard).
 */
function useFactEdit<C extends CardBase, A extends PatchBase, D>(card: C, name: string, edit: Edit<C, A, D>, patch: Patch<A>, onClose: () => void) {
  const toast = useToast();
  const start = (c: C) => edit.proposed?.(c) ?? edit.initial(c);
  const sig = (c: C) => (edit.keys.length ? JSON.stringify(start(c)) : '');
  const [st, setSt] = useState(() => ({ opened: card, draft: start(card), rev: 0 }));
  const [refused, setRefused] = useState(false);
  // 'changed' is not an error line: the note says what it is now.
  const { busy, error, setError, run } = useRun((err) => (errorCode(err) === 'changed' ? (setRefused(true), '') : errorText(err)));

  const touched = !same(st.draft, start(st.opened));
  const moved = sig(card) !== sig(st.opened);
  if (moved && !touched && !refused) setSt({ opened: card, draft: start(card), rev: st.rev + 1 });

  const send = (draft: D, force = false) =>
    run(
      () => patch({ ...edit.args(draft, st.opened), ...(!force && edit.keys.length > 0 && { expect: expectOf(st.opened, edit.keys) }) }),
      (saved) => {
        const back = edit.args(edit.initial(st.opened), st.opened);
        const undo = () => void patch(back).catch((err) => toast.show(errorText(err)));
        toast.show(e(saved.waiting || saved.review ? 'savedWaiting' : 'saved'), edit.undo === false ? undefined : { undo });
        onClose();
      },
    );

  return {
    draft: st.draft,
    /** New on every follow and discard, so a control with state of its own starts over. */
    rev: st.rev,
    touched,
    // Our own save arrives in the card before its answer does: that is not somebody else's change.
    stale: !busy && (refused || (touched && moved)),
    /** An admin may take a venue's waiting change as it is. */
    accepts: card.side === 'admin' && !same(start(st.opened), edit.initial(st.opened)),
    busy,
    error,
    set: (next: D | ((prev: D) => D)) => setSt((s) => ({ ...s, draft: typeof next === 'function' ? (next as (prev: D) => D)(s.draft) : next })),
    save: (draft: D) => {
      setSt((s) => ({ ...s, draft }));
      void send(draft);
    },
    send,
    /** "Stimmt so": a person looked at the guess. Nothing changes, so nothing is compared. */
    agree: () =>
      run(
        () => patch({ confirm: [name] } as A),
        () => {
          toast.show(e('confirmed'));
          onClose();
        },
      ),
    discard: () => {
      setSt({ opened: card, draft: start(card), rev: st.rev + 1 });
      setRefused(false);
      setError(undefined);
    },
  };
}

/** The one editor frame: the fact's label, its control, what to know, the buttons. Outlined like its open cell. */
function Editor<C extends CardBase, A extends PatchBase, D>({ card, spec, edit, patch, onClose, onTouched }: { card: C; spec: Spec<C, A>; edit: Edit<C, A, D>; patch: Patch<A>; onClose: () => void; onTouched: (touched: boolean) => void }) {
  const state = useFactEdit(card, spec.fact, edit, patch, onClose);
  const { touched, draft } = state;
  useEffect(() => onTouched(touched), [onTouched, touched]);
  const info = card.facts[spec.fact] ?? OK;
  const live = spec.value(card);
  const note = state.stale ? (live ? e('changed', { value: live }) : e('changedEmpty')) : info.state === 'waiting' && live ? e('waiting', { value: live }) : undefined;
  return (
    <View style={{ gap: space.md, padding: space.md, borderRadius: radius.md, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.label, backgroundColor: colors.fill }}>
      {edit.ownTitle ? null : (
        <ThemedText variant="headline" accessibilityRole="header" aria-level={4}>
          {label(spec.fact)}
        </ThemedText>
      )}
      <edit.Control key={state.rev} card={card} draft={draft} set={state.set} save={state.save} />
      <StatusLine text={note} />
      <StatusLine text={state.error} error />
      {state.stale ? (
        <Actions>
          <Button variant="tonal" label={e('anyway')} busy={state.busy} disabled={edit.bad?.(draft)} onPress={() => state.send(draft, true)} />
          <Button variant="plain" label={e('discard')} onPress={state.discard} />
        </Actions>
      ) : (
        <Actions>
          {edit.instant ? null : (
            <Button variant="tonal" label={t('manage.shell.save')} busy={state.busy} disabled={!(touched || state.accepts) || edit.bad?.(draft)} onPress={() => state.send(draft)} />
          )}
          {info.state === 'guess' && !touched ? <Button variant="plain" icon="check" label={e('confirm')} onPress={state.agree} /> : null}
          <Button variant="plain" tone="secondaryLabel" label={e(touched ? 'discard' : 'close')} onPress={onClose} />
        </Actions>
      )}
    </View>
  );
}

/** The cells of a tile while its card loads. */
function CellsSkeleton() {
  return (
    <View accessible accessibilityLabel={t('manage.facts.loading')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
      {Array.from({ length: 12 }, (_, i) => (
        <View key={i} style={{ flexGrow: 1, flexBasis: '45%' }}>
          <Skeleton height={touchTarget} />
        </View>
      ))}
    </View>
  );
}

/** The head of a tile while its card loads: the picture, two lines. */
export function HeadSkeleton() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Skeleton width={control.lg} height={control.lg} />
      <View style={{ flex: 1, gap: space.sm }}>
        <Skeleton width="60%" height={manageLayout.skeleton.title} />
        <Skeleton width="40%" height={manageLayout.skeleton.line} />
      </View>
    </View>
  );
}

/**
 * Every fact of `specs` as a cell, in that order, never one left out, and the editor of the tapped one directly under
 * them (one at a time). `card`: the live card; undefined shows the skeleton, null a quiet "gone". `press`: a cell
 * whose tap goes somewhere else (the programme). `onState`: the card, whether an editor holds an unsaved draft, and
 * the labels of the missing facts, for the caller's decision buttons.
 */
export function FactCells<C extends CardBase, A extends PatchBase>({
  card,
  specs,
  patch,
  press,
  onState,
}: {
  card: C | null | undefined;
  specs: readonly Spec<C, A>[];
  patch: Patch<A>;
  press?: (fact: string, card: C) => (() => void) | undefined;
  onState?: (state: { card: C | null | undefined; dirty: boolean; missing: string[] }) => void;
}) {
  const [open, setOpen] = useState<string>();
  const [touched, setTouched] = useState(false);
  const dirty = open !== undefined && touched;
  const missing = card ? missingFacts(specs.map((s) => s.fact), card.facts).map(label) : [];
  const report = useEffectEvent(() => onState?.({ card, dirty, missing }));
  const missingKey = missing.join('|');
  useEffect(() => report(), [card, dirty, missingKey]);

  if (card === undefined) return <CellsSkeleton />;
  if (card === null) return <Message icon="eyeOff" title={t('manage.facts.gone')} />;

  const go = (next: string | undefined) => {
    setTouched(false);
    setOpen(next);
  };
  // Another cell, or the same one again: an unsaved draft is asked about first.
  const tap = (name: string) => {
    const next = open === name ? undefined : name;
    if (dirty && open) confirm({ title: e('leaveTitle'), body: e('leaveBody', { fact: label(open) }), action: e('discard'), onConfirm: () => go(next) });
    else go(next);
  };
  const editing = specs.find((s) => s.fact === open);
  return (
    <>
      <Facts>
        {specs.map((s) => {
          const info = card.facts[s.fact] ?? OK;
          const text = info.state === 'missing' ? undefined : s.value(card);
          const value = text || f(`verb.${s.verb}`);
          // Whose value it is when not this side's own; for a missing one, why.
          const origin = info.state === 'missing' ? info.why && t(`manage.facts.why.${info.why}`) : info.origin && info.origin !== card.side ? t(`manage.facts.origin.${info.origin}`) : undefined;
          const editable = !!s.edit && !s.locked?.(card);
          return (
            <Fact
              key={s.fact}
              label={label(s.fact)}
              value={value}
              state={info.state}
              origin={origin}
              wide={s.wide ?? isWide(value)}
              open={editable ? open === s.fact : undefined}
              onPress={press?.(s.fact, card) ?? (editable ? () => tap(s.fact) : undefined)}
            />
          );
        })}
      </Facts>
      {editing?.edit ? (
        <Appear key={editing.fact}>
          <Editor card={card} spec={editing} edit={editing.edit} patch={patch} onClose={() => go(undefined)} onTouched={setTouched} />
        </Appear>
      ) : null}
    </>
  );
}
