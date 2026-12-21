// The cells of a thing and the state of one fact's editor (docs/tech/ADMIN.md "The fact contract"). A place and an
// event differ only in their list of facts (`Spec`): what a cell says, and the control its editor shows. The cells only
// show; a tap opens the fact's editor on its own surface (./editor, the route /fact). The draft, the save with
// `expect`, the undo and "inzwischen geändert" are here, once.
import { router, type Href } from 'expo-router';
import { memo, useEffect, useEffectEvent, useState, type ComponentType } from 'react';
import { View } from 'react-native';

import { expectOf, type FactInfo, type Side } from '@convex/lib/facts';
import { useLeaveGuard } from '@/components/form';
import { Message } from '@/components/screen-state';
import { useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { useToast } from '@/components/toast';
import { control, manageLayout, space, touchTarget } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { errorCode, errorText } from '@/utils/manage-error';

import { Fact, Facts, type FactState } from '../tile';
import { factHref, isWide, missingFacts, same } from './model';

export type CardBase = { side: Side; facts: Record<string, FactInfo> };
export type PatchBase = { expect?: string; confirm?: string[] };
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
  /** A line under the cell's value: what it still waits for. */
  foot?: (card: C) => string | undefined;
  /** The line above its editor, when "Jetzt: …" would be wrong: the value shown is not the live one. */
  line?: (card: C) => string | undefined;
  /** This side may not edit it: the cell stays, read-only. */
  locked?: (card: C) => boolean;
  // `any`: each fact has its own draft type, and the list holds them all.
  edit?: Edit<C, A, any>;
};

/** Types one entry of a fact list, so `initial`, `Control` and `args` agree on the draft. */
export const fact = <C, A, D>(spec: Omit<Spec<C, A>, 'edit'> & { edit?: Edit<C, A, D> }): Spec<C, A> => spec;

const f = (key: string) => t(`manage.facts.${key}`);
export const label = (name: string) => f(`label.${name}`);
const e = (key: string, options?: Record<string, unknown>) => t(`manage.facts.edit.${key}`, options);
export const OK: FactInfo = { state: 'ok' };
/** Whose value it is when not this side's own; for a missing one, why. A venue reads "Vorschlag" where we say which machine it was. */
export const originOf = (card: CardBase, info: FactInfo) =>
  card.side === 'venue' && (info.origin === 'ai' || info.why === 'aiNone')
    ? info.origin && t('manage.suggest.mark')
    : (info.state === 'missing' ? info.why && f(`why.${info.why}`) : info.origin && info.origin !== card.side ? f(`origin.${info.origin}`) : undefined) || undefined;

/**
 * The state of one open editor. The draft starts from the card it opened with (`opened`); a save sends `expect` built
 * from that card. The card is live: while the draft is untouched the editor follows it, once touched a change
 * underneath makes it `stale` ("inzwischen geändert": save anyway, without `expect`, or discard). A save or "Stimmt
 * so" closes the surface, and the toast (with undo) shows on the screen underneath; leaving a touched draft asks first.
 */
export function useFactEdit<C extends CardBase, A extends PatchBase, D>(card: C, name: string, edit: Edit<C, A, D>, patch: Patch<A>) {
  const toast = useToast();
  const back = useGoBack();
  const start = (c: C) => edit.proposed?.(c) ?? edit.initial(c);
  const sig = (c: C) => (edit.keys.length ? JSON.stringify(start(c)) : '');
  const [st, setSt] = useState(() => ({ opened: card, draft: start(card), rev: 0 }));
  const [refused, setRefused] = useState(false);
  // 'changed' is not an error line: the note says what it is now.
  const { busy, error, setError, run } = useRun((err) => (errorCode(err) === 'changed' ? (setRefused(true), '') : errorText(err)));

  const touched = !same(st.draft, start(st.opened));
  const moved = sig(card) !== sig(st.opened);
  if (moved && !touched && !refused) setSt({ opened: card, draft: start(card), rev: st.rev + 1 });
  const allow = useLeaveGuard(touched);
  const onClose = () => {
    allow();
    back();
  };

  const send = (draft: D, force = false) =>
    run(
      () => patch({ ...edit.args(draft, st.opened), ...(!force && edit.keys.length > 0 && { expect: expectOf(st.opened, edit.keys) }) }),
      (saved) => {
        const before = edit.args(edit.initial(st.opened), st.opened);
        const undo = () => void patch(before).catch((err) => toast.show(errorText(err)));
        toast.show(e(saved.waiting || saved.review ? 'savedWaiting' : 'saved'), edit.undo === false ? { hand: true } : { undo, hand: true });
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

type CellProps = { label: string; value: string; state: FactState; origin?: string; foot?: string; wide: boolean; href?: Href };
// Told in plain values, so a tile that renders again (its card, its parent) leaves the cells that say the same alone.
const Cell = memo(function Cell({ href, ...cell }: CellProps) {
  return <Fact {...cell} onPress={href ? () => router.push(href) : undefined} />;
});

/**
 * Every fact of `specs` as a cell, in that order, never one left out. The cells only show: a tap on one this side may
 * edit opens its editor on its own surface (`factHref`), nothing is ever appended here. `card`: the live card;
 * undefined shows the skeleton, null a quiet "gone". `link`: a cell whose tap goes somewhere else (the programme).
 * `onState`: the card and the labels of the missing facts, for the caller's decision buttons (`dirty` is always false).
 */
export function FactCells<C extends CardBase>({
  kind,
  id,
  card,
  specs,
  link,
  onState,
}: {
  kind: 'place' | 'event' | 'spot' | 'draft';
  id: string;
  card: C | null | undefined;
  // `any`: the cells never patch.
  specs: readonly Spec<C, any>[];
  link?: (fact: string, card: C) => Href | undefined;
  onState?: (state: { card: C | null | undefined; dirty: boolean; missing: string[] }) => void;
}) {
  const missing = card ? missingFacts(specs.map((s) => s.fact), card.facts).map(label) : [];
  const report = useEffectEvent(() => onState?.({ card, dirty: false, missing }));
  const missingKey = missing.join('|');
  useEffect(() => report(), [card, missingKey]);

  if (card === undefined) return <CellsSkeleton />;
  if (card === null) return <Message icon="eyeOff" title={t('manage.facts.gone')} />;

  return (
    <Facts>
      {specs.map((s) => {
        const info = card.facts[s.fact] ?? OK;
        const text = info.state === 'missing' ? undefined : s.value(card);
        const value = text || f(`verb.${s.verb}`);
        const editable = !!s.edit && !s.locked?.(card);
        const href = link?.(s.fact, card) ?? (editable ? factHref(kind, id, s.fact as Parameters<typeof factHref>[2]) : undefined);
        return <Cell key={s.fact} label={label(s.fact)} value={value} state={info.state} origin={originOf(card, info)} foot={s.foot?.(card)} wide={s.wide ?? isWide(value)} href={href} />;
      })}
    </Facts>
  );
}
