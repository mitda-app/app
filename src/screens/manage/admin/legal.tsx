// Admin → Mehr → Rechtstexte (docs/tech/LEGAL.md "Changing a text"): every text, a new version of each, and which
// partners and accounts know about changed terms and agreed.
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import type { Href } from 'expo-router';
import { useState } from 'react';

import { api } from '@convex/_generated/api';
import { gistProblem } from '@convex/lib/legalGist';
import { apply } from '@convex/lib/legalProposals';
import { changedSections, firstDay, LEGAL_DOCS, longDate, startOf, SUMMARY_MAX, versionDate, type LegalDoc } from '@convex/lib/terms';
import { MIN } from '@convex/lib/time';
import { Button } from '@/components/button';
import { DateTimeField, Field, ListRow, Section, SwitchRow, ThumbIcon, useLeaveGuard } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { toYmd } from '@/utils/manage-dates';

import { DangerButton, NotFound } from '../page';
import { ItemList } from './list';
import { AdminScreen, Dock, dots, ListOrDetail, ListSkeleton, PaneHead, Submit, useSelection, type PaneProps } from './panes';
import { useOpenThing } from './thing';

type Stored = FunctionReturnType<typeof api.legal.adminGet>;
type Partner = FunctionReturnType<typeof api.legal.partners>[number];

const a = (key: string, options?: Record<string, unknown>) => t(`manage.legal.${key}`, options);
const path = (id: string) => `/manage/admin/legal/${id}`;
const isDoc = (id: string): id is LegalDoc => (LEGAL_DOCS as readonly string[]).includes(id);
const iconOf = (doc: LegalDoc) => (doc === 'partners' ? 'partnerTerms' : 'terms');
const useClock = () => queryClock(useNow(MIN), MIN);
/** With a soft hyphen: on a phone the long names break into words, never mid-syllable. */
const heading = (doc: LegalDoc) => a(`docs.${doc}`).replace('bedingungen', '­bedingungen');
/** Midnight on this device for the date field, which works in the device's time. */
const localDay = (ymd: string) => new Date(`${ymd}T00:00:00`).getTime();

const partnerLine = (p: Partner) =>
  p.state === 'told'
    ? a(`partner.${p.how}`, { date: longDate(p.from ?? 0, 'de') })
    : p.state === 'gate'
      ? a('partner.gate', { date: longDate(p.from ?? 0, 'de') })
      : a(p.bounced ? 'partner.bounced' : 'partner.open');

/** Who has yet to agree to the newest Partnerbedingungen, who nobody reached first; the rest as a count. */
function Partners() {
  const open = useOpenThing();
  const rows = useKept(useQuery(api.legal.partners, { now: useClock() }));
  if (!rows) return <ListSkeleton rows={3} thumb={false} />;
  const waiting = rows.filter((p) => p.state !== 'yes' && p.state !== 'new');
  const count = (state: Partner['state']) => rows.filter((p) => p.state === state).length;
  return (
    <Section title={a('partners')} footer={a('partnersHint')}>
      <ListRow icon="checked" title={a('partner.yes', { count: count('yes'), all: rows.length - count('new') })} subtitle={count('new') ? a('partner.new', { count: count('new') }) : undefined} />
      {waiting.map((p) => (
        <ListRow key={p._id} icon={p.state === 'open' ? 'warning' : p.state === 'gate' ? 'block' : 'time'} title={p.name} subtitle={partnerLine(p)} accessibilityRole="link" onPress={() => open({ kind: 'venue', id: p._id, title: p.name })} />
      ))}
    </Section>
  );
}

/** How the accounts stand with the newest Nutzungsbedingungen: counts only, nobody is called about it. */
function Accounts() {
  const n = useKept(useQuery(api.legal.accounts, { now: useClock() }));
  if (!n) return <ListSkeleton rows={3} thumb={false} />;
  const rows = [
    ['told', 'time'],
    ['open', 'warning'],
    ['gate', 'block'],
  ] as const;
  return (
    <Section title={a('partners')} footer={[a('accountsHint'), n.more ? a('accountsMore', { count: n.all }) : null].filter(Boolean).join(' ')}>
      <ListRow icon="checked" title={a('account.yes', { count: n.yes, all: n.all })} />
      {rows.map(([state, icon]) => (n[state] ? <ListRow key={state} icon={icon} title={a(`account.${state}`, { count: n[state] })} /> : null))}
    </Section>
  );
}

function Editor({ doc, stored, onClose }: { doc: LegalDoc; stored: Stored; onClose: () => void }) {
  const { newest, start } = stored;
  const draft = stored.draft;
  const from = draft ?? start;
  const [first] = useState(() => localDay(firstDay(doc, newest.version, Date.now())));
  const [initial] = useState(() => ({ text: from?.text ?? newest.text, de: from?.de ?? '', en: from?.en ?? '', gistDe: from?.gistDe ?? '', gistEn: from?.gistEn ?? '', at: Math.max(first, draft ? localDay(draft.version) : 0) }));
  const [form, setForm] = useState(initial);
  const [saved, setSaved] = useState(initial);
  // The text the short words were made for: changed since, they are worth another look.
  const [summed, setSummed] = useState(initial.gistDe ? initial.text : null);
  const [announce, setAnnounce] = useState(true);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const allow = useLeaveGuard(dirty);
  const { busy, error, run } = useRun();
  const write = useAction(api.legal.write);
  const saveDraft = useMutation(api.legal.saveDraft);
  const dropDraft = useMutation(api.legal.dropDraft);
  const publish = useMutation(api.legal.publish);
  const args = { doc, version: toYmd(form.at), text: form.text, de: form.de, en: form.en, gistDe: form.gistDe, gistEn: form.gistEn };
  const sections = changedSections(newest.online ? newest.text : '', form.text);
  const proposals = (useQuery(api.legal.proposals, { doc }) ?? []).map((p) => ({ ...p, next: apply(form.text, p) })).filter((p) => p.next !== form.text);

  const filled = !!form.de.trim() && !!form.en.trim() && !gistProblem(form);
  /** The model writes the short words; whoever publishes reads them first. Without it (switched off, no answer) they are typed. */
  const sum = () =>
    run(async () => {
      const text = form.text;
      set(await write({ doc, text }));
      setSummed(text);
    }, a('summed'));

  const send = () =>
    confirm({
      title: a('publishAsk', { name: a(`docs.${doc}`), date: versionDate(args.version, 'de') }),
      body: a(`publishBody.${doc === 'privacy' && !announce ? 'quiet' : doc}`),
      action: a('publish'),
      destructive: false,
      onConfirm: async () => {
        if (await run(() => publish({ ...args, after: newest.version, announce }), a('published'))) {
          allow();
          onClose();
        }
      },
    });

  return (
    <>
      <PaneHead leading={<ThumbIcon icon={iconOf(doc)} />} title={heading(doc)} line={a('writing')} />
      {proposals.length ? (
        <Section title={a('suggestions')} footer={a('suggestionsHint')}>
          {proposals.map(({ title, why, next }) => (
            <ListRow
              key={title}
              icon="edit"
              title={title}
              subtitle={next === null ? a('unfit') : why}
              trailing={next === null ? undefined : <Button variant="tonal" label={a('take')} disabled={busy} onPress={() => void run(async () => set({ text: next }), a('taken'))} />}
            />
          ))}
        </Section>
      ) : null}
      <Section title={a('text')} footer={a('textHint')}>
        <Field label={a('text')} hideLabel value={form.text} onChangeText={(text) => set({ text })} multiline />
      </Section>
      <ThemedText tone="secondaryLabel">{sections.length ? a('changed', { sections: sections.join(', ') }) : a('unchanged')}</ThemedText>
      <Section title={t('legal.gist')} footer={a('gistHint')}>
        <Field label={a('de')} value={form.gistDe} onChangeText={(gistDe) => set({ gistDe })} multiline />
        <Field label={a('en')} value={form.gistEn} onChangeText={(gistEn) => set({ gistEn })} multiline />
        {filled ? <ListRow icon="ai" title={a('sumAgain')} subtitle={summed !== null && summed !== form.text ? a('stale') : undefined} accessory={null} onPress={busy || !sections.length ? undefined : () => void sum()} /> : null}
      </Section>
      <Section title={a('what')} footer={a('whatHint')}>
        <Field label={a('de')} value={form.de} onChangeText={(de) => set({ de })} multiline maxLength={SUMMARY_MAX} />
        <Field label={a('en')} value={form.en} onChangeText={(en) => set({ en })} multiline maxLength={SUMMARY_MAX} />
      </Section>
      <Section footer={doc === 'partners' || doc === 'terms' ? a('startHint') : undefined}>
        <DateTimeField label={a('start')} value={form.at} min={first} onChange={(at) => set({ at })} mode="date" />
        {doc === 'privacy' ? <SwitchRow icon="bell" label={a('announce')} hint={a('announceHint')} value={announce} onValueChange={setAnnounce} /> : null}
      </Section>
      {draft ? (
        <DangerButton
          label={a('drop')}
          onPress={() =>
            confirm({
              title: a('dropAsk'),
              action: a('drop'),
              onConfirm: async () => {
                if (await run(() => dropDraft({ doc }), a('dropped'))) {
                  allow();
                  onClose();
                }
              },
            })
          }
        />
      ) : null}
      <Submit label={a(filled ? 'publish' : 'sum')} busyLabel={filled ? undefined : a('summing')} icon={filled ? undefined : 'ai'} busy={busy} error={error} disabled={!sections.length} onPress={filled ? send : () => void sum()}>
        <Button
          variant="tonal"
          label={a('saveDraft')}
          disabled={busy || !dirty}
          onPress={() => void run(async () => (await saveDraft(args), setSaved(form)), t('manage.admin.saved'))}
        />
      </Submit>
    </>
  );
}

function Doc({ doc }: { doc: LegalDoc }) {
  const stored = useQuery(api.legal.adminGet, { doc });
  const [writing, setWriting] = useState(false);
  const now = useClock();
  if (!stored) return <ListSkeleton rows={4} thumb={false} />;
  if (writing) return <Editor doc={doc} stored={stored} onClose={() => setWriting(false)} />;
  const { version } = stored.newest;
  return (
    <>
      <PaneHead leading={<ThumbIcon icon={iconOf(doc)} />} title={heading(doc)} line={stored.newest.online ? a(startOf(version) > now ? 'from' : 'since', { date: versionDate(version, 'de') }) : a('offline')} badge={stored.draft ? { label: a('draft'), tone: 'wait' } : undefined} />
      {doc === 'partners' ? <Partners /> : doc === 'terms' ? <Accounts /> : null}
      <Section title={stored.versions.length ? t('legal.versions') : undefined}>
        {stored.versions.map((x) => (
          <ListRow key={x.version} icon="file" title={versionDate(x.version, 'de')} subtitle={[x.de, x.sections.length ? t('legal.changed', { sections: x.sections.join(', ') }) : null].filter(Boolean).join('\n')} href={`/legal/${doc}?v=${x.version}` as Href} />
        ))}
      </Section>
      <Dock main={<Button icon="edit" label={a(stored.draft ? 'resume' : 'write')} onPress={() => setWriting(true)} />} />
    </>
  );
}

export function LegalPane({ id, done }: PaneProps) {
  // Another text is another form.
  return isDoc(id) ? <Doc key={id} doc={id} /> : <NotFound back={a('title')} onBack={() => done(true)} />;
}

function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const rows = useKept(useQuery(api.legal.adminList, { now: useClock() }));
  return (
    <AdminScreen title={a('title')} section="legal" thing={selected ? { kind: 'legal', id: selected } : undefined} detail={selected ? <LegalPane id={selected} swap={swap} done={done} /> : null}>
      {!rows ? (
        <ListSkeleton rows={4} />
      ) : (
        <ItemList
          selected={selected}
          items={rows.map((r) => ({
            key: r.doc,
            lead: (small) => <ThumbIcon icon={iconOf(r.doc)} light={r.open > 0 ? 'act' : r.draft ? 'wait' : undefined} small={small} />,
            title: a(`docs.${r.doc}`),
            line: dots(r.waiting > 0 && a('waiting', { count: r.waiting }), r.draft && r.open > 0 && a('draft')) || a(r.online ? 'current' : 'offline'),
            when: r.online ? versionDate(r.version, 'de') : '',
            at: Date.parse(r.version),
            badge: r.open > 0 ? { label: a('unreached', { count: r.open }), tone: 'alert' } : r.draft ? { label: a('draft'), tone: 'wait' } : null,
            onPress: () => open(r.doc),
          }))}
        />
      )}
    </AdminScreen>
  );
}

/** /manage/admin/legal (+ /<doc>): the legal texts and their versions. */
export function AdminLegal({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="legal" kind="legal" title={a('title')} pane={LegalPane} list={<List initial={selected} />} />;
}
