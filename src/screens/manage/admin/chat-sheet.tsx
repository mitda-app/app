import { useQuery } from 'convex/react';
import { router, Stack, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { CHOICES_MAX, fill as fillReply } from '@convex/lib/reply';
import { Button } from '@/components/button';
import { Field, ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Swap } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { SkeletonRows } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { colors, space, touchTarget, useBrand } from '@/constants/theme';
import { t } from '@/i18n';
import { haptic } from '@/utils/haptics';

const PRESETS = 5; // manage.threads.choices.presets
const REPLIES_SHOWN = 6;
// A preview is two lines or so of a phone's sheet.
const PREVIEW = 90;

type Ask =
  | { kind: 'choices'; value: string[]; onDone: (choices: string[]) => void }
  | { kind: 'replies'; fill: { venue?: string; title?: string }; onPick: (text: string) => void };

/** What the /chat-sheet sheet shows. One at a time, like `confirm()`. */
let pending: Ask | undefined;

/** The admin chat's sheets (Antwort-Knöpfe, saved replies): a sheet route, so the form in it drags and types smoothly. */
export function openChatSheet(ask: Ask) {
  pending = ask;
  router.push('/chat-sheet' as Href);
}

/** "Antwort-Knöpfe": the answers the venue can tap under this message. A list to tick (presets, and our own), up to four. */
function Choices({ ask, close }: { ask: Extract<Ask, { kind: 'choices' }>; close: () => void }) {
  const brand = useBrand();
  // Our own entries stay in the list once added, ticked or not: a row never vanishes under the finger.
  const [options, setOptions] = useState(() => [...new Set([...Array.from({ length: PRESETS }, (_, i) => t(`manage.threads.choices.presets.${i}`)), ...ask.value])]);
  const [picked, setPicked] = useState(ask.value);
  const [own, setOwn] = useState('');
  const full = picked.length >= CHOICES_MAX;
  const typed = own.trim();
  const add = () => {
    if (!typed || full) return;
    if (!options.includes(typed)) setOptions([...options, typed]);
    if (!picked.includes(typed)) setPicked([...picked, typed]);
    setOwn('');
  };
  return (
    <Sheet
      title={t('manage.threads.choices.title')}
      body={t('manage.threads.choices.hint')}
      actions={
        <Button
          label={picked.length > 0 ? t('manage.threads.choices.doneWith', { count: picked.length }) : t('manage.threads.choices.done')}
          onPress={() => {
            close();
            ask.onDone(picked);
          }}
        />
      }>
      {/* The count is always there, so the sheet keeps its height when the fourth is ticked. */}
      <Section footer={t(full ? 'manage.threads.choices.full' : 'manage.threads.choices.count', { n: picked.length, max: CHOICES_MAX })}>
        {options.map((o) => {
          const on = picked.includes(o);
          return (
            // Not `ListRow`: a pressable one has no `checked` state for screen readers (as the save sheet, screens/list).
            <Touchable
              key={o}
              row
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: full && !on }}
              // Four are ticked: the others wait, dimmed, until one is taken off.
              disabled={full && !on}
              onPress={() => {
                haptic.select();
                setPicked(on ? picked.filter((p) => p !== o) : [...picked, o]);
              }}
              style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md }}>
              <ThemedText variant="headline" style={{ flex: 1 }}>
                {o}
              </ThemedText>
              {/* Select (MOTION.md): the check cross-fades. */}
              <Swap id={on ? 'on' : 'off'}>
                <Icon name={on ? 'checked' : 'unchecked'} color={on ? brand.selected : colors.tertiaryLabel} />
              </Swap>
            </Touchable>
          );
        })}
      </Section>
      {/* Straight on the sheet, with its button beside it: Return alone is no way to add. */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Field flush label={t('manage.threads.choices.own')} placeholder={t('manage.threads.choices.ownPlaceholder')} value={own} onChangeText={setOwn} autoCapitalize="sentences" maxLength={40} onSubmit={add} />
        </View>
        <Button variant="tonal" icon="add" label={t('manage.threads.add')} disabled={!typed || full} onPress={add} />
      </View>
    </Sheet>
  );
}

/** The start of a saved reply on one line: the sheet fits its content, so a long text may not take the screen. */
function preview(text: string) {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > PREVIEW ? `${line.slice(0, PREVIEW - 1).trimEnd()}…` : line;
}

/** Saved replies to pick from: each with the start of its text; a tap puts it in the field. Managing them is a page of its own. */
function Replies({ ask, close }: { ask: Extract<Ask, { kind: 'replies' }>; close: () => void }) {
  const replies = useQuery(api.replies.list, { kind: 'message' });
  const none = replies?.length === 0;
  // shortcut: the sheet does not scroll on iOS, so only the first saved replies show there (the footer says so); a long list wants a page.
  const shown = process.env.EXPO_OS === 'ios' ? replies?.slice(0, REPLIES_SHOWN) : replies;
  const rest = (replies?.length ?? 0) - (shown?.length ?? 0);
  return (
    <Sheet
      title={t('manage.threads.replies.title')}
      body={t(none ? 'manage.threads.replies.none' : 'manage.threads.replies.pickHint')}
      actions={
        <Button
          // Nothing saved yet: the page where one is made is the only way on.
          variant={none ? 'filled' : 'plain'}
          label={t('manage.threads.replies.manageAll')}
          onPress={() => {
            // Out of the sheet first: the page opens in the app, not inside the sheet.
            close();
            router.push('/manage/admin/replies' as Href);
          }}
        />
      }>
      {shown?.length ? (
        <Section footer={rest > 0 ? t('manage.threads.replies.rest', { count: rest }) : undefined}>
          {shown.map((r) => (
            <ListRow
              key={r._id}
              title={r.title}
              subtitle={preview(fillReply(r.body, ask.fill))}
              accessory={null}
              onPress={() => {
                close();
                ask.onPick(fillReply(r.body, ask.fill));
              }}
            />
          ))}
        </Section>
      ) : replies ? null : (
        <SkeletonRows lead={null} />
      )}
    </Sheet>
  );
}

/** The /chat-sheet route's screen. */
export function ChatSheet() {
  const close = useGoBack();
  const [ask] = useState(pending);
  useEffect(() => {
    // Opened by a link, or after a reload: nothing to show.
    if (!ask) close();
    return () => {
      if (pending === ask) pending = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!ask) return null;
  return (
    <>
      {/* Web: the browser tab's title (`DocumentTitle`). */}
      <Stack.Screen options={{ title: t(`manage.threads.${ask.kind}.title`) }} />
      {ask.kind === 'choices' ? <Choices ask={ask} close={close} /> : <Replies ask={ask} close={close} />}
    </>
  );
}
