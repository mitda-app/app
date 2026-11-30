import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Button } from '@/components/button';
import { Card, SectionHeader } from '@/components/card';
import { Appear, slide, Swap, useHydrated } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { control, space, spring } from '@/constants/theme';
import { i18n, t } from '@/i18n';

// Collapsed: about a phone screen's worth of reading before "Mehr".
const LINES = 5;

type Alt = { lang: 'de' | 'en'; text: string };

/** The description in the viewer's language: the translation when it is theirs, else the text as written. */
export const descriptionFor = (text?: string, alt?: Alt) => (text && alt?.lang === i18n.locale ? alt.text : text);

/**
 * "Worum geht's?" on event and place pages: the venue's own words (docs/PRODUCT.md), plain text with its paragraphs,
 * selectable. Long text is cut at `LINES` lines with "Mehr", which opens it in place: the box's height springs from the
 * measured cut to the measured full text, so what follows glides along (no jump; Reduce Motion: it just opens). A
 * translation into the viewer's language is shown first, with a quiet line to see the original and back (`Swap`).
 * No text: no section at all.
 * @use The venue's description on an event or place page ("Worum geht's?"): on an event page after the deal and before the facts, on a place page right under the title block.
 * @not Other running text (`ThemedText`, in a `Card` when it needs a surface). A long text cut by hand with its own "Mehr": extend this instead. Search snippets and calendar notes take the text itself (`descriptionFor`).
 * @limit Brings its own `group` header and `Card`: don't wrap it in either.
 */
export function AboutText({ text, alt }: { text?: string; alt?: Alt }) {
  const hydrated = useHydrated();
  const [original, setOriginal] = useState(false);
  const [open, setOpen] = useState(false);
  // While it opens, is open or closes, the box takes the animated height and the text runs uncut inside it.
  const [pinned, setPinned] = useState(false);
  const [full, setFull] = useState(0);
  const [cut, setCut] = useState(0);
  const height = useSharedValue(0);
  const box = useAnimatedStyle(() => ({ height: height.get() }));
  // Opening, or the open text changed (translation ↔ original, a larger text size): spring to the full height.
  useEffect(() => {
    if (open && full) height.set(withSpring(full, spring.default));
  }, [open, full, height]);
  if (!text) return null;

  const translated = !!alt && alt.lang === i18n.locale;
  const shown = translated && !original ? alt.text : text;
  // The full text is measured by an invisible copy (not in the server's HTML); "Mehr" only when it is longer than the cut.
  const long = hydrated && full > cut + 1;
  const toggle = () => {
    if (open) {
      setOpen(false);
      // Cut again only once it has closed, so the last lines don't vanish before the box shrinks over them.
      height.set(withSpring(cut, spring.default, (done) => done && scheduleOnRN(setPinned, false)));
    } else {
      if (!pinned) height.set(cut);
      setPinned(true);
      setOpen(true);
    }
  };

  return (
    <Animated.View layout={slide} style={{ gap: space.sm }}>
      <SectionHeader title={t('blurb.title')} />
      <Card>
        <View>
          {hydrated ? (
            <View
              pointerEvents="none"
              aria-hidden
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{ position: 'absolute', top: 0, left: 0, right: 0, opacity: 0 }}
              onLayout={(e) => setFull(e.nativeEvent.layout.height)}>
              <ThemedText>{shown}</ThemedText>
            </View>
          ) : null}
          <Animated.View
            style={[{ overflow: 'hidden' }, pinned && box]}
            onLayout={pinned ? undefined : (e) => setCut(e.nativeEvent.layout.height)}>
            <Swap id={shown === text ? 'original' : 'translated'}>
              <ThemedText selectable numberOfLines={pinned ? undefined : LINES}>
                {shown}
              </ThemedText>
            </Swap>
          </Animated.View>
        </View>
        <LayoutAnimationConfig skipEntering>
          {long || open || translated ? (
            <Appear style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md }}>
              {long || open ? (
                <Button
                  variant="plain"
                  label={t(open ? 'blurb.less' : 'blurb.more')}
                  accessibilityState={{ expanded: open }}
                  style={{ paddingHorizontal: 0 }}
                  onPress={toggle}
                />
              ) : null}
              {translated ? (
                <Touchable accessibilityRole="button" hitSlop={control.slop} style={{ minHeight: control.md, justifyContent: 'center' }} onPress={() => setOriginal((o) => !o)}>
                  <Swap id={original ? 'original' : 'translated'}>
                    <ThemedText variant="caption" tone="secondaryLabel">
                      {t(original ? 'blurb.original' : 'blurb.translated')}
                    </ThemedText>
                  </Swap>
                </Touchable>
              ) : null}
            </Appear>
          ) : null}
        </LayoutAnimationConfig>
      </Card>
    </Animated.View>
  );
}
