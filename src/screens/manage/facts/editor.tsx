// The editor of one fact, on its own surface (the route /fact, docs/tech/ADMIN.md "The fact contract"): the tile is
// where you read, this is where you type. Native: a modal page under the native bar, since a sheet cannot scroll and
// hours, a picture or a description are long. Web: the house dialog, which scrolls its body and pins its buttons.
import { Stack } from 'expo-router';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { fadeIn, slide } from '@/components/motion';
import { pageContent } from '@/components/page';
import { Message } from '@/components/screen-state';
import { Sheet, useGoBack } from '@/components/sheet';
import { StatusLine } from '@/components/status-line';
import { ThemedText } from '@/components/themed-text';
import { space } from '@/constants/theme';
import { t } from '@/i18n';

import { Page, PageSkeleton } from '../page';
import { label, OK, originOf, useFactEdit, type CardBase, type Edit, type Patch, type PatchBase, type Spec } from './kit';
import { clip } from './model';

const os = process.env.EXPO_OS;
const e = (key: string, options?: Record<string, unknown>) => t(`manage.facts.edit.${key}`, options);

/**
 * The surface: the fact's label as the title, what is stored now, the control, how it went, the buttons. Also the Schalter editor's (admin/flags/edit.tsx).
 * `step`: an editor of several steps on this one surface names the one it shows, so each starts at its top instead of
 * where the last one was scrolled to.
 */
export function Frame({ title, line, note, error, actions, step, children }: { title: string; line?: string; note?: string; error?: string; actions?: ReactNode; step?: string; children: ReactNode }) {
  const back = useGoBack();
  // Web: the dialog stays (remounting it would open it again), so its scroller goes back to the top.
  const top = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (os !== 'web') return;
    for (let el = (top.current as unknown as HTMLElement | null)?.parentElement; el; el = el.parentElement) if (el.scrollTop) el.scrollTop = 0;
  }, [step]);
  if (os === 'web') {
    return (
      <Sheet title={title} body={line} status={{ text: error || note, error: !!error }} actions={actions}>
        <View ref={top} style={{ display: 'none' }} />
        {children}
      </Sheet>
    );
  }
  return (
    // The first step is simply there; a later one is a new page from its top that fades in.
    <LayoutAnimationConfig skipEntering>
      <Page key={step} title={title}>
        {/* iOS: a modal has no back button of its own (Android's bar has the arrow); swiping down closes too. */}
        {os === 'ios' ? <Stack.Screen options={{ headerLeft: () => <IconButton icon="close" variant="plain" label={t('common.close')} onPress={back} /> }} /> : null}
        <Animated.View entering={fadeIn} style={{ gap: pageContent.gap }}>
          {line ? <ThemedText tone="secondaryLabel">{line}</ThemedText> : null}
          {children}
          <View style={{ gap: space.sm }}>
            <StatusLine text={note} />
            <StatusLine text={error} error />
            <Animated.View layout={slide} style={{ gap: space.sm }}>
              {actions}
            </Animated.View>
          </View>
        </Animated.View>
      </Page>
    </LayoutAnimationConfig>
  );
}

function Form<C extends CardBase, A extends PatchBase, D>({ card, spec, edit, patch }: { card: C; spec: Spec<C, A>; edit: Edit<C, A, D>; patch: Patch<A> }) {
  const state = useFactEdit(card, spec.fact, edit, patch);
  const { touched, draft, busy } = state;
  const info = card.facts[spec.fact] ?? OK;
  const live = info.state === 'missing' ? undefined : spec.value(card);
  // "Jetzt: Di – Sa 17–1 · Quelle · ungeprüft"
  const line = [live ? e('now', { value: clip(live) }) : e('nowEmpty'), originOf(card, info), info.state === 'guess' ? t('manage.facts.state.guess') : undefined].filter(Boolean).join(' · ');
  const note = state.stale ? (live ? e('changed', { value: clip(live) }) : e('changedEmpty')) : info.state === 'waiting' ? e('waiting') : undefined;
  const bad = edit.bad?.(draft);
  return (
    <Frame
      title={label(spec.fact)}
      line={line}
      note={note}
      error={state.error}
      actions={
        state.stale ? (
          <>
            <Button label={e('anyway')} busy={busy} disabled={bad} onPress={() => state.send(draft, true)} />
            <Button variant="plain" label={t('common.discard')} onPress={state.discard} />
          </>
        ) : (
          <>
            {/* A single choice saves on its tap. */}
            {edit.instant ? null : <Button label={t(busy ? 'manage.shell.saving' : 'common.save')} busy={busy} disabled={!(touched || state.accepts) || bad} onPress={() => state.send(draft)} />}
            {info.state === 'guess' && !touched ? <Button variant="plain" icon="check" label={e('confirm')} onPress={state.agree} /> : null}
          </>
        )
      }>
      <edit.Control key={state.rev} card={card} draft={draft} set={state.set} save={state.save} />
    </Frame>
  );
}

/**
 * One fact's editor as the whole surface. `card`: the live card (undefined: loading; null: gone). A fact this side may
 * not edit, or one without an editor, has nothing to show here: its cell never links to it.
 */
export function FactEditor<C extends CardBase, A extends PatchBase>({ card, specs, name, patch }: { card: C | null | undefined; specs: readonly Spec<C, A>[]; name: string; patch: Patch<A> }) {
  const spec = specs.find((s) => s.fact === name);
  const title = spec ? label(spec.fact) : t('manage.facts.gone');
  if (card === undefined) {
    return (
      <Frame title={title}>
        <PageSkeleton />
      </Frame>
    );
  }
  if (!card || !spec?.edit || spec.locked?.(card)) {
    return (
      <Frame title={title}>
        <Message icon="eyeOff" title={t('manage.facts.gone')} />
      </Frame>
    );
  }
  return <Form card={card} spec={spec} edit={spec.edit} patch={patch} />;
}
