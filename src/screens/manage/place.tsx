import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ChoiceChips, ListRow, Section } from '@/components/form';
import { Fold, Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';

import { PlaceTile } from './facts/place';
import { LinksSection } from './links';
import { Block, Hero, InfoCard, NotFound, Page, PageSkeleton, ThumbIcon } from './page';
import { VenueReports } from './reports';
import { draftRow, PageDraft, readable } from './suggest/draft';
import { KnowBlock } from './suggest/know';
import { useRowAction } from './admin/actions';
import { BLOCK_DAYS, type DealBlock } from '@convex/lib/redeem';

export const SETTINGS = (['indoor', 'outdoor', 'mixed'] as const).map((value) => ({ value, label: t(`setting.${value}`) }));

/** Known keys plus whatever the place already has, so saving never drops a label we have no copy for. */
export const options = (scope: 'category' | 'tag', known: string[], current: string[]) =>
  [...new Set([...known, ...current])].map((value) => ({ value, label: t(scope === 'tag' ? `facts.tag.${value}.label` : `category.${value}`, { defaultValue: value }) }));

/**
 * The tab "Place" (/manage/[org]/place) and /manage/[org]/place/[id], which opens on that place: the place as a tile of
 * fact cells, each filled or changed where it is and saved on its own (docs/tech/ADMIN.md "The fact contract"; a cell
 * says so when its change waits for us). Below it the public page with the printed sign, Presse & Posts, open reports, the team, what mitda costs and the guide.
 */
export function ManagePlace({ org, id }: { org: string; id?: string }) {
  const router = useRouter();
  const shareLink = useShareLink();
  const places = useQuery(api.manage.places, { organizerId: org });
  const [picked, setPicked] = useState(id);
  const title = t('manage.shell.tab.place');
  if (!places) {
    return (
      <Page title="">
        <Hero title={title} />
        <PageSkeleton />
        <PageSkeleton />
      </Page>
    );
  }
  // An address with an id that is not (or no longer) one of this venue's places says so instead of showing another one.
  const placeId = picked ?? (places[0]?._id as string | undefined);
  const place = places.find((p) => p._id === placeId);
  const go = (path: string) => () => router.push(`/manage/${org}/${path}` as Href);
  const live = place?.status === 'published';
  const publicPath = `/p/${placeId}`;
  return (
    <Page title="">
      {/* The Place's own name is the title; how guests see it is one tap away, right under it. */}
      <Hero title={place ? `${place.name}.` : title} line={place ? t(live ? 'manage.shell.placeTab.live' : 'manage.shell.notPublic') : undefined}>
        {place && live ? (
          <>
            <Button variant="tonal" icon="eye" label={t('manage.shell.placeTab.view')} onPress={() => router.push(publicPath as Href)} />
            <Button variant="tonal" icon="share" label={t('manage.shell.placeTab.share')} onPress={() => shareLink(publicPath, place.name, t('manage.shell.linkCopied'))} />
          </>
        ) : null}
      </Hero>
      {places.length > 1 ? (
        <Section>
          <ChoiceChips single options={places.map((p) => ({ value: p._id as string, label: p.name }))} value={place && placeId ? [placeId] : []} onChange={([next]) => (next ? setPicked(next) : undefined)} />
        </Section>
      ) : null}
      {placeId && place ? (
        // Another place: the page cross-fades instead of rewriting itself cell by cell.
        <Swap id={placeId} style={{ gap: space.xl }}>
          <OnePlace org={org} placeId={placeId} />
        </Swap>
      ) : places.length === 0 ? (
        <Message icon="calm-blob" title={t('manage.shell.noPlaceTitle')} body={t('manage.shell.noPlace')} action={{ label: t('manage.shell.tab.messages'), onPress: go('messages') }} />
      ) : (
        <NotFound back={title} onBack={() => router.replace(`/manage/${org}/place` as Href)} />
      )}
      {/* What guests reported about this venue's places and events; a row opens the item. */}
      <VenueReports org={org} />
      <Block title={t('manage.shell.team')}>
        <Section>
          <ListRow leading={<ThumbIcon icon="group" family="green" />} title={t('manage.shell.team')} subtitle={t('manage.shell.teamHint')} onPress={go('team')} />
        </Section>
      </Block>
      <Block title={t('manage.shell.placeTab.know')}>
        <Section>
          <ListRow leading={<ThumbIcon icon="help" family="blue" />} title={t('manage.shell.journey.guide')} onPress={go('guide')} />
          <ListRow leading={<ThumbIcon icon="costs" family="yellow" />} title={t('manage.costs.recap.row')} subtitle={t('manage.costs.recap.rowHint')} onPress={() => router.push(`/manage/${org}/costs` as Href, { withAnchor: true })} />
        </Section>
      </Block>
    </Page>
  );
}

/** One place of the venue: a rejected change with its reason on top, its profile as a tile of fact cells, then its pages on the web and Presse & Posts. */
function OnePlace({ org, placeId }: { org: string; placeId: string }) {
  const router = useRouter();
  // Status, name and the reason of a rejected change. The cells load themselves (`facts.place`) and stay live.
  const place = useQuery(api.manage.place, { organizerId: org, placeId });
  // The tile's and the links' queries asked with the place, not once it is there: the same subscriptions (same args), so
  // they arrive together instead of one after the other.
  const card = useQuery(api.facts.place, { placeId });
  const page = useQuery(api.draftPage.get, { placeId });
  const [drafting, setDrafting] = useState(false);
  useQuery(api.links.forEditor, { placeId });
  if (!place) return <PageSkeleton />;
  const live = place.status === 'published';
  const fillable = readable(page, place.gaps);
  // Outlined cells need a word only where something was read for them.
  const unopened = !!card && Object.values(card.facts).some((f) => f.state === 'guess' && f.origin === 'ai');
  return (
    <>
      {/* The reason stays until the next name, address or description change is sent in. */}
      {place.reviewNote && !place.pendingChange ? (
        <InfoCard
          alert
          icon="warning"
          title={t(place.status === 'hidden' ? 'manage.shell.placeHidden' : 'manage.shell.placeRejected')}
          body={place.reviewNote}
          hint={place.status === 'hidden' ? undefined : t('manage.shell.placeRejectedCell')}
        />
      ) : null}
      <Block title={t('manage.shell.placeTab.profile')} hint={unopened ? t('manage.suggest.page.hint') : undefined}>
        <PlaceTile placeId={placeId} />
        <Fold>
          {fillable ? (
            <Section>
              <ListRow {...draftRow(page)} onPress={() => setDrafting(true)} />
            </Section>
          ) : null}
        </Fold>
      </Block>
      {drafting ? <PageDraft placeId={placeId} onClose={() => setDrafting(false)} /> : null}
      <KnowBlock placeId={placeId} />
      <Block title={t('manage.shell.dealBlock.block')}>
        <DealBlockRow org={org} placeId={place._id} block={place.dealBlock} />
      </Block>
      <Block title={t('manage.shell.placeTab.web')} hint={live ? undefined : t('manage.shell.notPublicHint')}>
        <Section>
          {/* The link page for the bio, mitda.de/@handle (link-page.tsx). Made before the Place is live, public with it. */}
          <ListRow leading={<ThumbIcon icon="link" family="violet" />} title={t('manage.link.row')} subtitle={t('manage.link.rowHint')} onPress={() => router.push(`/manage/${org}/link/${place._id}` as Href)} />
          {/* The printed sign for the door or the tables (door-sign.tsx). Before the Place is live it is there, so the venue
              knows it is coming, and quiet: paper for a page nobody can open would be a dead end. */}
          {live ? (
            <ListRow leading={<ThumbIcon icon="qr" family="pink" />} title={t('manage.sign.row')} subtitle={t('manage.sign.rowHint')} onPress={() => router.push(`/manage/${org}/sign/${place._id}` as Href)} />
          ) : (
            <ListRow
              leading={<ThumbIcon icon="qr" />}
              above={
                <ThemedText variant="headline" tone="secondaryLabel">
                  {t('manage.sign.row')}
                </ThemedText>
              }
              subtitle={t('manage.sign.rowNotLive')}
            />
          )}
        </Section>
      </Block>
      <LinksSection placeId={place._id} />
    </>
  );
}

const BLOCK_OPTIONS = BLOCK_DAYS.map((days) => ({ value: days, label: days ? t('manage.shell.dealBlock.days', { count: days }) : t('manage.shell.dealBlock.none') }));
const SCOPES = (['deal', 'place'] as const).map((value) => ({ value, label: t(`manage.shell.dealBlock.scopes.${value}`) }));

/** The place's pause after an activation (owner, 2026-12-19, like NeoTaste): a row, and a sheet where each tap saves. */
function DealBlockRow({ org, placeId, block }: { org: string; placeId: string; block: DealBlock }) {
  const act = useRowAction();
  const save = useMutation(api.manage.setDealBlock);
  const [open, setOpen] = useState(false);
  const set = (next: DealBlock) => void act(() => save({ organizerId: org, placeId, ...next }));
  // A length set elsewhere (an admin, a later build) stays a choice, so the chips never show nothing picked.
  const options = BLOCK_DAYS.includes(block.days as (typeof BLOCK_DAYS)[number]) ? BLOCK_OPTIONS : [...BLOCK_OPTIONS, { value: block.days, label: t('manage.shell.dealBlock.days', { count: block.days }) }];
  return (
    <>
      <Section>
        <ListRow
          leading={<ThumbIcon icon="history" family="orange" />}
          title={t('manage.shell.dealBlock.row')}
          subtitle={block.days ? t(`manage.shell.dealBlock.on.${block.scope}`, { count: block.days }) : t('manage.shell.dealBlock.off')}
          onPress={() => setOpen(true)}
        />
      </Section>
      {open ? (
        <RouteSheet onClose={() => setOpen(false)}>
          <Sheet title={t('manage.shell.dealBlock.title')} footnote={t('manage.shell.dealBlock.hint')}>
            <Section title={t('manage.shell.dealBlock.length')}>
              <ChoiceChips single options={options} value={[block.days]} onChange={([days]) => days !== undefined && days !== block.days && set({ ...block, days })} />
            </Section>
            {block.days ? (
              <Section title={t('manage.shell.dealBlock.scope')}>
                <ChoiceChips single options={SCOPES} value={[block.scope]} onChange={([scope]) => scope && scope !== block.scope && set({ ...block, scope })} />
              </Section>
            ) : null}
          </Sheet>
        </RouteSheet>
      ) : null}
    </>
  );
}
