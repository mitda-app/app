import { useMutation } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { Redirect, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOutLeft, LinearTransition, useAnimatedKeyboard, useAnimatedStyle, useReducedMotion } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { categoryIcons } from '@/components/media';
import { fadeOut, Pop, slide, sprung, Swap } from '@/components/motion';
import { Poster } from '@/components/poster';
import { useGoBack } from '@/components/sheet';
import { BrandInput } from '@/components/sign-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { categoryColor, categoryColors, control, duration, ease, markSize, radius, space, spring, stickerFloat, stickerTilt, touchTarget, usePoster } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { t } from '@/i18n';
import { CATEGORIES, type Category } from '@/utils/categories';
import { haptic } from '@/utils/haptics';
import { nameError } from '@/utils/names';
import { syncPushToken } from '@/utils/push';

type Step = 'name' | 'interests' | 'drop' | 'done';
// Steps move like pages: the old one leaves to the left, the new one comes in from the right. Reduce Motion: they swap.
// The new one waits until the old one is out of the way; it leaves faster than the next one comes (MOTION.md §2).
const enter = sprung(FadeInRight).delay(duration.small);
const exit = sprung(FadeOutLeft, spring.fast);
// The current dot stretches and its neighbours make room, on a spring. Reduce Motion: only the colour changes.
const stretch = sprung(LinearTransition, spring.fast);

/** One dot per step, the current one stretched. */
function Progress({ steps, step }: { steps: Step[]; step: Step }) {
  const p = usePoster();
  const i = steps.indexOf(step);
  return (
    <View
      accessible
      accessibilityLabel={t('setup.progress', { n: i + 1, of: steps.length })}
      style={{ flexDirection: 'row', gap: space.xs, minHeight: touchTarget, alignItems: 'center' }}>
      {steps.map((s, j) => (
        <Animated.View
          key={s}
          layout={stretch}
          style={{
            height: space.sm,
            width: j === i ? space.xl : space.sm,
            borderRadius: radius.full,
            backgroundColor: j <= i ? p.fg : p.card,
            transitionProperty: 'backgroundColor',
            transitionDuration: duration.enter,
            transitionTimingFunction: ease.cssOut,
          }}
        />
      ))}
    </View>
  );
}

/** Only for people without a name from Apple/Google. Field and button sit at the top, clear of the keyboard. */
function NameStep({ initial, onDone }: { initial: string; onDone: (name: string) => void }) {
  const p = usePoster();
  const [name, setName] = useState(initial);
  const shown = firstName(name);
  // Android edge-to-edge doesn't resize the poster for the keyboard: room under the button keeps it scrollable above
  // the keyboard (as the vote page's name bar rides on it). iOS insets the scroll view itself.
  const keyboard = useAnimatedKeyboard();
  const room = useAnimatedStyle(() => ({ height: keyboard.height.value }));
  const confirm = () => {
    if (!shown) return;
    haptic.tap();
    onDone(name);
  };
  return (
    <View style={{ gap: space.md }}>
      {/* Fills in live while typing; the question and the answer cross-fade, the letters don't. */}
      <Swap id={shown ? 'name' : 'ask'}>
        <ThemedText variant="poster" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: p.fg }}>
          {shown ? t('setup.isIn', { name: shown }) : t('setup.nameAsk')}
        </ThemedText>
      </Swap>
      <ThemedText style={{ color: p.muted }}>{t('setup.nameHint')}</ThemedText>
      <BrandInput
        value={name}
        onChangeText={setName}
        placeholder={t('setup.namePlaceholder')}
        aria-label={t('setup.nameAsk')}
        autoComplete="given-name"
        textContentType="givenName"
        autoCapitalize="words"
        autoFocus
        maxLength={30}
        returnKeyType="done"
        onSubmitEditing={confirm}
      />
      <Button label={t('setup.next')} onPress={confirm} disabled={!shown} />
      {process.env.EXPO_OS === 'android' ? <Animated.View style={room} /> : null}
    </View>
  );
}

/**
 * One interest sticker: crooked and gently bobbing on its own beat until picked; then it pops ~6 % bigger, stands
 * straight and fills with its category colour, with a checkmark. Reduce Motion: no bobbing or pop, the colour carries the state.
 * The ink edge keeps a picked one a shape on the flamingo poster (every `soft` is ~1:1 against it).
 */
function Sticker({ category, index, on, onPress }: { category: Category; index: number; on: boolean; onPress: () => void }) {
  const p = usePoster();
  const reduce = useReducedMotion();
  const tilt = stickerTilt[index % stickerTilt.length];
  const { soft, strong } = categoryColor([category]);
  // Unpicked: only the mark carries the colour. `strong` drowns on the ink poster, so dark takes `soft`.
  const mark = useColorScheme() === 'dark' ? soft : strong;
  const fg = on ? categoryColors.on : p.fg;
  // Same transform shape in every state, so the change animates instead of jumping.
  const pose = (y: number, rotate: string, scale: number) => ({ transform: [{ translateY: y }, { rotate }, { scale }] });
  return (
    <Animated.View
      style={[
        {
          borderRadius: radius.full,
          backgroundColor: on ? soft : p.card,
          // Always there, so picking doesn't change the size and reflow the wrap.
          borderWidth: 2,
          borderColor: on ? categoryColors.on : 'transparent',
          transitionProperty: ['transform', 'backgroundColor', 'borderColor'],
          transitionDuration: reduce ? 0 : duration.enter,
          transitionTimingFunction: [ease.cssPop, ease.cssOut, ease.cssOut],
        },
        on
          ? pose(0, '0deg', stickerFloat.on)
          : reduce
            ? pose(0, tilt, stickerFloat.off)
            : {
                animationName: {
                  from: pose(-stickerFloat.rise, tilt, stickerFloat.off),
                  to: pose(stickerFloat.rise, `${parseFloat(tilt) + stickerFloat.sway}deg`, stickerFloat.off),
                },
                animationDuration: stickerFloat.period + index * stickerFloat.stagger,
                animationIterationCount: 'infinite',
                animationDirection: 'alternate',
                animationTimingFunction: 'ease-in-out',
              },
      ]}>
      <Touchable
        accessibilityRole="togglebutton"
        accessibilityState={{ checked: on }}
        onPress={() => {
          haptic.select();
          onPress();
        }}
        style={{
          minHeight: control.lg,
          paddingHorizontal: space.lg,
          flexDirection: 'row',
          gap: space.sm,
          alignItems: 'center',
          borderRadius: radius.full,
        }}>
        <Icon name={on ? 'check' : categoryIcons[category]} size="inline" color={on ? fg : mark} />
        <ThemedText variant="headline" style={{ color: fg }}>
          {t(`category.${category}`)}
        </ThemedText>
      </Touchable>
    </Animated.View>
  );
}

function InterestsStep({ initial, onDone }: { initial: string[]; onDone: (interests: string[]) => void }) {
  const p = usePoster();
  const [picked, setPicked] = useState(initial);
  const [running, setRunning] = useState(false);
  // "Mich holt alles raus": the stickers get picked in a random order on an uneven beat, as if tapped by hand, then the
  // step moves on by itself. Saved as "everything", which also covers categories added later (docs/tech/AUTH.md "Setup").
  const everything = () => {
    if (running) return;
    setRunning(true);
    haptic.tap();
    const rest = CATEGORIES.filter((c) => !picked.includes(c))
      .map((c) => ({ c, r: Math.random() }))
      .sort((a, b) => a.r - b.r);
    let at = 0;
    for (const { c } of rest) {
      at += stickerFloat.cascade * (0.3 + Math.random() * 1.4); // 0.3–1.7 × the beat: some land together, some lag
      setTimeout(() => {
        haptic.select();
        setPicked((list) => [...list, c]);
      }, at);
    }
    setTimeout(() => onDone(CATEGORIES), at + duration.enter * 2);
  };
  return (
    <>
      <View style={{ gap: space.sm }}>
        <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
          {t('setup.interestsTitle')}
        </ThemedText>
        <ThemedText style={{ color: p.muted }}>{t('setup.interestsHint')}</ThemedText>
      </View>
      {/* The error line (`Setup`) takes its room at the bottom: the stickers, centred as one block, and the buttons glide up. */}
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.lg, justifyContent: 'center' }}>
          {CATEGORIES.map((c, i) => (
            <Sticker
              key={c}
              category={c}
              index={i}
              on={picked.includes(c)}
              onPress={() => (running ? undefined : setPicked((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c])))}
            />
          ))}
        </Animated.View>
      </View>
      <Animated.View layout={slide} style={{ gap: space.md }}>
        <Button
          label={t('setup.next')}
          onPress={() => {
            if (running) return;
            haptic.tap();
            onDone(picked);
          }}
        />
        <Button variant="plain" tone="secondaryLabel" label={t('setup.everything')} onPress={everything} />
      </Animated.View>
    </>
  );
}

/** Shows the Drop notification before the OS asks, so "Allow" is an informed yes (a refusal is final on iOS). */
function DropStep({ name, onDone }: { name?: string; onDone: (optIn: boolean) => void }) {
  const p = usePoster();
  const yes = async () => {
    haptic.tap();
    const granted = (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
    if (granted) syncPushToken();
    onDone(granted);
  };
  return (
    <>
      <View style={{ gap: space.sm }}>
        <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
          {t('setup.dropTitle')}
        </ThemedText>
        <ThemedText style={{ color: p.muted }}>{t('setup.dropBody')}</ThemedText>
      </View>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {/* A preview of the real notification: content, not chrome. */}
        <Animated.View
          // After the step itself has come in.
          entering={sprung(FadeIn, spring.effects).delay(duration.enter)}
          // The error line (`Setup`) takes its room at the bottom: the preview and the buttons glide up.
          layout={slide}
          style={{ flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: p.card }}>
          <BrandMark kind="symbol" size={markSize.xs} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <ThemedText variant="captionStrong" style={{ color: p.muted }}>
                mitda
              </ThemedText>
              <ThemedText variant="caption" style={{ color: p.muted }}>
                {t('setup.dropPreviewTime')}
              </ThemedText>
            </View>
            <ThemedText variant="headline" style={{ color: p.fg }}>
              {name ? t('setup.dropPreviewTitle', { name }) : t('setup.dropPreviewTitleAnon')}
            </ThemedText>
            <ThemedText variant="subhead" style={{ color: p.fg }}>
              {t('setup.dropPreviewBody')}
            </ThemedText>
          </View>
        </Animated.View>
      </View>
      <Animated.View layout={slide} style={{ gap: space.md }}>
        <Button icon="bolt" label={t('setup.dropYes')} onPress={yes} />
        <Button
          variant="plain"
          tone="secondaryLabel"
          label={t('common.notNow')}
          onPress={() => {
            haptic.tap();
            onDone(false);
          }}
        />
      </Animated.View>
    </>
  );
}

/** The signature moment: "Lena ist mitda." stamps in, the hand waves, three soft pulses on the same beat. */
function DoneStep({ name, onGo }: { name?: string; onGo: () => void }) {
  const p = usePoster();
  useEffect(() => {
    haptic.wave();
  }, []);
  return (
    <>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
        {/* Only the hand overshoots; the line settles at 100 % (scaled-up text blurs). */}
        <Pop play art style={{ alignSelf: 'flex-start' }}>
          <WavingHand size={markSize.poster} wave={1} />
        </Pop>
        <Pop play style={{ transformOrigin: 'left center' }}>
          <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
            {name ? t('setup.isIn', { name }) : t('setup.youAreIn')}
          </ThemedText>
        </Pop>
        <ThemedText style={{ color: p.muted }}>{t('setup.doneBody')}</ThemedText>
      </View>
      <Button
        label={t('setup.go')}
        onPress={() => {
          haptic.tap();
          onGo();
        }}
      />
    </>
  );
}

/**
 * Setup after the first sign-in (/setup, opened by SetupGate). Later changes happen in the account tab's own forms.
 * (Name →) interests → Drop → "Lena ist mitda."; each step saves on its own. The name step only shows when
 * Apple/Google gave no name (email sign-in).
 */
export function Setup() {
  const back = useGoBack();
  const me = useMe();
  const update = useMutation(api.users.updateProfile);
  const [step, setStep] = useState<Step>();
  const [name, setName] = useState<string>();
  const [error, setError] = useState<boolean | string>(false);

  if (me === undefined) return <Poster>{null}</Poster>; // loading: the plain poster, no spinner
  // Signed out (a stale link, a sign-out mid-way): to the sign-in poster, which comes back here once signed in.
  if (me === null) return <Redirect href={'/welcome' as Href} />;

  // Decided once per visit: only without a name from Apple/Google. `name` is set once the step was answered.
  const askName = !me.name || name !== undefined;
  // The Drop comes as a push, and the web has none: the question is asked in the app only (Einstellungen has the switch).
  const web = process.env.EXPO_OS === 'web';
  const steps: Step[] = [...(askName ? (['name'] as const) : []), 'interests', ...(web ? [] : (['drop'] as const))];
  const current = step ?? steps[0];
  const save = async (args: Parameters<typeof update>[0], next: Step) => {
    setError(false);
    try {
      await update(args);
      setStep(next);
    } catch (e) {
      haptic.error();
      setError(nameError(e) ?? true);
    }
  };
  const shownName = firstName(name ?? me.name);

  return (
    <Poster>
      {/* The dots fade out with the last question instead of vanishing. */}
      {current !== 'done' ? (
        <Animated.View exiting={fadeOut}>
          <Progress steps={steps} step={current} />
        </Animated.View>
      ) : null}
      <Animated.View key={current} entering={enter} exiting={exit} style={{ flex: 1, gap: space.xl }}>
        {current === 'name' ? (
          <NameStep
            initial={me.name ?? ''}
            onDone={(n) => {
              setName(n);
              save({ name: n }, 'interests');
            }}
          />
        ) : current === 'interests' ? (
          <InterestsStep
            initial={interestsOf(me)}
            // Every sticker picked, by the button or by hand, means "everything".
            onDone={(interests) => save({ interests, allInterests: interests.length === CATEGORIES.length, ...(web && { done: true }) }, web ? 'done' : 'drop')}
          />
        ) : current === 'drop' ? (
          <DropStep name={shownName} onDone={(dropOptIn) => save({ dropOptIn, done: true }, 'done')} />
        ) : (
          <DoneStep name={shownName} onGo={back} />
        )}
      </Animated.View>
      <StatusLine text={error === true ? t('setup.error') : error || undefined} error />
    </Poster>
  );
}
