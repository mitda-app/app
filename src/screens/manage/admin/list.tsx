// The admin's one list (docs/tech/ADMIN.md "Rework v5", mock-up docs/design/mockups/admin-rework-4.html): search,
// filters and sorting on top, what needs somebody first. At the desk with nothing picked it is a table, beside a picked
// thing and on a phone the app's rows; the page hands over its rows once.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Block } from '@/components/card';
import { Chip } from '@/components/chip';
import { ListRow, Section, type BadgeSpec } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Message } from '@/components/screen-state';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, control, manageLayout, radius, space, type Light } from '@/constants/theme';
import { t } from '@/i18n';
import { countText } from '@/utils/format';

import { arrange, grouped, nextSort, type Arranged, type Sort } from './list-model';
import { MoreRow, SearchField, StaggerRow, useRoomy, useShown, useWide } from './panes';

const LIGHT: Partial<Record<BadgeSpec['tone'], Light>> = { live: 'ok', wait: 'wait', alert: 'act' };
/** The one badge of a list's row and of the thing it opens. */
export const StateBadge = ({ badge }: { badge: BadgeSpec }) => <Badge label={badge.label} muted={badge.tone === 'muted'} light={LIGHT[badge.tone]} />;

export type Item = Arranged & {
  key: string;
  /** The picture (`Thumb`), face or icon tile (`ThumbIcon`) it leads with, never nothing; `small` in the table. */
  lead: (small: boolean) => ReactNode;
  /** Its state, when there is one to see. A row whose badge waits or alarms says its line in full ink. */
  badge?: BadgeSpec | null | false;
  /** The table's further columns, after title and line. A phone's row leaves them out: `line` says what matters. */
  cells?: readonly ReactNode[];
  /** Its own control at the end: a switch, a menu, a count. */
  trailing?: ReactNode;
  faded?: boolean;
  onPress?: () => void;
};
type Column = { label: string; flex: number };
/** A table's columns by their word (`manage.frame.col`) and share of the width. */
export const cols = (...list: [word: string, flex: number][]): Column[] => list.map(([word, flex]) => ({ label: t(`manage.frame.col.${word}`), flex }));
type Props = {
  items: readonly Item[];
  /** Title, line, then one per cell. */
  columns: readonly Column[];
  /** What the search field says (default "Hier suchen"); false: the page has its own. */
  search?: string | false;
  /** The server searches: it gets the text, and the rows it sends are shown as they are. */
  onSearch?: (text: string) => void;
  initial?: string;
  /** Chips with their counts, by the rows' `tags`. */
  filters?: readonly { tag: string; label: string }[];
  /** Further pills beside the chips (a city, an account). */
  tools?: ReactNode;
  selected?: string;
  footer?: string;
  /** Instead of the list while there is nothing at all, search or not. */
  empty?: ReactNode;
};

export function ItemList({ items, columns, search = t('manage.frame.list.search'), onSearch, initial, filters = [], tools, selected, footer, empty }: Props) {
  const wide = useWide();
  const roomy = useRoomy();
  const [text, setText] = useState('');
  const [tag, setTag] = useState<string>();
  const [sort, setSort] = useState<Sort>();
  const rows = arrange(items, { text: onSearch ? '' : text, tag, sort });
  const chips = filters.map((f) => ({ ...f, count: items.filter((i) => i.tags?.includes(f.tag)).length })).filter((f) => f.count > 0 || f.tag === tag);
  if (!items.length && empty && !onSearch) return empty;
  const pills = (
    <>
      {chips.length > 0 ? <Chip label={t('manage.frame.list.count', { label: t('manage.frame.list.all'), n: countText(items.length) })} selected={!tag} onPress={() => setTag(undefined)} /> : null}
      {chips.map((f) => (
        <Chip key={f.tag} label={t('manage.frame.list.count', { label: f.label, n: countText(f.count) })} selected={tag === f.tag} onPress={() => setTag(tag === f.tag ? undefined : f.tag)} />
      ))}
      {tools}
    </>
  );
  const field = search ? <SearchField label={search} onSearch={onSearch ?? setText} initial={initial} autoFocus={false} /> : null;
  return (
    <>
      {field || chips.length > 0 || tools ? (
        roomy ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
            {field ? <View style={{ width: manageLayout.search }}>{field}</View> : null}
            {pills}
          </View>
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
      {/* Rows ↔ "nothing found": a cross-fade, not a jump. */}
      <Swap id={rows.length ? 'rows' : 'none'} style={{ gap: space.xl }}>
        {rows.length ? (
          // Another filter or order starts at the top again.
          <Rows key={`${tag ?? ''}|${sort?.col}${sort?.dir}|${onSearch ? '' : text}`} rows={rows} sorted={!!sort} columns={columns} sort={sort} onSort={(col) => setSort(nextSort(sort, col))} table={roomy} selected={wide ? selected : undefined} footer={footer} />
        ) : (
          <Message icon="cheeky-blob" title={t('manage.admin.noResults')} body={text || onSearch ? t('manage.frame.list.none') : undefined} action={tag ? { label: t('manage.frame.list.showAll'), onPress: () => setTag(undefined) } : undefined} />
        )}
      </Swap>
    </>
  );
}

function Rows({ rows, sorted, columns, sort, onSort, table, selected, footer }: { rows: Item[]; sorted: boolean; columns: readonly Column[]; sort?: Sort; onSort: (col: number) => void; table: boolean; selected?: string; footer?: string }) {
  const wide = useWide();
  const { shown, rest, more } = useShown(rows);
  // Sorted by a column, the groups would only tear the order apart.
  const groups = sorted ? [{ name: undefined, rows: shown }] : grouped(shown);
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
                <TableRow item={item} columns={columns} />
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
            <ListRow
              leading={item.lead(false)}
              title={item.title}
              subtitle={item.line}
              faded={item.faded}
              // With a control of its own at the end, the badge goes under the words: both beside them left no room to read.
              below={item.badge && item.trailing ? <StateBadge badge={item.badge} /> : undefined}
              trailing={item.trailing ?? (item.badge ? <StateBadge badge={item.badge} /> : undefined)}
              accessory={item.badge || item.trailing ? null : 'chevron'}
              selected={wide && item.onPress ? item.key === selected : undefined}
              // It opens something, and its own switch or menu may sit inside: a button in a button is no HTML.
              accessibilityRole="link"
              onPress={item.onPress}
            />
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

const line = { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.sm } as const;
const hairline = { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator } as const;
const cell = (flex: number) => ({ flex, minWidth: 0 }) as const;

function Head({ columns, sort, onSort }: { columns: readonly Column[]; sort?: Sort; onSort: (col: number) => void }) {
  return (
    <View style={[line, hairline]}>
      {columns.map((c, i) => (
        <View key={c.label} style={cell(c.flex)}>
          <Touchable
            onPress={() => onSort(i)}
            accessibilityRole="button"
            accessibilityLabel={t(sort?.col === i ? `manage.frame.list.sorted.${sort.dir === 1 ? 'up' : 'down'}` : 'manage.frame.list.sort', { column: c.label })}
            style={{ minHeight: control.sm, flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start' }}>
            <ThemedText variant="caption" tone={sort?.col === i ? 'label' : 'secondaryLabel'}>
              {c.label}
            </ThemedText>
            {sort?.col === i ? <Icon name={sort.dir === 1 ? 'moveUp' : 'moveDown'} size="inline" color={colors.label} /> : null}
          </Touchable>
        </View>
      ))}
      <View style={{ width: manageLayout.end }} />
    </View>
  );
}

function TableRow({ item, columns }: { item: Item; columns: readonly Column[] }) {
  // How wide the row's own control is.
  const [ends, setEnds] = useState(0);
  const loud = !!item.badge && (item.badge.tone === 'wait' || item.badge.tone === 'alert');
  const content = (
    <>
      <View style={[cell(columns[0].flex), { flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
        {item.lead(true)}
        <ThemedText variant="label" numberOfLines={2} style={{ flex: 1 }}>
          {item.title}
        </ThemedText>
      </View>
      {[item.line, ...(item.cells ?? [])].slice(0, columns.length - 1).map((value, i) => (
        <View key={columns[i + 1].label} style={cell(columns[i + 1].flex)}>
          {typeof value === 'string' || typeof value === 'number' ? (
            <ThemedText variant="subhead" tone={loud && i === 0 ? 'label' : 'secondaryLabel'} numberOfLines={2} style={{ fontVariant: ['tabular-nums'] }}>
              {value}
            </ThemedText>
          ) : (
            value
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
  const style = [line, { minHeight: control.lg, paddingVertical: space.xs, borderRadius: radius.sm }];
  return (
    <View style={hairline}>
      {item.onPress ? (
        <Touchable row accessibilityRole="link" onPress={item.onPress} style={style}>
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
