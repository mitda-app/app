// "Testpublikum" (docs/tech/RANKING.md "Test audience", mock-up docs/design/mockups/ai-admin.html §5): six made-up people
// look at tonight. Their lists are worked out right here with the feed's own ranking, so trying another weight is
// instant and free; only the sentence over each list is asked for ("Neu fragen", one ask for all).
import { useAction, useQuery } from 'convex/react';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { LEVERS, PEOPLE, topFive, weightsOf, WHO, type Change, type Line, type Seen, type Who } from '@convex/lib/audience';
import { AvatarStack } from '@/components/avatar-stack';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { ChoiceChips, Section } from '@/components/form';
import { hoursLabel } from '@/components/hours';
import { Icon } from '@/components/icon';
import { fadeIn, Swap, useHydrated } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Message } from '@/components/screen-state';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { categoryColors, colors, control, radius, space, spring, type } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { useKept } from '@/hooks/use-kept';
import { useNow } from '@/hooks/use-now';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { queryClock } from '@/utils/clock';
import { formatDistance, formatTime, nightKey } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { errorCode, errorKey, errorText } from '@/utils/manage-error';

import { SegmentedRow } from '../page';
import { StaggerRow } from '../rows';
import { category } from './inbox/kit';
import { AdminScreen, ListSkeleton, useDesk } from './panes';

const p = (key: string, options?: Record<string, unknown>) => t(`manage.audience.${key}`, options);
const errorOf = (e: unknown) => p(`error.${errorKey(errorCode(e))}`, { defaultValue: errorText(e) });
const names = (who: readonly string[]) => (who.length > 1 ? `${who.slice(0, -1).join(', ')}${p('and')}${who.at(-1)}` : (who[0] ?? ''));
const changeName = (c: Change) => (c.what === 'learned' ? p('counts.learned') : p(`counts.${c.more ? 'more' : 'less'}`, { what: p(`lever.${c.what}`) }));

type List = { ids: string[]; rows: Seen[]; said?: Line };

/** What a person sees and what was said about it. A line is shown only over the very rows it is about. */
function useLists(citySlug: string) {
  const now = useNow();
  const [opened] = useState(() => queryClock());
  const latest = useQuery(api.audience.latest, { citySlug });
  // Asked tonight already: the evening as it was then, or the lines would hang over other rows.
  const run = latest && nightKey(latest.at) === nightKey(now) ? latest : undefined;
  const at = run?.at ?? opened;
  const [picked, pick] = useState<Change | null>();
  const change = picked === undefined ? (run?.change ?? null) : picked;
  const scene = useKept(useQuery(api.audience.tonight, latest === undefined ? 'skip' : { citySlug, at }), citySlug);
  const people = useMemo(() => {
    if (!scene) return undefined;
    const w = weightsOf(scene.learned, change);
    const asked = run?.change?.what === change?.what && run?.change?.more === change?.more;
    const list = (who: Who, after: boolean): List => {
      const rows = topFive(scene, who, after ? w.after : w.before);
      const ids = rows.map((r) => r.id);
      const mine = run?.lines.filter((l) => l.who === who && String(l.ids) === String(ids));
      // A list the change leaves as it was keeps its sentence, asked about the change or not.
      return { ids, rows, said: (asked && mine?.find((l) => l.after === after)) || mine?.find((l) => !l.after) };
    };
    return WHO.map((who) => {
      const [before, after] = [list(who, false), change ? list(who, true) : undefined];
      return { who, before, after, moved: !!after && String(after.ids) !== String(before.ids) };
    });
  }, [scene, change, run]);
  return { at, change, pick, people, learned: !!scene?.learned?.weights };
}

/** A row that keeps its place in the list glides to its new rank: from where it stood, on a spring (Reduce Motion: it is just there). */
function Glide({ index, children }: { index: number; children: ReactNode }) {
  const height = useRef(0);
  const was = useRef(index);
  const y = useSharedValue(0);
  const hydrated = useHydrated();
  useLayoutEffect(() => {
    if (was.current === index) return;
    y.set((was.current - index) * height.current);
    y.set(withSpring(0, spring.default));
    was.current = index;
  }, [index, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return (
    <Animated.View entering={hydrated ? fadeIn : undefined} style={style} onLayout={(e) => (height.current = e.nativeEvent.layout.height)}>
      {children}
    </Animated.View>
  );
}

/** What the sentence means, set off in ink on yellow: the time, the name or the line under it. */
function Mark({ on, children }: { on: boolean; children: ReactNode }) {
  return <View style={on ? { alignSelf: 'flex-start', maxWidth: '100%', marginHorizontal: -space.xs, paddingHorizontal: space.xs, borderRadius: radius.xs, backgroundColor: categoryColors.yellow.soft } : undefined}>{children}</View>;
}

/** How far it moved, or that it is new here. */
function Moved({ by }: { by: number | null }) {
  if (by === null) return <Badge label={p('new')} family="green" />;
  if (by === 0) return null;
  return (
    <View accessible accessibilityLabel={p(by > 0 ? 'up' : 'down', { count: Math.abs(by) })} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Icon name={by > 0 ? 'moveUp' : 'moveDown'} size="inline" color={colors.label} />
      <ThemedText variant="captionStrong">{Math.abs(by)}</ThemedText>
    </View>
  );
}

const TIME = control.lg + space.md; // a time with its mark on one line

function Row({ seen, first, marked, moved }: { seen: Seen; first: boolean; marked?: Line['part']; moved?: number | null }) {
  const { item, kind, meters, at } = seen;
  const far = meters !== null && formatDistance(meters);
  const line = (kind === 'event' ? [item.place?.name, item.ageMin != null && t('feed.age', { age: item.ageMin }), far] : [item.categories[0] && category(item.categories[0]), hoursLabel(item.hours, at), far]).filter(Boolean).join(' · ');
  const ink = (part: Line['part']) => (marked === part ? { color: categoryColors.on } : undefined);
  return (
    <View>
      <View style={{ height: StyleSheet.hairlineWidth, marginLeft: first ? 0 : space.lg + TIME + space.sm, backgroundColor: colors.separator }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
        <View style={{ width: TIME, alignItems: 'center' }}>
          {kind === 'event' ? (
            <Mark on={marked === 'time'}>
              <ThemedText variant="displayStub" style={[{ fontVariant: ['tabular-nums'] }, ink('time')]}>
                {formatTime(item.startsAt)}
              </ThemedText>
            </Mark>
          ) : (
            <Icon name="place" size="button" color={colors.secondaryLabel} />
          )}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Mark on={marked === 'title'}>
            <ThemedText variant="label" numberOfLines={1} style={ink('title')}>
              {kind === 'event' ? item.title : item.name}
            </ThemedText>
          </Mark>
          {/* A Place has no time of its own: what is wrong about when stands in its line. */}
          <Mark on={marked === 'line' || (marked === 'time' && kind === 'place')}>
            <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={ink('line') ?? (kind === 'place' ? ink('time') : undefined)}>
              {line}
            </ThemedText>
          </Mark>
        </View>
        {moved === undefined ? null : <Moved by={moved} />}
      </View>
    </View>
  );
}

function PersonCard({ who, list, before }: { who: Who; list: List; before?: List }) {
  const { said } = list;
  const tone = said ? (said.fits ? 'green' : 'yellow') : undefined;
  return (
    <View style={[cardSurface, { flex: 1, paddingBottom: space.xs }]}>
      <View style={{ padding: space.lg, paddingBottom: space.md, gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <AvatarStack names={[who]} size="lg" />
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="displayStub" accessibilityRole="header" aria-level={3}>
              {p('name', { name: who, age: PEOPLE[who].age })}
            </ThemedText>
            <ThemedText variant="caption" tone="secondaryLabel" style={{ minHeight: 2 * type.caption.lineHeight }}>
              {p(`who.${who}`)}
            </ThemedText>
          </View>
        </View>
        {/* Room for two lines, so a longer sentence never pushes the list. */}
        <Swap id={said?.line ?? ''}>
          <View style={{ flexDirection: 'row', gap: space.sm, minHeight: 2 * type.label.lineHeight }}>
            <View style={{ width: space.xl, height: space.xl, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: tone ? categoryColors[tone].soft : colors.fill }}>
              <Icon name={said ? (said.fits ? 'check' : 'warning') : 'help'} size="inline" color={tone ? categoryColors.on : colors.secondaryLabel} />
            </View>
            <ThemedText variant="label" tone={said ? 'label' : 'secondaryLabel'} style={{ flex: 1 }}>
              {said?.line ?? p('notAsked')}
            </ThemedText>
          </View>
        </Swap>
      </View>
      {list.rows.length === 0 ? (
        <ThemedText variant="subhead" tone="secondaryLabel" style={{ padding: space.lg, paddingTop: 0 }}>
          {p('nothing')}
        </ThemedText>
      ) : (
        list.rows.map((r, i) => {
          const was = before?.ids.indexOf(r.id);
          return (
            <Glide key={r.id} index={i}>
              <Row seen={r} first={i === 0} marked={said?.marks.includes(r.id) ? said.part : undefined} moved={was === undefined ? undefined : was < 0 ? null : was - i} />
            </Glide>
          );
        })
      )}
    </View>
  );
}

/** The six faces, the way from one to the next on a phone. */
function Faces({ value, onPick }: { value: Who; onPick: (who: Who) => void }) {
  return (
    <View accessibilityRole="tablist" accessibilityLabel={p('people')} style={{ flexDirection: 'row', gap: space.xxs }}>
      {WHO.map((who) => (
        <Touchable
          key={who}
          accessibilityRole="tab"
          accessibilityLabel={who}
          accessibilityState={{ selected: who === value }}
          onPress={() => {
            if (who !== value) haptic.select();
            onPick(who);
          }}
          style={{ flex: 1, alignItems: 'center', gap: space.xs, paddingVertical: space.sm, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: who === value ? colors.fill : 'transparent' }}>
          <AvatarStack names={[who]} size="lg" />
          <ThemedText variant="captionStrong" tone={who === value ? 'label' : 'secondaryLabel'} numberOfLines={1}>
            {who}
          </ThemedText>
        </Touchable>
      ))}
    </View>
  );
}

function ChangeSheet({ change, learned, onPick, onClose }: { change: Change | null; learned: boolean; onPick: (c: Change | null) => void; onClose: () => void }) {
  const [what, setWhat] = useState<Change['what']>(change?.what ?? 'near');
  const [more, setMore] = useState(change?.more ?? true);
  const go = (c: Change | null) => {
    onPick(c);
    onClose();
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={p('sheet.title')}
        body={p('sheet.body')}
        actions={
          <>
            <Button label={p('sheet.go')} onPress={() => go({ what, more: what === 'learned' || more })} />
            {change ? <Button variant="plain" label={p('sheet.stop')} onPress={() => go(null)} /> : null}
          </>
        }>
        <Section title={p('sheet.what')}>
          <ChoiceChips single options={[...LEVERS, ...(learned ? (['learned'] as const) : [])].map((x) => ({ value: x as Change['what'], label: p(`lever.${x}`) }))} value={[what]} onChange={([next]) => next && setWhat(next)} />
        </Section>
        {what === 'learned' ? null : (
          <Section title={p('sheet.how')}>
            <SegmentedRow options={[{ value: 'more', label: p('sheet.more') }, { value: 'less', label: p('sheet.less') }]} value={more ? 'more' : 'less'} onChange={(v) => setMore(v === 'more')} />
          </Section>
        )}
      </Sheet>
    </RouteSheet>
  );
}

/** /manage/admin/audience */
export function AdminAudience() {
  const wide = useDesk();
  const { slug } = useCity();
  const { at, change, pick, people, learned } = useLists(slug);
  const look = useAction(api.audience.look);
  const { busy, error, run } = useRun(errorOf);
  const [side, setSide] = useState<'before' | 'after'>('after');
  const [who, setWho] = useState<Who>(WHO[0]);
  const [sheet, setSheet] = useState(false);
  const after = !!change && side === 'after';

  // "Besser für Lena und Tim, schlechter für Greta, …": only once it was asked about this very change.
  const moved = people?.filter((x) => x.moved) ?? [];
  const by = (v: 'better' | 'worse') => moved.filter((x) => x.after?.said?.verdict === v).map((x) => x.who);
  const told = moved.every((x) => x.after?.said?.verdict);
  const verdict = told ? [...(['better', 'worse'] as const).flatMap((v) => (by(v).length ? [p(`verdict.${v}`, { names: names(by(v)) })] : [])), ...(by('better').length + by('worse').length < WHO.length ? [p('verdict.rest')] : [])].join(', ') : '';
  const sum = moved.length === 0 ? p('unmoved') : verdict.charAt(0).toLocaleUpperCase() + verdict.slice(1);

  const card = (x: NonNullable<typeof people>[number]) => <PersonCard who={x.who} list={after && x.after ? x.after : x.before} before={after ? x.before : undefined} />;
  const one = people?.find((x) => x.who === who);
  return (
    <AdminScreen
      title={wide ? `${p('title')}.` : p('title')}
      section="audience"
      line={p('line', { time: formatTime(at) })}
      accessory={<Button variant="tonal" icon="refresh" label={busy ? p('asking') : p('ask')} busy={busy} disabled={!people} onPress={() => void run(() => look({ citySlug: slug, at: queryClock(), change: change ?? undefined }))} />}>
      {error ? <StatusLine text={error} error /> : null}
      {!people ? (
        <ListSkeleton rows={5} />
      ) : (
        <>
          <View style={wide ? { flexDirection: 'row', alignItems: 'center', gap: space.lg } : { gap: space.md }}>
            {change && wide ? (
              <View style={{ width: space.xxl * 7 }}>
                <Sides value={side} onChange={setSide} />
              </View>
            ) : null}
            <View style={{ flex: wide ? 1 : undefined, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <Swap id={change ? changeName(change) + sum : ''} style={{ flex: 1 }}>
                <ThemedText variant="headline">{change ? changeName(change) : p('today')}</ThemedText>
                <ThemedText variant="subhead" tone="secondaryLabel">
                  {change ? sum || p('onlyHere') : p('todayHint')}
                </ThemedText>
              </Swap>
              <Button variant="tonal" icon="flask" label={change ? p('change') : p('compare')} onPress={() => setSheet(true)} />
            </View>
            {change && !wide ? <Sides value={side} onChange={setSide} /> : null}
          </View>
          {people.every((x) => x.before.rows.length === 0) ? (
            <Message icon="calm-blob" title={p('nothing')} />
          ) : wide ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
              {people.map((x, i) => (
                <View key={x.who} style={{ flexBasis: '31%', flexGrow: 1 }}>
                  <StaggerRow index={i}>{card(x)}</StaggerRow>
                </View>
              ))}
            </View>
          ) : (
            <>
              <Faces value={who} onPick={setWho} />
              {one ? <Swap id={who}>{card(one)}</Swap> : null}
            </>
          )}
        </>
      )}
      {sheet ? (
        <ChangeSheet
          change={change}
          learned={learned}
          onPick={(c) => {
            pick(c);
            setSide('after');
          }}
          onClose={() => setSheet(false)}
        />
      ) : null}
    </AdminScreen>
  );
}

const Sides = ({ value, onChange }: { value: 'before' | 'after'; onChange: (v: 'before' | 'after') => void }) => (
  <Segmented options={[{ value: 'before', label: p('before') }, { value: 'after', label: p('after') }]} value={value} onChange={onChange} />
);
