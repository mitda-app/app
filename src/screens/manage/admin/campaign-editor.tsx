// The editor of a brand-funded campaign (docs/tech/CAMPAIGNS.md), new and existing: the pane beside the list at the
// desk, a pushed page on a phone (campaigns.tsx). Built like a curated list's editor (guides.tsx).
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { lookProblem, placesMax } from '@convex/lib/campaign';
import { CampaignLogo, type CampaignLook } from '@/components/campaign';
import { Chip } from '@/components/chip';
import { ChoiceChips, DateTimeField, Field, ListRow, Section, SwitchRow, useLeaveGuard, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { Sheet, SheetHost } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { radius, space, stubMaxScale } from '@/constants/theme';
import { useKept } from '@/hooks/use-kept';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatWeekdays } from '@/utils/format';
import { endOfDay, fromHHMM, toHHMM } from '@/utils/manage-dates';
import { errorCode, errorKey, errorText } from '@/utils/manage-error';
import { IMAGE_TYPES, MAX_IMAGE_BYTES, pickImage } from '@/utils/pick-image';
import { copyLink } from '@/utils/share';

import { WEEKDAYS } from '../content/shared';
import { useBinned } from '../bin';
import { DangerButton, NotFound, SegmentedRow, Submit as InlineSubmit } from '../page';
import { useRowAction } from './actions';
import { dots, ListSkeleton, MoreRow, PaneHead, Submit, ThumbIcon, useShown, useWide, type PaneProps } from './panes';

type Campaign = NonNullable<FunctionReturnType<typeof api.campaigns.adminGet>>;
type Status = Campaign['status'];
type Age = 0 | 16 | 18;
// Numbers typed as text stay text until they are sent; times of day travel through `DateTimeField` as ms on one day.
type Form = {
  brand: string;
  line: string;
  color: string;
  onColor: string;
  accent: string;
  title: string;
  size: number;
  perk: string;
  perkFree: string;
  /** undefined = not answered yet (a new campaign): nobody guesses whether a round holds alcohol. */
  age: Age | undefined;
  weekdays: number[];
  fromTime: number | undefined;
  toTime: number | undefined;
  fromDate: number | undefined;
  toDate: number | undefined;
  rounds: string;
  perPlace: string;
  delivery: 'brand' | 'us';
};

export const g = (key: string, options?: Record<string, unknown>) => t(`campaign.admin.${key}`, options);
/** The backend's codes in this page's words ('bad limit' and 'bad tiers' mean a deal's fields elsewhere), else the dashboard's. */
const errorOf = (e: unknown) => g(`error.${errorKey(errorCode(e))}`, { defaultValue: errorText(e) });

const STATUSES = (['draft', 'open', 'closed'] as const).map((value) => ({ value, label: g(`status.${value}`) }));
export const statusBadge = (status: Status): BadgeSpec => ({ label: g(`status.${status}`), tone: status === 'open' ? 'live' : status === 'draft' ? 'muted' : 'default' });
/** "ab 4: Eine Runde Helles" */
export const roundText = (c: { minGroupSize: number; perk: string }) => g('round', { count: c.minGroupSize, perk: c.perk });

const SIZES = [2, 3, 4, 5, 6, 8, 10, 12];
// The deal form's own question and answers (docs/tech/AGE.md): 0 = no alcohol, sent as no age.
const AGES = ([0, 16, 18] as const).map((value) => ({ value, label: t(`manage.content.alcohol.${value}`) }));
const count = (text: string) => (/^\d{1,5}$/.test(text.trim()) && Number(text) >= 1 && Number(text) <= 10_000 ? Number(text) : undefined);
const hex = (text: string) => text.trim().toUpperCase();

const formOf = (c: Campaign | undefined, now: number): Form => ({
  brand: c?.look.name ?? '',
  line: c?.line ?? '',
  color: c?.look.color ?? '',
  onColor: c?.look.onColor ?? '',
  accent: c?.look.accent ?? '',
  title: c?.title ?? '',
  size: c?.minGroupSize ?? 4,
  perk: c?.perk ?? '',
  perkFree: c?.perkAlcoholFree ?? '',
  age: c ? (c.ageMin === 16 || c.ageMin === 18 ? c.ageMin : 0) : undefined,
  weekdays: c?.validWeekdays ?? [],
  fromTime: c?.validFromTime ? fromHHMM(c.validFromTime, now) : undefined,
  toTime: c?.validToTime ? fromHHMM(c.validToTime, now) : undefined,
  fromDate: c?.validFromDate,
  toDate: c?.validToDate,
  rounds: c ? String(c.rounds) : '',
  perPlace: c ? String(c.perPlace) : '',
  delivery: c?.delivery ?? 'brand',
});

/** What `api.campaigns.save` gets, as the server will store it (trimmed), so "changed" is asked of this. */
const sent = (f: Form) => ({
  brand: f.brand.trim(),
  line: f.line.trim() || undefined,
  color: hex(f.color),
  onColor: hex(f.onColor),
  accent: hex(f.accent),
  title: f.title.trim(),
  minGroupSize: f.size,
  perk: f.perk.trim(),
  // The round without alcohol only exists beside one with (the server refuses it without an age).
  perkAlcoholFree: (f.age && f.perkFree.trim()) || undefined,
  ageMin: f.age || undefined,
  validWeekdays: [...f.weekdays].sort(),
  validFromTime: f.fromTime === undefined ? undefined : toHHMM(f.fromTime),
  validToTime: f.toTime === undefined ? undefined : toHHMM(f.toTime),
  validFromDate: f.fromDate,
  // The last day counts in full.
  validToDate: f.toDate === undefined ? undefined : endOfDay(f.toDate),
  rounds: Number(f.rounds),
  perPlace: Number(f.perPlace),
  delivery: f.delivery,
});

/** The first thing a campaign still lacks, as a key of `needs`. */
function missing(f: Form) {
  const [rounds, perPlace] = [count(f.rounds), count(f.perPlace)];
  if (f.brand.trim().length < 2) return 'brand';
  if (lookProblem({ color: hex(f.color), onColor: hex(f.onColor), accent: hex(f.accent) })) return 'look';
  if (f.title.trim().length < 2) return 'title';
  if (f.perk.trim().length < 2) return 'perk';
  if (f.age === undefined) return 'age';
  if (f.fromDate === undefined || f.toDate === undefined || f.toDate < f.fromDate) return 'dates';
  if (!f.weekdays.length) return 'nights';
  if (!rounds || !perPlace || perPlace > rounds) return 'limit';
  return undefined;
}

/** The brand's three colours as guests will meet them: its text on its colour, its mark beside it. Colours are data here. */
function LookPreview({ look, mark, line }: { look: CampaignLook; mark: string; line?: string }) {
  return (
    <View style={{ padding: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: look.color }}>
        <CampaignLogo look={look} size="lg" />
        <View style={{ flex: 1, gap: space.xxs }}>
          <ThemedText variant="headline" style={{ color: look.onColor }}>
            {look.name}
          </ThemedText>
          {line ? (
            <ThemedText variant="subhead" style={{ color: look.onColor }}>
              {line}
            </ThemedText>
          ) : null}
        </View>
        <ThemedText variant="displayStub" maxFontSizeMultiplier={stubMaxScale} style={{ color: look.accent }}>
          {mark}
        </ThemedText>
      </View>
    </View>
  );
}

/** The venues that joined: the delivery list, with the goods' tick. A long list mounts its first rows only. */
function Joined({ campaign }: { campaign: Campaign }) {
  const act = useRowAction();
  const setStock = useMutation(api.campaigns.setStock);
  const { shown, rest, more } = useShown(campaign.joined);
  // The venue whose share is being changed (a refill), in its own sheet.
  const [sharing, setSharing] = useState<Campaign['joined'][number]>();
  const words = campaign.delivery === 'us' ? 'us' : 'brand';
  return (
    <Section title={g('joined')} footer={campaign.joined.length === 0 ? undefined : campaign.delivery === 'us' ? g('joinedUs') : g('joinedBrand', { brand: campaign.look.name })}>
      {campaign.joined.length === 0 ? <ListRow icon="store" title={g('joinedNone')} subtitle={g('places', { count: 0, max: campaign.placesMax })} /> : null}
      {shown.map((d) => (
        <ListRow
          key={d.dealId}
          leading={<ThumbIcon icon="store" />}
          title={d.placeName ?? g('noPlace')}
          subtitle={dots(g('rounds', { count: d.given, max: d.share }), d.stockOutAt ? g('stockOut') : null, formatWeekdays(d.validWeekdays))}
          badge={{ label: g(`dealStatus.${d.status}`), tone: d.status === 'active' ? 'live' : 'muted' }}
          href={d.organizerId ? (`/manage/admin/organizer/${d.organizerId}` as Href) : undefined}
          // The tick is the row's second control: a chip under the words, picked once the goods are there.
          below={
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <Chip
                label={g(`stock.${words}.${d.stockAt && !d.stockOutAt ? 'done' : 'open'}`)}
                selected={!!d.stockAt && !d.stockOutAt}
                onPress={() => void act(() => setStock({ dealId: d.dealId, done: !d.stockAt || !!d.stockOutAt }), t('manage.admin.saved'))}
              />
              <Chip label={g('share')} selected={false} onPress={() => setSharing(d)} />
            </View>
          }
        />
      ))}
      {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
      {sharing ? (
        <SheetHost onClose={() => setSharing(undefined)}>
          <ShareForm campaign={campaign} deal={sharing} onClose={() => setSharing(undefined)} />
        </SheetHost>
      ) : null}
    </Section>
  );
}

/** A refill: one venue's rounds, raised inside what the campaign has left. Sheet content. */
function ShareForm({ campaign, deal, onClose }: { campaign: Campaign; deal: Campaign['joined'][number]; onClose: () => void }) {
  const act = useRowAction();
  const setShare = useMutation(api.campaigns.setShare);
  const [count, setCount] = useState(String(deal.share));
  const free = campaign.rounds - campaign.joined.reduce((n, d) => n + d.share, 0);
  const n = Number(count);
  return (
    <Sheet
      title={g('shareTitle', { name: deal.placeName ?? g('noPlace') })}
      onClose={onClose}
      actions={<Button label={g('shareSave')} disabled={!(n > deal.given && n <= deal.share + free)} onPress={async () => void ((await act(() => setShare({ dealId: deal.dealId, count: n }), t('manage.admin.saved'))) && onClose())} />}
    >
      <Section>
        <Field label={g('shareLabel')} hint={g('shareHint', { given: deal.given, free })} value={count} onChangeText={(text) => setCount(text.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={5} />
      </Section>
    </Sheet>
  );
}

/**
 * We add a Place ourselves: search by name, a tap on a hit adds it on all of the campaign's nights. Published Places
 * that are not in yet; nothing to add to a draft (its deal would be live before the campaign is) or a full campaign.
 */
function AddPlace({ campaign }: { campaign: Campaign }) {
  const act = useRowAction();
  const add = useMutation(api.campaigns.adminJoin);
  const [search, setSearch] = useState('');
  // Asked once the typing pauses, as the event form's place search (quick-event.tsx `PlacePicker`).
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const on = q.length >= 2 && search.trim().length >= 2;
  const hits = useKept(useQuery(api.adminContent.places, q.length >= 2 ? { search: q } : 'skip'), q.length >= 2);
  const why = campaign.status === 'draft' ? g('addDraft') : campaign.full ? g('addFull') : null;
  if (why)
    return (
      <Section title={g('add')}>
        <ListRow icon="store" title={why} />
      </Section>
    );
  const inIt = new Set<string>(campaign.joined.map((d) => d.placeId));
  return (
    <Section title={g('add')} footer={g('addHint')}>
      <Field label={g('addSearch')} value={search} onChangeText={setSearch} autoCapitalize="none" maxLength={60} />
      {(on ? (hits ?? []) : [])
        .filter((p) => p.status === 'published' && !inIt.has(p._id))
        .slice(0, 5)
        .map((p) => (
          <Appear key={p._id}>
            <ListRow
              icon="add"
              title={p.name}
              subtitle={dots(p.address, p.organizerName ?? undefined)}
              onPress={() => void act(async () => (await add({ campaignId: campaign._id, placeId: p._id }), setSearch('')), g('added', { name: p.name }))}
            />
          </Appear>
        ))}
    </Section>
  );
}

function Editor({ campaign, swap, done }: { campaign?: Campaign } & Pick<PaneProps, 'swap' | 'done'>) {
  const wide = useWide();
  const toast = useToast();
  const act = useRowAction();
  const { busy, error, run } = useRun(errorOf);
  const picture = useRun();
  const save = useMutation(api.campaigns.save);
  const setStatus = useMutation(api.campaigns.setStatus);
  const remove = useMutation(api.campaigns.remove);
  const binned = useBinned();
  const uploadUrl = useMutation(api.campaigns.uploadUrl);
  const [now] = useState(() => Date.now());
  const [form, setForm] = useState(() => formOf(campaign, now));
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  // The logo as it will be saved: undefined keeps the stored one, null takes it away, an id is a fresh upload.
  const [logoId, setLogoId] = useState<Id<'_storage'> | null>();
  const [logo, setLogo] = useState(campaign?.look.logoUrl ?? null);
  const [uploading, setUploading] = useState(false);

  const args = sent(form);
  // Against what is stored now, so the desk's editor is clean again right after its save.
  const dirty = JSON.stringify(args) !== JSON.stringify(sent(formOf(campaign, now))) || logoId !== undefined;
  const allow = useLeaveGuard(dirty);
  const need = missing(form);
  const joined = campaign?.joined.length ?? 0;

  const look = { name: args.brand, color: args.color, onColor: args.onColor, accent: args.accent, logoUrl: logo };
  const typed = !!(form.color || form.onColor || form.accent);
  const problem = lookProblem(look);
  const timed = form.fromTime !== undefined || form.toTime !== undefined;
  const [rounds, perPlace] = [count(form.rounds), count(form.perPlace)];
  const sizes = [...new Set([...SIZES, form.size])].sort((a, b) => a - b).map((value) => ({ value, label: t('deal.tierShort', { count: value }) }));

  const upload = async () => {
    picture.setError(undefined);
    // Picked outside `run`: closing the picker is not a success.
    const file = await pickImage().catch((e) => void picture.fail(errorText(e)));
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return picture.fail(t('manage.shell.image.badType'));
    if (file.size > MAX_IMAGE_BYTES) return picture.fail(t('manage.shell.image.tooBig'));
    setUploading(true);
    await picture.run(async () => {
      setLogoId(await file.upload(await uploadUrl({})));
      setLogo(file.uri);
    });
    setUploading(false);
  };
  const submit = async () => {
    const { validFromDate, validToDate } = args;
    if (need || validFromDate === undefined || validToDate === undefined) return;
    let saved: Id<'campaigns'> | undefined;
    const ok = await run(async () => {
      saved = await save({ ...args, validFromDate, validToDate, id: campaign?._id, ...(logoId !== undefined && { logoId }) });
    }, t('manage.admin.saved'));
    if (!ok) return;
    // The logo is the stored one now: the form is no longer changed.
    setLogoId(undefined);
    if (!wide) allow();
    if (!campaign && saved && wide) swap(saved);
    else done();
  };

  return (
    <>
      <PaneHead
        leading={campaign ? <CampaignLogo look={campaign.look} size="lg" /> : <ThumbIcon icon="deal" />}
        title={campaign?.look.name || g('new')}
        line={campaign ? dots(roundText(campaign), g('places', { count: joined, max: campaign.placesMax })) : g('newHint')}
        badge={campaign ? statusBadge(campaign.status) : undefined}
      />
      {campaign ? (
        // What saves at once stands apart from the form below, which waits for its Save.
        <Section footer={g(`statusHint.${campaign.status}`)}>
          <SegmentedRow options={STATUSES} value={campaign.status} onChange={(status) => void act(() => setStatus({ id: campaign._id, status }), g(`statusSet.${status}`))} />
          <ListRow
            icon="copy"
            title={g('report')}
            accessory={null}
            onPress={async () => {
              if (await copyLink(`/campaign/${campaign.reportToken}`)) toast.show(t('manage.shell.linkCopied'));
            }}
          />
        </Section>
      ) : null}

      <Section title={g('brand')}>
        <Field label={g('name')} value={form.brand} onChangeText={(brand) => set({ brand })} maxLength={60} />
        <Field label={g('line')} hint={g('lineHint')} value={form.line} onChangeText={(line) => set({ line })} maxLength={60} />
      </Section>
      <Section title={g('logo')} footer={g('logoHint')}>
        <View style={{ padding: space.lg, gap: space.md }}>
          {logo ? (
            <Appear>
              <CampaignLogo look={{ ...look, logoUrl: logo }} size="lg" />
            </Appear>
          ) : null}
          <InlineSubmit variant="tonal" icon="image" label={t('manage.shell.image.upload')} busyLabel={t('manage.shell.image.uploading')} onPress={upload} busy={uploading} disabled={busy} error={picture.error}>
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('manage.shell.image.uploadHint')}
            </ThemedText>
          </InlineSubmit>
        </View>
        {logo ? (
          <DangerButton
            label={t('manage.shell.image.remove')}
            onPress={() => {
              setLogoId(null);
              setLogo(null);
            }}
          />
        ) : null}
      </Section>
      {/* The footnote says what is wrong while typing, in the server's own check; the swatch shows once all three are colours. */}
      <Section title={g('colours')} footer={typed && problem ? g(`look.${errorKey(problem)}`) : g('coloursHint')}>
        <Field label={g('color')} value={form.color} onChangeText={(color) => set({ color })} placeholder="#" autoCapitalize="characters" maxLength={7} />
        <Field label={g('onColor')} value={form.onColor} onChangeText={(onColor) => set({ onColor })} placeholder="#" autoCapitalize="characters" maxLength={7} />
        <Field label={g('accent')} value={form.accent} onChangeText={(accent) => set({ accent })} placeholder="#" autoCapitalize="characters" maxLength={7} />
        {problem === 'bad colours' ? null : <LookPreview look={look} mark={t('deal.tierShort', { count: form.size })} line={args.line ?? args.perk} />}
      </Section>

      <Section title={g('theRound')}>
        <Field label={g('dealTitle')} value={form.title} onChangeText={(title) => set({ title })} placeholder={g('dealTitlePlaceholder')} maxLength={80} />
        <Field label={g('perk')} value={form.perk} onChangeText={(perk) => set({ perk })} placeholder={g('perkPlaceholder')} maxLength={120} />
      </Section>
      <Section title={t('manage.content.groupSize')}>
        <ChoiceChips single options={sizes} value={[form.size]} onChange={([size]) => size !== undefined && set({ size })} />
      </Section>
      <Section title={t('manage.content.alcoholQuestion')} footer={t('manage.content.alcoholHint')}>
        <ChoiceChips single options={AGES} value={form.age === undefined ? [] : [form.age]} onChange={([age]) => age !== undefined && set({ age })} />
      </Section>
      {form.age ? (
        <Appear>
          <Section>
            <Field label={g('perkFree')} hint={g('perkFreeHint')} value={form.perkFree} onChangeText={(perkFree) => set({ perkFree })} placeholder={g('perkFreePlaceholder')} maxLength={120} />
          </Section>
        </Appear>
      ) : null}

      <Section title={g('frame')}>
        <DateTimeField label={t('manage.content.fromDate')} mode="date" value={form.fromDate} onChange={(fromDate) => set({ fromDate })} />
        <DateTimeField label={t('manage.content.toDate')} mode="date" value={form.toDate} onChange={(toDate) => set({ toDate })} error={form.fromDate !== undefined && form.toDate !== undefined && form.toDate < form.fromDate ? t('manage.error.badDates') : undefined} />
      </Section>
      <Section title={t('manage.content.weekdays')}>
        <ChoiceChips options={WEEKDAYS} value={form.weekdays} onChange={(weekdays) => set({ weekdays })} />
      </Section>
      <Section>
        <SwitchRow label={t('manage.content.timed')} value={timed} onValueChange={(on) => set({ fromTime: on ? fromHHMM('18:00', now) : undefined, toTime: on ? fromHHMM('22:00', now) : undefined })} />
        {timed ? <DateTimeField label={t('manage.content.fromTime')} mode="time" value={form.fromTime} onChange={(fromTime) => set({ fromTime })} /> : null}
        {timed ? <DateTimeField label={t('manage.content.toTime')} mode="time" value={form.toTime} onChange={(toTime) => set({ toTime })} /> : null}
      </Section>
      <Section title={g('roundsTitle')} footer={rounds && perPlace && perPlace <= rounds ? g('enough', { count: placesMax({ rounds, perPlace }) }) : undefined}>
        <Field label={g('roundsTotal')} value={form.rounds} onChangeText={(text) => set({ rounds: text })} keyboardType="number-pad" maxLength={5} />
        <Field label={g('perPlace')} value={form.perPlace} onChangeText={(text) => set({ perPlace: text })} keyboardType="number-pad" maxLength={5} />
      </Section>

      {/* Two options with a sentence each: rows, the picked one ticked. */}
      <Section title={g('delivery')}>
        {(['brand', 'us'] as const).map((way) => {
          const picked = form.delivery === way;
          return (
            <ListRow
              key={way}
              leading={<ThumbIcon icon={way === 'brand' ? 'store' : 'walk'} />}
              title={g(way === 'brand' ? 'deliveryBrand' : 'deliveryUs')}
              subtitle={g(way === 'brand' ? 'deliveryBrandHint' : 'deliveryUsHint')}
              trailing={picked ? <Icon name="check" size="inline" /> : undefined}
              accessory={null}
              accessibilityRole="checkbox"
              selected={picked}
              onPress={() => set({ delivery: way })}
            />
          );
        })}
      </Section>

      {campaign ? <Joined campaign={campaign} /> : null}
      {campaign ? <AddPlace campaign={campaign} /> : null}

      {!campaign ? null : joined > 0 ? (
        // Why there is no delete: the server refuses it too ('campaign joined').
        <ThemedText variant="caption" tone="secondaryLabel">
          {g('noDelete')}
        </ThemedText>
      ) : (
        <DangerButton
          label={g('delete')}
          onPress={() =>
            confirm({
              title: g('deleteConfirm', { name: campaign.look.name }),
              body: t('bin.body'),
              action: g('delete'),
              onConfirm: async () => {
                if (!(await run(() => remove({ id: campaign._id }), (r) => void binned(r)))) return;
                allow();
                done(true);
              },
            })
          }
        />
      )}

      <Submit label={t('common.save')} busy={busy} disabled={!!need || !dirty || uploading} error={error} note={need ? g(`needs.${need}`) : joined > 0 && dirty ? g('savesAll') : undefined} onPress={submit} />
    </>
  );
}

/** One campaign (`id`, or `new`): beside the list at the desk, a pushed page on a phone. */
export function CampaignPane({ id, swap, done }: PaneProps) {
  const isNew = id === 'new';
  const campaign = useQuery(api.campaigns.adminGet, isNew ? 'skip' : { id });
  if (!isNew && campaign === undefined) return <ListSkeleton rows={4} thumb={false} />;
  if (!isNew && !campaign) return <NotFound back={g('title')} onBack={() => done(true)} />;
  // Mounted once loaded, so the fields start from the stored values.
  return <Editor key={id} campaign={campaign ?? undefined} swap={swap} done={done} />;
}
