// The dashboard's tile (docs/design/mockups/admin-rework.html): a thing with its facts as cells, so what is there, what
// is missing and what is only a guess shows at a glance. A tile only shows: a tap on one fact opens that fact's editor
// on its own surface (the route /fact), nothing that asks for input ever sits between the cells.
import { useContext, type ReactNode } from 'react';
import { View } from 'react-native';

import { Badge } from '@/components/badge';
import { Card, SectionHeader } from '@/components/card';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, lightColors, manageLayout, onSoft, radius, space, touchTarget, useBrand, type icons, type Light } from '@/constants/theme';
import { t } from '@/i18n';

import { InPane } from './page';

/** `ok`: we have it. `missing`: nobody gave it. `guess`: a source or the model said so, nobody checked. `waiting`: a venue's change waits for review. */
export type FactState = 'ok' | 'missing' | 'guess' | 'waiting';
// The state is a mark and a border, never colour alone.
const MARK = { ok: 'check', missing: 'add', guess: 'help', waiting: 'time' } as const;

const NOTE_ICON = { act: 'warning', wait: 'time', ok: 'checked' } as const;
/** What is going on with an opened thing, in a sentence: red it broke, yellow it waits for us, quiet it runs. */
export type Note = { text: string; light?: Light };
export function NoteBox({ text, light }: Note) {
  const loud = light === 'act' || light === 'wait';
  return (
    <Swap id={text}>
      <View style={{ flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: loud ? lightColors[light] : colors.surface }}>
        <Icon name={light ? NOTE_ICON[light] : 'info'} size="body" color={loud ? onSoft.label : colors.secondaryLabel} />
        <ThemedText variant="subhead" style={[{ flex: 1 }, loud ? { color: onSoft.label } : null]}>
          {text}
        </ThemedText>
      </View>
    </Swap>
  );
}

/** The head of every opened thing in the admin area: its picture, name, one line, its state, then what is going on. */
export function ThingHead({ leading, title, line, badge, menu, note }: { leading?: ReactNode; title: string; line?: string; badge?: ReactNode; menu?: ReactNode; note?: Note | null }) {
  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {leading}
        <View style={{ flex: 1, gap: space.xxs }}>
          <SectionHeader title={title} level="editorial" />
          {line ? (
            <Swap id={line}>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {line}
              </ThemedText>
            </Swap>
          ) : null}
        </View>
        {badge}
        {menu}
      </View>
      {note ? <NoteBox {...note} /> : null}
    </View>
  );
}

/** One thing: what it is (`leading`, `title`, `subtitle`, `kind` = "Neuer Ort"), then its facts and actions. `menu`: its ··· button, last in the head. */
export function Tile({ leading, title, subtitle, kind, menu, note, children }: { leading?: ReactNode; title: string; subtitle?: string; kind?: string; menu?: ReactNode; /** In the admin's panel: what is going on with it. */ note?: Note | null; children?: ReactNode }) {
  // Opened in the admin area there is no card around it: the panel is the thing.
  if (useContext(InPane)) {
    return (
      <View style={{ gap: space.lg }}>
        <ThingHead leading={leading} title={title} line={subtitle} badge={kind ? <Badge label={kind} /> : null} menu={menu} note={note} />
        {children}
      </View>
    );
  }
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {leading}
        <View style={{ flex: 1, gap: space.xxs }}>
          <ThemedText variant="headline" accessibilityRole="header" aria-level={3}>
            {title}
          </ThemedText>
          {subtitle ? (
            <ThemedText variant="subhead" tone="secondaryLabel">
              {subtitle}
            </ThemedText>
          ) : null}
        </View>
        {kind ? (
          // Beside a menu button the tag sits on the button's centre line, not on its top edge.
          <View style={[{ alignSelf: 'flex-start' }, menu ? { minHeight: touchTarget, justifyContent: 'center' } : null]}>
            <Badge label={kind} />
          </View>
        ) : null}
        {menu ? <View style={{ alignSelf: 'flex-start' }}>{menu}</View> : null}
      </View>
      {children}
    </Card>
  );
}

/** The facts of a tile: two to a row, wrapping. */
export function Facts({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>{children}</View>;
}

/**
 * One fact as a cell: information, never an input. `value` of a missing fact is what a tap does ("Eintragen"). With
 * `onPress` it goes somewhere (its editor) and says so with the row's chevron; without, it only says what is there.
 * `open`: what it opens shows right now (a caller's own detail). `origin`: who or what set it, in a word ("KI"), or
 * why it is missing ("Quelle hatte nichts"); it follows the label. `wide`: a row of its own with up to `lines` lines
 * (a description, tags). An `ok` cell is calm; a missing one is as calm and says what a tap does in the action's colour
 * (no dashed outline: owner, 2026-12-13); a guess and a waiting one are outlined.
 * `foot`: a line under the value, what is still to do or where it came from ("Erst live mit deinem …"). `children`: what
 * stands in the value's place when words can't say it (pictures to pick from, a few events); `value` is then what is read out.
 * `icon`: a cell that is not a fact somebody fills in (a date, the last change, a result) leads with its own glyph
 * instead of the state's mark, and its state is not read out: the outline alone sets it off.
 */
export function Fact({
  label,
  value,
  state = 'ok',
  origin,
  icon,
  wide,
  lines = wide ? 4 : 2,
  open,
  onPress,
  foot,
  children,
}: {
  label: string;
  value: string;
  state?: FactState;
  origin?: string;
  icon?: keyof typeof icons;
  wide?: boolean;
  lines?: number;
  open?: boolean;
  onPress?: () => void;
  foot?: string;
  children?: ReactNode;
}) {
  const brand = useBrand();
  const missing = state === 'missing';
  const style = {
    flexGrow: 1,
    flexBasis: wide ? '100%' : '45%',
    minHeight: touchTarget,
    // From the top, so the labels of two cells in a row line up when one value runs onto a second line.
    justifyContent: 'flex-start',
    gap: space.xxs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    borderWidth: 1,
    // What a person set is calm, and so is what nobody gave yet (its blue words are the sign). A guess and a waiting
    // change have an outline, so what still needs a look shows at a glance.
    borderColor: open ? colors.label : state === 'ok' || missing ? 'transparent' : colors.tertiaryLabel,
    backgroundColor: colors.fill,
  } as const;
  const body = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <Icon name={icon ?? MARK[state]} size="inline" color={missing && onPress ? brand.accent : colors.secondaryLabel} />
        <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={2} style={{ flex: 1 }}>
          {origin ? `${label} · ${origin}` : label}
        </ThemedText>
        {/* The one sign that a cell can be changed: the chevron of every row that goes somewhere (`ListRow`). */}
        {onPress ? <Icon name="chevron" size="inline" color={colors.tertiaryLabel} /> : null}
      </View>
      {/* A live value that changes while you look at it cross-fades. */}
      {children ?? (
        <Swap id={value}>
          <ThemedText variant="label" tone={missing && onPress ? 'accent' : 'label'} numberOfLines={lines}>
            {value}
          </ThemedText>
        </Swap>
      )}
      {foot ? (
        <Swap id={foot}>
          <ThemedText variant="caption" tone="secondaryLabel">
            {foot}
          </ThemedText>
        </Swap>
      ) : null}
    </>
  );
  const spoken = [label, value, state === 'ok' || icon ? null : t(`manage.facts.state.${state}`), origin, foot].filter(Boolean).join(', ');
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={spoken} style={style}>
        {body}
      </View>
    );
  }
  return (
    <Touchable accessibilityRole="button" accessibilityLabel={spoken} accessibilityState={open === undefined ? undefined : { expanded: open }} onPress={onPress} style={style}>
      {body}
    </Touchable>
  );
}

/** What changed, field by field: the old value struck through, the new one set off. */
export function Diff({ rows }: { rows: { label: string; from: string; to: string }[] }) {
  return (
    <View style={{ gap: space.sm }}>
      {rows.map((r) => (
        <View key={r.label} accessible accessibilityLabel={`${r.label}: ${r.from} → ${r.to}`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.sm }}>
          <ThemedText variant="subhead" tone="secondaryLabel" style={{ flexBasis: '25%', maxWidth: manageLayout.diffLabel }}>
            {r.label}
          </ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel" style={{ textDecorationLine: 'line-through' }}>
            {r.from}
          </ThemedText>
          <ThemedText variant="subhead" tone="secondaryLabel">
            →
          </ThemedText>
          <View style={{ paddingHorizontal: space.sm, paddingVertical: space.xxs, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: colors.fill }}>
            <ThemedText variant="label">{r.to}</ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}
