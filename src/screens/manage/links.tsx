// "Presse & Posts" in the dashboard (docs/tech/LINKS.md): venues on their events and places, admins also on the city.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { MAX_TITLE } from '@convex/lib/links';
import { Button } from '@/components/button';
import { Field, ListRow, Section, SwitchRow } from '@/components/form';
import { openLink, sourceText } from '@/components/link-card';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { DEFAULT_CITY_NAME } from '@/utils/entry';

import { useRowAction } from './admin/actions';
import { useBinned } from './bin';
import { AddRow, ListSkeleton, Thumb, ThumbIcon } from './page';

type EditorLink = FunctionReturnType<typeof api.links.forEditor>['links'][number];
type AdminLink = FunctionReturnType<typeof api.links.adminList>[number];
type Target = { eventId: string } | { placeId: string } | { citySlug: string };

export const linkTitle = (link: EditorLink | AdminLink) => link.title ?? t<string>(`links.untitled.${link.platform}`);

/**
 * One link as a row to read: picture, title, where it is from. A tap opens its settings (`LinkSheet`, rendered by the
 * list, outside its `Section`). `about` (admin list) replaces nothing, it is added to the subtitle; admins also see
 * at a glance what is in Discover.
 */
function LinkRow({ link, asAdmin, about, onPress }: { link: EditorLink | AdminLink; asAdmin: boolean; about?: string; onPress: () => void }) {
  return (
    <ListRow
      leading={link.image ? <Thumb image={link.image} kind="place" seed={link._id} /> : <ThumbIcon icon="link" />}
      title={linkTitle(link)}
      subtitle={link.pending ? t('links.edit.reading') : [sourceText(link), about].filter(Boolean).join(' · ')}
      badge={asAdmin && link.inFeed ? { label: t('manage.shell.links.inFeed'), tone: 'muted' } : undefined}
      onPress={onPress}
    />
  );
}

/** A link's settings on their own surface: its own title (the editor's list only), the switches, open and remove. Mounted while open. */
export function LinkSheet({ link, asAdmin, onClose }: { link: EditorLink | AdminLink; asAdmin: boolean; onClose: () => void }) {
  const update = useMutation(api.links.update);
  const remove = useMutation(api.links.remove);
  const binned = useBinned();
  const act = useRowAction();
  // Only the editor's list carries the own title (adminList doesn't); a venue item's title is edited on its own page.
  const custom = 'customTitle' in link ? (link.customTitle ?? '') : undefined;
  const [title, setTitle] = useState(custom ?? '');
  const saved = t('manage.shell.saved');
  // The question before removing is a step of this sheet, not a second one over it.
  const [asking, setAsking] = useState(false);
  if (asking) {
    return (
      <RouteSheet onClose={onClose}>
        <Sheet
          title={t('links.edit.removeAsk')}
          body={t('bin.body')}
          onBack={() => setAsking(false)}
          actions={
            <Button
              variant="tonal"
              tone="destructive"
              icon="trash"
              label={t('common.remove')}
              onPress={() => {
                onClose();
                void act(() => remove({ id: link._id }), (r) => void binned(r));
              }}
            />
          }
        />
      </RouteSheet>
    );
  }
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={linkTitle(link)}
        body={link.pending ? t('links.edit.reading') : sourceText(link)}
        actions={
          <>
            {custom === undefined || title.trim() === custom ? null : <Button label={t('common.save')} onPress={() => act(() => update({ id: link._id, customTitle: title.trim() }), saved)} />}
            <Button variant="tonal" icon="external" label={t('links.open', { platform: t(`links.platform.${link.platform}`) })} onPress={() => openLink(link)} />
            <Button
              variant="plain"
              tone="destructive"
              icon="trash"
              label={t('common.remove')}
              onPress={() => setAsking(true)}
            />
          </>
        }>
        <Section>
          {custom === undefined ? null : <Field label={t('links.edit.customTitle')} hint={t('links.edit.customTitleHint')} value={title} onChangeText={setTitle} maxLength={MAX_TITLE} />}
          {/* Only a link that has a picture can hide it. */}
          {link.image || link.imageHidden ? <SwitchRow label={t('links.edit.showImage')} value={!link.imageHidden} onValueChange={(on) => act(() => update({ id: link._id, imageHidden: !on }), saved)} /> : null}
          {asAdmin ? <SwitchRow label={t('links.edit.inFeed')} value={link.inFeed} onValueChange={(inFeed) => act(() => update({ id: link._id, inFeed }), saved)} /> : null}
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

/** Adding a link: one field on its own sheet, which closes once the link is in the list. */
export function AddLinkSheet({ target, onClose }: { target: Target; onClose: () => void }) {
  const add = useMutation(api.links.add);
  const [url, setUrl] = useState('');
  const { busy, error, run } = useRun();
  const submit = async () => {
    if (await run(() => add({ ...target, url: url.trim() }))) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={t('manage.shell.links.add')}
        body={t('manage.shell.links.addHint')}
        status={{ text: error, error: true }}
        actions={<Button icon="add" label={t('links.edit.add')} busy={busy} disabled={!url.trim()} onPress={submit} />}>
        <Section>
          <Field label={t('links.edit.url')} value={url} onChangeText={setUrl} placeholder={t('links.edit.urlPlaceholder')} keyboardType="url" autoCapitalize="none" />
        </Section>
      </Sheet>
    </RouteSheet>
  );
}

/** The links of one event or place (or, admins, of the city) as rows, and the row that adds one. Only for an item that exists. */
export function LinksSection(target: Target) {
  const data = useQuery(api.links.forEditor, target);
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const { city } = useCity();

  if (!data) return <ListSkeleton rows={2} />;
  const open = data.links.find((l) => l._id === openId);

  return (
    <>
      <Section title={t('links.edit.title')} footer={t('citySlug' in target ? 'links.edit.cityHint' : 'links.edit.hint', { city: city?.name ?? DEFAULT_CITY_NAME })}>
        {data.links.map((l) => (
          <LinkRow key={l._id} link={l} asAdmin={data.asAdmin} onPress={() => setOpenId(l._id)} />
        ))}
        <AddRow label={t('manage.shell.links.add')} onPress={() => setAdding(true)} />
      </Section>
      {open ? <LinkSheet key={open._id} link={open} asAdmin={data.asAdmin} onClose={() => setOpenId(undefined)} /> : null}
      {adding ? <AddLinkSheet target={target} onClose={() => setAdding(false)} /> : null}
    </>
  );
}
