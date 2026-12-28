import { useQueries } from 'convex/react';
import { getFunctionName, makeFunctionReference, type FunctionReference } from 'convex/server';
import type { Href } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Linking, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { LayoutAnimationConfig, useAnimatedKeyboard, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Id } from '@convex/_generated/dataModel';
import { isTrouble, type MailState } from '@convex/lib/mailState';
import { BODY_MAX } from '@convex/lib/reply';
import { CITY_TZ } from '@convex/lib/time';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { ButtonMenu, type ButtonMenuItem } from '@/components/button-menu';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Photo } from '@/components/media';
import { BarInset, MessageBar } from '@/components/message-bar';
import { Appear, fadeIn, slide, useHydrated } from '@/components/motion';
import { StatusLine } from '@/components/status-line';
import { OnSoft, ThemedText } from '@/components/themed-text';
import { Touchable } from '@/components/touchable';
import { avatar, brandArt, brandSurface, chat, colors, control, type icons, liquidGlass, radius, space, tabBarInset, textFont, useBrand } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { i18n, t } from '@/i18n';
import { ago } from '@/utils/ago';
import { formatDateTime, formatDayLong, formatTime } from '@/utils/format';
import { pickImages } from '@/utils/pick-image';

import { TabBarGuide } from '../../../../modules/scroll-edge';

import { aboutPath, byDay, dayName, mergeMessages, runs, type About } from './model';

/** One message as convex/threads.ts `page` returns it; `raw` (the uncut mail) and `sender` only for admins. */
export type Msg = {
  _id: string;
  _creationTime: number;
  from: 'admin' | 'venue' | 'system';
  via: 'app' | 'mail';
  body: string;
  about?: { kind: string; id: string; title: string; image?: string | null; at?: number };
  author?: string;
  raw?: string;
  sender?: string;
  /** Admins, our own words: what became of the mail that carried them (convex/mails.ts). */
  mail?: { id: string; state: MailState };
  subject?: string;
  rich?: Rich;
  choices?: string[];
  attachments?: { name: string; type: string; size: number; url: string | null }[];
};
type PageOf = { messages: Msg[]; more: boolean };
/** A mail's formatting (convex/lib/mailHtml.ts `Block`). */
type Rich = { kind: 'p' | 'h' | 'li' | 'quote'; ordered?: number; spans: { text: string; b?: boolean; i?: boolean; href?: string }[] }[];
const NONE: number[] = [];

/** We are Felix and Leon to a venue ("Was kostet mitda?" shows the same two). */
export const TEAM = ['Felix', 'Leon'];
/** Photos per message (convex/threads.ts PHOTOS_MAX). */
const PHOTOS_MAX = 10;
// Photos of one message: one shows whole, more as a grid of four with "+n" on the last.
const GRID = 4;

const KIND_ICON: Record<string, keyof typeof icons> = { event: 'calendar', deal: 'deal', series: 'repeat', place: 'store', request: 'inbox' };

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

/** The tap answers under our last message, while it is the last one (convex/threads.ts `choices`). */
export const openChoices = (messages: readonly Msg[]) => {
  const last = messages.at(-1);
  return last?.from === 'admin' ? (last.choices ?? []) : [];
};

function when(ms: number, now: number) {
  const a = ago(ms, now);
  // Within the day "vor 5 Min."; older ones the clock time, the day separator says which day.
  return a && (a.key === 'now' || a.key === 'minutes' || a.key === 'hours') ? t(`manage.shell.ago.${a.key}`, { count: a.count }) : formatTime(ms);
}

function dayText(day: string, at: number, now: number) {
  const name = dayName(day, now, CITY_TZ);
  return name ? t(`manage.threads.${name}`) : formatDayLong(at);
}

const tile = { width: control.lg, height: control.lg, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' } as const;

/** The item a message is about, as a card: its picture (a deal its plum tile), title and, for an event, when. Opens it. `compact`: one small line, in the bar. */
function AboutCard({ about, href, compact }: { about: NonNullable<Msg['about']>; href: string | null; compact?: boolean }) {
  const box = compact ? [tile, { width: control.sm, height: control.sm, borderRadius: radius.sm }] : tile;
  const brand = useBrand();
  const label = t('manage.threads.about', { title: about.title });
  const body = (
    <>
      {about.image ? (
        <View style={box}>
          <View style={StyleSheet.absoluteFill}>
            <Photo uri={about.image} frame={1} />
          </View>
        </View>
      ) : (
        <View style={[box, { backgroundColor: about.kind === 'deal' ? brand.deal : colors.fill }]}>
          <Icon name={KIND_ICON[about.kind] ?? 'info'} color={about.kind === 'deal' ? brand.onDeal : colors.secondaryLabel} />
        </View>
      )}
      <View style={{ flexShrink: 1, gap: space.xxs }}>
        <ThemedText variant="label" numberOfLines={compact ? 1 : 2}>
          {about.title}
        </ThemedText>
        {compact ? null : (
          <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
            {about.at ? formatDateTime(about.at) : t(`manage.threads.kind.${about.kind}` as 'manage.threads.kind.event')}
          </ThemedText>
        )}
      </View>
      {href ? <Icon name="chevron" size="inline" color={colors.tertiaryLabel} /> : null}
    </>
  );
  const style = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: compact ? space.sm : space.md,
    // The picture's corners stay concentric with the card's: card radius less the padding.
    padding: compact ? space.xs : space.sm,
    paddingRight: space.md,
    maxWidth: '100%',
    borderRadius: compact ? radius.md : radius.xl,
    borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  } as const;
  return href ? (
    <Touchable accessibilityRole="link" accessibilityLabel={label} href={href as Href} style={style}>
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
      {open ? (
        <Appear>
          <View style={{ borderLeftWidth: space.xxs, borderLeftColor: colors.fill, paddingLeft: space.md }}>
            <ThemedText variant="subhead" tone="secondaryLabel" selectable>
              {raw}
            </ThemedText>
          </View>
        </Appear>
      ) : null}
      <Button
        variant="plain"
        tone="secondaryLabel"
        label={t(open ? 'manage.threads.rawHide' : 'manage.threads.rawShow')}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ alignSelf: 'flex-start' }}
      />
    </>
  );
}

const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString(i18n.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`);
const isPhoto = (a: { type: string; url: string | null }): a is { name: string; type: string; size: number; url: string } => a.type.startsWith('image/') && !!a.url;

/** A file that is not a photo: opens it (PDFs show, anything else downloads). */
function FileLink({ file }: { file: { name: string; type: string; size: number; url: string } }) {
  return (
    <Touchable
      accessibilityRole="link"
      accessibilityLabel={t('manage.threads.file', { name: file.name })}
      onPress={() => void Linking.openURL(file.url)}
      hitSlop={{ top: control.slop, bottom: control.slop }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: control.sm, maxWidth: '100%', paddingHorizontal: space.md, borderRadius: radius.full, backgroundColor: colors.fill }}>
      <Icon name="file" size="inline" color={colors.secondaryLabel} />
      <ThemedText variant="subhead" tone="secondaryLabel" numberOfLines={1} ellipsizeMode="middle" style={{ flexShrink: 1 }}>
        {file.name}
      </ThemedText>
      <ThemedText variant="caption" tone="secondaryLabel">
        {sizeText(file.size)}
      </ThemedText>
    </Touchable>
  );
}

/** A message's photos: one whole in its frame, more as a grid; a tap opens the photo full size. */
function Photos({ photos, corners }: { photos: { name: string; url: string }[]; corners?: Record<string, number> }) {
  const one = photos.length === 1;
  const shown = photos.slice(0, one ? 1 : GRID);
  const rest = photos.length - shown.length;
  const side = (chat.photo - space.xxs) / 2;
  return (
    <View style={[{ width: chat.photo, maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: space.xxs, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' }, corners]}>
      {shown.map((p, i) => (
        <Touchable
          key={p.url}
          accessibilityRole="button"
          accessibilityLabel={t('manage.threads.photo', { n: i + 1, count: photos.length })}
          onPress={() => void Linking.openURL(p.url)}
          style={one ? { width: chat.photo, height: chat.photo / chat.photoShape } : { width: side, height: side }}>
          <Photo uri={p.url} frame={one ? chat.photoShape : 1} />
          {i === shown.length - 1 && rest > 0 ? (
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: brandArt.credit.bg }]}>
              <ThemedText variant="title" style={{ color: brandArt.credit.fg }}>{`+${rest}`}</ThemedText>
            </View>
          ) : null}
        </Touchable>
      ))}
    </View>
  );
}

const URL_RE = /(https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+|[\w.+-]+@[\w-]+\.[\w.-]+)/g;
const hrefOf = (s: string) => (s.includes('@') && !s.includes('/') ? `mailto:${s}` : s.startsWith('www.') ? `https://${s}` : s);

type SpanLook = { tone?: 'secondaryLabel'; font?: ReturnType<typeof textFont> };

/** Text with its addresses and links tappable, inside a `ThemedText`. */
function Linked({ text, href, ...look }: { text: string; href?: string } & SpanLook) {
  if (href) return <Link href={href} {...look}>{text}</Link>;
  return text.split(URL_RE).map((part, i) => (i % 2 === 1 ? <Link key={i} href={hrefOf(part)} {...look}>{part}</Link> : part));
}

function Link({ href, tone, font, children }: { href: string; children: ReactNode } & SpanLook) {
  return (
    <ThemedText tone={tone} accessibilityRole="link" onPress={() => void Linking.openURL(href)} style={[font, { textDecorationLine: 'underline' }]}>
      {children}
    </ThemedText>
  );
}

/** A plain-text mail: its paragraphs, links tappable. */
function PlainMail({ text }: { text: string }) {
  return (
    <View style={{ gap: space.sm }}>
      {text.split(/\n\s*\n/).map((para, i) => (
        <ThemedText key={i} selectable>
          <Linked text={para.trim()} />
        </ThemedText>
      ))}
    </View>
  );
}

/**
 * A formatted mail, as its sender set it: headings, paragraphs, lists, quotes; bold, italic and links. Also what we
 * wrote with marks (convex/lib/marks.ts): in our bubble, and in the composer's preview.
 */
export function RichMail({ blocks }: { blocks: Rich }) {
  return (
    <View style={{ gap: space.sm }}>
      {blocks.map((b, i) => {
        // A nested text sets its own colour and font, so the block's go on every span.
        const tone = b.kind === 'quote' ? 'secondaryLabel' : undefined;
        const spans = b.spans.map((sp, j) => {
          const font = sp.b ? textFont(700) : b.kind === 'h' ? textFont(600) : undefined;
          return (
            <ThemedText key={j} tone={tone} style={[font, sp.i && { fontStyle: 'italic' }]}>
              <Linked text={sp.text} href={sp.href} tone={tone} font={font} />
            </ThemedText>
          );
        });
        if (b.kind === 'h') return <ThemedText key={i} variant="headline" selectable>{spans}</ThemedText>;
        if (b.kind === 'quote')
          return (
            <View key={i} style={{ borderLeftWidth: space.xxs, borderLeftColor: colors.fill, paddingLeft: space.md }}>
              <ThemedText tone="secondaryLabel" selectable>
                {spans}
              </ThemedText>
            </View>
          );
        if (b.kind === 'li')
          return (
            <View key={i} style={{ flexDirection: 'row', gap: space.sm }}>
              {/* One column for bullets and numbers ("9." and "10."), so the lines of a list start at one edge. */}
              <ThemedText tone="secondaryLabel" style={{ minWidth: space.xl, textAlign: 'right' }}>{b.ordered ? `${b.ordered}.` : '•'}</ThemedText>
              <ThemedText selectable style={{ flex: 1 }}>
                {spans}
              </ThemedText>
            </View>
          );
        return <ThemedText key={i} selectable>{spans}</ThemedText>;
      })}
    </View>
  );
}

/** A mail, read as a mail: who sent it, the subject, the text, the whole mail on demand, its files. */
function Letter({ m, viewer, name, now }: { m: Msg; viewer: 'admin' | 'venue'; name?: string; now: number }) {
  const files = m.attachments?.filter((a) => a.url) ?? [];
  const photos = files.filter(isPhoto);
  const others = files.filter((a) => !isPhoto(a)) as { name: string; type: string; size: number; url: string }[];
  // A mail to our contact address carries its subject as the first line too (convex/lib/reply.ts `contactBody`).
  const body = m.subject && m.body.startsWith(m.subject) ? m.body.slice(m.subject.length).trimStart() : m.body;
  const raw = viewer === 'admin' && m.raw && m.raw.trim() !== m.body.trim() ? m.raw : undefined;
  const who = m.author ?? name ?? m.sender ?? t('manage.threads.venue');
  return (
    <View
      style={{
        width: '100%',
        maxWidth: chat.letter,
        gap: space.sm,
        padding: space.lg,
        borderRadius: radius.xl,
        borderCurve: 'continuous',
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.separator,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={[tile, { width: control.sm, height: control.sm, borderRadius: radius.full, backgroundColor: colors.fill }]}>
          <Icon name="mail" size="inline" color={colors.secondaryLabel} />
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText variant="label" numberOfLines={1}>
            {who}
          </ThemedText>
          <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1}>
            {viewer === 'admin' && m.sender ? m.sender : t('manage.threads.byMail')}
          </ThemedText>
        </View>
        <ThemedText variant="caption" tone="secondaryLabel">
          {when(m._creationTime, now)}
        </ThemedText>
      </View>
      {m.subject ? (
        // The owner asked for a real title here (2026-12-02): bigger than a heading inside the mail.
        <ThemedText variant="title" selectable>
          {m.subject}
        </ThemedText>
      ) : null}
      {m.rich?.length ? <RichMail blocks={m.rich} /> : body ? <PlainMail text={body} /> : null}
      {raw ? <RawMail raw={raw} /> : null}
      {photos.length > 0 ? <Photos photos={photos} /> : null}
      {others.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.xs }}>
          {others.map((f) => (
            <FileLink key={f.url} file={f} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** One person's run of messages: their picture beside it (not on the viewer's own), the name over it, one time under it. */
function Run({ run, viewer, name, now, org, wide, last, seen }: { run: Msg[]; viewer: 'admin' | 'venue'; name?: string; now: number; org?: string; wide?: boolean; last: boolean; seen?: boolean }) {
  const first = run[0];
  const at = run.at(-1)!._creationTime;
  if (first.from === 'system') {
    return (
      <View style={{ alignItems: 'center', gap: space.xs, paddingHorizontal: space.xl }}>
        <ThemedText variant="subhead" tone="secondaryLabel" selectable style={{ textAlign: 'center' }}>
          {first.body}
        </ThemedText>
        {first.about ? <AboutCard about={first.about} href={aboutPath(first.about, { admin: viewer === 'admin', org })} /> : null}
      </View>
    );
  }
  if (first.via === 'mail') return <Letter m={first} viewer={viewer} name={name} now={now} />;
  const us = first.from === 'admin';
  const mine = us === (viewer === 'admin');
  // Who: a venue sees which of us by first name; we see each other by name and the venue's people by theirs.
  const who: string = us ? (first.author ?? t('manage.threads.us')) : (first.author || name || t('manage.threads.venue'));
  const align = mine ? 'flex-end' : 'flex-start';
  const corner = mine ? 'Right' : 'Left';
  // The run reads as one block: where two of its pieces meet, the corners on the sender's side are tight.
  const tight = (top: boolean, bottom: boolean): Record<string, number> => ({ ...(top && { [`borderTop${corner}Radius`]: radius.sm }), ...(bottom && { [`borderBottom${corner}Radius`]: radius.sm }) });
  // Name and time stand over and under the bubbles, clear of the picture beside them.
  const lost = run.find((m) => m.mail && isTrouble(m.mail.state))?.mail;
  const edge = [{ paddingHorizontal: space.md }, mine ? null : { marginLeft: avatar.size.md + space.sm }];
  return (
    <View style={{ alignItems: align, gap: space.xs }}>
      {/* Our name over our own runs too: at the desk there are two of us. */}
      {mine && viewer === 'venue' ? null : (
        <ThemedText variant="caption" tone="secondaryLabel" numberOfLines={1} style={edge}>
          {who}
        </ThemedText>
      )}
      {/* The picture sits at the foot of the last bubble, never beside the time. */}
      <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'flex-end', justifyContent: align, gap: space.sm }}>
        {mine ? null : <AvatarStack names={[who]} size="md" />}
        <View style={{ maxWidth: wide ? chat.bubbleDesk : chat.bubble, flexShrink: 1, alignItems: align, gap: space.xxs }}>
        {run.map((m, i) => {
          const photos = m.attachments?.filter(isPhoto) ?? [];
          const files = (m.attachments?.filter((a) => a.url && !isPhoto(a)) ?? []) as { name: string; type: string; size: number; url: string }[];
          const more = i < run.length - 1;
          return (
            <View key={m._id} style={{ maxWidth: '100%', alignItems: align, gap: space.xxs }}>
              {photos.length > 0 ? <Photos photos={photos} corners={tight(i > 0, !!m.body || more)} /> : null}
              {m.body ? (
                <View
                  style={[
                    {
                      paddingHorizontal: space.md,
                      paddingVertical: space.sm,
                      borderRadius: radius.xl,
                      borderCurve: 'continuous',
                      backgroundColor: us ? brandSurface.flamingo : colors.surface,
                    },
                    us ? null : { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.separator },
                    tight(i > 0 || photos.length > 0, more),
                  ]}>
                  {/* Content, not chrome: our words always on the brand's flamingo with ink text, theirs on the plain surface. */}
                  <OnSoft.Provider value={us}>
                    {m.rich?.length ? (
                      <RichMail blocks={m.rich} />
                    ) : (
                      <ThemedText selectable>
                        <Linked text={m.body} />
                      </ThemedText>
                    )}
                  </OnSoft.Provider>
                </View>
              ) : null}
              {m.about ? <AboutCard about={m.about} href={aboutPath(m.about, { admin: viewer === 'admin', org })} /> : null}
              {files.map((f) => (
                <FileLink key={f.url} file={f} />
              ))}
            </View>
          );
        })}
        </View>
      </View>
      <ThemedText variant="caption" tone="secondaryLabel" style={edge}>
        {mine && last && seen ? t('manage.threads.seenAt', { time: when(at, now) }) : run.at(-1)!.mail?.state === 'delivered' ? t('manage.threads.mailThere', { time: when(at, now) }) : when(at, now)}
      </ThemedText>
      {lost ? <Button variant="plain" icon="warning" label={t('manage.threads.mailLost')} href={`/manage/admin/mails?id=${lost.id}` as Href} /> : null}
    </View>
  );
}

/**
 * The messages of a conversation, both sides (docs/tech/ADMIN.md "Conversations"): the viewer's own on the right, the
 * other side's on the left with their picture, runs of one person grouped, a mail as a letter, system lines centred and
 * quiet, a separator per day. `viewer`: whose side this is. `name`: the venue's name, for its messages without an author.
 * `org`: the venue, so attached items open its forms. `seen`: the other side has read the viewer's last message.
 * `wide`: at the desk, bubbles get a fixed widest. Nothing scrolls here: it sits in a `ChatFrame` (or a tile).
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
  seen,
  wide,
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
  seen?: boolean;
  wide?: boolean;
}) {
  const hydrated = useHydrated();
  const enter = hydrated ? fadeIn : undefined;
  const days = byDay(messages, CITY_TZ);
  return (
    <LayoutAnimationConfig skipEntering>
      <View style={{ gap: space.xl }}>
        {more && onMore ? <Button variant="plain" label={t('manage.threads.more')} busy={loadingMore} onPress={onMore} style={{ alignSelf: 'center' }} /> : null}
        {messages.length === 0 ? (
          <Animated.View entering={enter} layout={slide}>
            {empty}
          </Animated.View>
        ) : (
          days.map((g, d) => (
            <Animated.View key={g.day} entering={enter} layout={slide} style={{ gap: space.md }}>
              <ThemedText variant="captionStrong" tone="secondaryLabel" accessibilityRole="header" style={{ textAlign: 'center' }}>
                {dayText(g.day, g.items[0]._creationTime, now)}
              </ThemedText>
              {runs(g.items).map((run, r, all) => (
                <Animated.View key={run[0]._id} entering={enter} layout={slide}>
                  <Run run={run} viewer={viewer} name={name} now={now} org={org} wide={wide} last={d === days.length - 1 && r === all.length - 1} seen={seen} />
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
 * The screen of a conversation: the messages scroll (opening at the newest, and following new ones while the reader is
 * at the end), the bar stays pinned under them and rides on the keyboard. The bar sits inside the screen's own safe area,
 * so it clears the tab bar and the home indicator wherever they are; `tabBar` is for the web, whose tab bar lies over
 * the page. On iOS 26 the bar floats on glass and the conversation scrolls under it, the bar as wide as the tab bar
 * (`TabBarGuide` reads the system's margins; elsewhere and without a tab bar the bar keeps its own).
 */
export function ChatFrame({ children, bar, tabBar = true }: { children: ReactNode; bar: ReactNode; tabBar?: boolean }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const frame = useRef<ComponentRef<typeof View>>(null);
  const atEnd = useRef(true);
  const keyboard = useAnimatedKeyboard();
  const { height: screen } = useWindowDimensions();
  const [inset, setInset] = useState<number>();
  // The room the floating bar takes over the end of the conversation (iOS adds the safe area to the list itself).
  const [room, setRoom] = useState(0);
  // How far the bar already sits above the window's bottom: what lies under the frame, plus the safe area under the bar.
  const above = useSharedValue(0);
  const sizes = useRef({ under: 0, safe: 0, bar: 0 });
  const measure = () => {
    const { under, safe, bar: inner } = sizes.current;
    above.set(under + Math.max(0, safe - inner));
    if (liquidGlass) setRoom(inner);
  };
  const lift = useAnimatedStyle(() => ({ height: Math.max(0, keyboard.height.value - above.get()) }));
  const pinned = (
    <SafeAreaView
      edges={['bottom']}
      style={process.env.EXPO_OS === 'web' && tabBar ? { paddingBottom: tabBarInset } : undefined}
      onLayout={(e) => {
        sizes.current.safe = e.nativeEvent.layout.height;
        measure();
      }}>
      <View
        onLayout={(e) => {
          sizes.current.bar = e.nativeEvent.layout.height;
          measure();
        }}>
        <BarInset value={inset ?? space.md}>{bar}</BarInset>
      </View>
    </SafeAreaView>
  );
  return (
    <View
      ref={frame}
      style={{ flex: 1 }}
      onLayout={() =>
        frame.current?.measureInWindow((_x, y, _w, h) => {
          sizes.current.under = Math.max(0, screen - (y + h));
          measure();
        })
      }>
      {tabBar ? <TabBarGuide onTabBar={(s) => setInset(Math.max(s.left, s.right) > 0 ? Math.max(s.left, s.right) : undefined)} /> : null}
      <ScrollView
        ref={ref}
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="automatic"
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        scrollIndicatorInsets={liquidGlass ? { bottom: room } : undefined}
        // A conversation shorter than the screen starts at the top, like every page: its greeting is not pushed out of sight.
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.md, paddingVertical: space.lg }}
        onScroll={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          atEnd.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - space.xxxl;
        }}
        scrollEventThrottle={64}
        // New messages (or the first load) while the reader is at the end: follow them. Reading further up: stay.
        onContentSizeChange={() => atEnd.current && ref.current?.scrollToEnd({ animated: false })}>
        {children}
        {liquidGlass ? (
          <>
            <View style={{ height: room }} />
            <Animated.View style={lift} />
          </>
        ) : null}
      </ScrollView>
      {liquidGlass ? (
        // Floating over the conversation: nothing of its own behind the glass.
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          {pinned}
          <Animated.View style={lift} />
        </View>
      ) : (
        <>
          {pinned}
          <Animated.View style={lift} />
        </>
      )}
    </View>
  );
}

type Picked = Awaited<ReturnType<typeof pickImages>>[number];

/**
 * What is being written: the text, the photos picked to go with it, and the send (photos first, one after the other,
 * then the message). `send` gets the text and the photos' storage ids; `uploadUrl` (none: no photos here) gives an
 * upload URL per photo. After a send the text and photos clear, then `onSent`.
 */
export function useDraft({ send, uploadUrl, onSent }: { send: (body: string, photos: Id<'_storage'>[]) => Promise<unknown>; uploadUrl?: () => Promise<string>; onSent?: () => void }) {
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [progress, setProgress] = useState<number>();
  const { busy, error, run } = useRun();
  const canSend = !busy && (!!text.trim() || photos.length > 0);
  const submit = async (override?: string) => {
    const body = (override ?? text).trim();
    if (!body && photos.length === 0) return false;
    // What goes: anything typed or picked while it uploads stays in the bar.
    const sent = override === undefined ? text : '';
    const going = override === undefined ? photos : [];
    const ok = await run(async () => {
      const ids: Id<'_storage'>[] = [];
      for (const [i, p] of going.entries()) {
        setProgress(i);
        ids.push(await p.upload(await uploadUrl!()));
      }
      await send(body, ids);
    });
    setProgress(undefined);
    if (ok && override === undefined) {
      setText((now) => (now.startsWith(sent) ? now.slice(sent.length).trimStart() : now));
      setPhotos((now) => now.filter((p) => !going.includes(p)));
    }
    if (ok) onSent?.();
    return ok;
  };
  return {
    text,
    setText,
    photos,
    canSend,
    busy,
    error,
    /** "3 von 7" while photos go up. */
    status: progress === undefined ? undefined : t('manage.threads.uploading', { n: progress + 1, count: photos.length }),
    pick: uploadUrl ? async () => setPhotos([...photos, ...(await pickImages(PHOTOS_MAX - photos.length))]) : undefined,
    remove: (uri: string) => setPhotos(photos.filter((p) => p.uri !== uri)),
    /** Sends what is written; `override`: a quick answer that goes as it is, whatever is in the field. */
    submit,
    /** A saved reply goes after what is typed already, never over it. */
    put: (more: string) => setText((b) => (b.trim() ? `${b.trimEnd()}\n\n${more}` : more)),
  };
}

/** The photos about to go, each removable, over the bar. */
function PickedPhotos({ photos, onRemove }: { photos: Picked[]; onRemove: (uri: string) => void }) {
  return (
    <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.xs }}>
      {photos.map((p, i) => (
        <View key={p.uri} style={[tile, { width: control.lg + space.lg, height: control.lg + space.lg }]}>
          <View style={StyleSheet.absoluteFill}>
            <Photo uri={p.uri} frame={1} />
          </View>
          <View style={{ position: 'absolute', top: 0, right: 0 }}>
            <IconButton icon="close" size="sm" label={t('manage.threads.removePhoto', { n: i + 1 })} onPress={() => onRemove(p.uri)} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

/**
 * The pinned bar of a conversation, built on `MessageBar`: the photo button (when photos can go), or with `tools` one
 * "+" menu of the photos and the tools (saved replies, answer buttons). `top` goes inside the field (the attached item,
 * answer buttons) with the picked photos and the error; `above` over the bar (quick answers).
 */
export function DraftBar({ draft, placeholder, tools, top, above }: { draft: ReturnType<typeof useDraft>; placeholder: string; tools?: ButtonMenuItem[]; top?: ReactNode; above?: ReactNode }) {
  const photos = draft.pick ? { title: t('manage.threads.addPhotos'), icon: 'image' as const, disabled: draft.busy || draft.photos.length >= PHOTOS_MAX, onPress: () => void draft.pick?.() } : null;
  return (
    <MessageBar
      label={t('manage.threads.field')}
      placeholder={placeholder}
      value={draft.text}
      onChangeText={draft.setText}
      onSend={() => void draft.submit()}
      canSend={draft.canSend}
      sendLabel={t('manage.threads.send')}
      maxLength={BODY_MAX}
      above={above}
      leading={
        tools?.length ? (
          <ButtonMenu icon="add" label={t('manage.threads.add')} items={photos ? [photos, ...tools] : tools} />
        ) : photos ? (
          <IconButton icon="image" label={photos.title} disabled={photos.disabled} onPress={photos.onPress} />
        ) : undefined
      }
      top={
        draft.error || draft.status || draft.photos.length > 0 || top ? (
          <Animated.View layout={slide} style={{ gap: space.sm }}>
            {top}
            {draft.photos.length > 0 ? <PickedPhotos photos={draft.photos} onRemove={draft.remove} /> : null}
            {draft.error || draft.status ? <StatusLine error={!!draft.error} text={draft.error ?? draft.status} /> : null}
          </Animated.View>
        ) : undefined
      }
    />
  );
}

/** The item a message goes out with (a form's "Frage dazu stellen", an inbox card), removable, over the bar. */
export function Attached({ about, onDetach }: { about: About; onDetach: () => void }) {
  return (
    <Appear>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <ThemedText variant="caption" tone="secondaryLabel">
          {t('manage.threads.attached')}
        </ThemedText>
        <View style={{ flexShrink: 1 }}>
          <AboutCard about={about} href={null} compact />
        </View>
        <IconButton icon="close" size="sm" variant="plain" label={t('manage.threads.detach')} onPress={onDetach} />
      </View>
    </Appear>
  );
}
