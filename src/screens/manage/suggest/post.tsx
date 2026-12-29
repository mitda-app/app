// "Text zum Posten" (docs/design/mockups/ai-place.html, section 3): three finished texts for one event, each drawn as what
// it becomes (./post-cards.tsx), in one sheet: how the Place sounds (asked once) → the texts → a word changed. What goes in
// and the check of every number: convex/posts.ts, convex/lib/post.ts. For the Place's team only.
import { useAction, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useEffectEvent, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { POST_KINDS, type PostKind, type PostTexts, type Style } from '@convex/lib/post';
import { learnWord, VOICE_KEYS, wordOf } from '@convex/lib/profile';
import { Button } from '@/components/button';
import { cardSurface } from '@/components/card';
import { Chip } from '@/components/chip';
import { Field, ListRow, Section } from '@/components/form';
import { Icon } from '@/components/icon';
import { Appear, Swap } from '@/components/motion';
import { RouteSheet } from '@/components/route-sheet';
import { Segmented } from '@/components/segmented';
import { Sheet } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { Touchable } from '@/components/touchable';
import { colors, radius, space, suggest, touchTarget } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDay, formatTime } from '@/utils/format';
import { haptic } from '@/utils/haptics';
import { shareStory, shareText, storyAvailable } from '@/utils/share';

import { LineEditor } from './know';
import { CARDS, Pager, Picture } from './post-cards';
import { useSuggestRun } from './run';

const p = (key: string, options?: Record<string, unknown>) => t<string>(`manage.suggest.post.${key}`, options);

export type PostEvent = NonNullable<FunctionReturnType<typeof api.posts.forEvent>>;
type Texts = Partial<Record<Style, PostTexts>>;
type KnownLine = PostEvent['known'][number];

/** The event with what its texts need, for a manager of its venue; null or undefined for everyone else. */
export function usePostEvent(eventId: string): PostEvent | null | undefined {
  // Guests have no venue: the second question is never put for them.
  const mine = useQuery(api.manage.myOrganizers);
  const team = !!mine && (mine.isAdmin || mine.organizers.some((o) => o.role !== 'staff'));
  return useQuery(api.posts.forEvent, team ? { eventId } : 'skip');
}

const KINDS = POST_KINDS.map((value) => ({ value, label: p(`kind.${value}`) }));

/** Why a text is what it is: the line about the Place behind it, else that it says only what the event does. */
function whyOf(kind: PostKind, text: string, known: readonly KnownLine[], short: boolean): { text: string; line?: KnownLine } {
  if (kind !== 'post') return { text: p(`why.${kind}`) };
  const word = known.find((l) => wordOf(l.key) && text.includes(wordOf(l.key)![1]));
  if (word) return { text: p('why.word', { word: wordOf(word.key)![1] }), line: word };
  const liked = known.find((l) => l.key === 'short');
  if (liked && !short) return { text: p('why.short'), line: liked };
  const voice = known.find((l) => l.key.startsWith('voice:') && !l.text);
  return voice ? { text: p(`why.${voice.key.slice(6)}`), line: voice } : { text: p('why.facts') };
}

/** "Wie klingst du?": the event's own day, time and title said three ways, so nothing in them can be wrong. */
function VoiceRows({ event, onPick }: { event: PostEvent; onPick: (voice: (typeof VOICE_KEYS)[number]) => void }) {
  const facts = { day: formatDay(event.startsAt, 'long'), time: formatTime(event.startsAt), title: event.title };
  return (
    <View style={{ gap: space.sm }}>
      {VOICE_KEYS.map((voice) => (
        <Touchable
          key={voice}
          accessibilityRole="button"
          onPress={() => {
            haptic.select();
            onPick(voice);
          }}
          style={[cardSurface, { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm }]}>
          <View style={{ width: suggest.sample.width, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden' }}>
            <Picture event={event} aspect={suggest.sample.width / suggest.sample.height} />
          </View>
          <View style={{ flex: 1, gap: space.xxs }}>
            <ThemedText variant="label" tone="secondaryLabel">
              {p(`voice.${voice}`)}
            </ThemedText>
            <ThemedText>{p(`sample.${voice}`, facts)}</ThemedText>
          </View>
        </Touchable>
      ))}
    </View>
  );
}

/** One height whatever it says, so the chips under it stand still. */
function WhyLine({ text, icon, onPress }: { text: string; icon: 'edit' | 'quote'; onPress?: () => void }) {
  const line = (
    <>
      <Icon name={icon} size="inline" color={colors.secondaryLabel} />
      <Swap id={text} style={{ flex: 1 }}>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {text}
        </ThemedText>
      </Swap>
      {onPress ? <Icon name="chevron" size="inline" color={colors.tertiaryLabel} /> : null}
    </>
  );
  const row = { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: touchTarget } as const;
  return onPress ? (
    <Touchable row accessibilityRole="button" onPress={onPress} style={row}>
      {line}
    </Touchable>
  ) : (
    <View accessibilityLiveRegion="polite" style={row}>
      {line}
    </View>
  );
}

/** The sheet. `event`: live from `usePostEvent`, so a line changed on the way shows at once. */
export function PostSheet({ event, onClose }: { event: PostEvent; onClose: () => void }) {
  const write = useAction(api.posts.write);
  const edit = useMutation(api.posts.edit);
  const used = useMutation(api.posts.used);
  const setVoice = useMutation(api.profile.setVoice);
  const toast = useToast();
  const writing = useSuggestRun((code) => (code === 'no post' ? p('failed') : undefined));
  const editing = useSuggestRun();
  const [step, setStep] = useState<'voice' | 'texts' | 'edit' | 'line'>(event.askVoice ? 'voice' : 'texts');
  const [texts, setTexts] = useState<Texts>({});
  const [kind, setKind] = useState<PostKind>('post');
  const [short, setShort] = useState(false);
  const [loose, setLoose] = useState(false);
  const [priced, setPriced] = useState(false);
  const [draft, setDraft] = useState('');
  const [mine, setMine] = useState<string[]>([]); // which texts are theirs by now
  const [line, setLine] = useState<KnownLine>();
  const [story, setStory] = useState(false); // Instagram is here and takes a sticker

  const load = (styled: boolean) => writing.run(() => write({ eventId: event.eventId, styled }), (r) => void setTexts(r as Texts));
  const begin = useEffectEvent(() => {
    if (step === 'texts') void load(false);
    void storyAvailable().then(setStory);
  });
  useEffect(() => begin(), []);

  const style = `${short ? 'k' : ''}${loose ? 'l' : ''}` as Style;
  const styled = !!(texts.k || texts.l || texts.kl);
  // Until the chips' texts are there the plain one stays; a chip whose text did not hold up against the event is not offered.
  const shown: Style = texts[style] ? style : '';
  const offered = (s: Style) => !styled || !!texts[s];
  const base = texts[shown];
  const price = priced ? event.price : null;
  const said = (k: PostKind) => (base ? [base[k], price].filter(Boolean).join(' ') : undefined);
  const text = said(kind);
  const chip = (s: 'k' | 'l') => {
    if (!base) return;
    (s === 'k' ? setShort : setLoose)((on) => !on);
    if (!styled && !writing.busy) void load(true);
  };

  const path = `/e/${event.eventId}`;
  const out = (words: string) => used({ eventId: event.eventId, style: shown, ...(kind === 'story' && { story: words }) }).catch(() => {});
  const copy = async () => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    haptic.success();
    toast.show(p('copied'));
    void out(text);
  };
  const share = async () => {
    if (!text) return;
    if (kind === 'story' && story) {
      await out(text); // the sticker takes the sentence from there
      if (await shareStory(path, { kind: 'e', id: event.eventId, own: text })) return;
    } else void out(text);
    if ((await shareText(text, kind === 'whatsapp' ? path : undefined)) === 'copied') toast.show(p('copied'));
  };

  const saveEdit = () => {
    // The price is code's sentence: it is not part of what they wrote.
    const typed = draft.trim();
    const own = price && typed.endsWith(price) ? typed.slice(0, -price.length).trim() : typed;
    void editing.run(
      () => edit({ eventId: event.eventId, style: shown, kind, text: own }),
      (r) => {
        setTexts(r.texts);
        setMine((m) => [...m, `${shown}${kind}`]);
        setStep('texts');
      },
    );
  };
  const back = () => setStep('texts');

  if (step === 'line' && line && event.placeId) {
    return (
      <RouteSheet onClose={onClose}>
        <LineEditor
          placeId={event.placeId}
          line={{ key: line.key, ...(line.text && { text: line.text }) }}
          onBack={back}
          onDone={() => {
            back();
            void load(short || loose); // what they said about themselves changes the texts
          }}
        />
      </RouteSheet>
    );
  }
  if (step === 'edit') {
    const word = text ? learnWord(text, draft) : null;
    const touched = draft.trim() !== text;
    const learns = word && event.placeId ? p('learn', word) : touched ? p('learnNone') : undefined;
    return (
      <RouteSheet onClose={onClose}>
        <Sheet
          grows
          title={p('editTitle')}
          onBack={back}
          status={{ text: editing.error ?? learns, error: !!editing.error }}
          actions={<Button label={p('editDone')} busy={editing.busy} disabled={!touched || draft.trim().length < 5} onPress={saveEdit} />}>
          <Section>
            <Field label={p('editLabel')} value={draft} onChangeText={setDraft} multiline maxLength={600} />
          </Section>
        </Sheet>
      </RouteSheet>
    );
  }
  if (step === 'voice') {
    const pick = (voice: (typeof VOICE_KEYS)[number]) => {
      back();
      void writing.run(
        async () => {
          if (event.placeId) await setVoice({ placeId: event.placeId, voice });
          return write({ eventId: event.eventId });
        },
        (r) => void setTexts(r as Texts),
      );
    };
    return (
      <RouteSheet onClose={onClose}>
        <Sheet title={p('voiceTitle')} body={p('voiceBody')}>
          <VoiceRows event={event} onPick={pick} />
        </Sheet>
      </RouteSheet>
    );
  }

  const why: { text: string; line?: KnownLine } = !text
    ? { text: writing.error ? ' ' : p('writing') }
    : writing.busy
      ? { text: p('changing') }
      : mine.includes(`${shown}${kind}`)
        ? { text: p('why.own') }
        : whyOf(kind, text, event.known, short);
  const editOf = (k: PostKind, words: string) => () => {
    setKind(k);
    setDraft(words);
    setStep('edit');
  };
  return (
    <RouteSheet onClose={onClose}>
      <Sheet
        title={p('title')}
        status={writing.error ? { text: writing.error, error: true } : undefined}
        actions={
          writing.error && !base ? (
            <Button label={p('again')} busy={writing.busy} onPress={() => void load(false)} />
          ) : (
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Button variant="tonal" icon="copy" label={p('copy')} disabled={!text} style={{ flex: 1 }} onPress={() => void copy()} />
              <Button icon="share" label={p('share')} disabled={!text} style={{ flex: 1 }} onPress={() => void share()} />
            </View>
          )
        }>
        <Segmented options={KINDS} value={kind} onChange={setKind} />
        <Pager kind={kind} onKind={setKind}>
          {(width) =>
            POST_KINDS.map((k) => {
              const Card = CARDS[k];
              const words = said(k);
              return <Card key={k} event={event} text={words} width={width} onPress={words ? editOf(k, words) : undefined} />;
            })
          }
        </Pager>
        {/* One line says why the text is what it is; with a line about the Place behind it, a tap shows that one. */}
        <WhyLine
          text={why.text}
          icon={writing.busy ? 'edit' : 'quote'}
          onPress={
            why.line && event.placeId
              ? () => {
                  setLine(why.line);
                  setStep('line');
                }
              : undefined
          }
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {short || offered(loose ? 'kl' : 'k') ? <Chip label={p('chip.short')} selected={short} onPress={() => chip('k')} /> : null}
          {loose || offered(short ? 'kl' : 'l') ? <Chip label={p('chip.loose')} selected={loose} onPress={() => chip('l')} /> : null}
          {event.price ? <Chip label={p('chip.price')} selected={priced} onPress={() => setPriced(!priced)} /> : null}
        </View>
      </Sheet>
    </RouteSheet>
  );
}

/** The way in on the event's page: a quiet row only the team sees. It comes once we know who is looking, so it fades in. */
export function PostRow({ event, onPress }: { event: PostEvent | null | undefined; onPress: () => void }) {
  return event ? (
    <Appear>
      <Section tiles>
        <ListRow icon="edit" title={p('row')} subtitle={p('rowHint')} onPress={onPress} />
      </Section>
    </Appear>
  ) : null;
}
