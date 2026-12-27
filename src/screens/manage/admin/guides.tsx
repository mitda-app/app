// "Listen" in the admin area (docs/tech/GUIDES.md): the curated lists of a region, who writes them, and the editors of
// both. Built like the Drop's (drop.tsx): a list of lists, each opening its editor beside it (desk) or as a page (phone).
// An author's editor lives in the same route, under `author-<id|new>` (guides-model.ts `paneOf`).
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { GUIDE_MAX_ITEMS, GUIDE_MIN_LIVE } from '@convex/lib/guides';
import { DAY } from '@convex/lib/time';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section, useLeaveGuard } from '@/components/form';
import { Photo } from '@/components/media';
import { Appear } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { control, radius, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { formatDate } from '@/utils/format';
import { errorCode, errorKey, errorText } from '@/utils/manage-error';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage } from '@/utils/pick-image';
import { copyLink, publicUrl } from '@/utils/share';

import { useBinned } from '../bin';
import { DangerButton, NotFound, Submit as InlineSubmit } from '../page';
import { useRowAction } from './actions';
import { IdeaPane, ThinPane } from './guide-ideas';
import { authorPath, ideaPath, isStale, moved, paneOf, thinPath } from './guides-model';
import { ItemList, type Item } from './list';
import { AdminScreen, dots, ListOrDetail, ListSkeleton, PaneHead, Submit, ThumbIcon, useSelection, useWide, type PaneProps } from './panes';
import { Candidates, keyOf, pickOf, PickRow, PickSheet, type Picked } from './picks';

type Lists = FunctionReturnType<typeof api.guides.adminList>;
type Author = Lists['authors'][number];
type Guide = NonNullable<FunctionReturnType<typeof api.guides.adminGet>>;
type Entry = Picked & { why: string };
type Status = Guide['status'];

// Lists are mostly places; events are offered as far ahead as somebody would plan one in.
const EVENTS_AHEAD = 60 * DAY;
const path = (id: string) => `/manage/admin/guides/${id}`;
const g = (key: string, options?: Record<string, unknown>) => t(`manage.more.guides.${key}`, options);
/** The backend's codes in this page's words ('bad items' means something else for a Drop), else the dashboard's. */
const errorOf = (e: unknown) => g(`error.${errorKey(errorCode(e))}`, { defaultValue: errorText(e) });

const padded = { padding: space.lg, gap: space.md } as const;

/** An author's portrait at a row's leading size, the shape of `ThumbIcon` (which stands in when there is none). */
function Portrait({ uri, small }: { uri: string | null; small?: boolean }) {
  if (!uri) return <ThumbIcon icon="person" small={small} />;
  const size = small ? control.sm : control.lg;
  return (
    <View style={{ width: size, height: size, borderRadius: small ? radius.sm : radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
      <Photo uri={uri} frame={1} />
    </View>
  );
}

// --- A list ---

function GuideEditor({ guide, authors, swap, done }: { guide?: Guide; authors: Author[] } & Pick<PaneProps, 'swap' | 'done'>) {
  const wide = useWide();
  const toast = useToast();
  const act = useRowAction();
  const { busy, error, run } = useRun(errorOf);
  const save = useMutation(api.guides.save);
  const setStatus = useMutation(api.guides.setStatus);
  const check = useMutation(api.guides.check);
  const remove = useMutation(api.guides.remove);
  const binned = useBinned();
  // The lists shown are the admin's current region's (Account), so a list opened from them is saved into it.
  const { slug: citySlug } = useCity();
  const [now] = useState(() => Date.now());
  // The house is the default; until its first list is saved it has no row, and no author sent means the house.
  const house = authors.find((a) => a.house);
  const stored = { title: guide?.title ?? '', intro: guide?.intro ?? '', authorId: (guide?.authorId ?? house?._id ?? '') as string, entries: (guide?.items ?? []) as Entry[] };
  const [title, setTitle] = useState(stored.title);
  const [intro, setIntro] = useState(stored.intro);
  const [authorId, setAuthorId] = useState(stored.authorId);
  const [entries, setEntries] = useState(stored.entries);
  // The entry whose sheet is open.
  const [openKey, setOpenKey] = useState<string>();
  const openAt = entries.findIndex((e) => keyOf(e) === openKey);
  const open = entries[openAt];

  const sent = (list: Entry[]) => list.map(({ kind, id, why }) => ({ kind, id, why: why.trim() || undefined }));
  const dirty = title !== stored.title || intro !== stored.intro || authorId !== stored.authorId || JSON.stringify(sent(entries)) !== JSON.stringify(sent(stored.entries));
  const valid = title.trim().length >= 3 && entries.length > 0;
  const allow = useLeaveGuard(dirty);
  const status: Status = guide?.status ?? 'draft';
  const published = status === 'published';
  const stale = !!guide && isStale(guide, now);
  const live = entries.filter((e) => !e.missing).length;
  const by = [...(house ? [] : [{ value: '', label: g('house') }]), ...[...authors].sort((a, b) => Number(b.house) - Number(a.house)).map((a) => ({ value: a._id as string, label: a.name }))];

  /** Every action saves first, so what is published is what is on screen. Then the toast, and back to the lists. */
  const commit = async (after: ((guideId: Id<'guides'>) => Promise<unknown>) | undefined, doneText: string) => {
    let saved: Id<'guides'> | undefined;
    const ok = await run(async () => {
      saved = await save({ guideId: guide?._id, citySlug: guide?.citySlug ?? citySlug, title, intro: intro.trim() || undefined, authorId: (authorId || undefined) as Id<'authors'> | undefined, items: sent(entries) });
      await after?.(saved);
    }, doneText);
    // A new list that was stored is no longer new, also when the step after the save failed: a second save would make a second list.
    if (!ok && (guide || !saved)) return;
    // The desk stays on the editor, so its guard stays on for the next change.
    if (!wide) allow();
    if (!guide && saved && (wide || !ok)) swap(saved);
    else done();
  };
  const patch = (why: string) => setEntries(entries.map((e, i) => (i === openAt ? { ...e, why } : e)));
  const address = guide ? `/lists/${guide.slug}` : undefined;

  return (
    <>
      <PaneHead
        leading={<ThumbIcon icon="list" />}
        title={guide?.title || g('new')}
        line={guide ? undefined : g('state.new')}
        badge={!guide ? null : stale ? { label: g('staleBadge'), tone: 'alert' } : { label: g(published ? 'live' : 'draft'), tone: published ? 'live' : 'default' }}
        note={guide ? { text: dots(g(`state.${status}`), g(stale ? 'lastCheckedStale' : 'lastChecked', { date: formatDate(guide.checkedAt) })), light: stale ? 'act' : published ? 'ok' : undefined } : null}
      />
      {guide && address ? (
        // What saves at once stands apart from the form below, which waits for its Save.
        <Section footer={published ? undefined : g('draftAddress')}>
          {published ? <ListRow icon="shield" title={g('check')} subtitle={g('checkHint')} accessory={null} onPress={() => void act(() => check({ guideId: guide._id }), g('checkDone'))} /> : null}
          <ListRow
            icon="copy"
            title={g('copy')}
            subtitle={publicUrl(address)}
            accessory={null}
            onPress={async () => {
              if (await copyLink(address)) toast.show(t('manage.shell.linkCopied'));
            }}
          />
        </Section>
      ) : null}
      <Section>
        <Field label={g('listTitle')} value={title} onChangeText={setTitle} maxLength={80} />
        <Field label={g('intro')} value={intro} onChangeText={setIntro} multiline maxLength={400} />
      </Section>
      <Section title={g('by')}>
        <ChoiceChips single options={by} value={[authorId]} onChange={([next]) => next !== undefined && setAuthorId(next)} />
      </Section>

      {/* The list in the order guests get it, to read: each entry's sentence is written on the entry's own sheet. */}
      <Section title={g('entriesCount', { count: entries.length, max: GUIDE_MAX_ITEMS })} footer={entries.length > 0 && live < GUIDE_MIN_LIVE ? g('fewLive', { min: GUIDE_MIN_LIVE }) : undefined}>
        {entries.length === 0 ? <Message icon="list" title={g('entriesEmpty')} /> : null}
        {entries.map((e, i) => (
          <PickRow key={keyOf(e)} pick={e} index={i} line={e.why.trim() || g('noWhy')} onPress={() => setOpenKey(keyOf(e))} />
        ))}
      </Section>
      {open ? (
        <PickSheet pick={open} onRemove={() => setEntries(entries.filter((_, i) => i !== openAt))} onClose={() => setOpenKey(undefined)}>
          <Section>
            <Field label={g('why')} hint={g('whyHint')} value={open.why} onChangeText={patch} maxLength={160} />
          </Section>
          {entries.length > 1 ? (
            <Section title={g('position')}>
              <ChoiceChips single options={entries.map((_, i) => ({ value: i, label: String(i + 1) }))} value={[openAt]} onChange={([to]) => to !== undefined && setEntries(moved(entries, openAt, to))} />
            </Section>
          ) : null}
        </PickSheet>
      ) : null}

      <Candidates
        citySlug={citySlug}
        from={now}
        to={now + EVENTS_AHEAD}
        picks={entries}
        max={GUIDE_MAX_ITEMS}
        title={g('add')}
        full={g('entriesFull', { max: GUIDE_MAX_ITEMS })}
        empty={g('addEmpty')}
        onAdd={(c) => setEntries([...entries, { ...pickOf(c), why: '' }])}
      />

      {guide ? (
        <DangerButton
          label={g('delete')}
          onPress={() =>
            confirm({
              title: g('deleteConfirm', { name: guide.title }),
              body: t('bin.body'),
              action: g('delete'),
              onConfirm: async () => {
                if (!(await run(() => remove({ guideId: guide._id }), (r) => void binned(r)))) return;
                allow();
                done(true);
              },
            })
          }
        />
      ) : null}

      {/* The blue button is always the step that puts it in front of people; what is out already, it saves. */}
      {published && guide ? (
        <Submit label={t('common.save')} busy={busy} disabled={!valid || !dirty} error={error} note={valid ? undefined : g('needs')} onPress={() => commit(undefined, t('manage.admin.saved'))}>
          <Button variant="tonal" label={g('unpublish')} disabled={busy || !valid} onPress={() => commit((guideId) => setStatus({ guideId, status: 'draft' }), g('unpublished'))} />
        </Submit>
      ) : (
        <Submit icon="eye" label={g('publish')} busy={busy} disabled={!valid} error={error} note={valid ? undefined : g('needs')} onPress={() => commit((guideId) => setStatus({ guideId, status: 'published' }), g('publishedDone'))}>
          <Button variant="tonal" label={t('manage.admin.saveDraft')} disabled={busy || !valid || !dirty} onPress={() => commit(undefined, t('manage.admin.saved'))} />
        </Submit>
      )}
    </>
  );
}

// --- An author ---

function AuthorEditor({ author, swap, done }: { author?: Author } & Pick<PaneProps, 'swap' | 'done'>) {
  const wide = useWide();
  const { busy, error, run } = useRun(errorOf);
  const picture = useRun();
  const saveAuthor = useMutation(api.guides.saveAuthor);
  const removeAuthor = useMutation(api.guides.removeAuthor);
  const binned = useBinned();
  const uploadUrl = useMutation(api.guides.uploadUrl);
  const { slug: citySlug } = useCity();
  const house = !!author?.house;
  const stored = { name: author?.name ?? '', role: author?.role ?? '', bio: author?.bio ?? '', link: author?.link ?? '' };
  const [name, setName] = useState(stored.name);
  const [role, setRole] = useState(stored.role);
  const [bio, setBio] = useState(stored.bio);
  const [link, setLink] = useState(stored.link);
  // The portrait as it will be saved: undefined keeps the stored one, null takes it away, an id is a fresh upload.
  const [imageId, setImageId] = useState<Id<'_storage'> | null>();
  const [preview, setPreview] = useState(author?.image ?? null);
  const [uploading, setUploading] = useState(false);

  const dirty = name !== stored.name || role !== stored.role || bio !== stored.bio || link !== stored.link || imageId !== undefined;
  // The house has its name and no role (convex/lib/guides.ts `checkAuthor`).
  const valid = house || (name.trim().length >= 2 && !!role.trim());
  const allow = useLeaveGuard(dirty);

  const upload = async () => {
    picture.setError(undefined);
    // Picked outside `run`: closing the picker is not a success.
    const file = await pickImage().catch((e) => void picture.fail(errorText(e)));
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return picture.fail(t('manage.shell.image.badType'));
    if (file.size > MAX_IMAGE_BYTES) return picture.fail(t('manage.shell.image.tooBig'));
    setUploading(true);
    await picture.run(async () => {
      setImageId(await file.upload(await uploadUrl({})));
      setPreview(file.uri);
    });
    setUploading(false);
  };
  const submit = async () => {
    let saved: Id<'authors'> | undefined;
    const ok = await run(async () => {
      saved = await saveAuthor({ authorId: author?._id, citySlug, name: house ? stored.name : name, role: house ? undefined : role, bio, link, ...(imageId !== undefined && { imageId }) });
    }, t('manage.admin.saved'));
    if (!ok) return;
    // The portrait is the stored one now: the form is no longer changed.
    setImageId(undefined);
    if (!wide) allow();
    if (!author && saved && wide) swap(authorPath(saved));
    else done();
  };

  return (
    <>
      <PaneHead leading={<Portrait uri={author?.image ?? null} />} title={author?.name || g('newAuthor')} line={author ? (house ? g('houseRole') : (author.role ?? undefined)) : undefined} />
      <Section footer={house ? g('author.houseHint') : undefined}>
        {house ? <ListRow icon="group" title={stored.name} subtitle={g('houseRole')} /> : <Field label={g('author.name')} value={name} onChangeText={setName} maxLength={60} />}
        {house ? null : <Field label={g('author.role')} hint={g('author.roleHint')} value={role} onChangeText={setRole} maxLength={60} />}
        <Field label={g('author.bio')} value={bio} onChangeText={setBio} multiline maxLength={400} />
        <Field label={g('author.link')} hint={g('author.linkHint')} value={link} onChangeText={setLink} placeholder="https://" keyboardType="url" autoCapitalize="none" maxLength={300} />
      </Section>
      <Section title={g('author.portrait')}>
        <View style={padded}>
          {preview ? (
            <Appear>
              <Portrait uri={preview} />
            </Appear>
          ) : null}
          <InlineSubmit variant="tonal" icon="image" label={t('manage.shell.image.upload')} busyLabel={t('manage.shell.image.uploading')} onPress={upload} busy={uploading} disabled={busy} error={picture.error}>
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('manage.shell.image.uploadHint')}
            </ThemedText>
          </InlineSubmit>
        </View>
        {preview ? (
          <DangerButton
            label={t('manage.shell.image.remove')}
            onPress={() => {
              setImageId(null);
              setPreview(null);
            }}
          />
        ) : null}
      </Section>
      <Submit label={t('common.save')} busy={busy} disabled={!valid || !dirty || uploading} error={error} note={valid ? undefined : g('author.needs')} onPress={submit} />
      {!author || house ? null : author.guideCount > 0 ? (
        // Why there is no delete: the server refuses it too ('in use').
        <ThemedText variant="caption" tone="secondaryLabel">
          {g('error.inUse')}
        </ThemedText>
      ) : (
        <DangerButton
          label={g('author.delete')}
          onPress={() =>
                confirm({
                  title: g('deleteConfirm', { name: author.name }),
                  body: t('bin.body'),
                  action: g('author.delete'),
                  onConfirm: async () => {
                    if (!(await run(() => removeAuthor({ authorId: author._id }), (r) => void binned(r)))) return;
                    allow();
                    done(true);
                  },
                })
              }
        />
      )}
    </>
  );
}

// --- The page ---

export function GuidesPane({ id, swap, done }: PaneProps) {
  const [now] = useState(() => Date.now());
  const pane = paneOf(id);
  const isNew = pane.id === 'new';
  const { slug } = useCity();
  const lists = useQuery(api.guides.adminList, { citySlug: slug });
  const guide = useQuery(api.guides.adminGet, pane.kind === 'guide' && !isNew ? { guideId: pane.id as Id<'guides'>, now } : 'skip');
  const thin = useQuery(api.guideIdeas.list, pane.kind === 'thin' ? { citySlug: slug, now: queryClock(now) } : 'skip');
  const back = () => done(true);
  if (pane.kind === 'idea') return <IdeaPane id={pane.id} swap={swap} done={done} />;
  if (pane.kind === 'thin') return <ThinPane theme={pane.id} data={thin} onBack={back} />;
  if (!lists || (pane.kind === 'guide' && !isNew && guide === undefined)) return <ListSkeleton rows={4} thumb={false} />;
  if (pane.kind === 'author') {
    const author = lists.authors.find((a) => a._id === pane.id);
    if (!isNew && !author) return <NotFound back={g('title')} onBack={back} />;
    // Mounted once loaded, so the fields start from the stored values.
    return <AuthorEditor key={author?._id ?? 'new'} author={author} swap={swap} done={done} />;
  }
  if (!isNew && !guide) return <NotFound back={g('title')} onBack={back} />;
  // The status in the key resets the editor after publishing or taking back.
  return <GuideEditor key={guide ? `${guide._id}:${guide.status}` : 'new'} guide={guide ?? undefined} authors={lists.authors} swap={swap} done={done} />;
}

/** Suggestions, our lists and who writes them: one list, told apart by its chips. */
function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const { slug } = useCity();
  const [now] = useState(() => queryClock());
  const lists = useQuery(api.guides.adminList, { citySlug: slug });
  const ideas = useKept(useQuery(api.guideIdeas.list, { citySlug: slug, now }), slug);
  const add = { label: g('new'), onPress: () => open('new') };
  const items: Item[] =
    lists && ideas
      ? [
          ...ideas.ideas.map((idea) => ({
            key: ideaPath(idea._id),
            lead: (small: boolean) => <ThumbIcon icon="list" light="wait" small={small} />,
            title: idea.title,
            line: [idea.places > 0 && g('idea.places', { count: idea.places }), idea.events > 0 && g('idea.events', { count: idea.events })].filter(Boolean).join(', '),
            badge: { label: g('idea.badge'), tone: 'wait' as const },
            tags: ['idea'],
          })),
          ...lists.guides.map((row) => {
            const stale = isStale(row, now);
            return {
              key: row._id as string,
              lead: (small: boolean) => <ThumbIcon icon="list" light={stale ? 'act' : undefined} small={small} />,
              title: row.title,
              line: dots(row.authorName, g('entryCount', { count: row.itemCount })),
              with: row.first,
              more: row.itemCount - row.first.length,
              when: row.status === 'draft' ? undefined : g(stale ? 'stale' : 'checked', { date: formatDate(row.checkedAt) }),
              at: row.checkedAt,
              badge: stale ? { label: g('staleBadge'), tone: 'alert' as const } : row.status === 'published' ? { label: g('live'), tone: 'live' as const } : { label: g('draft'), tone: 'default' as const },
              tags: [row.status],
            };
          }),
          ...ideas.thin.map((x) => ({
            key: thinPath(x.key),
            lead: (small: boolean) => <ThumbIcon icon="help" small={small} />,
            title: g(`thin.name.${x.key}`),
            line: g('thin.row'),
            tags: ['idea'],
          })),
          ...lists.authors.map((a) => ({
            key: authorPath(a._id),
            lead: (small: boolean) => <Portrait uri={a.image} small={small} />,
            title: a.name,
            line: a.house ? g('houseRole') : (a.role ?? undefined),
            tags: ['author'],
          })),
        ].map((item) => ({ ...item, onPress: () => open(item.key) }))
      : [];
  return (
    <AdminScreen
      title={g('title')}
      section="guides"
      add={add}
      thing={selected && paneOf(selected).kind === 'guide' ? { kind: 'guide', id: selected } : undefined}
      detail={selected ? <GuidesPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!lists || !ideas ? (
        <ListSkeleton rows={4} />
      ) : (
        <ItemList
          filters={[
            { tag: 'idea', label: g('suggested') },
            { tag: 'published', label: g('live') },
            { tag: 'draft', label: g('draft') },
            { tag: 'author', label: g('authors') },
          ]}
          tools={<Button variant="plain" icon="add" label={t('manage.thing.newAuthor')} onPress={() => open(authorPath('new'))} />}
          selected={selected}
          footer={lists.authors.some((a) => a.house) ? undefined : g('houseLater')}
          empty={<Message icon="calm-blob" title={g('empty')} body={g('emptyBody')} action={add} />}
          items={items}
        />
      )}
    </AdminScreen>
  );
}

/** /manage/admin/guides (+ /manage/admin/guides/<id|new|author-<id|new>>): the curated lists, their authors and both editors. */
export function AdminGuides({ selected }: { selected?: string }) {
  const pane = selected ? paneOf(selected) : undefined;
  const title = pane?.kind === 'idea' || pane?.kind === 'thin' ? g('idea.title') : pane?.kind === 'author' ? g(pane.id === 'new' ? 'newAuthor' : 'editAuthor') : g(selected === 'new' ? 'new' : 'edit');
  return <ListOrDetail selected={selected} path={path} section="guides" kind={pane?.kind === 'guide' ? 'guide' : undefined} title={title} pane={GuidesPane} list={<List initial={selected} />} />;
}
