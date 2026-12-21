import { useMutation } from 'convex/react';
import * as Notifications from 'expo-notifications';
import { Redirect, type Href } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { BackHandler, TextInput, View } from 'react-native';
import Animated, { FadeInRight, FadeOutLeft, LinearTransition, SlideInDown, SlideOutDown, ZoomIn, useReducedMotion } from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import { pictureFor } from '@/components/avatar-stack';
import { BlobDuo, clapLength } from '@/components/blob';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { groupIcons } from '@/components/media';
import { Pop, sprung } from '@/components/motion';
import { Poster, PosterBase } from '@/components/poster';
import { useGoBack } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { blob, brandSurface, categoryColors, groupFamily, control, duration, ease, markSize, moment, nameRest, radius, shadow, space, spring, sticker, stickerFloat, stickerTilt, touchTarget, type, useBrand, usePoster, withAlpha } from '@/constants/theme';
import { guestInterests } from '@/hooks/use-interests';
import { firstName, interestsOf, useMe } from '@/hooks/use-me';
import { pendingAsk } from '@/hooks/use-nudge';
import { t } from '@/i18n';
import { CATEGORIES, GROUP_KEYS, categoriesOfGroups, groupsOf, type Category, type Group } from '@/utils/categories';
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

/**
 * Only for people without a name from Apple/Google: they write it onto their own sticker (owner, 2026-12-21, mock-up
 * `mockups/setup-rework-3.html`, A). The same paper as an interest, bigger, with their picture in the disc. Empty it
 * lies crooked; with a name it stands straight with its edge, like a picked interest. The picture is picked from the
 * name, so it comes once typing rests (`nameRest`), not with every letter. The button is on the base, which rides on the keyboard.
 */
function NameStep({ name, onChange, onSubmit }: { name: string; onChange: (name: string) => void; onSubmit: () => void }) {
  const p = usePoster();
  const brand = useBrand();
  const reduce = useReducedMotion();
  const typed = name.trim();
  const [rested, setRested] = useState(typed);
  useEffect(() => {
    const id = setTimeout(() => setRested(typed), nameRest);
    return () => clearTimeout(id);
  }, [typed]);
  const face = typed && rested === typed;
  return (
    <View style={{ gap: space.xl }}>
      <View style={{ gap: space.sm }}>
        <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg }}>
          {t('setup.nameAsk')}
        </ThemedText>
        <ThemedText style={{ color: p.muted }}>{t('setup.nameHint')}</ThemedText>
      </View>
      <Animated.View
        style={{
          minHeight: sticker.tag,
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.md,
          paddingLeft: space.md,
          paddingRight: space.xl,
          borderRadius: radius.full,
          backgroundColor: p.paper,
          boxShadow: shadow.sticker,
          // Always there, so the edge arriving moves nothing.
          borderWidth: 2,
          borderColor: typed ? p.onPaper : 'transparent',
          transform: [{ rotate: typed ? '0deg' : stickerTilt[4] }],
          transitionProperty: ['transform', 'borderColor'],
          transitionDuration: reduce ? 0 : duration.enter,
          transitionTimingFunction: [ease.cssPop, ease.cssOut],
        }}>
        <View style={{ width: sticker.tagDisc, height: sticker.tagDisc, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: categoryColors.pink.soft }}>
          {face ? (
            <Animated.View key={rested} entering={sprung(ZoomIn, spring.expressive)} style={{ width: '80%', height: '80%' }}>
              <Image source={pictureFor(rested)} style={{ flex: 1 }} contentFit="contain" />
            </Animated.View>
          ) : (
            <Icon name="account" color={categoryColors.on} />
          )}
        </View>
        <TextInput
          value={name}
          onChangeText={onChange}
          placeholder={t('setup.namePlaceholder')}
          // Well under the text's strength: a placeholder must never read as a typed name.
          placeholderTextColor={withAlpha(p.onPaper, 0.4)}
          // Android draws its own teal cursor and handles otherwise; iOS takes the app's tint.
          {...(process.env.EXPO_OS === 'android' && { cursorColor: brand.accent, selectionHandleColor: brand.accent, selectionColor: withAlpha(brand.accent, 0.25) })}
          aria-label={t('setup.nameAsk')}
          autoComplete="given-name"
          textContentType="givenName"
          autoCapitalize="words"
          autoFocus
          maxLength={30}
          returnKeyType="done"
          onSubmitEditing={onSubmit}
          style={[type.displaySmall, { flex: 1, minWidth: 0, color: p.onPaper }]}
        />
      </Animated.View>
    </View>
  );
}

/**
 * One interest sticker (owner, 2026-12-21, mock-up `mockups/setup-rework-2.html`, A): opaque paper with a lift and a
 * colour disc that carries the group's mark, crooked and gently bobbing on its own beat. Picked, it pops ~6 % bigger,
 * stands straight, fills with its colour, gets the ink edge, and the mark in the disc turns into a check. Reduce
 * Motion: no bobbing or pop, the colours carry the state.
 * `canvas`: off the poster, in Konto's interests sheet: the paper is the brand's soft container, flat, and a step
 * smaller so all of them fit a sheet. `small`: shown, not asked (under the name at setup's end): picked, still, no press.
 */
export function Sticker({ group, index, on, onPress, canvas, small }: { group: Group; index: number; on: boolean; onPress?: () => void; canvas?: boolean; small?: boolean }) {
  const poster = usePoster();
  const brand = useBrand();
  const p = canvas ? { paper: brand.accentContainer, onPaper: brand.onAccentContainer } : poster;
  const reduce = useReducedMotion();
  const tilt = stickerTilt[index % stickerTilt.length];
  const { soft } = categoryColors[groupFamily[group]];
  const fg = on ? categoryColors.on : p.onPaper;
  const disc = small ? sticker.discSm : sticker.disc;
  // Same transform shape in every state, so the change animates instead of jumping.
  const pose = (y: number, rotate: string, scale: number) => ({ transform: [{ translateY: y }, { rotate }, { scale }] });
  const face = (
    <>
      {/* The disc: the group's colour with its mark in ink; picked, ink with the check in the colour. */}
      <Animated.View
        style={{
          width: disc,
          height: disc,
          borderRadius: radius.full,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: on ? categoryColors.on : soft,
          transitionProperty: 'backgroundColor',
          transitionDuration: duration.enter,
          transitionTimingFunction: ease.cssOut,
        }}>
        <Icon name={on ? 'check' : groupIcons[group]} size="inline" color={on ? soft : categoryColors.on} />
      </Animated.View>
      <ThemedText variant={small ? 'label' : 'headline'} style={{ color: fg }}>
        {t(`group.${group}`)}
      </ThemedText>
    </>
  );
  const row = { paddingLeft: small ? space.xs : space.sm, paddingRight: small ? space.md : space.lg, flexDirection: 'row', gap: small ? space.xs : space.sm, alignItems: 'center', borderRadius: radius.full } as const;
  return (
    <Animated.View
      style={[
        {
          borderRadius: radius.full,
          backgroundColor: on ? soft : p.paper,
          boxShadow: canvas ? undefined : shadow.sticker,
          // Always there, so picking doesn't change the size and reflow the wrap.
          borderWidth: 2,
          borderColor: on ? categoryColors.on : 'transparent',
          transitionProperty: ['transform', 'backgroundColor', 'borderColor'],
          transitionDuration: reduce ? 0 : duration.enter,
          transitionTimingFunction: [ease.cssPop, ease.cssOut, ease.cssOut],
        },
        small
          ? pose(0, tilt, 1)
          : on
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
      {onPress ? (
        <Touchable
          accessibilityRole="togglebutton"
          accessibilityState={{ checked: on }}
          onPress={() => {
            haptic.select();
            onPress();
          }}
          style={{ ...row, minHeight: canvas ? control.md : control.lg }}>
          {face}
        </Touchable>
      ) : (
        <View style={{ ...row, minHeight: control.sm }}>{face}</View>
      )}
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
  // The question is asked in groups (8 stickers); what is saved is every category of the picked ones.
  // shortcut: a category added to a group later is not in a saved pick; save the groups themselves when that happens.
  const [picked, setPicked] = useState(() => groupsOf(initial));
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
  const toggle = (c: Group) => {
    if (!running) setPicked((list) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]));
  };
  const go = () => {
    if (running) return;
    haptic.tap();
    if (picked.length) return onDone(picked.length === GROUP_KEYS.length ? CATEGORIES : categoriesOfGroups(picked));
    setRunning(true);
    let at = 0;
    for (const { c } of GROUP_KEYS.map((c) => ({ c, r: Math.random() })).sort((a, b) => a.r - b.r)) {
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
 * size under the poster's statements ("Bist du mitda?", "Lena ist mitda."), so the stickers fit one phone screen. One
 * line says what the answer is for. The stickers lie two to a row, the rows nudged left and right like a sticker sheet.
 */
export function Interests({ picked, toggle }: { picked: readonly Group[]; toggle: (c: Group) => void }) {
  const p = usePoster();
  const rows = GROUP_KEYS.reduce<Group[][]>((all, g, i) => (i % 2 ? all[all.length - 1].push(g) : all.push([g]), all), []);
  return (
    <>
      <View style={{ gap: space.sm }}>
        <ThemedText variant="displayMedium" accessibilityRole="header" style={{ color: p.fg }}>
          {t('setup.interestsTitle')}
        </ThemedText>
        <ThemedText style={{ color: p.muted }}>{t('setup.interestsWhy')}</ThemedText>
      </View>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
        {rows.map((row, r) => (
          // Wraps by itself where two don't fit a row (the largest text sizes).
          <View key={row[0]} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, justifyContent: 'center', transform: [{ translateX: r % 2 ? space.sm : -space.sm }] }}>
            {row.map((c, i) => (
              <Sticker key={c} group={c} index={r * 2 + i} on={picked.includes(c)} onPress={() => toggle(c)} />
            ))}
          </View>
        ))}
      </View>
    </>
  );
}

/**
 * The last screen, and often the only one (owner, 2026-12-21, mock-up `mockups/setup-rework-3.html`): the two friends
 * stand there, "Lena ist mitda." stamps in, and the person's own stickers land under it, one after the other. Then the
 * base slides in with the one question left (see `Steps`). The friends move only as the answer to a press: either
 * button lets them go (`go`), they high-five, and the app opens. One place to look at a time.
 */
function DoneStep({ name, mine, go }: { name?: string; /** Up to three of the person's own interest groups. */ mine: readonly Group[]; /** A button was pressed: the high-five. */ go: boolean }) {
  const p = usePoster();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.lg }}>
      <BlobDuo size={blob.size.duo} scheme="light" hold={!go} />
      {/* The line settles at 100 % (scaled-up text blurs). */}
      <Pop play>
        <ThemedText variant="poster" accessibilityRole="header" style={{ color: p.fg, textAlign: 'center' }}>
          {name ? t('setup.isIn', { name }) : t('setup.youAreIn')}
        </ThemedText>
      </Pop>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, minHeight: control.sm }}>
        {mine.map((g, i) => (
          <Animated.View key={g} entering={sprung(ZoomIn, spring.expressive).delay(duration.enter * (2 + i / 2))}>
            <Sticker small group={g} index={i} on />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

/** The Drop as it will arrive, above its question in the base: what the yes gets you, before the OS asks. Content, not chrome. */
function DropSample({ name, picks }: { name?: string; picks?: string }) {
  const p = usePoster();
  return (
    <View style={{ flexDirection: 'row', gap: space.md, padding: space.md, borderRadius: radius.xl, borderCurve: 'continuous', backgroundColor: p.paper }}>
      <BrandMark kind="symbol" size={markSize.xs} />
      <View style={{ flex: 1, gap: space.xxs }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <ThemedText variant="captionStrong" style={{ color: p.onPaperMuted }}>
            mitda
          </ThemedText>
          <ThemedText variant="caption" style={{ color: p.onPaperMuted }}>
            {t('setup.dropPreviewTime')}
          </ThemedText>
        </View>
        <ThemedText variant="headline" style={{ color: p.onPaper }}>
          {name ? t('setup.dropPreviewTitle', { name }) : t('setup.dropPreviewTitleAnon')}
        </ThemedText>
        <ThemedText variant="subhead" style={{ color: p.onPaper }}>
          {picks ? t('setup.dropPreviewPicks', { picks }) : t('setup.dropPreviewBody')}
        </ThemedText>
      </View>
    </View>
  );
}

/**
 * Setup after the first sign-in (/setup, opened by SetupGate). Later changes happen in the account tab's own forms.
 * Most people see one screen: "Lena ist mitda." with the Drop question in the base, under a sample of the Drop
 * (docs/tech/AUTH.md "Setup"). Before it, only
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
  // The ending's answer: the base leaves, the friends high-five, and the app opens once both the save and the clap are through.
  const reduce = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const done = async (dropOptIn?: boolean) => {
    if (busy) return;
    setError(false);
    setBusy(true);
    setLeaving(true);
    haptic.wave();
    try {
      await Promise.all([update({ ...(dropOptIn !== undefined && { dropOptIn }), done: true }), new Promise((r) => setTimeout(r, reduce ? 0 : clapLength()))]);
      back();
    } catch {
      // The base comes back with the error line above its buttons.
      haptic.error();
      setError(true);
      setLeaving(false);
    }
    setBusy(false); // not in a `finally`: the compiler skips a component with one
  };
  const yes = async () => {
    haptic.tap();
    const granted = (await Notifications.requestPermissionsAsync().catch(() => ({ granted: false }))).granted;
    if (granted) syncPushToken();
    done(granted);
  };

  // The ending stands alone for a moment before its question comes.
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (current !== 'done') return;
    const id = setTimeout(() => setAsked(true), moment.alone);
    return () => clearTimeout(id);
  }, [current]);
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
  const myGroups = mine.length && mine.length < CATEGORIES.length ? groupsOf(mine).slice(0, 3) : [];
  const picks = myGroups.length ? myGroups.map((g) => t(`group.${g}`)).join(', ') : undefined;
  const doneName = firstName(me.name) ?? shownName;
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
        ) : leaving || !asked ? undefined : !drop ? (
          <PosterBase entering={sprung(SlideInDown)} exiting={sprung(SlideOutDown, spring.fast)}>
            {status}
            <Button label={backTo ? t('setup.backTo', { name: backTo }) : t('setup.go')} onPress={() => done()} />
          </PosterBase>
        ) : (
          <PosterBase entering={sprung(SlideInDown)} exiting={sprung(SlideOutDown, spring.fast)}>
            <DropSample name={doneName} picks={picks} />
            <View style={{ gap: space.xxs }}>
              <ThemedText variant="headline">{t('setup.dropTitle')}</ThemedText>
              <ThemedText variant="subhead" tone="secondaryLabel">
                {t('setup.dropBody')}
              </ThemedText>
            </View>
            {status}
            <Button icon="bolt" label={t('setup.dropYes')} onPress={yes} />
            <Button variant="plain" color={brandSurface.flamingo} label={backTo ? t('setup.backTo', { name: backTo }) : t('setup.go')} onPress={() => done(false)} />
          </PosterBase>
        )
      }>
      <Progress steps={dots} step={current} onBack={stepBack} />
      <Animated.View key={current} entering={enter} exiting={exit} style={{ flex: 1, gap: space.xl }}>
        {current === 'name' ? (
          <NameStep name={name} onChange={setName} onSubmit={confirmName} />
        ) : current === 'interests' ? (
          <Interests picked={pick.picked} toggle={pick.toggle} />
        ) : (
          <DoneStep name={doneName} mine={myGroups} go={leaving} />
        )}
      </Animated.View>
    </Poster>
  );
}
