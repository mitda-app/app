// Moderation (docs/design/mockups/ai-admin.html §2 "Moderation", docs/tech/AI.md "Moderation"): a public text with what
// was flagged marked in it, a picture, and why. An invitation has it on the card where it waits for us anyway, a Place's
// waiting item above its tile (cards.tsx `Review`), its live text or picture as a card of its own. The KI only points;
// every button is a person's.
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { Id } from '@convex/_generated/dataModel';
import type { Parts } from '@convex/lib/moderation';
import { Card } from '@/components/card';
import { ListRow, Section, type BadgeSpec } from '@/components/form';
import { Photo } from '@/components/media';
import { ThemedText } from '@/components/themed-text';
import { categoryColors, radius } from '@/constants/theme';
import { t } from '@/i18n';
import { formatDate, formatDayDate, formatTime } from '@/utils/format';

import { factHref } from '../../facts/model';
import { Block } from '../../page';
import { NoteBox } from '../../tile';
import { ReasonSheet } from '../actions';
import { dots, PaneHead, ThumbIcon } from '../panes';
import { useSettle, useDecisions, type EntryOf } from './decide';
import { Blocks } from './judged';
import { category, Decide, WordsSheet, type KindProps } from './kit';
import { marked } from './logic';
import { Verdict, WorthNote } from './verdict';

const m = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.moderation.${key}`, options);
const flag = (kind: string, what: 'say' | 'fix') => t(`manage.inbox.flag.${kind}.${what}`);
const quiet = (text: string) => (
  <ThemedText variant="subhead" tone="secondaryLabel">
    {text}
  </ThemedText>
);

type Look = EntryOf<'moderation'>['card']['look'];
const held = (): BadgeSpec => ({ label: m('held'), tone: 'wait' });

/** The words everyone would read, the flagged passages marked. The text itself, and whatever else has a mark in it. */
function Quote({ parts, marks }: { parts: Parts; marks: readonly string[] }) {
  const { text, ...rest } = parts;
  const lines = [text, ...Object.values(rest).filter((p) => marks.some((x) => p?.includes(x)))].filter((p): p is string => !!p);
  return (
    <Card>
      {lines.map((line, i) => (
        <ThemedText key={i} selectable>
          {marked(line, marks).map((piece, j) =>
            piece.mark ? (
              // A marker's yellow with ink on it, in light and dark. A mark is also what the sentence below is about, so colour is not its only sign.
              <ThemedText key={j} variant="headline" style={{ backgroundColor: categoryColors.yellow.soft, color: categoryColors.on }}>
                {piece.text}
              </ThemedText>
            ) : (
              piece.text
            ),
          )}
        </ThemedText>
      ))}
    </Card>
  );
}

/** "Warum sie fragt", or that nothing speaks against it. */
function Why({ look }: { look: Look }) {
  const [kind] = look.kinds;
  return (
    <Verdict light={kind ? 'act' : 'ok'} say={kind ? flag(kind, 'say') : m('fine')} sure={look.sure} why={look.why} rule={look.rule} />
  );
}

/** A flagged text of an item that waits for review: over its tile. */
export function FlaggedText({ look }: { look: Look & { parts: Parts } }) {
  return (
    <>
      <Why look={look} />
      <Block title={m('text')}>
        <Quote parts={look.parts} marks={look.marks} />
      </Block>
    </>
  );
}

/**
 * review: a person's invitation that asks to be shown in the app (docs/tech/INVITATIONS.md "In Entdecken zeigen"): what it
 * says, what the KI has to say about that (when it looked), when, where (a home's address too: it is what a yes would open
 * to anyone) and who asks. "Veröffentlichen" lists it in Entdecken; a no leaves it an invitation by link. Nobody here
 * rewrites a person's words: "Ändern lassen" is a no that says what to change, and the host asks again.
 */
export function GatheringCard({ entry, onDecided, onBack, onKeys, wide, locked }: KindProps<'gathering'>) {
  const settle = useSettle({ entry, onDecided, onBack });
  const { gathering } = useDecisions();
  const [asking, setAsking] = useState<'decline' | 'change'>();
  const g = entry.card;
  const r = g.request;
  const look = g.look;
  const kind = look?.kinds[0];
  const g18 = (key: string, options?: Record<string, unknown>) => t(`manage.inbox.gathering.${key}`, options);
  const decide = (accept: boolean, reason?: string) => settle(g18(accept ? 'published' : 'declined'), () => gathering({ id: entry.id as Id<'gatherings'>, accept, reason }), accept);
  const parts: Parts = { title: entry.title, text: g.note ?? undefined, where: g.where === 'spot' ? (g.place ?? undefined) : undefined, district: r?.district };
  return (
    <Blocks>
      <PaneHead leading={<ThumbIcon icon="mail" />} kind={t('manage.inbox.kind.gathering')} title={entry.title} line={category(g.category)} badge={kind ? held() : undefined} />
      {look ? <Why look={look} /> : null}
      <WorthNote worth={g.worth} />
      {g.where === 'home' ? <NoteBox light="wait" icon="home" text={g18('homeWarn')} /> : null}
      {g.note || kind ? (
        <Block title={m('text')}>
          <Quote parts={parts} marks={look?.marks ?? []} />
        </Block>
      ) : null}
      <Block title={g18('title')}>
        <Section>
          <ListRow icon="calendar" title={dots(`${formatDayDate(g.startsAt)} · ${formatTime(g.startsAt)}`, g.endsAt ? g18('until', { time: formatTime(g.endsAt) }) : null) ?? ''} accessory={null} />
          <ListRow icon={g.where === 'home' ? 'home' : 'place'} title={g.place ?? g18(`where.${g.where}`)} subtitle={dots(g.place && g18(`where.${g.where}`), r?.district && g18('listed', { district: r.district })) ?? undefined} titleLines={2} accessory={null} />
          {r ? <ListRow icon="crew" title={g18('seats', { count: r.maxGuests })} subtitle={g18(r.adultsOnly ? 'adults' : 'allAges')} accessory={null} /> : null}
          <ListRow icon="person" title={g.hostName ? g18('host', { name: g.hostName }) : g18('noName')} subtitle={g18(g.account ? 'account' : 'noAccount')} accessory={null} />
          <ListRow icon="eye" title={g18('open')} href={`/g/${g.token}` as Href} />
        </Section>
      </Block>
      {r?.contact ? (
        <Block title={g18('contact')}>
          <Section>
            <ListRow icon="person" title={r.contact.name} accessory={null} />
            <ListRow icon="mail" title={r.contact.email} accessory="external" href={`mailto:${r.contact.email}` as Href} />
            {r.contact.phone ? <ListRow icon="phone" title={r.contact.phone} accessory="external" href={`tel:${r.contact.phone}` as Href} /> : null}
          </Section>
        </Block>
      ) : (
        quiet(g18('noRequest'))
      )}
      {/* R and E only open the words to the host: no key turns someone's evening down. */}
      <Decide
        locked={locked}
        onKeys={onKeys}
        wide={wide}
        lead={kind ? 'edit' : g.worth?.doubt ? 'no' : undefined}
        main={{ label: kind ? m('pass') : g18('yes'), run: () => decide(true) }}
        edit={kind ? { label: m('askChange'), run: () => setAsking('change') } : undefined}
        no={{ label: g18('no'), run: () => setAsking('decline') }}
      />
      {asking && !locked ? (
        <ReasonSheet
          key={asking}
          title={asking === 'change' ? m('changeTitle') : g18('declineTitle')}
          hint={asking === 'change' ? m('changeHint') : g18('declineHint')}
          presets={asking === 'change' ? [] : [g18('declineThin'), g18('declineHome'), g18('declineTrade')]}
          start={asking === 'change' && kind ? `${flag(kind, 'fix')} ${m('again')}` : ''}
          action={asking === 'change' ? m('send') : g18('no')}
          onClose={() => setAsking(undefined)}
          onSubmit={(reason) => {
            setAsking(undefined);
            decide(false, reason);
          }}
        />
      ) : null}
    </Blocks>
  );
}

const PICTURE = 3 / 2;

/** review: a Place's text or picture that is live and was flagged. "Freigeben" leaves it, "Rausnehmen" goes with a word to the Place. */
export function ModerationCard({ entry, onDecided, onBack, onKeys, wide, locked }: KindProps<'moderation'>) {
  const router = useRouter();
  const settle = useSettle({ entry, onDecided, onBack });
  const { pass, dropPicture, pull } = useDecisions();
  const [asking, setAsking] = useState(false);
  const { of, targetId, part, look, parts, image, live, placeName, startsAt } = entry.card;
  const [kind] = look.kinds;
  const venue = entry.venue?.name ?? t('manage.inbox.someVenue');
  const id = entry.id as Id<'moderations'>;
  const picture = part === 'picture';
  // An event's or Place's words have their own editor; a deal or a series is changed in the venue's form.
  const editor: Href | null = of === 'event' || of === 'place' ? factHref(of, targetId, 'description') : entry.venue ? (`/manage/${entry.venue.id}/${of}/${targetId}` as Href) : null;
  return (
    <Blocks>
      <PaneHead leading={<ThumbIcon icon={of === 'place' ? 'place' : of === 'deal' ? 'deal' : 'calendar'} />} kind={m(`of.${picture ? 'picture' : of}`)} title={entry.title} line={dots(of !== 'place' && placeName, startsAt != null && formatDate(startsAt))} badge={live ? { label: t('manage.inbox.live'), tone: 'live' } : held()} />
      <Why look={look} />
      {picture ? (
        image ? (
          <View style={{ aspectRatio: PICTURE, borderRadius: radius.xl, borderCurve: 'continuous', overflow: 'hidden' }}>
            <Photo uri={image} frame={PICTURE} crop={{ x: 0.5, y: 0.5, zoom: 1, fit: 'whole' }} alt={m('of.picture')} />
          </View>
        ) : null
      ) : (
        <Block title={m('text')}>
          <Quote parts={parts ?? {}} marks={look.marks} />
        </Block>
      )}
      <Decide
        locked={locked}
        onKeys={onKeys}
        wide={wide}
        lead={picture || !editor ? 'no' : 'edit'}
        main={{
          label: m('pass'),
          run: () => settle(m('passed'), () => pass({ id })),
        }}
        edit={picture || !editor ? undefined : { label: m('change'), run: () => router.push(editor) }}
        no={{ label: m('takeOut'), run: () => setAsking(true) }}
      />
      {asking && !locked ? (
        <WordsSheet
          title={picture ? m('pictureTitle') : t('manage.inbox.pullTitle')}
          hint={picture ? m('pictureHint', { venue }) : t(of === 'place' ? 'manage.inbox.pullHintPlace' : 'manage.inbox.pullHint', { venue })}
          action={m('takeOut')}
          fill={{ venue, title: entry.title }}
          start={flag(kind, 'fix')}
          required
          onSubmit={(reason) => {
            if (picture) settle(m('pictureOut'), () => dropPicture({ id, reason: reason! }), false);
            else settle(t('manage.inbox.pulled', { venue }), () => pull({ kind: of, id: targetId, reason: reason! }), false);
          }}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </Blocks>
  );
}
