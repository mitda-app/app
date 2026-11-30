import { useQueries } from 'convex/react';
import { getFunctionName, makeFunctionReference, type FunctionReference } from 'convex/server';
import type { Href } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Linking, View } from 'react-native';
import Animated, { LayoutAnimationConfig } from 'react-native-reanimated';

import { BODY_MAX } from '@convex/lib/reply';
import { CITY_TZ } from '@convex/lib/time';
import { Button } from '@/components/button';
import { Field } from '@/components/form';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Appear, fadeIn, slide, useHydrated } from '@/components/motion';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { brandSurface, colors, control, radius, space, type icons } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { formatTime } from '@/utils/format';

import { ago } from '../ago';
import { Submit } from '../page';
import { aboutPath, byDay, dayName, mergeMessages, type About } from './model';

/** One message as convex/threads.ts `page` returns it; `raw` (the uncut mail) only for admins. */
export type Msg = {
  _id: string;
  _creationTime: number;
  from: 'admin' | 'venue' | 'system';
  via: 'app' | 'mail';
  body: string;
  about?: { kind: string; id: string; title: string };
  author?: string;
  raw?: string;
  attachments?: { name: string; type: string; size: number; url: string | null }[];
};
type PageOf = { messages: Msg[]; more: boolean };
const NONE: number[] = [];

const KIND_ICON: Record<string, keyof typeof icons> = { event: 'calendar', deal: 'deal', series: 'repeat', place: 'store', request: 'inbox' };
const dayFmt = new Intl.DateTimeFormat(i18n.locale, { timeZone: CITY_TZ, weekday: 'long', day: 'numeric', month: 'long' });

/**
 * A conversation's pages: the newest page live, and older ones on "Ältere laden" (`before` = the oldest shown). What
 * scrolls out of the live page while older ones are open is kept, so nothing goes missing between the pages. A failed
 * read throws to the dashboard's error boundary, as `useQuery` would. `args` changing starts over.
 */
export function useThreadPages<P extends PageOf>(query: FunctionReference<'query'>, args: Record<string, unknown> | 'skip') {
  const key = args === 'skip' ? 'skip' : JSON.stringify(args);
  const [state, setState] = useState<{ key: string; cursors: number[]; kept: Msg[] }>({ key, cursors: [], kept: [] });
  // Another conversation: start over (state derived from props, set while rendering).
  if (state.key !== key) setState({ key, cursors: [], kept: [] });
  const cursors = state.key === key ? state.cursors : NONE;
  // `api.x.y` is a new object on every read and callers pass `args` inline, so the queries are built from the name and
  // the key: `useQueries` subscribes again (setting state while rendering) whenever it is handed a new object.
  const name = getFunctionName(query);
  const queries = useMemo(() => {
    if (key === 'skip') return {};
    const base = JSON.parse(key) as Record<string, unknown>;
    return Object.fromEntries([undefined, ...cursors].map((before, i) => [String(i), { query: makeFunctionReference<'query'>(name), args: before === undefined ? base : { ...base, before } }]));
  }, [name, key, cursors]);
  const results = useQueries(queries as Parameters<typeof useQueries>[0]);
  const pages = [undefined, ...cursors].map((_, i) => results[String(i)] as P | undefined | Error);
  for (const p of pages) if (p instanceof Error) throw p;
  const loaded = pages.filter((p): p is P => !!p && !(p instanceof Error));
  const messages = mergeMessages(state.key === key ? state.kept : [], ...loaded.map((p) => p.messages));
  // Remember what came in (set while rendering, like the reset above; it settles on the next pass).
  // shortcut: keeps every message seen (they are never deleted); a thread of thousands would want a windowed list
  if (state.key === key && messages.length > state.kept.length) setState({ ...state, kept: messages });
  const last = pages.at(-1) as P | undefined;
  return {
    first: pages[0] as P | undefined,
    messages,
    more: cursors.length > 0 && !last ? true : !!last?.more,
    loadingMore: cursors.length > 0 && !last,
    loadMore: () => messages[0] && setState((s) => ({ ...s, cursors: [...s.cursors, messages[0]._creationTime] })),
  };
}

function when(ms: number, now: number) {
  const a = ago(ms, now);
  // Within the day "vor 5 Min."; older ones the clock time, the day separator says which day.
  return a && (a.key === 'now' || a.key === 'minutes' || a.key === 'hours') ? t(`manage.shell.ago.${a.key}`, { count: a.count }) : formatTime(ms);
}

function dayText(day: string, at: number, now: number) {
  const name = dayName(day, now, CITY_TZ);
  return name ? t(`manage.threads.${name}`) : dayFmt.format(at);
}

/** The item a message is about: a small row that opens it. */
function AboutLink({ about, href }: { about: NonNullable<Msg['about']>; href: string | null }) {
  const label = t('manage.threads.about', { title: about.title });
  const body = (
    <>
      <Icon name={KIND_ICON[about.kind] ?? 'info'} size="inline" color={colors.secondaryLabel} />
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={2} style={{ flexShrink: 1 }}>
        {about.title}
      </ThemedText>
      {href ? <Icon name="chevron" size="inline" color={colors.tertiaryLabel} /> : null}
    </>
  );
  const style = { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: control.sm, paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: colors.fill } as const;
  return href ? (
    <Touchable accessibilityRole="link" accessibilityLabel={label} href={href as Href} hitSlop={{ top: control.slop, bottom: control.slop }} style={style}>
      {body}
    </Touchable>
  ) : (
    <View accessible accessibilityLabel={label} style={style}>
      {body}
    </View>
  );
}

/** For admins: the mail as it came, when the cut one differs. */
function RawMail({ raw }: { raw: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="plain"
        tone="secondaryLabel"
        label={t(open ? 'manage.threads.rawHide' : 'manage.threads.rawShow')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <Appear>
          <ThemedText variant="caption" tone="secondaryLabel" selectable>
            {raw}
          </ThemedText>
        </Appear>
      ) : null}
    </>
  );
}

const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

/** A mail's attachment: opens the file (pictures and PDFs show, anything else downloads). */
function FileLink({ file }: { file: { name: string; type: string; size: number; url: string } }) {
  return (
    <Touchable
      accessibilityRole="link"
      accessibilityLabel={t('manage.threads.file', { name: file.name })}
      onPress={() => void Linking.openURL(file.url)}
      hitSlop={{ top: control.slop, bottom: control.slop }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: control.sm, maxWidth: '85%', paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: colors.fill }}>
      <Icon name={file.type.startsWith('image/') ? 'image' : 'link'} size="inline" color={colors.secondaryLabel} />
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} style={{ flexShrink: 1 }}>
        {file.name}
      </ThemedText>
      <ThemedText variant="caption" tone="tertiaryLabel">
        {sizeText(file.size)}
      </ThemedText>
    </Touchable>
  );
}

function Bubble({ m, viewer, name, now, org }: { m: Msg; viewer: 'admin' | 'venue'; name?: string; now: number; org?: string }) {
  if (m.from === 'system') {
    return (
      <View style={{ alignItems: 'center', gap: space.xxs, paddingHorizontal: space.xl }}>
        <ThemedText variant="subhead" tone="secondaryLabel" selectable style={{ textAlign: 'center' }}>
          {m.body}
        </ThemedText>
        <ThemedText variant="caption" tone="tertiaryLabel">
          {when(m._creationTime, now)}
        </ThemedText>
        {m.about ? <AboutLink about={m.about} href={aboutPath(m.about, { admin: viewer === 'admin', org })} /> : null}
      </View>
    );
  }
  const us = m.from === 'admin';
  const mine = us === (viewer === 'admin');
  // A venue only ever sees "mitda" for us; the server leaves `author` out there anyway.
  const who = us ? (viewer === 'admin' ? (m.author ?? t('manage.threads.us')) : t('manage.threads.us')) : (m.author ?? name ?? t('manage.threads.venue'));
  const meta = [who, when(m._creationTime, now), m.via === 'mail' ? t('manage.threads.byMail') : null].filter(Boolean).join(' · ');
  const raw = viewer === 'admin' && m.raw && m.raw.trim() !== m.body.trim() ? m.raw : undefined;
  return (
    <View style={{ alignItems: mine ? 'flex-end' : 'flex-start', gap: space.xs }}>
      <ThemedText variant="caption" tone="secondaryLabel" style={{ paddingHorizontal: space.sm }}>
        {meta}
      </ThemedText>
      {/* Content, not chrome: our words on the brand's flamingo with ink text, the venue's on the plain surface. */}
      <View
        style={{
          maxWidth: '85%',
          paddingHorizontal: space.lg,
          paddingVertical: space.md,
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          backgroundColor: us ? brandSurface.flamingo : colors.surface,
        }}>
        <OnSoft.Provider value={us}>
          <ThemedText selectable>{m.body}</ThemedText>
        </OnSoft.Provider>
      </View>
      {m.about ? <AboutLink about={m.about} href={aboutPath(m.about, { admin: viewer === 'admin', org })} /> : null}
      {m.attachments?.map((a) => (a.url ? <FileLink key={a.url} file={{ ...a, url: a.url }} /> : null))}
      {raw ? <RawMail raw={raw} /> : null}
    </View>
  );
}

/**
 * The messages of a conversation, both sides (docs/tech/ADMIN.md "Conversations"): the viewer's own on the right, the
 * other side's on the left, system lines centred and quiet, a separator per day. `viewer`: whose side this is. `name`:
 * the venue's name, for its messages without an author. `org`: the venue, so attached items open its forms. Nothing
 * scrolls here: it sits in its page. A new message fades in and what is above glides; the first frame is simply there.
 */
export function ThreadView({
  messages,
  viewer,
  name,
  org,
  now,
  more,
  loadingMore,
  onMore,
  empty,
}: {
  messages: Msg[];
  viewer: 'admin' | 'venue';
  name?: string;
  org?: string;
  now: number;
  more?: boolean;
  loadingMore?: boolean;
  onMore?: () => void;
  empty: ReactNode;
}) {
  const hydrated = useHydrated();
  const enter = hydrated ? fadeIn : undefined;
  return (
    <LayoutAnimationConfig skipEntering>
      <View style={{ gap: space.lg }}>
        {more && onMore ? <Button variant="plain" label={t('manage.threads.more')} busy={loadingMore} onPress={onMore} style={{ alignSelf: 'center' }} /> : null}
        {messages.length === 0 ? (
          <Animated.View entering={enter} layout={slide}>
            {empty}
          </Animated.View>
        ) : (
          byDay(messages, CITY_TZ).map((g) => (
            <Animated.View key={g.day} entering={enter} layout={slide} style={{ gap: space.md }}>
              <ThemedText variant="caption" tone="secondaryLabel" accessibilityRole="header" style={{ textAlign: 'center' }}>
                {dayText(g.day, g.items[0]._creationTime, now)}
              </ThemedText>
              {g.items.map((m) => (
                <Animated.View key={m._id} entering={enter} layout={slide}>
                  <Bubble m={m} viewer={viewer} name={name} now={now} org={org} />
                </Animated.View>
              ))}
            </Animated.View>
          ))
        )}
      </View>
    </LayoutAnimationConfig>
  );
}

/**
 * The composer under a conversation: `note` (how the answer travels), `replies` (saved replies, handed the way to put
 * a text into the field), the attached item (removable), the field and the send button with its error line above it.
 * Success: the message shows up in the conversation, the field clears; no toast. `tonal`: when the page around it has
 * its own filled action.
 */
export function Composer({
  placeholder,
  about,
  send,
  onSent,
  note,
  replies,
  tonal,
}: {
  placeholder: string;
  about?: About;
  send: (body: string, about: About | undefined) => Promise<unknown>;
  onSent?: () => void;
  note?: ReactNode;
  replies?: (put: (text: string) => void) => ReactNode;
  tonal?: boolean;
}) {
  const [body, setBody] = useState('');
  // The attached item follows the caller's (another inbox card) until it is taken off or sent.
  const [attached, setAttached] = useState({ for: about?.id, about });
  if (attached.for !== about?.id) setAttached({ for: about?.id, about });
  const { busy, error, run } = useRun();
  // A picked reply goes after what is typed already, never over it.
  const put = (text: string) => setBody((b) => (b.trim() ? `${b.trimEnd()}\n\n${text}` : text));

  const submit = async () => {
    const text = body.trim();
    if (!text) return;
    if (await run(() => send(text, attached.about))) {
      setBody('');
      setAttached((a) => ({ ...a, about: undefined }));
      onSent?.();
    }
  };

  return (
    <View style={{ gap: space.sm }}>
      {note}
      {replies?.(put)}
      {attached.about ? (
        <Appear>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <ThemedText variant="caption" tone="secondaryLabel">
              {t('manage.threads.attached')}
            </ThemedText>
            <View style={{ flexShrink: 1 }}>
              <AboutLink about={attached.about} href={null} />
            </View>
            <IconButton icon="close" size="sm" variant="plain" label={t('manage.threads.detach')} onPress={() => setAttached((a) => ({ ...a, about: undefined }))} />
          </View>
        </Appear>
      ) : null}
      <Animated.View layout={slide}>
        <Field flush multiline label={t('manage.threads.field')} value={body} onChangeText={setBody} placeholder={placeholder} maxLength={BODY_MAX} />
      </Animated.View>
      <Animated.View layout={slide}>
        <Submit
          variant={tonal ? 'tonal' : 'filled'}
          label={t('manage.threads.send')}
          busyLabel={t('manage.threads.sending')}
          busy={busy}
          disabled={!body.trim()}
          error={error}
          onPress={submit}
        />
      </Animated.View>
    </View>
  );
}
