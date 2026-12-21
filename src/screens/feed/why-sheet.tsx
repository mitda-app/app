import { useMutation, useQuery } from 'convex/react';
import { router, type Href } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { LESS_KINDS, whyOf, type Factor, type Reason } from '@convex/lib/rank';
import { ChoiceChips, ListRow, Section } from '@/components/form';
import { Appear } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { useToast } from '@/components/toast';
import { useMe } from '@/hooks/use-me';
import { useGate } from '@/hooks/use-nudge';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import type { Category } from '@/utils/categories';

import type { FeedItem } from './event-card';

// "Weniger davon" (docs/tech/RANKING.md): the person tells the ranking what they want less of. From a pick's long-press
// menu and from the menu of event and place pages; it changes what gets a poster, never what is in the timeline, on the
// map or in search.

const categoryName = (c: string) => t(`category.${c as Category}`, { defaultValue: c });

/** What "Weniger davon" can turn down: its main categories, its place, its series. A feed item, an event or a place page. */
type Target = Pick<FeedItem, 'categories'> & { place?: { _id: Id<'places'>; name: string } | null; series?: Id<'eventSeries'> | null };
type Ask = {
  item: Target;
  /** A pick in the feed: the sheet says why it is there ("Warum sehe ich das?"). Left out on event and place pages. */
  why?: { reason: Reason | undefined; /** Someone from the crew has it on their radar. */ crew: boolean; /** Everything that counted (`Ranked.factors`). */ factors?: Record<Factor, number>; /** A Place in a list, not a pick. */ listed?: boolean };
};
/** The pick the /why sheet is about. One at a time, like `confirm()`. */
let pending: Ask | undefined;

/** Opens the /why sheet: "Warum sehe ich das?" from a pick's long-press menu, "Weniger davon" from an event or place page's menu. */
export function openWhy(ask: Ask) {
  pending = ask;
  router.push('/why' as Href);
}

/**
 * "Warum sehe ich das?" (/why): one sentence on why the pick is there (from the feed only), then what to show less of. A choice is saved
 * on the account (`less.add`), the sheet closes and the toast offers the undo; the feed re-ranks by itself.
 */
export function WhySheet() {
  const close = useGoBack();
  const [ask] = useState(pending);
  const me = useMe();
  const gate = useGate();
  const toast = useToast();
  const add = useMutation(api.less.add);
  const remove = useMutation(api.less.remove);
  const { run, error } = useRun();
  const leave = useEffectEvent(close);
  useEffect(() => {
    // Opened by a link, or after a reload: nothing to explain.
    if (!ask) leave();
    return () => {
      if (pending === ask) pending = undefined;
    };
  }, [ask]);
  if (!ask) return null;
  const { item, why } = ask;

  type Choice = { title: string; args: Parameters<typeof add>[0] };
  const down = me?.less?.categories ?? [];
  const choices: Choice[] = [
    // The two main categories, unless already turned down (a followed place can keep such a pick up).
    ...item.categories
      .slice(0, 2)
      .filter((c) => !down.includes(c))
      .map((c) => ({ title: t('less.category', { category: categoryName(c) }), args: { category: c } })),
    ...(item.place ? [{ title: t('less.place', { place: item.place.name }), args: { placeId: item.place._id } }] : []),
    ...(item.series ? [{ title: t('less.series'), args: { seriesId: item.series } }] : []),
    // The kind of suggestion itself ("others also liked", "similar to", …): the reason's, and any other that counted.
    ...LESS_KINDS.filter((kind) => why?.reason?.kind === kind || (why?.factors?.[kind] ?? 1) > 1).map((kind) => ({ title: t(`less.kind.${kind}`), args: { kind } })),
  ];
  // The sentence, then what else spoke for it and against it.
  const also = why?.factors ? whyOf(why.factors, why.reason) : undefined;
  const list = (keys: Factor[], side: 'for' | 'against') => keys.map((key) => t(`less.${side}.${key}`, { defaultValue: '' })).filter(Boolean).join(', ');
  const body = why && [
    t(`less.why.${why.reason?.kind ?? (why.crew ? 'crew' : why.listed ? 'places' : 'none')}`, {
      category: why.reason?.kind === 'interest' ? categoryName(why.reason.category) : undefined,
      name: why.reason?.kind === 'like' ? why.reason.name : undefined,
    }),
    also && list(also.plus, 'for') && t('less.plus', { list: list(also.plus, 'for') }),
    also && list(also.minus, 'against') && t('less.minus', { list: list(also.minus, 'against') }),
  ]
    .filter(Boolean)
    .join('\n\n');
  const choose = async ({ title, args }: Choice) => {
    // Account only. A guest gets the sign-up sheet on top and can choose again after it.
    if (!gate('less')) return;
    let interest = false;
    const saved = await run(async () => {
      interest = (await add(args)).interest;
    });
    if (!saved) return;
    close();
    // The undo also puts a chosen interest back that "Weniger" took out.
    toast.show(t('less.done', { what: title }), { undo: () => void remove({ ...args, interest }) });
  };

  return (
    <Sheet
      title={t(why ? 'less.title' : 'less.mine')}
      body={body || undefined}
      status={{ text: error, error: true }}
      footnote={t('less.note')}>
      {choices.length > 0 ? (
        <Section>
          {choices.map((c) => (
            <ListRow key={c.title} title={c.title} accessory="minus" onPress={() => choose(c)} />
          ))}
        </Section>
      ) : null}
    </Sheet>
  );
}

// shortcut: the sheet can't scroll, so only the first few show; give the list its own page once people turn down more.
const SHOWN = 8;

/**
 * Konto → Interessen: what the person turned down, as picked chips under the interests. Unpicking one takes it back.
 * The chips stay as they were when the sheet opened, so nothing jumps and a slip is put right with a second tap.
 */
export function LessList() {
  const less = useQuery(api.less.mine, {});
  const add = useMutation(api.less.add);
  const remove = useMutation(api.less.remove);
  const [chips, setChips] = useState<{ value: string; label: string; args: Parameters<typeof add>[0] }[]>();
  if (less && !chips) {
    setChips(
      [
        ...less.categories.map((c) => ({ value: c, label: categoryName(c), args: { category: c } })),
        ...less.kinds.map((kind) => ({ value: kind, label: t(`less.kindChip.${kind}`, { defaultValue: kind }), args: { kind } })),
        ...less.places.map((p) => ({ value: p._id, label: p.name, args: { placeId: p._id } })),
        ...less.series.map((s) => ({ value: s._id, label: s.title, args: { seriesId: s._id } })),
      ].slice(0, SHOWN),
    );
  }
  // Nothing while it loads or when nothing is turned down: the section fades in, no skeleton.
  if (!less || !chips?.length) return null;
  const on = new Set<string>([...less.categories, ...less.kinds, ...less.places.map((p) => p._id), ...less.series.map((s) => s._id)]);
  return (
    <Appear>
      <Section title={t('less.mine')} footer={t('less.mineHint')}>
        <ChoiceChips
          options={chips}
          value={chips.filter((c) => on.has(c.value)).map((c) => c.value)}
          // The chip brings its own haptic. One chip changes per tap.
          onChange={(next) => {
            const changed = chips.find((c) => next.includes(c.value) !== on.has(c.value));
            if (changed) void (on.has(changed.value) ? remove : add)(changed.args);
          }}
        />
      </Section>
    </Appear>
  );
}
