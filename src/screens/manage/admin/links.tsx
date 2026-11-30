import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { ListRow, Section, SwitchRow } from '@/components/form';
import { openLink, sourceText } from '@/components/link-card';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { manageLayout, space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { DEFAULT_CITY_NAME } from '@/utils/entry';

import { LinksSection } from '../links';
import { Actions } from '../page';
import { useRowAction } from './actions';
import { AdminScreen, ListSkeleton, StaggerRow, Thumb, ThumbIcon } from './panes';

type AdminLink = FunctionReturnType<typeof api.links.adminList>[number];

/** One link as a card: its picture, title, whose it is and what it is about, with the Discover switch right on it. */
function LinkTile({ link }: { link: AdminLink }) {
  const update = useMutation(api.links.update);
  const remove = useMutation(api.links.remove);
  const act = useRowAction();
  const saved = t('manage.shell.saved');
  return (
    <Section>
      <ListRow
        leading={link.image ? <Thumb image={link.image} kind="place" seed={link._id} /> : <ThumbIcon icon="link" />}
        title={link.title ?? t(`links.untitled.${link.platform}`)}
        subtitle={link.pending ? t('links.edit.reading') : `${sourceText(link)} · ${link.about?.name ?? t('links.edit.city')}`}
      />
      <SwitchRow label={t('links.edit.inFeed')} value={link.inFeed} onValueChange={(inFeed) => act(() => update({ id: link._id, inFeed }), saved)} />
      {/* Only a link that has a picture can hide it. */}
      {link.image || link.imageHidden ? <SwitchRow label={t('links.edit.showImage')} value={!link.imageHidden} onValueChange={(on) => act(() => update({ id: link._id, imageHidden: !on }), saved)} /> : null}
      <Actions style={{ padding: space.lg }}>
        <Button variant="tonal" icon="external" label={t('links.open', { platform: t(`links.platform.${link.platform}`) })} onPress={() => openLink(link)} />
        <Button
          variant="plain"
          tone="destructive"
          icon="trash"
          label={t('links.edit.remove')}
          onPress={() => confirm({ title: t('links.edit.removeAsk'), action: t('links.edit.remove'), onConfirm: () => act(() => remove({ id: link._id }), t('links.edit.removed')) })}
        />
      </Actions>
    </Section>
  );
}

/** /manage/admin/links: add a link about the city on top, then every link of the city as a card with its Discover switch. */
export function AdminLinks() {
  // The admin's current region (Account).
  const { slug, city } = useCity();
  const links = useQuery(api.links.adminList, { citySlug: slug });

  return (
    <AdminScreen title={t('links.edit.admin')} section="links">
      <LinksSection citySlug={slug} />
      {!links ? (
        <ListSkeleton />
      ) : links.length === 0 ? (
        <Message icon="link" title={t('links.edit.admin')} body={t('links.edit.empty')} />
      ) : (
        <View style={{ gap: space.md }}>
          <SectionHeader title={t('manage.more.links.all', { count: links.length, shown: links.filter((l) => l.inFeed).length })} />
          {/* One card to a row on the phone, side by side where there is room. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.lg }}>
            {links.map((l, i) => (
              <View key={l._id} style={{ flexGrow: 1, flexBasis: manageLayout.map }}>
                <StaggerRow index={i}>
                  <LinkTile link={l} />
                </StaggerRow>
              </View>
            ))}
          </View>
          <ThemedText variant="caption" tone="secondaryLabel">
            {t('links.edit.adminHint', { city: city?.name ?? DEFAULT_CITY_NAME })}
          </ThemedText>
        </View>
      )}
    </AdminScreen>
  );
}
