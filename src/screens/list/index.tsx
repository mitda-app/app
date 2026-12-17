// Listen (docs/tech/SOCIAL.md): the bookmark button, the "which list?" sheet, the public list page and the Pläne-tab group.
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { Stack, useRouter, type Href } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { use, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { DEFAULT_LIST } from '@convex/lib/social';
import { Button } from '@/components/button';
import { SectionHeader } from '@/components/card';
import { Field, ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { LegalNote } from '@/components/legal';
import { useLinkFrame } from '@/components/link-frame';
import { Appear, fadeOut, skeletonOut, slide, Swap } from '@/components/motion';
import { Page, pageContent, PageTitle } from '@/components/page';
import { DetailMissing } from '@/components/detail';
import { OnToolbar } from '@/components/fab';
import { Message, VisibleCenter } from '@/components/screen-state';
import { Sheet, useGoBack } from '@/components/sheet';
import { SignUpPrompt } from '@/components/sign-in';
import { Skeleton } from '@/components/skeleton';
import { StaggerIn } from '@/components/stagger-in';
import { StatusLine } from '@/components/status-line';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { WebHomeMark } from '@/components/web-home-mark';
import { Touchable } from '@/components/touchable';
import { colors, control, radius, space, touchTarget, type, useBrand } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useGate } from '@/hooks/use-nudge';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { useSignals } from '@/screens/crew';
import { EventCard, EventCardSkeleton, PlaceCard } from '@/screens/feed/event-card';
import { queryClock } from '@/utils/clock';
import { confirm } from '@/utils/confirm';
import { haptic } from '@/utils/haptics';
import { errorCode } from '@/utils/manage-error';
import { nameError } from '@/utils/names';

/** `name`: the entry's title, for the web's welcome page when a guest taps save. */
type Item = { kind: 'event' | 'place'; id: string; name?: string };
const TITLE_MAX = 40; // checkListTitle in convex/lib/social.ts

function errorText(e: unknown) {
  const code = errorCode(e);
  const name = nameError(e);
  if (name) return name;
  return t(
    code === 'list full'
      ? 'social.lists.errorFull'
      : code === 'too many'
        ? 'social.lists.errorTooMany'
        : code === 'bad title'
          ? 'social.lists.errorTitle'
          : 'common.error',
  );
}

/** `useRun` with the lists' own error texts (its own speaks the dashboard's codes). */
function useListRun() {
  const base = useRun();
  const run = async (call: () => Promise<unknown>, done?: string) => {
    let reason: unknown;
    const ok = await base.run(
      () =>
        call().catch((e) => {
          reason = e;
          throw e;
        }),
      done,
    );
    if (!ok) base.setError(errorText(reason));
    return ok;
  };
  return { ...base, run };
}

/** `toggle` that flips the check at once (button and sheet read the same query); the server's answer replaces it. */
function useToggle() {
  return useMutation(api.lists.toggle).withOptimisticUpdate((store, { kind, id, listId }) => {
    const lists = store.getQuery(api.lists.forItem, { kind, id });
    if (!lists) return;
    store.setQuery(
      api.lists.forItem,
      { kind, id },
      lists.length
        ? lists.map((l, i) => ((listId ? l._id === listId : i === 0) ? { ...l, has: !l.has } : l))
        : // First save ever: the server creates the default list.
          [{ _id: 'pending' as Id<'lists'>, title: DEFAULT_LIST, has: true }],
    );
  });
}

/** Saving an entry: `press` toggles the default list, `pick` opens "which list?". The bookmark and the hero's double-tap share it. */
export function useSave({ kind, id, name }: Item) {
  const router = useRouter();
  const gate = useGate();
  const toast = useToast();
  const { isAuthenticated } = useConvexAuth();
  const lists = useQuery(api.lists.forItem, isAuthenticated ? { kind, id } : 'skip');
  const toggle = useToggle();
  const saved = !!lists?.some((l) => l.has);

  const open = () => router.push(`/save?kind=${kind}&id=${id}` as Href);
  const pick = () => {
    if (gate('save', name, open)) open();
  };
  const save = () => {
    haptic.select();
    // A refusal (a full list) rolls the icon back; the toast names the reason.
    const was = saved;
    const flip = () => toggle({ kind, id });
    // The one ending: where it went (or that it is gone), with the way back.
    flip()
      .then(() => toast.show(t(was ? 'social.lists.unsaved' : 'social.lists.savedToast'), { undo: () => void flip().catch(() => toast.show(t('common.error'))) }))
      .catch((e) => {
        haptic.error();
        toast.show(errorText(e));
      });
  };
  const press = () => {
    // A guest's tap is kept: it is saved to the default list once they are signed in.
    if (!gate('save', name, save) || !lists) return;
    // Saved on another list only: the default-list toggle would add it a second time instead of taking it out.
    if (saved && !lists[0].has) return pick();
    save();
  };
  return { saved, press, pick };
}

/** The bookmark next to the main button on event and place pages. Tap: the default list. Long-press: pick lists. */
export function SaveButton(item: Item) {
  const brand = useBrand();
  const { saved, press, pick } = useSave(item);
  const onToolbar = use(OnToolbar);

  return (
    // Not `IconButton`: it has no long-press, hint or accessibility actions.
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={t(saved ? 'social.lists.saved' : 'social.lists.save')}
      accessibilityHint={t('social.lists.pickHint')}
      accessibilityState={{ selected: saved }}
      accessibilityActions={[{ name: 'longpress', label: t('social.lists.pick') }]}
      onAccessibilityAction={pick}
      onPress={press}
      onLongPress={pick}
      style={{ width: control.md, height: control.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.full, backgroundColor: onToolbar ? undefined : colors.fill }}>
      <Icon name={saved ? 'saved' : 'save'} color={saved ? brand.selected : colors.label} />
    </Touchable>
  );
}

/** "Welche Liste?" (/save, a formSheet): a check per list, and a field for a new one. */
export function SaveSheet({ kind, id }: { kind: Item['kind']; id?: string }) {
  const brand = useBrand();
  const close = useGoBack();
  const router = useRouter();
  const gate = useGate();
  // No id: no query (its argument check would throw and take the screen below down with it).
  const lists = useQuery(api.lists.forItem, id ? { kind, id } : 'skip');
  const toggle = useToggle();
  const create = useMutation(api.lists.create);
  const [title, setTitle] = useState('');
  const { run, busy, error, setError, fail } = useListRun();
  // A guest who reached the sheet by a link: the sign-in first, as the bookmark does.
  const add = async () => {
    if (id && gate('save') && (await run(() => create({ title, kind, id }), t('social.lists.savedIn', { title: title.trim() })))) close();
  };

  if (!id) {
    return (
      <Sheet
        title={t('social.lists.saveGoneTitle')}
        body={t('social.lists.saveGone')}
        actions={<Button label={t('common.toFeed')} onPress={() => router.replace('/')} />}
      />
    );
  }
  return (
    <Sheet
      title={t('social.lists.sheetTitle')}
      status={{ text: error, error: true }}
      actions={<Button icon="add" label={t('social.lists.create')} onPress={add} busy={busy} disabled={!title.trim()} />}>
      {/* shortcut: no ScrollView in a fitToContents sheet (sheet.tsx), so 20 lists on a small phone can run past the screen; switch to fixed detents + a list if people hit that. */}
      {lists === undefined ? (
        // The section's corners, so the placeholder has the shape of the rows it stands for.
        <Animated.View exiting={skeletonOut} style={{ borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' }}>
          <Skeleton height={touchTarget} />
        </Animated.View>
      ) : lists.length ? (
        <Section>
          {lists.map((l) => (
            // Not `ListRow`: a pressable one draws a chevron and has no `checked` state for screen readers.
            <Touchable
              key={l._id}
              row
              accessibilityRole="checkbox"
              accessibilityState={{ checked: l.has }}
              onPress={() => {
                haptic.select();
                setError(undefined);
                toggle({ kind, id, listId: l._id }).catch((e) => fail(errorText(e)));
              }}
              style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
              <ThemedText variant="headline" style={{ flex: 1 }}>
                {l.title}
              </ThemedText>
              {/* Select (MOTION.md): the check cross-fades, as on the vote's options. */}
              <Swap id={l.has ? 'on' : 'off'}>
                <Icon name={l.has ? 'checked' : 'unchecked'} color={l.has ? brand.selected : colors.tertiaryLabel} />
              </Swap>
            </Touchable>
          ))}
        </Section>
      ) : null}
      {/* Straight on the sheet: one field needs no card around it. */}
      <Field
        flush
        label={t('social.lists.newLabel')}
        value={title}
        onChangeText={setTitle}
        placeholder={t('social.lists.newPlaceholder')}
        autoCapitalize="sentences"
        maxLength={TITLE_MAX}
      />
    </Sheet>
  );
}

/** Your lists, or how to start one (the /saved page). Signed out: what lists are for and the sign-in (W14). */
export function MyLists() {
  const router = useRouter();
  const gate = useGate();
  const { isAuthenticated, isLoading } = useConvexAuth();
  const lists = useQuery(api.lists.mine, isAuthenticated ? {} : 'skip');
  const state = isLoading || (isAuthenticated && !lists) ? 'loading' : !isAuthenticated ? 'guest' : lists?.length ? 'lists' : 'empty';
  // The skeleton fades into the lists, never a blink.
  return (
    <Swap id={state}>
      {state === 'guest' ? (
        <VisibleCenter tabBar={false}>
          <Message icon="heart-stool" title={t('social.lists.promptTitle')} body={t('social.lists.promptSave')} action={{ label: t('social.lists.promptCta'), onPress: () => gate('save'), variant: 'filled' }} />
        </VisibleCenter>
      ) : !lists ? (
        <Skeleton height={touchTarget * 3} />
      ) : lists.length === 0 ? (
        <VisibleCenter tabBar={false}>
          <Message
            icon="heart-stool"
            title={t('social.lists.emptyTitle')}
            body={t('social.lists.emptyMine')}
            action={{ label: t('common.toFeed'), onPress: () => router.navigate('/') }}
          />
        </VisibleCenter>
      ) : (
        <Section>
          {lists.map((l, i) => (
            <StaggerIn key={l._id} index={i}>
              <ListRow title={l.title} subtitle={t('social.lists.count', { count: l.count })} href={`/l/${l.token}` as Href} />
            </StaggerIn>
          ))}
        </Section>
      )}
    </Swap>
  );
}

/**
 * The list page's scaffold.
 * `state` names what is shown: a new one cross-fades with the old (skeleton → list), with the page's own gap.
 */
function Frame({ title, state, children }: { title: string; state: 'loading' | 'list'; children: ReactNode }) {
  // The avoiding view measures itself from below the bar; the keyboard comes from the screen's bottom.
  const headerHeight = useHeaderHeight();
  return (
    // `automaticallyAdjustKeyboardInsets` is iOS only, and edge to edge Android no longer resizes for the keyboard: there
    // the page shrinks above it and the scroll view brings the focused field into view (A25).
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={headerHeight} enabled={process.env.EXPO_OS === 'android'}>
      <Page automaticallyAdjustKeyboardInsets>
        <Stack.Screen options={{ title }} />
        <Swap id={state} style={{ gap: pageContent.gap }}>
          {children}
        </Swap>
      </Page>
    </KeyboardAvoidingView>
  );
}

/** A list by its link (/l/<token>): public like a vote link, so it works on the web without an account. */
export function ListPage({ token }: { token: string }) {
  // Opened cold from the link (web): the page's foot has the legal pages.
  const framed = useLinkFrame();
  const router = useRouter();
  const back = useGoBack();
  const gate = useGate();
  const toast = useToast();
  const shareLink = useShareLink();
  const { age } = useAge();
  const signals = useSignals();
  const { isAuthenticated, isLoading } = useConvexAuth();
  // Fixed per mount: a moving clock would resubscribe the query on every render.
  const [now] = useState(() => queryClock());
  const list = useQuery(api.lists.get, { token, now });
  const rename = useMutation(api.lists.rename);
  const remove = useMutation(api.lists.remove);
  const toggle = useToggle();
  const [draft, setDraft] = useState<string>(); // set while renaming
  const [leaving, setLeaving] = useState(false);
  const { run, busy, error, setError } = useListRun();

  // `leaving`: the deleted list turns null a moment before the screen is gone; keep the skeleton instead of "not found".
  if (list === undefined || leaving) {
    return (
      <Frame title="" state="loading">
        <View style={{ gap: space.lg }}>
          <View style={{ gap: space.sm }}>
            <WebHomeMark spaced />
            <Skeleton width="30%" height={type.label.lineHeight} />
            <Skeleton width="80%" height={type.display.lineHeight} />
          </View>
          {/* The share button's room, so the cards stand where they will. */}
          <Skeleton height={control.md} />
        </View>
        <View style={{ gap: space.lg }}>
          <EventCardSkeleton />
          <EventCardSkeleton />
        </View>
      </Frame>
    );
  }
  if (list === null) {
    return <DetailMissing title={t('social.lists.notFound')} />;
  }

  const saveName = async () => {
    if (await run(() => rename({ listId: list._id, title: draft ?? '' }), t('social.lists.renamed'))) setDraft(undefined);
  };
  const removeList = async () => {
    setLeaving(true);
    if (await run(() => remove({ listId: list._id }), t('social.lists.removed'))) back();
    else setLeaving(false);
  };
  const cancelRename = () => {
    setError(undefined);
    setDraft(undefined);
  };
  const share = () => void shareLink(`/l/${token}`, list.title, t('social.lists.copied'));

  // Your own list: swipe an entry off, with an undo (it puts the entry back). Others' lists only show.
  const swipeOff = (kind: Item['kind'], id: string, card: ReactNode) => {
    if (!list.mine) return card;
    const flip = () => toggle({ kind, id, listId: list._id });
    const off = () => {
      haptic.select();
      flip()
        .then(() => toast.show(t('social.lists.unsaved'), { undo: () => flip().catch(() => toast.show(t('common.error'))) }))
        .catch((e) => {
          haptic.error();
          toast.show(errorText(e));
        });
    };
    return (
      <SwipeAction edge="end" tone="destructive" icon="trash" label={t('common.remove')} onAction={off}>
        {card}
      </SwipeAction>
    );
  };

  const both = list.events.length > 0 && list.places.length > 0;
  const renaming = draft !== undefined;

  return (
    <Frame title={list.title} state="list">
      <View style={{ gap: space.lg }}>
        <PageTitle
          title={list.title}
          subtitle={list.owner ? t('social.lists.by', { name: list.owner }) : undefined}
          eyebrow={
            <>
              <WebHomeMark spaced />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                <Icon name="saved" size="inline" color={colors.secondaryLabel} />
                <ThemedText variant="label" tone="secondaryLabel">
                  {t('social.lists.label')}
                </ThemedText>
              </View>
            </>
          }
        />
        {renaming ? (
          <Appear style={{ gap: space.sm }}>
            <Section>
              <Field label={t('social.lists.renameLabel')} value={draft} onChangeText={setDraft} autoCapitalize="sentences" maxLength={TITLE_MAX} />
            </Section>
            <StatusLine text={error} error />
            {/* An error line makes room above: the buttons glide down instead of jumping. */}
            <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              <Button variant="tonal" label={t('common.save')} onPress={saveName} busy={busy} disabled={!draft.trim()} style={{ flexGrow: 1 }} />
              <Button variant="plain" label={t('common.cancel')} onPress={cancelRename} disabled={busy} />
            </Animated.View>
          </Appear>
        ) : null}
        {/* The rename form opens above: this and everything below slides (`slide`, `Appear`). */}
        <Animated.View layout={slide}>
          <Button icon="share" label={t('social.lists.share')} onPress={share} />
        </Animated.View>
      </View>

      {list.events.length + list.places.length === 0 ? (
        <Animated.View layout={slide}>
          <Message
            icon="heart-stool"
            title={t('social.lists.emptyTitle')}
            body={t(list.mine ? 'social.lists.emptyMine' : 'social.lists.emptyOther')}
            action={{ label: t('common.toFeed'), onPress: () => router.navigate('/') }}
          />
        </Animated.View>
      ) : (
        // A plain map like the Drop: at most 50 entries.
        <Animated.View layout={slide} style={{ gap: space.lg }}>
          {both ? <SectionHeader level="editorial" title={t('social.lists.events')} /> : null}
          {/* An entry swiped off fades and the ones below close the gap (undo brings it back the same way). Reduce Motion: only the fade. */}
          {list.events.map((item, i) => (
            <Animated.View key={item._id} layout={slide} exiting={fadeOut}>
              <StaggerIn index={i}>{swipeOff('event', item._id, <EventCard item={item} age={age} signal={signals.events[item._id]} />)}</StaggerIn>
            </Animated.View>
          ))}
          {both ? <SectionHeader level="editorial" title={t('social.lists.places')} /> : null}
          {list.places.map((item, i) => (
            <Animated.View key={item._id} layout={slide} exiting={fadeOut}>
              <StaggerIn index={list.events.length + i}>{swipeOff('place', item._id, <PlaceCard item={item} age={age} signal={signals.places[item._id]} />)}</StaggerIn>
            </Animated.View>
          ))}
        </Animated.View>
      )}

      {/* Where people land from a chat: after the list, what an account would get them (SOCIAL.md "Sign-ups"). */}
      {!isAuthenticated && !isLoading ? (
        <SignUpPrompt
          title={t('social.lists.promptTitle')}
          rows={[
            { icon: 'save', text: t('social.lists.promptSave') },
            { icon: 'share', text: t('social.lists.promptShare') },
            { icon: 'check', text: t('social.lists.promptFree') },
          ]}
          cta={t('social.lists.promptCta')}
          onPress={() => gate('save')}
        />
      ) : null}

      {list.mine && !renaming ? (
        // Gives way to the rename form and comes back after it.
        <Appear style={{ gap: space.sm }}>
          <StatusLine text={error} error align="center" />
          <Animated.View layout={slide} style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm }}>
            <Button variant="plain" icon="edit" label={t('social.lists.rename')} onPress={() => setDraft(list.title)} />
            <Button
              variant="plain"
              icon="trash"
              tone="destructive"
              label={t('social.lists.remove')}
              onPress={() =>
                confirm({ title: t('social.lists.remove'), body: t('social.lists.removeConfirm'), action: t('social.lists.remove'), cancel: t('common.cancel'), onConfirm: removeList })
              }
            />
          </Animated.View>
        </Appear>
      ) : null}
      <Animated.View layout={slide}>
        {framed ? null : <LegalNote />}
      </Animated.View>
    </Frame>
  );
}
