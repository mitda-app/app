// "Echt oder nicht?": three phones around tonight's own sign, so nobody meets the first real one unprepared. Nothing is
// sent or counted: a real trial run is a claim by a team member (convex/redemptions.ts "trial").
import { useState } from 'react';
import { View } from 'react-native';

import { SHOW_MS } from '@convex/lib/redeem';
import type { SignColor } from '@convex/lib/sign';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Sheet } from '@/components/sheet';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { TimeRing } from '@/components/time-ring';
import { brandSurface, colors, radius, signColors, space, timeRing } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

import { practice, type Card } from './model';

const g = (key: string, options?: Record<string, unknown>) => t(`manage.guided.game.${key}`, options);

/** A guest's phone as staff see it over the bar. */
function Phone({ card, now }: { card: Card; now: number }) {
  return (
    <OnSoft.Provider value>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={g('phone', { color: t(`sign.${card.color}`), word: card.word, state: g(card.over ? 'closed' : 'running') })}
        style={{ alignSelf: 'center', alignItems: 'center', gap: space.md, width: timeRing.claimed, paddingVertical: space.xl, paddingHorizontal: space.md, borderRadius: radius.xxl, borderCurve: 'continuous', borderWidth: space.sm, borderColor: brandSurface.ink, backgroundColor: card.over ? signColors.white : signColors[card.color] }}>
        {card.over ? (
          <Icon name="checked" size="art" color={brandSurface.ink} />
        ) : (
          <TimeRing small size={timeRing.small} until={now + SHOW_MS * 0.7} total={SHOW_MS} color={brandSurface.ink} track={colors.separator} />
        )}
        <View style={{ alignItems: 'center' }}>
          <ThemedText variant="displaySmall">{card.over ? g('over') : card.word}</ThemedText>
          <ThemedText variant="subhead">{g('perk')}</ThemedText>
        </View>
      </View>
    </OnSoft.Provider>
  );
}

export function PracticeSheet({ sign, onClose }: { sign: { color: SignColor; word: string }; onClose: () => void }) {
  const [now] = useState(Date.now);
  const [cards, setCards] = useState(() => practice(sign));
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState<boolean>(); // what they said of this phone
  const [right, setRight] = useState(0);
  const card = cards.at(at);
  const say = (real: boolean) => {
    const ok = real === card?.real;
    if (ok) haptic.success();
    else haptic.error();
    setSaid(real);
    if (ok) setRight(right + 1);
  };
  const again = () => {
    setCards(practice(sign));
    setAt(0);
    setSaid(undefined);
    setRight(0);
  };
  if (!card) {
    const all = right === cards.length;
    return (
      <RouteSheet onClose={onClose}>
        <Sheet
          title={g(all ? 'all' : 'some')}
          body={all ? g('allBody') : g('someBody', { count: right })}
          actions={
            <>
              <Button label={t('manage.guided.done')} onPress={onClose} />
              <Button variant="plain" label={g('again')} onPress={again} />
            </>
          }
        />
      </RouteSheet>
    );
  }
  const ok = said === card.real;
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={said === undefined ? g('title') : g(ok ? 'right' : 'wrong')}
        body={said === undefined ? g('rule', { color: t(`sign.${sign.color}`), word: sign.word }) : g(`why.${card.real ? 'real' : card.over ? 'over' : 'old'}`)}
        footnote={g('progress', { at: at + 1, of: cards.length })}
        actions={
          said === undefined ? (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button variant="tonal" icon="check" label={g('real')} onPress={() => say(true)} style={{ flex: 1 }} />
              <Button variant="tonal" icon="close" label={g('fake')} onPress={() => say(false)} style={{ flex: 1 }} />
            </View>
          ) : (
            <Button
              label={t('manage.guided.next')}
              onPress={() => {
                setAt(at + 1);
                setSaid(undefined);
              }}
            />
          )
        }>
        <Swap id={at}>
          <Phone card={card} now={now} />
        </Swap>
      </Sheet>
    </RouteSheet>
  );
}
