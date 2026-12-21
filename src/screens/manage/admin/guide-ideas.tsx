// "Vorschläge" on the page "Listen" (docs/tech/GUIDES.md "Suggestions", mock-up docs/design/mockups/ai-admin.html §4): a
// list put together from our data, each entry with the fact that put it there, to prune and take over as a draft; and
// the themes we know too little for, with the Places to ask.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { GUIDE_MIN_LIVE } from '@convex/lib/guides';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ListRow, Section, tileIndent } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { categoryIcons } from '@/components/media';
import { Fold } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import { useToast } from '@/components/toast';
import { colors, space } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import type { Category } from '@/utils/categories';
import { formatShort } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { factHref } from '../facts/model';
import { Block, NotFound } from '../page';
import { Fact, Facts } from '../tile';
import { useAnswerColors } from './ai/kit';
import { ideaPath, thinPath } from './guides-model';
import { category } from './inbox/kit';
import { typing } from './inbox/logic';
import { Verdict } from './inbox/verdict';
import { Meter } from './outreach-kit';
import { Dock, dots, ListSkeleton, MoreRow, PaneHead, StaggerRow, ThumbIcon, useShown, useWide, type PaneProps } from './panes';

const g = (key: string, options?: Record<string, unknown>) => t(`manage.more.guides.${key}`, options);
export type Ideas = FunctionReturnType<typeof api.guideIdeas.list>;
type Item = NonNullable<FunctionReturnType<typeof api.guideIdeas.get>>['items'][number];

/** The block over our own lists; nothing while there is nothing to say. */
export function IdeaRows({ data, selected, open }: { data: Ideas; selected?: string; open: (id: string) => void }) {
  if (data.ideas.length + data.thin.length === 0) return null;
  return (
    <Block title={g('suggested')}>
      <Section>
        {data.ideas.map((idea, i) => (
          <StaggerRow key={idea._id} index={i}>
            <ListRow
              leading={<ThumbIcon icon="list" />}
              title={idea.title}
              subtitle={[idea.places > 0 && g('idea.places', { count: idea.places }), idea.events > 0 && g('idea.events', { count: idea.events })].filter(Boolean).join(', ')}
              trailing={<Badge label={g('idea.badge')} family="yellow" />}
              accessory={null}
              selected={selected === ideaPath(idea._id)}
              onPress={() => open(ideaPath(idea._id))}
            />
          </StaggerRow>
        ))}
        {data.thin.map((x) => (
          <ListRow key={x.key} leading={<ThumbIcon icon="list" />} title={g(`thin.name.${x.key}`)} subtitle={g('thin.row')} selected={selected === thinPath(x.key)} onPress={() => open(thinPath(x.key))} />
        ))}
      </Section>
    </Block>
  );
}

/** Where we know it from is part of the line: "Café · Sonntag ab 9 Uhr offen, laut Website". */
const lineOf = (i: Item) => {
  const kind = i.categories[0] ? category(i.categories[0]) : '';
  const said = (fact: string) => g(`idea.said.${i.from}`, { fact });
  return dots(i.startsAt !== null && formatShort(i.startsAt), i.fact ? dots(kind, said(i.fact.replace(/\.$/, ''))) : said(kind));
};

export function IdeaPane({ id, swap, done }: PaneProps) {
  const [now] = useState(() => Date.now());
  const wide = useWide();
  const toast = useToast();
  const { busy, error, run } = useRun();
  const data = useKept(useQuery(api.guideIdeas.get, { ideaId: id, now }), id);
  const take = useMutation(api.guideIdeas.take);
  const dismiss = useMutation(api.guideIdeas.dismiss);
  const reopen = useMutation(api.guideIdeas.reopen);
  // The row folds under the finger, not after the server's answer.
  const setOut = useMutation(api.guideIdeas.setOut).withOptimisticUpdate((store, a) => {
    const old = store.getQuery(api.guideIdeas.get, { ideaId: id, now });
    if (old) store.setQuery(api.guideIdeas.get, { ideaId: id, now }, { ...old, items: old.items.map((i) => (i.id === a.id ? { ...i, out: a.out } : i)) });
  });
  const kept = data?.items.filter((i) => !i.out) ?? [];
  const ideaId = id as Id<'guideIdeas'>;
  const failed = (e: unknown) => {
    haptic.error();
    toast.show(errorText(e));
  };
  const remove = (i: Item) => {
    haptic.select();
    const put = (out: boolean) => setOut({ ideaId, id: i.id, out }).catch(failed);
    void put(true);
    toast.show(g('idea.outDone', { name: i.name }), { hand: true, undo: () => void put(false) });
  };
  const accept = async () => {
    let made: Id<'guides'> | undefined;
    if ((await run(async () => (made = await take({ ideaId })), g('idea.taken'))) && made) swap(made);
  };
  const discard = async () => {
    if (!(await run(() => dismiss({ ideaId })))) return;
    toast.show(g('idea.dismissed'), { undo: () => void reopen({ ideaId }).catch(failed) });
    done(true);
  };

  // The desk's keys, as on the inbox cards; never while someone types (the search field).
  const ready = !!data && !busy && kept.length > 0;
  useEffect(() => {
    if (!wide || !ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target as HTMLElement | null)) return;
      const act = { a: accept, r: discard }[e.key.toLowerCase()];
      if (!act) return;
      e.preventDefault();
      void act();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (data === undefined) return <ListSkeleton rows={5} />;
  if (!data) return <NotFound back={g('title')} onBack={() => done(true)} />;
  const first = kept[0]?.id;
  return (
    <>
      <PaneHead leading={<ThumbIcon icon="list" />} title={data.title} line={g('idea.from')} badge={{ label: g('idea.badge'), tone: 'wait' }} />
      <Block title={g('idea.why')}>
        <Verdict say={data.reason} sure={data.sure} why={g(`idea.sure.${data.sure}`)} />
      </Block>
      <Block title={data.items.some((i) => i.kind === 'event') ? g('idea.entries') : 'Places'}>
        {/* Every row stays mounted: one taken out folds, and "Zurück" unfolds the same one. */}
        <Card style={{ padding: 0, gap: 0 }}>
          {data.items.map((i) => (
            <Fold key={i.id}>
              {i.out ? null : (
                <>
                  <View style={{ height: StyleSheet.hairlineWidth, marginLeft: tileIndent, backgroundColor: i.id === first ? undefined : colors.separator }} />
                  <ListRow
                    leading={<Thumb image={i.image} kind={i.kind} seed={i.id} categories={i.categories} />}
                    title={i.name}
                    subtitle={lineOf(i)}
                    trailing={<IconButton icon="close" variant="plain" color={colors.secondaryLabel} label={g('idea.out', { name: i.name })} disabled={busy} onPress={() => remove(i)} />}
                  />
                </>
              )}
            </Fold>
          ))}
        </Card>
      </Block>
      <Block title={g('idea.intro')}>
        <Facts>
          <Fact wide state="guess" label={g('idea.draft')} value={data.intro} />
        </Facts>
      </Block>
      <Dock
        error={error}
        state={kept.length < GUIDE_MIN_LIVE ? g('idea.few', { min: GUIDE_MIN_LIVE }) : wide ? g('idea.keys') : undefined}
        main={<Button icon="check" label={g('idea.take')} busy={busy} disabled={kept.length === 0} onPress={accept} />}>
        <Button variant="tonal" label={g('idea.dismiss')} disabled={busy} onPress={discard} />
      </Dock>
    </>
  );
}

const ASKED = 8;

/** A theme without enough behind it: which fact is missing, for how many, and the Places to fill it in for. */
export function ThinPane({ theme, data, onBack }: { theme: string; data: Ideas | undefined; onBack: () => void }) {
  const router = useRouter();
  const { kept } = useAnswerColors();
  const x = data?.thin.find((it) => it.key === theme);
  const { shown, rest, more } = useShown(x?.missing ?? [], ASKED);
  if (!data) return <ListSkeleton rows={4} />;
  if (!x) return <NotFound back={g('title')} onBack={onBack} />;
  const known = x.all - x.missing.length;
  return (
    <>
      <PaneHead leading={<ThumbIcon icon="list" />} title={g(`thin.name.${x.key}`)} line={g('thin.row')} />
      <Card>
        <Message icon="calm-blob" title={g('thin.title')} body={g('thin.body', { count: x.fits })} />
      </Card>
      <Block title={g('thin.missing')}>
        <Card>
          <View style={{ gap: space.sm }}>
            <View>
              <ThemedText variant="headline">{g(`thin.fact.${x.fact}`)}</ThemedText>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {g('thin.lacks', { missing: x.missing.length, all: x.all })}
              </ThemedText>
            </View>
            <Meter value={known / x.all} color={kept} thick label={g('thin.known', { known, all: x.all })} />
          </View>
        </Card>
      </Block>
      <Block title={g('thin.ask')}>
        <Section>
          {shown.map((p) => (
            <ListRow
              key={p._id}
              leading={<ThumbIcon icon={categoryIcons[p.categories[0] as Category] ?? 'place'} />}
              title={p.name}
              subtitle={p.categories.map(category).join(', ')}
              accessory="edit"
              onPress={() => router.push(factHref('place', p._id, x.fact))}
            />
          ))}
          {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
        </Section>
      </Block>
    </>
  );
}
