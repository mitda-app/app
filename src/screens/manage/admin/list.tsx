// The admin's one list (docs/tech/ADMIN.md "Rework v6", mock-up docs/design/mockups/admin-rework-5.html): the same on
// every page. Search and filters on top, what needs somebody first, then four columns: name, state, what it hangs
// together with, when something happened; and one badge. Beside an opened thing it keeps its place and drops the last
// two columns; on a phone it is the app's rows. The page hands over its things once.
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Block } from '@/components/card';
import { Chip } from '@/components/chip';
import { ListRow, Section, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, manageLayout, radius, space, unfitOpacity } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

import { LIST_STEP, MoreRow, SearchField, StaggerRow, useShown } from '../rows';
import { arrange, grouped, nextSort, type Arranged, type Sort } from './list-model';
import { StateBadge, useBeside, useLine, useDesk } from './panes';
import { RelCell, remember, type Rel } from './thing';

export type Item = Omit<Arranged, 'sort'> & {
  key: string;
  /** The picture (`Thumb`), face or icon tile (`ThumbIcon`) it leads with, never nothing; `small` in the table. */
  lead: (small: boolean) => ReactNode;
  /** Its state, when there is one to see. One that waits or alarms puts the row under "Braucht dich". */
  badge?: BadgeSpec | null | false;
  /** What it hangs together with: up to three are drawn, `more` counts what the page knows of beyond them. */
  with?: readonly (Rel | null | undefined | false)[];
  more?: number;
  /** In place of `with`, where something else says more (the KI's decisions as dots). Say why where it is used. */
  aside?: ReactNode;
  /** When something last happened, in words; `at` orders the column. */
  when?: string;
  at?: number | null;
  /** Its own control at the end: a switch, a menu, a bin. */
  trailing?: ReactNode;
  faded?: boolean;
  onPress?: () => void;
  /** Phone: what the row sits in (a swipe). */
  wrap?: (row: ReactNode) => ReactNode;
};
type Props = {
  items: readonly Item[];
  /** Another word over a column, where the usual one would be wrong ("Wer" in the history). */
  names?: { line?: string; with?: string; when?: string };
  /** What the search field says; false: the page has its own. */
  search?: string | false;
  /** The server (or the page) searches: it gets the text, and the rows it sends are shown as they are. */
  onSearch?: (text: string) => void;
  initial?: string;
  /** Chips with their counts, by the rows' `tags`. */
  filters?: readonly { tag: string; label: string; count?: number }[];
  /** The page filters: the picked chip, and how many there are without one. */
  tag?: string;
  onTag?: (tag: string | undefined) => void;
  total?: number;
  /** Further pills beside the chips (a city, an account). */
  tools?: ReactNode;
  selected?: string;
  footer?: string;
  /** Over the rows, under the filters. */
  top?: ReactNode;
  /** Instead of the list while there is nothing at all, search or not. */
  empty?: ReactNode;
  /** Ordered by the page alone (the Eingang: most urgent first, and its keys follow the order). */
  fixed?: boolean;
};
const NEEDS = '!'; // the chip "Braucht dich"
const needs = (i: Item) => !!i.badge && (i.badge.tone === 'wait' || i.badge.tone === 'alert');

export function ItemList({ items, names, search = t('manage.frame.list.search'), onSearch, initial, filters = [], tag: given, onTag, total, tools, selected, footer, top, empty, fixed }: Props) {
  const wide = useDesk();
  const beside = useBeside();
  const [text, setText] = useState('');
  const [own, setOwn] = useState<string>();
  const [sort, setSort] = useState<Sort>();
  const [tag, setTag] = onTag ? [given, onTag] : [own, setOwn];
  const count = items.filter(needs).length;
  useLine([t('manage.frame.list.entries', { count: total ?? items.length }), count > 0 && t('manage.frame.list.needs', { count })].filter(Boolean).join(', '));
  const rows = arrange(
    items.map((i) => ({ ...i, tags: needs(i) ? [...(i.tags ?? []), NEEDS] : i.tags, group: needs(i) && !fixed ? 'needs' : 'rest', sort: [undefined, undefined, (i.with?.find((x) => !!x) as Rel | undefined)?.title, i.at == null ? undefined : -i.at] })),
    { text: onSearch ? '' : text, tag: onTag ? undefined : tag, sort, first: fixed ? undefined : 'needs' },
  );
  // A page with a search of its own has its own chips beside it.
  const all = [...(count > 0 && count < items.length && !fixed && search !== false ? [{ tag: NEEDS, label: t('manage.frame.more.needs'), count }] : []), ...filters];
  const chips = all.map((f) => ({ ...f, count: f.count ?? items.filter((i) => i.tags?.includes(f.tag)).length })).filter((f) => f.count > 0 || f.tag === tag);
  if (!items.length && empty) return empty;
  const pills = (
    <>
      {chips.length > 0 ? <Chip label={t('manage.frame.list.count', { label: t('manage.frame.list.all'), n: countText(total ?? items.length) })} selected={!tag} onPress={() => setTag(undefined)} /> : null}
      {chips.map((f) => (
        <Chip key={f.tag} label={t('manage.frame.list.count', { label: f.label, n: countText(f.count) })} selected={tag === f.tag} onPress={() => setTag(tag === f.tag ? undefined : f.tag)} />
      ))}
      {tools}
    </>
  );
  const field = search ? <SearchField label={search} onSearch={onSearch ?? setText} initial={initial} autoFocus={false} /> : null;
  // Room for a table's columns; a narrow list beside a thing is the phone's rows.
  const table = wide && beside !== 'narrow';
  // Only a column somebody fills is drawn.
  const columns: Column[] = [
    { label: t<string>('manage.frame.col.name'), flex: 4 },
    { label: names?.line ?? t<string>('manage.frame.col.state'), flex: 4 },
    ...(beside ? [] : [
      ...(items.some((i) => i.aside || i.with?.some(Boolean)) ? [{ label: names?.with ?? t<string>('manage.thing.together'), flex: 3, of: 'with' as const }] : []),
      ...(items.some((i) => i.when) ? [{ label: names?.when ?? t<string>('manage.frame.col.last'), flex: 2, of: 'when' as const }] : []),
    ]),
  ];
  return (
    <>
      {field || chips.length > 0 || tools ? (
        wide ? (
          <Filters field={field}>{pills}</Filters>
        ) : (
          <View style={{ gap: space.md }}>
            {field}
            {chips.length > 0 || tools ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
                {pills}
              </ScrollView>
            ) : null}
          </View>
        )
      ) : null}
      {top}
      {/* Rows ↔ "nothing found": a cross-fade, not a jump. */}
      <Swap id={rows.length ? 'rows' : 'none'} style={{ gap: space.xl }}>
        {rows.length ? (
          // Another filter or order starts at the top again.
          <Rows key={`${tag ?? ''}|${sort?.col}${sort?.dir}|${onSearch ? '' : text}`} rows={rows} columns={columns} sort={sort} onSort={fixed ? undefined : (col) => setSort(nextSort(sort, col))} table={table} selected={wide ? selected : undefined} footer={footer} />
        ) : (
          <Message icon="cheeky-blob" title={t('manage.admin.noResults')} body={text || onSearch ? t('manage.frame.list.none') : undefined} action={tag ? { label: t('manage.frame.list.showAll'), onPress: () => setTag(undefined) } : undefined} />
        )}
      </Swap>
    </>
  );
}

/** Search and pills in one line at the desk. Beside an opened thing the pills scroll sideways instead of taking a second line, so the rows below stay where they are. */
export function Filters({ field, children }: { field: ReactNode; children: ReactNode }) {
  const beside = useBeside();
  const search = field ? <View style={{ width: manageLayout.search, flexShrink: 1 }}>{field}</View> : null;
  return beside ? (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      {search}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ gap: space.sm, alignItems: 'center' }}>
        {children}
      </ScrollView>
    </View>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
      {search}
      {children}
    </View>
  );
}

type Column = { label: string; flex: number; of?: 'with' | 'when' };
/** Which sort value a column has (./list-model.ts). */
const colOf = (c: Column, i: number) => (c.of === 'with' ? 2 : c.of === 'when' ? 3 : i);

function Rows({ rows, columns, sort, onSort, table, selected, footer }: { rows: Item[]; columns: readonly Column[]; sort?: Sort; onSort?: (col: number) => void; table: boolean; selected?: string; footer?: string }) {
  const wide = useDesk();
  const { shown: first, more } = useShown(rows);
  // The opened thing's row is always there, also one the arrow keys went on to past the mounted ones.
  const reach = Math.ceil((rows.findIndex((r) => r.key === selected) + 1) / LIST_STEP) * LIST_STEP;
  const shown = reach > first.length ? rows.slice(0, reach) : first;
  const rest = rows.length - shown.length;
  // Sorted by a column, the groups would only tear the order apart; and one group alone needs no name.
  const parts = sort ? [] : grouped(shown);
  const groups = parts.length > 1 ? parts.map((g) => ({ ...g, name: t(`manage.frame.${g.name === 'needs' ? 'more.needs' : 'list.rest'}`) })) : [{ name: undefined, rows: shown }];
  // The way back from a relation says the name of the thing it began with.
  const picked = rows.find((r) => r.key === selected);
  useEffect(() => {
    if (picked) remember({ id: picked.key, title: picked.title });
  }, [picked]);
  const index = new Map(shown.map((r, i) => [r.key, i]));
  const last = rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null;
  if (table) {
    return (
      <View>
        <Head columns={columns} sort={sort} onSort={onSort} />
        {groups.map((g, i) => (
          <View key={g.name ?? i}>
            {g.name ? (
              <ThemedText variant="displayStub" accessibilityRole="header" aria-level={2} style={{ paddingTop: i ? space.xl : space.lg, paddingBottom: space.xs, paddingHorizontal: space.sm }}>
                {g.name}
              </ThemedText>
            ) : null}
            {g.rows.map((item) => (
              <StaggerRow key={item.key} index={index.get(item.key)!}>
                <TableRow item={item} columns={columns} selected={item.key === selected} />
              </StaggerRow>
            ))}
          </View>
        ))}
        {last}
        {footer ? (
          <ThemedText variant="caption" tone="secondaryLabel" style={{ padding: space.sm }}>
            {footer}
          </ThemedText>
        ) : null}
      </View>
    );
  }
  return groups.map((g, i) => {
    const end = i === groups.length - 1;
    const section = (
      <Section key={g.name ?? i} footer={end ? footer : undefined}>
        {g.rows.map((item) => (
          <StaggerRow key={item.key} index={index.get(item.key)!}>
            <PhoneRow item={item} selected={wide && item.onPress ? item.key === selected : undefined} />
          </StaggerRow>
        ))}
        {end ? last : null}
      </Section>
    );
    return g.name ? (
      <Block key={g.name} title={g.name}>
        {section}
      </Block>
    ) : (
      section
    );
  });
}

function PhoneRow({ item, selected }: { item: Item; selected?: boolean }) {
  const row = (
    <ListRow
      leading={item.lead(false)}
      title={item.title}
      subtitle={[item.line, item.when].filter(Boolean).join(' · ') || undefined}
      faded={item.faded}
      // With a control of its own at the end, the badge goes under the words: both beside them left no room to read.
      below={item.badge && item.trailing ? <StateBadge badge={item.badge} /> : item.aside ? <View style={{ flex: 1 }}>{item.aside}</View> : undefined}
      trailing={item.trailing ?? (item.badge ? <StateBadge badge={item.badge} /> : undefined)}
      accessory={item.badge || item.trailing ? null : 'chevron'}
      selected={selected}
      // It opens something, and its own switch or menu may sit inside: a button in a button is no HTML.
      accessibilityRole="link"
      onPress={item.onPress}
    />
  );
  return <Fragment>{item.wrap ? item.wrap(row) : row}</Fragment>;
}

const line = { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm } as const;
const hairline = { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator } as const;
const cell = (flex: number) => ({ flex, minWidth: 0 }) as const;

function Head({ columns, sort, onSort }: { columns: readonly Column[]; sort?: Sort; onSort?: (col: number) => void }) {
  return (
    <View style={[line, hairline]}>
      {columns.map((c, i) => {
        const on = sort?.col === colOf(c, i);
        const label = (
          <ThemedText variant="caption" tone={on ? 'label' : 'secondaryLabel'} numberOfLines={1}>
            {c.label}
          </ThemedText>
        );
        return (
          <View key={c.label} style={[cell(c.flex), { minHeight: control.sm, justifyContent: 'center' }]}>
            {onSort ? (
              <Touchable
                onPress={() => onSort(colOf(c, i))}
                accessibilityRole="button"
                accessibilityLabel={t(on ? `manage.frame.list.sorted.${sort.dir === 1 ? 'up' : 'down'}` : 'manage.frame.list.sort', { column: c.label })}
                style={{ minHeight: control.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' }}>
                {label}
                {on ? <Icon name={sort.dir === 1 ? 'moveUp' : 'moveDown'} size="inline" color={colors.label} /> : null}
              </Touchable>
            ) : (
              label
            )}
          </View>
        );
      })}
      <View style={{ width: manageLayout.end }} />
    </View>
  );
}

function TableRow({ item, columns, selected }: { item: Item; columns: readonly Column[]; selected: boolean }) {
  // How wide the row's own control is.
  const [ends, setEnds] = useState(0);
  const content = (
    <>
      <View style={[cell(columns[0].flex), { flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
        {item.lead(true)}
        <ThemedText variant="label" numberOfLines={2} style={{ flex: 1 }}>
          {item.title}
        </ThemedText>
      </View>
      {columns.slice(1).map((c) => (
        <View key={c.label} style={cell(c.flex)}>
          {c.of === 'with' ? (
            (item.aside ?? <RelCell rels={(item.with ?? []).filter((x): x is Rel => !!x)} more={item.more} />)
          ) : (
            <ThemedText variant="subhead" tone={!c.of && needs(item) ? 'label' : 'secondaryLabel'} numberOfLines={2} style={{ fontVariant: ['tabular-nums'] }}>
              {c.of === 'when' ? item.when : item.line}
            </ThemedText>
          )}
        </View>
      ))}
      <View style={{ width: manageLayout.end, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space.sm }}>
        {item.badge ? <StateBadge badge={item.badge} /> : null}
        {/* Room for the row's own control, which lies over the row and is not part of its press. */}
        {item.trailing ? <View style={{ width: ends }} /> : null}
      </View>
    </>
  );
  const style = [line, { minHeight: control.lg, paddingVertical: space.xs, borderRadius: radius.sm, opacity: item.faded ? unfitOpacity : 1 }, selected ? { backgroundColor: colors.fill } : null];
  return (
    <View style={hairline}>
      {item.onPress ? (
        <Touchable row accessibilityRole="link" accessibilityState={{ selected }} onPress={item.onPress} style={style}>
          {content}
        </Touchable>
      ) : (
        <View style={style}>{content}</View>
      )}
      {item.trailing ? (
        <View onLayout={(e) => setEnds(e.nativeEvent.layout.width)} style={{ position: 'absolute', right: space.sm, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {item.trailing}
        </View>
      ) : null}
    </View>
  );
}
