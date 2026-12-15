import { useMutation, useQuery } from 'convex/react';
import { useRouter, type Href } from 'expo-router';
import { createElement, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { siteName } from '@convex/lib/socials';
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@convex/lib/images';
import { isUrl, LABEL_MAX, LEADS, LINE_MAX, LINK_KINDS, MAX_LINKS, newLinkId, type Lead, type LinkKind, type PageLink } from '@convex/lib/placePage';
import { Button } from '@/components/button';
import { Card, SectionHeader } from '@/components/card';
import { ChoiceChips, Field, FormScreen, ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Photo } from '@/components/media';
import { Appear, Swap } from '@/components/motion';
import { QrCode } from '@/components/qr-code';
import { OfflineMessage, useOffline } from '@/components/screen-state';
import { Sheet, SheetHost } from '@/components/sheet';
import { SocialMark } from '@/components/social-links';
import { StatTile, StatTiles } from '@/components/stat-tile';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { avatar, categoryColor, categoryColors, colors, onSoft, outlinedField, radius, space, touchTarget } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { LINK_ICONS, linkLabel, PlaceLinkBody, type LinkPlace } from '@/screens/place-link';
import { errorText } from '@/utils/manage-error';
import { pickImage } from '@/utils/pick-image';
import { copyLink, publicUrl } from '@/utils/share';

import { NotFound, Page, PageSkeleton, SegmentedRow } from './page';

type Settings = NonNullable<ReturnType<typeof useQuery<typeof api.placePage.forPlace>>>;

/**
 * /manage/[org]/link/[id]: the Place's link page for its bio, mitda.de/@handle (docs/tech/PLACE_LINK.md; mock-up
 * docs/design/mockups/place-link-2.html, section 2). What it brought stands first; then the Place makes the page its
 * own, block by block, each with one line on why; the page beside the form changes while it types.
 */
export function ManageLink({ org, placeId }: { org: string; placeId: string }) {
  const router = useRouter();
  // Fixed per mount so the subscription isn't recreated every render.
  const [now] = useState(() => Date.now());
  const page = useQuery(api.placePage.forPlace, { organizerId: org, placeId, now });
  const { offline, retry } = useOffline(page === undefined);
  const title = t('manage.link.row');
  if (page === null) {
    return (
      <Page title={title}>
        <NotFound back={t('manage.shell.tab.place')} onBack={() => router.replace(`/manage/${org}/place` as Href)} />
      </Page>
    );
  }
  if (!page) return <Page title={title}>{offline ? <OfflineMessage onRetry={retry} /> : <PageSkeleton />}</Page>;
  return <LinkForm org={org} placeId={placeId} page={page} now={now} />;
}

const FAMILIES = ['pink', 'blue', 'violet', 'yellow', 'green', 'orange'] as const;
const HEX = /^#[0-9a-f]{6}$/i;

/**
 * The page's colour: our six as swatches, the Place's category's picked until it picks another ('' = that default), and
 * behind a small button its own colour, by the browser's picker (web) or as a hex value. A swatch shows the ground the
 * page will get (`softTone`), not the colour itself.
 */
function ColorChoice({ value, onChange, categories }: { value: string; onChange: (color: string) => void; categories: readonly string[] }) {
  const preset = FAMILIES.find((f) => categoryColors[f].strong.toLowerCase() === value.toLowerCase());
  const fallback = FAMILIES.find((f) => categoryColors[f] === categoryColor(categories)) ?? 'pink';
  // Its own colour is in play once one is set that is none of ours, or once the Place asked for the field.
  const [custom, setCustom] = useState(!!value && !preset);
  const picked = custom ? undefined : (preset ?? fallback);
  const valid = HEX.test(value.trim());
  return (
    <Section title={t('manage.link.color')} footer={t('manage.link.colorWhy')}>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.xs, padding: space.lg }}>
        {FAMILIES.map((f) => (
          <Touchable
            key={f}
            accessibilityRole="radio"
            accessibilityLabel={t(`manage.link.colors.${f}`)}
            accessibilityState={{ checked: picked === f }}
            onPress={() => {
              setCustom(false);
              // The category's own colour is "no colour picked": it then follows the category.
              onChange(f === fallback ? '' : categoryColors[f].strong);
            }}
            style={{ flex: 1, maxWidth: touchTarget, aspectRatio: 1, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: categoryColors[f].soft, borderWidth: picked === f ? outlinedField.focusLine : 0, borderColor: colors.label }}>
            {picked === f ? <Icon name="check" size="body" color={onSoft.label} /> : null}
          </Touchable>
        ))}
      </View>
      {custom ? (
        <Appear>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {/* The browser's own picker, in front of the value it writes; a phone types the value. */}
            {process.env.EXPO_OS === 'web'
              ? createElement('input', {
                  type: 'color',
                  'aria-label': t('manage.link.colorPick'),
                  value: valid ? value.trim() : categoryColors[fallback].strong,
                  onChange: (e: { target: { value: string } }) => onChange(e.target.value.toUpperCase()),
                  style: { width: touchTarget, height: touchTarget, marginLeft: space.lg, padding: 0, border: 0, background: 'none', cursor: 'pointer' },
                })
              : null}
            <View style={{ flex: 1 }}>
              <Field label={t('manage.link.colorOwn')} value={value} onChangeText={onChange} autoCapitalize="characters" maxLength={7} placeholder={t('manage.link.colorExample')} hint={t('manage.link.colorHint')} />
            </View>
          </View>
        </Appear>
      ) : (
        <Button variant="plain" tone="secondaryLabel" label={t('manage.link.colorCustom')} onPress={() => setCustom(true)} style={{ alignSelf: 'flex-start' }} />
      )}
    </Section>
  );
}

const KINDS = LINK_KINDS.map((value) => ({ value, label: t(`placeLink.links.${value}`) }));
const TOPS = LEADS.map((value) => ({ value, label: t(`manage.link.lead.${value}`) }));

/**
 * One link, new or to change: its kind, its words when the kind has none of ours, where it leads. For one that is on
 * the list already also its place in the order, and the way off the list.
 */
function LinkSheet({ link, at, of, onApply, onMove, onRemove, onClose }: { link: PageLink | null; at: number; of: number; onApply: (link: PageLink) => void; onMove: (by: -1 | 1) => void; onRemove: () => void; onClose: () => void }) {
  const [kind, setKind] = useState<LinkKind>(link?.kind ?? 'menu');
  const [label, setLabel] = useState(link?.label ?? '');
  const [url, setUrl] = useState(link?.url ?? '');
  const own = kind === 'custom';
  const address = url.trim();
  const ready = isUrl(address) && (!own || label.trim().length >= 2);
  return (
    <SheetHost onClose={onClose}>
      <Sheet
        title={t(link ? 'manage.link.sheet.edit' : 'manage.link.sheet.add')}
        onClose={onClose}
        footnote={t('manage.link.sheet.note')}
        actions={
          <>
            <Button
              label={t('common.apply')}
              disabled={!ready}
              onPress={() => {
                onApply({ id: link?.id ?? newLinkId(), kind, ...(own && { label: label.trim() }), url: address });
                onClose();
              }}
            />
            {link ? (
              <Button
                variant="plain"
                tone="destructive"
                label={t('common.remove')}
                onPress={() => {
                  onRemove();
                  onClose();
                }}
              />
            ) : null}
          </>
        }>
        <ChoiceChips single options={KINDS} value={[kind]} onChange={([next]) => (next ? setKind(next) : undefined)} />
        {/* What a profile will look like, as soon as the address says where it is. */}
        {kind === 'social' ? (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {isUrl(address) ? t('manage.link.sheet.socialIs', { name: siteName(address) }) : t('manage.link.sheet.socialHint')}
          </ThemedText>
        ) : null}
        <Section>
          {own ? <Field label={t('manage.link.sheet.label')} value={label} onChangeText={setLabel} maxLength={LABEL_MAX} /> : null}
          <Field label={t('manage.link.sheet.url')} value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" maxLength={500} placeholder={t('manage.link.sheet.urlExample')} error={address && !isUrl(address) ? t('manage.error.badUrl') : undefined} />
        </Section>
        {link && of > 1 ? (
          <Section>
            {at > 0 ? <ListRow icon="chevronDown" title={t('manage.link.sheet.up')} accessory={null} onPress={() => onMove(-1)} /> : null}
            {at < of - 1 ? <ListRow icon="chevronDown" title={t('manage.link.sheet.down')} accessory={null} onPress={() => onMove(1)} /> : null}
          </Section>
        ) : null}
      </Sheet>
    </SheetHost>
  );
}

/** The form, mounted once the settings are there: its fields start from them. */
function LinkForm({ org, placeId, page, now }: { org: string; placeId: string; page: Settings; now: number }) {
  const router = useRouter();
  const toast = useToast();
  const save = useMutation(api.placePage.save);
  const uploadUrl = useMutation(api.manage.generateImageUploadUrl);
  const { run, busy, error, fail } = useRun();
  const [handle, setHandle] = useState(page.handle ?? page.suggested ?? '');
  const [color, setColor] = useState(page.color ?? '');
  const [line, setLine] = useState(page.line ?? '');
  const [lead, setLead] = useState<Lead>(page.lead);
  const [links, setLinks] = useState<PageLink[]>(page.links);
  // undefined: as saved. null: taken off. An id: a new upload, shown from `picked` until it is saved.
  const [logo, setLogo] = useState<{ id: Id<'_storage'> | null; uri: string | null }>();
  const [uploading, setUploading] = useState(false);
  // Which link the sheet holds: its id, 'new', or none.
  const [editing, setEditing] = useState<string>();
  const free = useQuery(api.placePage.handleState, handle && handle !== page.handle ? { organizerId: org, placeId, handle } : 'skip');

  const path = page.handle ? `/@${page.handle}` : null;
  const shown = (p: string) => publicUrl(p).replace(/^https?:\/\//, '');
  const { view = 0, followed = 0, follow: _taps, ...rest } = page.hits;
  const tapped = Object.values(rest).reduce((sum, n) => sum + n, 0);
  const logoUri = logo ? logo.uri : page.logo;

  const pickLogo = async () => {
    // Picked outside `run`: closing the picker is not a success.
    const file = await pickImage().catch((e) => void fail(errorText(e)));
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return fail(t('manage.shell.image.badType'));
    if (file.size > MAX_IMAGE_BYTES) return fail(t('manage.shell.image.tooBig'));
    setUploading(true);
    await run(async () => setLogo({ id: (await file.upload(await uploadUrl({ organizerId: org }))) as Id<'_storage'>, uri: file.uri }));
    setUploading(false);
  };
  const submit = () =>
    void run(
      () => save({ organizerId: org, placeId, handle, color: color.trim() || null, line: line.trim() || null, lead, links, ...(logo && { logoId: logo.id }) }),
      t('manage.link.saved'),
    );
  const index = links.findIndex((l) => l.id === editing);
  const move = (by: -1 | 1) => {
    const next = [...links];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setLinks(next);
  };

  // The page as it will be, from what the form holds right now.
  const preview = { ...page.view, handle: handle || (page.handle ?? ''), preview: false, color: /^#[0-9a-f]{6}$/i.test(color.trim()) ? color.trim() : null, line: line.trim() || null, lead, logo: logoUri, links, bookingUrl: page.bookingUrl, phone: page.phone } as LinkPlace;
  const handleHint =
    !handle ? t('manage.link.handleEmpty')
    : handle === page.handle ? t('manage.link.handleHint', { link: shown(`/@${handle}`) })
    : free === 'free' ? t('manage.link.handleFree', { link: shown(`/@${handle}`) })
    : undefined;
  const handleError = handle && handle !== page.handle && free && free !== 'free' ? t(free === 'taken' ? 'manage.error.handleTaken' : 'manage.error.badHandle') : undefined;

  return (
    <>
      <FormScreen
        title={t('manage.link.row')}
        submitLabel={t('common.save')}
        busy={busy}
        disabled={uploading}
        error={error}
        onSubmit={submit}
        asideTitle={t('manage.link.previewTitle')}
        aside={
          // The Place's page as guests get it. Nothing in it can be tapped: it is a picture of the page, changed by the form.
          <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ gap: space.xl, padding: space.md, borderRadius: radius.xxl, borderCurve: 'continuous', borderWidth: outlinedField.line, borderColor: colors.separator, backgroundColor: colors.background, overflow: 'hidden' }}>
            <PlaceLinkBody place={preview} now={now} still />
          </View>
        }>
        {/* What it brought comes first: the reason to spend a minute on the rest. */}
        {path ? (
          <View style={{ gap: space.sm }}>
            <SectionHeader
              title={t('manage.link.hits')}
              accessory={
                <ThemedText variant="subhead" tone="secondaryLabel">
                  {t('manage.link.range')}
                </ThemedText>
              }
            />
            {/* The first view turns the sentence into the numbers. */}
            <Swap id={view > 0 ? 'numbers' : 'none'}>
              {view > 0 ? (
                <StatTiles>
                  <StatTile value={view} label={t('manage.link.views')} />
                  <StatTile value={tapped} label={t('manage.link.taps')} />
                  <StatTile value={followed} label={t('manage.link.follows')} />
                </StatTiles>
              ) : (
                <Card style={{ minHeight: touchTarget * 1.5, justifyContent: 'center' }}>
                  <ThemedText tone="secondaryLabel">{t(page.published ? 'manage.link.noHits' : 'manage.link.rowNotLive')}</ThemedText>
                </Card>
              )}
            </Swap>
          </View>
        ) : null}

        <Section title={t('manage.link.link')} footer={t('manage.link.linkWhy')}>
          <Field label={t('manage.link.handle')} value={handle} onChangeText={(v) => setHandle(v.toLowerCase().replace(/^@/, ''))} autoCapitalize="none" maxLength={30} hint={handleHint} error={handleError} />
          {path ? (
            <>
              {/* Before the Place is live the page is the team's alone: the row says so, and it opens the preview. */}
              <ListRow icon="eye" title={t(page.published ? 'manage.link.open' : 'manage.link.preview')} subtitle={page.published ? undefined : t('manage.link.rowNotLive')} href={path as Href} />
              <ListRow
                icon="copy"
                title={t('manage.link.copy')}
                accessory={null}
                onPress={async () => {
                  if (await copyLink(path)) toast.show(t('manage.link.copied'));
                }}
              />
            </>
          ) : null}
        </Section>

        <Section title={t('manage.link.look')} footer={t('manage.link.lookWhy')}>
          <ListRow
            leading={
              <View style={{ width: avatar.size.lg, height: avatar.size.lg, borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' }}>
                {logoUri ? <Photo uri={logoUri} frame={1} /> : <Icon name="image" size="body" color={colors.secondaryLabel} />}
              </View>
            }
            title={t(uploading ? 'manage.shell.image.uploading' : logoUri ? 'manage.link.logoChange' : 'manage.link.logo')}
            subtitle={t('manage.link.logoHint')}
            onPress={uploading ? undefined : pickLogo}
          />
          {logoUri ? <ListRow icon="trash" title={t('manage.link.logoRemove')} accessory={null} onPress={() => setLogo({ id: null, uri: null })} /> : null}
          <Field label={t('manage.link.line')} value={line} onChangeText={setLine} maxLength={LINE_MAX} placeholder={t('manage.link.lineExample')} />
        </Section>
        <ColorChoice value={color} onChange={setColor} categories={page.view.categories} />

        <Section title={t('manage.link.top')} footer={t('manage.link.topWhy')}>
          <SegmentedRow options={TOPS} value={lead} onChange={setLead} />
        </Section>

        <Section title={t('manage.link.links')} footer={t('manage.link.linksWhy')}>
          {links.map((l) => {
            const taps = page.hits[`l:${l.id}`];
            return (
              <ListRow
                key={l.id}
                // A profile shows as its platform's logo here too, as on the page.
                {...(l.kind === 'social' ? { leading: <SocialMark url={l.url} color={colors.label} /> } : { icon: LINK_ICONS[l.kind] ?? 'link' })}
                title={linkLabel(l)}
                subtitle={l.url.replace(/^https?:\/\//, '')}
                trailing={
                  taps ? (
                    <ThemedText variant="subhead" tone="secondaryLabel" style={{ fontVariant: ['tabular-nums'] }}>
                      {t('manage.link.linkTaps', { count: taps })}
                    </ThemedText>
                  ) : undefined
                }
                onPress={() => setEditing(l.id)}
              />
            );
          })}
          {links.length < MAX_LINKS ? <ListRow icon="add" title={t('manage.link.add')} accessory={null} onPress={() => setEditing('new')} /> : null}
        </Section>

        {/* The next steps that bring guests onto the page; each is done or one tap away. */}
        {path ? (
          <Section title={t('manage.link.more')}>
            <ListRow
              icon={view > 0 ? 'checked' : 'unchecked'}
              title={t('manage.link.todo.bio')}
              subtitle={t(view > 0 ? 'manage.link.todo.bioDone' : 'manage.link.todo.bioHint')}
              accessory={null}
              onPress={async () => {
                if (await copyLink(path)) toast.show(t('manage.link.copied'));
              }}
            />
            {page.published ? <ListRow icon="qr" title={t('manage.link.todo.sign')} subtitle={t('manage.link.todo.signHint')} onPress={() => router.push(`/manage/${org}/sign/${placeId}` as Href)} /> : null}
            {page.view.events.length === 0 ? <ListRow icon="calendar" title={t('manage.link.todo.event')} subtitle={t('manage.link.todo.eventHint')} onPress={() => router.push(`/manage/${org}/event/new` as Href)} /> : null}
          </Section>
        ) : null}
        {path ? (
          <Card style={{ alignItems: 'center', gap: space.md }}>
            <QrCode value={publicUrl(path)} label={t('manage.link.qr', { link: shown(path) })} />
            <ThemedText variant="headline" selectable>
              {shown(path)}
            </ThemedText>
          </Card>
        ) : null}
      </FormScreen>
      {editing ? (
        <LinkSheet
          key={editing}
          link={links[index] ?? null}
          at={index}
          of={links.length}
          onApply={(link) => setLinks(index < 0 ? [...links, link] : links.map((l) => (l.id === link.id ? link : l)))}
          onMove={move}
          onRemove={() => setLinks(links.filter((l) => l.id !== editing))}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
    </>
  );
}
