// What the page "KI" and "Quellen" share (docs/tech/AI.md "The page"): money, the ten dots, a rule as a row and in its
// sheet, a correction with both answers. "What the KI said" looks the same wherever it stands.
import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Button } from '@/components/button';
import { ChoiceChips, Field, ListRow, Section, ThumbIcon, Toggle } from '@/components/form';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { Thumb } from '@/components/thumb';
import { categoryColors, outlinedField, radius, space } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { formatAgo } from '@/utils/format';

import { Diff } from '../../tile';
import { useBinned } from '../../bin';
import { useRowAction } from '../actions';
import { fieldIcon, isKnown, shortValue } from './model';

export type Rule = FunctionReturnType<typeof api.ai.sourceRules>[number];
type Correction = FunctionReturnType<typeof api.ai.task>['corrections'][number];

export const a = (key: string, options?: Record<string, unknown>) => t(`manage.ai.${key}`, options);
export const taskName = (task: string) => (isKnown(task) ? a(`tasks.${task}.name`) : task);

const RULE_MAX = 200; // convex/lib/memory.ts
const DOLLAR = 1_000_000;
const money = (digits: number) => new Intl.NumberFormat(i18n.locale, { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: 2 });
/** Micro-dollars as they are billed: "1,84 $". Less than a cent says so, a round cap has no cents (`round`). */
export function dollars(micro: number, round = false) {
  if (micro > 0 && micro < DOLLAR / 100) return `< ${money(2).format(0.01)}`;
  return money(round && micro % DOLLAR === 0 ? 0 : 2).format(micro / DOLLAR);
}

/** The two answers in colour: what stayed as the KI had it, and what we changed. The ring says it without colour. */
export function useAnswerColors() {
  const dark = useColorScheme() === 'dark';
  return { kept: dark ? categoryColors.violet.soft : categoryColors.violet.strong, changed: categoryColors.orange.strong };
}

/** The last ten decisions as dots, oldest first: full = left as it was, a ring = changed. */
export function Dots({ last }: { last: readonly boolean[] }) {
  const c = useAnswerColors();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: space.xs }}>
        {last.map((kept, i) => (
          <View key={i} style={{ width: space.sm, height: space.sm, borderRadius: radius.full, ...(kept ? { backgroundColor: c.kept } : { borderWidth: outlinedField.focusLine, borderColor: c.changed }) }} />
        ))}
      </View>
      <ThemedText variant="captionStrong">{a('kept', { kept: last.filter(Boolean).length, all: last.length })}</ThemedText>
    </View>
  );
}

type Where = { source: { _id: string; name: string; image: string | null } | null; place: { _id: string; name: string; image: string | null } | null };
const category = (c: string) => t(`category.${c}`, { defaultValue: c });
const whereName = (r: Where & { category?: string | null }) => r.source?.name ?? r.place?.name ?? (r.category ? category(r.category) : undefined);
const by = (key: 'by' | 'who', who: { name: string | null; me: boolean } | null) => a(`${key}.${who?.me ? 'me' : who?.name ? 'name' : 'us'}`, { name: who?.name ?? '' });
const sentence = (s: string) => s.charAt(0).toLocaleUpperCase(i18n.locale) + s.slice(1);

/** One rule: its sentence, where it holds and where it comes from, on or off. A tap opens its sheet. `here`: among the rules of one source, which needs no name. */
export function RuleRow({ rule, here, onOpen }: { rule: Rule; here?: boolean; onOpen: () => void }) {
  const set = useMutation(api.ai.setRule);
  const act = useRowAction();
  const from = rule.learnedFrom > 0 && !rule.by ? a('learned', { count: rule.learnedFrom }) : by('by', rule.by);
  const spot = rule.source ?? rule.place;
  return (
    <ListRow
      leading={
        here ? <ThumbIcon icon={fieldIcon(rule.field)} /> : spot ? <Thumb image={spot.image} kind="place" seed={spot._id} /> : <ThumbIcon icon={rule.category ? 'deal' : 'everywhere'} />
      }
      title={rule.text}
      subtitle={here ? sentence(from) : `${whereName(rule) ?? a('everywhere')}, ${from}`}
      faded={!rule.on}
      accessory={null}
      trailing={<Toggle label={rule.text} value={rule.on} onValueChange={(on) => void act(() => set({ ruleId: rule._id, on }))} />}
      onPress={onOpen}
    />
  );
}

/** A decision with both answers side by side: the KI's struck through, ours set off. `now`: also where, when and by whom. */
export function CorrectionRow({ c, now }: { c: Correction; now?: number }) {
  const value = (field: string, v: string) => {
    if (!v) return a('nothing');
    if (field === 'categories' || field === 'kind') return v.split(', ').map(category).join(', ');
    return a(`value.${v}`, { defaultValue: shortValue(field, v) });
  };
  const name = whereName(c);
  return (
    <View style={{ paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm }}>
      <View style={{ gap: space.xxs }}>
        <ThemedText variant="headline">{c.title}</ThemedText>
        {now === undefined ? null : (
          <ThemedText variant="subhead" tone="secondaryLabel">
            {[name, `${formatAgo(c.at, now)} ${by('who', c.by)}`].filter(Boolean).join(', ')}
          </ThemedText>
        )}
      </View>
      <Diff rows={c.fields.map((f) => ({ label: a(`field.${f.field.split('.')[0]}`, { defaultValue: f.field }), from: value(f.field, f.was), to: value(f.field, f.now) }))} />
      {c.note ? (
        <ThemedText variant="subhead" tone="secondaryLabel">
          „{c.note}“
        </ThemedText>
      ) : null}
    </View>
  );
}

// --- A rule in its sheet ---

/** Where a rule holds; nothing set = everywhere. */
export type Scope = { sourceId?: Id<'sources'>; placeId?: Id<'places'>; category?: string; name?: string };
const keyOf = (s: Scope) => s.sourceId ?? s.placeId ?? s.category ?? '';
const scopeOf = (r: Where & { category?: string | null }): Scope => ({
  sourceId: r.source?._id as Id<'sources'> | undefined,
  placeId: r.source ? undefined : (r.place?._id as Id<'places'> | undefined),
  category: r.category ?? undefined,
  name: whereName(r),
});
const distinct = (scopes: Scope[]) => [...new Map([{}, ...scopes].map((s: Scope) => [keyOf(s), s])).values()];

/**
 * A rule's one sheet: its words, where it holds, what it was learned from, and deleting it as a step of the same sheet.
 * With `ruleId` it is opened, else a new one of `task` is written. `offer`: scopes a new one may take; `scope`: the picked one.
 */
export function RuleSheet({ ruleId, onClose, ...fresh }: { ruleId?: Id<'aiRules'>; task?: string; offer?: Scope[]; scope?: Scope; onClose: () => void }) {
  const rule = useQuery(api.ai.rule, ruleId ? { ruleId } : 'skip');
  // It opens with its content: a sheet is measured once, and "Gelernt aus" coming later would push the button away.
  if (ruleId && !rule) return null;
  return <RuleEditor key={ruleId ?? 'new'} rule={rule ?? undefined} {...fresh} onClose={onClose} />;
}

const SOURCES = 3; // corrections shown as the reason for a rule

function RuleEditor({ rule, task = rule?.task ?? '', offer = [], scope: first, onClose }: { rule?: NonNullable<FunctionReturnType<typeof api.ai.rule>>; task?: string; offer?: Scope[]; scope?: Scope; onClose: () => void }) {
  const save = useMutation(api.ai.saveRule);
  const remove = useMutation(api.ai.removeRule);
  const binned = useBinned();
  const { busy, error, run } = useRun();
  const start = rule ? scopeOf(rule) : (first ?? {});
  const [text, setText] = useState(rule?.text ?? '');
  const [picked, setPicked] = useState(keyOf(start));
  const [asking, setAsking] = useState(false);
  const scopes = distinct([start, ...offer, ...(rule?.from.map((c) => scopeOf(c)) ?? [])]);
  const scope = scopes.find((s) => keyOf(s) === picked) ?? {};
  const dirty = text.trim() !== (rule?.text ?? '') || picked !== keyOf(start);
  const submit = async () => {
    const { sourceId, placeId, category } = scope;
    if (await run(() => save({ ruleId: rule?._id, task, text, sourceId, placeId, category }), t('manage.admin.saved'))) onClose();
  };
  const drop = async () => {
    if (rule && (await run(() => remove({ ruleId: rule._id }), (r) => void binned(r)))) onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      {asking && rule ? (
        <Sheet title={a('rule.removeAsk')} body={`${a('rule.removeBody')} ${t('bin.body')}`} onBack={() => setAsking(false)} status={{ text: error, error: true }} actions={<Button variant="tonal" tone="destructive" icon="trash" label={a('rule.remove')} busy={busy} onPress={drop} />}>
          <Section>
            <ListRow title={rule.text} />
          </Section>
        </Sheet>
      ) : (
        <Sheet
          title={a('rule.title')}
          status={{ text: error, error: true }}
          actions={
            <>
              <Button label={busy ? t('manage.shell.saving') : t('common.save')} busy={busy} disabled={!dirty || text.trim().length < 5} onPress={submit} />
              {rule ? <Button variant="plain" tone="destructive" label={a('rule.remove')} onPress={() => setAsking(true)} /> : null}
            </>
          }>
          <Section>
            <Field
              label={a('rule.field')}
              value={text}
              onChangeText={setText}
              placeholder={a('rule.placeholder')}
              hint={task === 'listing' && (scope.sourceId || scope.placeId) ? a('rule.skipHint') : undefined}
              multiline
              maxLength={RULE_MAX}
            />
          </Section>
          {scopes.length > 1 ? (
            <Section title={a('rule.scope')}>
              <ChoiceChips single options={scopes.map((s) => ({ value: keyOf(s), label: keyOf(s) ? a('rule.only', { name: s.name }) : a('everywhere') }))} value={[picked]} onChange={([next]) => setPicked(next)} />
            </Section>
          ) : null}
          {rule?.from.length ? (
            <Section title={a('rule.from')}>
              {rule.from.slice(0, SOURCES).map((c) => (
                <CorrectionRow key={c._id} c={c} />
              ))}
            </Section>
          ) : null}
        </Sheet>
      )}
    </RouteSheet>
  );
}
