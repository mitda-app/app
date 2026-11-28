// "Presse & Posts" in the dashboard (docs/tech/LINKS.md): venues on their events and places, admins also on the city.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { MAX_TITLE } from '@convex/lib/links';
import { Button } from '@/components/button';
import { Field, Section, SwitchRow } from '@/components/form';
import { openLink, sourceText } from '@/components/link-card';
import { Appear, slide } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';

import { useRowAction } from './admin/actions';
import { ExpandRow, ListSkeleton, Thumb, ThumbIcon, Tray } from './page';

type EditorLink = FunctionReturnType<typeof api.links.forEditor>['links'][number];
type AdminLink = FunctionReturnType<typeof api.links.adminList>[number];

/** One link: a row that opens its settings. `about` (admin list) replaces the platform in the subtitle. */
export function LinkRow({ link, asAdmin, open, onToggle, about }: { link: EditorLink | AdminLink; asAdmin: boolean; open: boolean; onToggle: () => void; about?: string }) {
  const update = useMutation(api.links.update);
  const remove = useMutation(api.links.remove);
  const act = useRowAction();
  // Only the editor's list carries the own title (adminList doesn't); a venue item's title is edited on its own page.
  const custom = 'customTitle' in link ? (link.customTitle ?? '') : undefined;
  const [title, setTitle] = useState(custom ?? '');
  const saved = t('manage.shell.saved');

  return (
    <View>
      <ExpandRow
        leading={link.image ? <Thumb image={link.image} kind="place" seed={link._id} /> : <ThumbIcon icon="link" />}
        title={link.title ?? t(`links.untitled.${link.platform}`)}
        subtitle={link.pending ? t('links.edit.reading') : [sourceText(link), about].filter(Boolean).join(' · ')}
        open={open}
        onToggle={onToggle}
      />
      {open ? (
        <>
          <Appear>
            {custom === undefined ? null : <Field label={t('links.edit.customTitle')} hint={t('links.edit.customTitleHint')} value={title} onChangeText={setTitle} maxLength={MAX_TITLE} />}
            <SwitchRow label={t('links.edit.showImage')} value={!link.imageHidden} onValueChange={(on) => act(() => update({ id: link._id, imageHidden: !on }), saved)} />
            {asAdmin ? <SwitchRow label={t('links.edit.inFeed')} value={link.inFeed} onValueChange={(inFeed) => act(() => update({ id: link._id, inFeed }), saved)} /> : null}
          </Appear>
          <Tray>
            {/* "Speichern" comes with the first edit of the title: it fades in, the other two glide aside. */}
            {custom === undefined || title.trim() === custom ? null : (
              <Appear>
                <Button variant="tonal" label={t('manage.shell.save')} onPress={() => act(() => update({ id: link._id, customTitle: title.trim() }), saved)} />
              </Appear>
            )}
            <Appear>
              <Button variant="tonal" icon="external" label={t('links.open', { platform: t(`links.platform.${link.platform}`) })} onPress={() => openLink(link)} />
            </Appear>
            <Appear>
              <Button
                variant="plain"
                tone="destructive"
                icon="trash"
                label={t('links.edit.remove')}
                onPress={() => confirm({ title: t('links.edit.removeAsk'), action: t('links.edit.remove'), onConfirm: () => act(() => remove({ id: link._id }), t('links.edit.removed')) })}
              />
            </Appear>
          </Tray>
        </>
      ) : null}
    </View>
  );
}

/** The links of one event or place (or, admins, of the city) with a field to add one. Only for an item that exists. */
export function LinksSection(target: { eventId: string } | { placeId: string } | { citySlug: string }) {
  const data = useQuery(api.links.forEditor, target);
  const add = useMutation(api.links.add);
  const [url, setUrl] = useState('');
  const [openId, setOpenId] = useState<string>();
  const { busy, error, run } = useRun();
  const { city } = useCity();

  if (!data) return <ListSkeleton rows={2} />;
  const submit = async () => {
    if (await run(() => add({ ...target, url: url.trim() }))) setUrl('');
  };

  return (
    <Section title={t('links.edit.title')} footer={t('citySlug' in target ? 'links.edit.cityHint' : 'links.edit.hint', { city: city?.name ?? 'Chemnitz' })}>
      {data.links.map((l) => (
        <LinkRow key={l._id} link={l} asAdmin={data.asAdmin} open={l._id === openId} onToggle={() => setOpenId(l._id === openId ? undefined : l._id)} />
      ))}
      <Field label={t('links.edit.url')} value={url} onChangeText={setUrl} placeholder={t('links.edit.urlPlaceholder')} keyboardType="url" autoCapitalize="none" />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <StatusLine text={error} error />
        {/* An error line makes room above: the button glides down instead of jumping. */}
        <Animated.View layout={slide}>
          <Button variant="tonal" icon="add" label={t('links.edit.add')} onPress={submit} busy={busy} disabled={!url.trim()} />
        </Animated.View>
      </View>
    </Section>
  );
}
