// What the KI thinks, on every inbox card that has a word of it (docs/design/mockups/ai-admin.html §2 and §6): what it
// says, how sure it is (in a word, never a number), why, and the editors' rule it went by; and the category it was not
// sure of, picked with one tap. The judging is convex/judge.ts.
import { useMutation } from 'convex/react';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { Badge } from '@/components/badge';
import { Button } from '@/components/button';
import { ListRow, Section, thumbTile } from '@/components/form';
import { Icon } from '@/components/icon';
import { categoryIcons } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { categoryColor, categoryColors, colors, control, duration, radius, selectFade, space, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import type { Category } from '@/utils/categories';
import { haptic } from '@/utils/haptics';
import { errorText } from '@/utils/manage-error';

import { factHref } from '../../facts/model';
import { RuleSheet } from '../ai/kit';
import { ThumbIcon, useWide } from '../panes';
import { category } from './kit';

const v = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.verdict.${key}`, options);

export type Judgement = {
  sure: 'sure' | 'fairly' | 'unsure';
  why: string | null;
  /** `from`: how many corrections it was learned from; `by`: who wrote or last changed it. */
  rule?: { _id: Id<'aiRules'>; text: string; from: number; by: string | null } | null;
};
const TONE = { sure: 'green', fairly: undefined, unsure: 'yellow' } as const;

/** The one verdict block. `say`: its answer in a sentence. The rule's line opens that rule's sheet. */
export function Verdict({ say, sure, why, rule }: Judgement & { say: string }) {
  const wide = useWide();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Section>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md, padding: space.lg }}>
          <ThumbIcon icon="ai" />
          <View style={{ flex: 1, gap: space.sm }}>
            {/* At the desk the word stands at the end of the line, on a phone under it. */}
            <View style={wide ? { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm } : { alignItems: 'flex-start', gap: space.sm }}>
              <ThemedText variant="headline" style={wide ? { flex: 1 } : undefined}>
                {say}
              </ThemedText>
              <Badge label={v(`sure.${sure}`)} family={TONE[sure]} />
            </View>
            {why ? <ThemedText>{why}</ThemedText> : null}
          </View>
        </View>
        {rule ? (
          <ListRow
            leading={
              <View style={{ width: thumbTile.width, alignItems: 'center' }}>
                <Icon name="student" color={colors.secondaryLabel} />
              </View>
            }
            title={rule.text}
            subtitle={rule.from > 0 ? v('learned', { count: rule.from }) : rule.by ? v('writtenBy', { name: rule.by }) : v('written')}
            onPress={() => setOpen(true)}
          />
        ) : null}
      </Section>
      {open && rule ? <RuleSheet ruleId={rule._id} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export type Guess = { findId: Id<'finds'>; first: string; second: string; why: string };

/**
 * One tap decides a category. The choice turns to ink first, then `onPicked` (the card goes) and the save, with "Zurück"
 * in the toast. A refused save takes the ink back.
 */
export function useSort(guess: Guess, onPicked?: () => void) {
  const sort = useMutation(api.judge.sort);
  const unsort = useMutation(api.judge.unsort);
  const toast = useToast();
  const [picked, setPicked] = useState<string>();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const choose = (c: string) => {
    if (picked) return;
    haptic.select(); // the one of this decision: the save adds none
    setPicked(c);
    // Kept when the card goes first (J, back): the tap was the decision.
    setTimeout(() => {
      if (mounted.current) onPicked?.();
      sort({ findId: guess.findId, category: c })
        .then((before) => toast.show(v('sorted'), { hand: true, undo: () => void unsort({ findId: guess.findId, ...before }).catch((e) => toast.show(errorText(e))) }))
        .catch((e) => {
          setPicked(undefined);
          haptic.error();
          toast.show(errorText(e));
        });
    }, duration.enter + duration.small);
  };
  return { picked, choose };
}

/** The two guesses as big rows, the likelier first, and the way to every other category (the fact's own editor). */
export function CategoryPick({ guess, eventId, picked, onPick, locked }: { guess: Guess; eventId: string; picked?: string; onPick: (category: string) => void; locked: boolean }) {
  const router = useRouter();
  return (
    <View style={{ gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel={v('whatIsIt')}>
      {[guess.first, guess.second].map((c, i) => (
        <Choice key={c} category={c} hint={v('guess', { n: i + 1 })} picked={picked === c} disabled={locked || (!!picked && picked !== c)} onPress={() => onPick(c)} />
      ))}
      <Button variant="plain" label={v('otherCategory')} disabled={locked || !!picked} onPress={() => router.push(factHref('event', eventId, 'categories'))} />
    </View>
  );
}

function Choice({ category: c, hint, picked, disabled, onPress }: { category: string; hint: string; picked: boolean; disabled: boolean; onPress: () => void }) {
  const brand = useBrand();
  const words = (over: boolean) => (
    <>
      <ThemedText variant="headline" style={[{ flex: 1 }, over ? { color: brand.onSelected } : null]}>
        {category(c)}
      </ThemedText>
      <ThemedText variant="subhead" tone="secondaryLabel" style={over ? { color: brand.onSelected } : undefined}>
        {hint}
      </ThemedText>
    </>
  );
  const row = { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingStart: control.lg + space.xs + space.md, paddingEnd: space.lg } as const;
  return (
    <Touchable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={category(c)}
      accessibilityState={{ checked: picked, disabled }}
      style={{ minHeight: control.lg + space.sm, justifyContent: 'center', borderRadius: radius.full, overflow: 'hidden', backgroundColor: colors.surface }}>
      <View style={row}>{words(false)}</View>
      {/* The picked fill and its words lie over the plain ones and fade in, as on a chip. */}
      <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, row, { backgroundColor: brand.selected, opacity: picked ? 1 : 0 }, selectFade]}>
        {words(true)}
      </Animated.View>
      <View pointerEvents="none" style={{ position: 'absolute', start: space.xs, width: control.lg, height: control.lg, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: categoryColor([c]).soft }}>
        <Icon name={categoryIcons[c as Category]} size="button" color={categoryColors.on} />
      </View>
    </Touchable>
  );
}
