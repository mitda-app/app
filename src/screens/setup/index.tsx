import { useMutation } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { Redirect, type Href } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { BackHandler, View } from 'react-native';
import Animated, { FadeInRight, FadeInUp, FadeOutLeft, LinearTransition, SlideInDown, useReducedMotion } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { BlobDuo } from '@/components/blob';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { categoryIcons } from '@/components/media';
import { Pop, slide, sprung, Swap } from '@/components/motion';
import { Poster, PosterBase } from '@/components/poster';
import { useGoBack } from '@/components/sheet';
import { BrandInput } from '@/components/sign-in';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { blob, brandSurface, categoryColor, categoryColors, control, duration, ease, markSize, moment, radius, space, spring, stickerFloat, stickerTilt, touchTarget, useBrand, usePoster } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { guestInterests } from '@/hooks/use-interests';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { pendingAsk } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { CATEGORIES, type Category } from '@/utils/categories';
import { haptic } from '@/utils/haptics';
import { nameError } from '@/utils/names';
import { syncPushToken } from '@/utils/push';

type Step = 'name' | 'interests' | 'done';
// Steps move like pages: the old one leaves to the left, the new one comes in from the right. Reduce Motion: they swap.
// The new one waits until the old one is out of the way; it leaves faster than the next one comes (MOTION.md §2).
const enter = sprung(FadeInRight).delay(duration.small);
const exit = sprung(FadeOutLeft, spring.fast);
// The current dot stretches and its neighbours make room, on a spring. Reduce Motion: only the colour changes.
const stretch = sprung(LinearTransition, spring.fast);

/** The way one step back, then one dot per step, the current one stretched. */
function Progress({ steps, step, onBack }: { steps: string[]; step: string; onBack?: () => void }) {
  const p = usePoster();
  const i = steps.indexOf(step);
  return (
    <View style={{ flexDirection: 'row', gap: space.md, minHeight: touchTarget, alignItems: 'center' }}>
      {onBack ? <IconButton icon="back" label={t('common.goBack')} onPress={onBack} color={p.fg} background={p.card} /> : null}
      <View accessible accessibilityLabel={t('setup.progress', { n: i + 1, of: steps.length })} style={{ flexDirection: 'row', gap: space.xs, alignItems: 'center' }}>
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
    </View>
  );
}

/** Only for people without a name from Apple/Google. The field sits at the top; the button is on the base, which rides on the keyboard. */
function NameStep({ name, onChange, onSubmit }: { name: string; onChange: (name: string) => void; onSubmit: () => void }) {
  const p = usePoster();
  const shown = firstName(name);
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
        onChangeText={onChange}
        placeholder={t('setup.namePlaceholder')}
        aria-label={t('setup.nameAsk')}
        autoComplete="given-name"
        textContentType="givenName"
        autoCapitalize="words"
        autoFocus
        maxLength={30}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
      />
    </View>
  );
}

/**
 * One interest sticker: crooked and gently bobbing on its own beat until picked; then it pops ~6 % bigger, stands
 * straight and fills with its category colour, with a checkmark. Reduce Motion: no bobbing or pop, the colour carries the state.
 * The ink edge keeps a picked one a shape on the flamingo poster (every `soft` is ~1:1 against it).
 * `canvas`: off the poster, in Konto's interests sheet: an unpicked one is the brand's soft container with its text
 * colour (plain colours, so the change to picked still animates), and a step smaller so all of them fit a sheet.
 */
export function Sticker({ category, index, on, onPress, canvas }: { category: Category; index: number; on: boolean; onPress: () => void; canvas?: boolean }) {
  const poster = usePoster();
  const brand = useBrand();
  const p = canvas ? { card: brand.accentContainer, fg: brand.onAccentContainer } : poster;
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
          minHeight: canvas ? control.md : control.lg,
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

/**
 * The picks of the interest question and its one button (owner, 2026-12-17): with nothing picked the button is "Mich
 * holt alles raus", the first choice, and the stickers get picked in a random order on an uneven beat, as if tapped by
 * hand, before it moves on. Saved as "everything", which also covers categories added later (docs/tech/AUTH.md
 * "Setup"). With a pick, the same button goes on with the picks.
 */
export function useInterestPick(initial: readonly string[], onDone: (interests: Category[]) => void) {
  const [picked, setPicked] = useState(() => CATEGORIES.filter((c) => initial.includes(c)));
  const [running, setRunning] = useState(false);
  // The cascade's timers: a step back (`stop`) or leaving ends it, so it never lands on "done" after that.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setRunning(false);
  };
  useEffect(() => {
    const all = timers;
    return () => all.current.forEach(clearTimeout);
  }, []);
  const toggle = (c: Category) => {
    if (!running) setPicked((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));
  };
  const go = () => {
    if (running) return;
    haptic.tap();
    if (picked.length) return onDone(picked);
    setRunning(true);
    let at = 0;
    for (const { c } of CATEGORIES.map((c) => ({ c, r: Math.random() })).sort((a, b) => a.r - b.r)) {
      at += stickerFloat.cascade * (0.3 + Math.random() * 1.4); // 0.3–1.7 × the beat: some land together, some lag
      const id = setTimeout(() => {
        haptic.select();
        setPicked((list) => [...list, c]);
      }, at);
      timers.current.push(id);
    }
    const id = setTimeout(() => {
      timers.current = [];
      setRunning(false);
      onDone(CATEGORIES);
    }, at + duration.enter * 2);
    timers.current.push(id);
  };
  return { picked, toggle, go, stop };
}

/**
 * The interest question on a poster: setup's step, and the guest's interest poster (`screens/start`). The question is a
 * size under the poster's statements ("Bist du mitda?", "Lena ist mitda."), so the stickers fit one phone screen.
 */
export function Interests({ picked, toggle }: { picked: readonly Category[]; toggle: (c: Category) => void }) {
  const p = usePoster();
  return (
    <>
      <ThemedText variant="displayMedium" accessibilityRole="header" style={{ color: p.fg }}>
        {t('setup.interestsTitle')}
      </ThemedText>
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.lg, justifyContent: 'center' }}>
          {CATEGORIES.map((c, i) => (
            <Sticker key={c} category={c} index={i} on={picked.includes(c)} onPress={() => toggle(c)} />
          ))}
        </View>
      </View>
    </>
  );
}

/**
 * The last screen, and often the only one: "Lena ist mitda." stamps in, the friends high-five, three soft pulses on
 * the same beat. The moment stands alone first (`moment.alone`); then the base rises with the one question left, the
 * Wochenend-Drop, and its notification lands above, as the real thing before the OS asks, so "Allow" is an informed yes
 * (a refusal is final on iOS). `picks`: the person's own interests, which the sample names.
 */
function DoneStep({ name, picks, asked }: { name?: string; picks?: string; /** The Drop question is on screen. */ asked: boolean }) {
  const p = usePoster();
  useEffect(() => {
    haptic.wave();
  }, []);
  return (
    <>
      {asked ? (
        // A preview of the real notification: content, not chrome.
        <Animated.View
          entering={sprung(FadeInUp, spring.effects).delay(duration.enter)}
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
              {picks ? t('setup.dropPreviewPicks', { picks }) : t('setup.dropPreviewBody')}
            </ThemedText>
          </View>
        </Animated.View>
      ) : null}
      {/* Centred in the room that is left: it glides up as the base rises and the notification lands. */}
      <Animated.View layout={slide} style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.lg }}>
        {/* Two friends high-five once, then idle; the line settles at 100 % (scaled-up text blurs). */}
        <BlobDuo size={blob.size.duo} scheme="light" />
        <Pop play>
          <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg, textAlign: 'center' }}>
            {name ? t('setup.isIn', { name }) : t('setup.youAreIn')}
          </ThemedText>
        </Pop>
      </Animated.View>
    </>
  );
}

/**
 * Setup after the first sign-in (/setup, opened by SetupGate). Later changes happen in the account tab's own forms.
 * Most people see one screen: "Lena ist mitda." with the Drop question (docs/tech/AUTH.md "Setup"). Before it, only
 * what is still missing: the name when Apple/Google gave none (email sign-in), the interests when this device was
 * never asked as a guest (the poster behind Konto's stickers). Each step saves on its own.
 */
export function Setup() {
  const me = useMe();
  if (me === undefined) return <Poster>{null}</Poster>; // loading: the plain poster, no spinner
  // Signed out (a stale link, a sign-out mid-way): to the sign-in poster, which comes back here once signed in.
  if (me === null) return <Redirect href={'/welcome' as Href} />;
  return <Steps me={me} />;
}

function Steps({ me }: { me: NonNullable<ReturnType<typeof useMe>> }) {
  const back = useGoBack();
  const update = useMutation(api.users.updateProfile);
  const [step, setStep] = useState<Step>();
  const [name, setName] = useState(me.name ?? '');
  const [error, setError] = useState<boolean | string>(false);
  const [busy, setBusy] = useState(false);
  // What this device picked as a guest, and what was tapped before signing in: both read once per visit.
  const [guest] = useState(guestInterests);
  const [backTo] = useState(() => {
    const ask = pendingAsk();
    return ask?.then ? ask.thing?.title : undefined;
  });
  // Decided once per visit, so a step that was answered is still there to go back to: the name only without one from
  // Apple/Google; the interests only when neither this device (even "nothing") nor an earlier visit answered.
  const [ask] = useState(() => ({ name: !me.name, interests: guest === undefined && !interestsOf(me).length }));
  // The guest's picks become the account's, once: the question is not asked a second time.
  const adopt = useEffectEvent(() => {
    if (guest?.length && !interestsOf(me).length) update({ interests: guest, allInterests: guest.length === CATEGORIES.length }).catch(() => {});
  });
  useEffect(() => adopt(), []); // once per visit

  // The Drop comes as a push, and the web has none: the question is asked in the app only (Einstellungen has the switch).
  const drop = process.env.EXPO_OS !== 'web';
  const steps: Step[] = [...(ask.name ? (['name'] as const) : []), ...(ask.interests ? (['interests'] as const) : []), 'done'];
  // What is behind the person already counts: the interests they picked as a guest, the account they just made.
  const dots = [...(ask.interests ? [] : ['picked']), 'account', ...steps];
  const current = step ?? steps[0];
  const prev: Step | undefined = steps[steps.indexOf(current) - 1];
  const save = async (args: Parameters<typeof update>[0], next?: Step) => {
    if (busy) return;
    setError(false);
    setBusy(true);
    try {
      await update(args);
      if (next) setStep(next);
      else back();
    } catch (e) {
      haptic.error();
      setError(nameError(e) ?? true);
    }
    setBusy(false); // not in a `finally`: the compiler skips a component with one
  };
  // Every sticker picked, by the button or by hand, means "everything".
  const pick = useInterestPick(interestsOf(me), (interests) => save({ interests, allInterests: interests.length === CATEGORIES.length }, 'done'));
  const shownName = firstName(name);
  const confirmName = () => {
    if (!shownName) return;
    haptic.tap();
    save({ name }, ask.interests ? 'interests' : 'done');
  };
  const done = (dropOptIn?: boolean) => save({ ...(dropOptIn !== undefined && { dropOptIn }), done: true });
  const yes = async () => {
    haptic.tap();
    const granted = (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
    if (granted) syncPushToken();
    done(granted);
  };

  // The ending stands alone for a moment before its question comes.
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (current !== 'done' || !drop) return;
    const id = setTimeout(() => setAsked(true), moment.alone);
    return () => clearTimeout(id);
  }, [current, drop]);
  // One step back; coming to the ending again, its moment plays again.
  const stepBack = prev
    ? () => {
        pick.stop();
        setAsked(false);
        setStep(prev);
      }
    : undefined;
  // Android's back is one step back too; on the first step it leaves the app (`useHeldOpen`).
  const stopPick = useEffectEvent(() => pick.stop());
  useEffect(() => {
    if (process.env.EXPO_OS !== 'android' || !prev) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      stopPick();
      setAsked(false);
      setStep(prev);
      return true;
    });
    return () => sub.remove();
  }, [prev]);

  // Up to three of their own picks for the sample; "everything" needs no names.
  const mine = interestsOf(me);
  const picks = mine.length && mine.length < CATEGORIES.length ? mine.slice(0, 3).map((c) => t(`category.${c as Category}`)).join(', ') : undefined;
  const status = <StatusLine text={error === true ? t('setup.error') : error || undefined} error />;

  return (
    <Poster
      base={
        current !== 'done' ? (
          <PosterBase>
            {status}
            {current === 'name' ? (
              <Button label={t('setup.next')} onPress={confirmName} disabled={!shownName} busy={busy} />
            ) : (
              <Button label={pick.picked.length ? t('setup.next') : t('setup.everything')} onPress={pick.go} busy={busy} />
            )}
          </PosterBase>
        ) : !drop ? (
          <PosterBase>
            {status}
            <Button
              label={backTo ? t('setup.backTo', { name: backTo }) : t('setup.go')}
              busy={busy}
              onPress={() => {
                haptic.tap();
                done();
              }}
            />
          </PosterBase>
        ) : asked ? (
          <PosterBase entering={sprung(SlideInDown)}>
            <View style={{ gap: space.xxs }}>
              <ThemedText variant="headline">{t('setup.dropTitle')}</ThemedText>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t('setup.dropBody')}
              </ThemedText>
            </View>
            {status}
            <Button icon="bolt" label={t('setup.dropYes')} onPress={yes} busy={busy} />
            <Button
              variant="plain"
              color={brandSurface.flamingo}
              label={backTo ? t('setup.backTo', { name: backTo }) : t('setup.go')}
              onPress={() => {
                haptic.tap();
                done(false);
              }}
            />
          </PosterBase>
        ) : undefined
      }>
      <Progress steps={dots} step={current} onBack={stepBack} />
      <Animated.View key={current} entering={enter} exiting={exit} style={{ flex: 1, gap: space.xl }}>
        {current === 'name' ? (
          <NameStep name={name} onChange={setName} onSubmit={confirmName} />
        ) : current === 'interests' ? (
          <Interests picked={pick.picked} toggle={pick.toggle} />
        ) : (
          <DoneStep name={firstName(me.name) ?? shownName} picks={picks} asked={asked} />
        )}
      </Animated.View>
    </Poster>
  );
}
