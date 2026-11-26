import { useMutation } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, FadeOutLeft, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { categoryIcons } from '@/components/media';
import { Poster } from '@/components/poster';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { WavingHand } from '@/components/waving-hand';
import { duration, ease, radius, space, spring, stickerFloat, stickerTilt, touchTarget, type, usePoster } from '@/constants/theme';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { t } from '@/i18n';
import { CATEGORIES, type Category } from '@/screens/feed/filters';
import { haptic } from '@/utils/haptics';
import { syncPushToken } from '@/utils/push';

type Step = 'name' | 'interests' | 'drop' | 'done';
// Steps move like pages: the old one leaves to the left, the new one comes in from the right. Reduce Motion: they swap.
const enter = FadeInRight.duration(duration.enter).delay(duration.small).easing(ease.out);
const exit = FadeOutLeft.duration(duration.small).easing(ease.out);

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
          style={{
            height: space.sm,
            width: j === i ? space.xl : space.sm,
            borderRadius: radius.full,
            backgroundColor: j <= i ? p.fg : p.card,
            transitionProperty: ['width', 'backgroundColor'],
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
  const confirm = () => {
    if (!shown) return haptic.error();
    haptic.tap();
    onDone(name);
  };
  return (
    <View style={{ gap: space.md }}>
      {/* Fills in live while typing. */}
      <ThemedText variant="poster" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: p.fg }}>
        {shown ? t('setup.isIn', { name: shown }) : t('setup.nameAsk')}
      </ThemedText>
      <ThemedText style={{ color: p.muted }}>{t('setup.nameHint')}</ThemedText>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder={t('setup.namePlaceholder')}
        placeholderTextColor={p.muted}
        aria-label={t('setup.nameAsk')}
        autoComplete="given-name"
        textContentType="givenName"
        autoCapitalize="words"
        autoFocus
        maxLength={30}
        returnKeyType="done"
        onSubmitEditing={confirm}
        style={[type.title, { minHeight: touchTarget + space.sm, paddingHorizontal: space.lg, borderRadius: radius.full, backgroundColor: p.card, color: p.fg }]}
      />
      <Button label={t('setup.next')} onPress={confirm} accessibilityState={{ disabled: !shown }} />
    </View>
  );
}

/**
 * One interest sticker: crooked and gently bobbing on its own beat until picked; then it pops ~6 % bigger, stands
 * straight and fills with colour, with a checkmark. Reduce Motion: no bobbing or pop, the colour carries the state.
 */
function Sticker({ category, index, on, onPress }: { category: Category; index: number; on: boolean; onPress: () => void }) {
  const p = usePoster();
  const reduce = useReducedMotion();
  const tilt = stickerTilt[index % stickerTilt.length];
  const fg = on ? p.onFg : p.fg;
  // Same transform shape in every state, so the change animates instead of jumping.
  const pose = (y: number, rotate: string, scale: number) => ({ transform: [{ translateY: y }, { rotate }, { scale }] });
  return (
    <Animated.View
      style={[
        {
          borderRadius: radius.full,
          backgroundColor: on ? p.on : p.card,
          transitionProperty: ['transform', 'backgroundColor'],
          transitionDuration: reduce ? 0 : duration.enter,
          transitionTimingFunction: [ease.cssPop, ease.cssOut],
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
          minHeight: touchTarget + space.sm,
          paddingHorizontal: space.lg,
          flexDirection: 'row',
          gap: space.sm,
          alignItems: 'center',
          borderRadius: radius.full,
        }}>
        <Icon name={on ? 'check' : categoryIcons[category]} size="inline" color={fg} />
        <Text style={[type.headline, { color: fg }]}>{t(`category.${category}`)}</Text>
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
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.lg, alignContent: 'center', justifyContent: 'center' }}>
        {CATEGORIES.map((c, i) => (
          <Sticker
            key={c}
            category={c}
            index={i}
            on={picked.includes(c)}
            onPress={() => (running ? undefined : setPicked((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c])))}
          />
        ))}
      </View>
      <View style={{ gap: space.md }}>
        <Button
          label={t('setup.next')}
          onPress={() => {
            if (running) return;
            haptic.tap();
            onDone(picked);
          }}
        />
        <Button variant="plain" tone="secondaryLabel" label={t('setup.everything')} onPress={everything} />
      </View>
    </>
  );
}

/** Shows the Drop notification before the OS asks, so "Allow" is an informed yes (a refusal is final on iOS). */
function DropStep({ name, onDone }: { name?: string; onDone: (optIn: boolean) => void }) {
  const p = usePoster();
  const yes = async () => {
    haptic.tap();
    const granted =
      process.env.EXPO_OS === 'web' ? true : (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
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
          entering={FadeIn.delay(duration.enter).duration(duration.enter)}
          style={{ flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.xxl, borderCurve: 'continuous', backgroundColor: p.card }}>
          <BrandMark kind="symbol" size={40} />
          <View style={{ flex: 1, gap: space.xxs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[type.captionStrong, { color: p.muted }]}>mitda</Text>
              <Text style={[type.caption, { color: p.muted }]}>{t('setup.dropPreviewTime')}</Text>
            </View>
            <Text style={[type.headline, { color: p.fg }]}>
              {name ? t('setup.dropPreviewTitle', { name }) : t('setup.dropPreviewTitleAnon')}
            </Text>
            <Text style={[type.subhead, { color: p.fg }]}>{t('setup.dropPreviewBody')}</Text>
          </View>
        </Animated.View>
      </View>
      <View style={{ gap: space.md }}>
        <Button icon="bolt" label={t('setup.dropYes')} onPress={yes} />
        <Button
          variant="plain"
          tone="secondaryLabel"
          label={t('setup.dropNo')}
          onPress={() => {
            haptic.tap();
            onDone(false);
          }}
        />
      </View>
    </>
  );
}

/** The signature moment: "Lena ist mitda." stamps in, the hand waves, three soft pulses on the same beat. */
function DoneStep({ name, onGo }: { name?: string; onGo: () => void }) {
  const p = usePoster();
  const reduce = useReducedMotion();
  const scale = useSharedValue(reduce ? 1 : 0.9);
  const stamp = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  useEffect(() => {
    haptic.wave();
    if (!reduce) scale.set(withSequence(withSpring(1.06, spring.expressiveFast), withSpring(1, spring.expressive)));
  }, [reduce, scale]);
  return (
    <>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
        <WavingHand size={160} wave={1} />
        <Animated.View style={[{ transformOrigin: 'left center' }, stamp]}>
          <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
            {name ? t('setup.isIn', { name }) : t('setup.youAreIn')}
          </ThemedText>
        </Animated.View>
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
  const router = useRouter();
  const me = useMe();
  const update = useMutation(api.users.updateProfile);
  const [step, setStep] = useState<Step>();
  const [name, setName] = useState<string>();
  const [error, setError] = useState(false);

  if (!me) return <Poster>{null}</Poster>; // loading: the plain poster, no spinner

  // Decided once per visit: only without a name from Apple/Google. `name` is set once the step was answered.
  const askName = !me.name || name !== undefined;
  const steps: Step[] = askName ? ['name', 'interests', 'drop'] : ['interests', 'drop'];
  const current = step ?? steps[0];
  const save = async (args: Parameters<typeof update>[0], next: Step) => {
    setError(false);
    try {
      await update(args);
      setStep(next);
    } catch {
      haptic.error();
      setError(true);
    }
  };
  const shownName = firstName(name ?? me.name);

  return (
    <Poster>
      {current !== 'done' ? <Progress steps={steps} step={current} /> : null}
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
            onDone={(interests) => save({ interests, allInterests: interests.length === CATEGORIES.length }, 'drop')}
          />
        ) : current === 'drop' ? (
          <DropStep name={shownName} onDone={(dropOptIn) => save({ dropOptIn, done: true }, 'done')} />
        ) : (
          <DoneStep name={shownName} onGo={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        )}
      </Animated.View>
      {error ? (
        <ThemedText variant="subhead" tone="destructive" accessibilityLiveRegion="polite">
          {t('setup.error')}
        </ThemedText>
      ) : null}
    </Poster>
  );
}
