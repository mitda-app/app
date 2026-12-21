import { useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { takesReplies, type Answer, PUBLISH_LEAD_MS } from '@convex/lib/gathering';
import { isOver } from '@convex/lib/plan';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { CancelledLine, DecisionLine, DetailEyebrow, DetailMissing, DetailPage, heroOf } from '@/components/detail';
import { Field, ListRow, Section } from '@/components/form';
import { reportItem } from '@/components/legal';
import { slide, Swap } from '@/components/motion';
import { PageTitle } from '@/components/page';
import type { PageMenuItem } from '@/components/page-menu';
import { Segmented } from '@/components/segmented';
import { Sheet, useGoBack } from '@/components/sheet';
import { ThemedText } from '@/components/themed-text';
import { WebHomeMark } from '@/components/web-home-mark';
import { categoryColor, space } from '@/constants/theme';
import { firstName, useMe } from '@/hooks/use-me';
import { useRun } from '@/hooks/use-run';
import { useShareLink } from '@/hooks/use-share-link';
import { t } from '@/i18n';
import { confirm } from '@/utils/confirm';
import { formatDayDate, formatTime } from '@/utils/format';
import { forgetGathering, guestToken, rememberGathering, saveName, savedName } from '@/utils/guest';
import { openInMaps } from '@/utils/share';

import { gatherError } from './sheet';

export type Gathering = NonNullable<FunctionReturnType<typeof api.gatherings.get>>;
const web = process.env.EXPO_OS === 'web';
const SAID = { yes: 'gather.page.saidYes', maybe: 'gather.page.saidMaybe', no: 'gather.page.saidNo' } as const;
const YOU = { yes: 'gather.page.youYes', maybe: 'gather.page.youMaybe', no: 'gather.page.youNo' } as const;

/** Where it is, in one line, as much as this viewer may read: a home is "Bei Lena" until they said yes. */
export const whereLine = (g: Pick<Gathering, 'where' | 'hostName' | 'mine' | 'district'>) =>
  g.where.kind === 'place'
    ? (g.where.name ?? '')
    : g.where.kind === 'spot'
      ? g.where.label
      : // A home shown in Entdecken names its part of town, never more.
        [g.mine ? t('gather.where.atHome') : g.hostName ? t('gather.page.homeOf', { name: g.hostName }) : t('gather.page.home'), g.district].filter(Boolean).join(' · ');

/**
 * The invitation page (/g/<token>, docs/tech/INVITATIONS.md; mock-up einladungen.html section 3): one page for
 * everyone with the link, in the app and on the web without an account. An event page's skeleton (picture or the
 * category's brand art, title block, the line that decides). A guest answers in the pinned bar; the address of a home
 * and who comes show only after a yes. The host's rows lead into the sheet that changes them.
 */
export function GatherPage({ token }: { token: string }) {
  const [device] = useState(guestToken);
  const g = useQuery(api.gatherings.get, { token, guestToken: device });
  // The host calls it off or a guest leaves: the page goes back with what it had, never a flash of "gone".
  const [kept, setKept] = useState(g);
  if (g && g !== kept) setKept(g);
  const found = !!g;
  useEffect(() => {
    if (found) rememberGathering(token);
  }, [found, token]);
  const shown = g ?? (g === null ? kept : undefined);
  if (!shown) return <DetailMissing loading={g === undefined} title={t('gather.page.notFound')} />;
  return <Content g={shown} device={device} />;
}

function Content({ g, device }: { g: Gathering; device: string }) {
  const router = useRouter();
  const goBack = useGoBack();
  const shareLink = useShareLink();
  const me = useMe();
  const { run, busy } = useRun(gatherError);
  const reply = useMutation(api.gatherings.reply);
  const leave = useMutation(api.gatherings.leave);
  const cancel = useMutation(api.gatherings.cancel);
  const kick = useMutation(api.gatherings.kick);
  const update = useMutation(api.gatherings.update);
  const [now] = useState(Date.now);

  const { token } = g;
  const live = g.status === 'open';
  const open = takesReplies(g, now) && !g.removed;
  const past = isOver(g.startsAt, now);
  const edit = (step: 'what' | 'when' | 'where') => router.push(`/gather?edit=${token}&step=${step}` as Href);
  const share = () => void shareLink(`/g/${token}`, t('gather.shareTitle', { title: g.title }));

  // A guest answers with the account's first name, else the one this device knows; without either the name is asked first.
  // Read on the tap, not in render: the compiler would cache the device's name on `me?.name` alone.
  const answer = (a: Answer) => {
    const name = firstName(me?.name) || savedName();
    if (!name) return router.push(`/gather-name?token=${token}&answer=${a}` as Href);
    void run(() => reply({ token, guestToken: device, displayName: name, answer: a }), t(SAID[a]));
  };

  const callOff = () =>
    confirm({
      title: t('gather.page.cancelTitle'),
      body: t('gather.page.cancelConfirm'),
      action: t('gather.page.cancel'),
      cancel: t('common.cancel'),
      onConfirm: () => void run(() => cancel({ token, guestToken: device }), t('gather.page.cancelled')),
    });
  const takeOut = (who: { id: Id<'gatheringReplies'>; name: string }) =>
    confirm({
      title: t('gather.page.kickTitle', { name: who.name }),
      body: t('gather.page.kickConfirm', { name: who.name }),
      action: t('gather.page.kick'),
      cancel: t('common.cancel'),
      onConfirm: () => void run(() => kick({ token, guestToken: device, replyId: who.id }), t('gather.page.kicked', { name: who.name })),
    });
  const forget = async () => {
    if (await run(() => leave({ token, guestToken: device }), t('gather.page.left'))) {
      forgetGathering(token);
      goBack();
    }
  };

  // Time and place change from their own rows; the name has none, so it is the menu's one entry.
  // "In Entdecken zeigen" is asked for from its row (./publish.tsx). Taking it back is at once and asks nothing: the
  // link is untouched and the request can be sent again.
  const askPublish = () => router.push(`/gather-publish?token=${token}` as Href);
  const hostMenu: PageMenuItem[] = [
    { title: t('gather.page.editWhat'), icon: 'edit', onPress: () => edit('what') },
    ...(g.publish === 'asked' || g.publish === 'public' ? [{ title: t('gather.ask.stop'), icon: 'eyeOff' as const, onPress: () => void run(() => update({ token, guestToken: device, askPublic: false }), t('gather.ask.stopped')) }] : []),
  ];
  // We need two days to look at a request: sooner than that the row says so instead of offering it.
  const late = g.startsAt - now < PUBLISH_LEAD_MS;

  const bar = !live || past ? undefined : g.mine ? (
    <Button icon="share" label={t('gather.invite')} style={{ flex: 1 }} onPress={share} />
  ) : !open ? undefined : g.my ? (
    // Answered: the same three, with theirs picked, so changing it is one tap.
    <View style={{ flex: 1 }}>
      <Segmented
        options={[
          { value: 'yes', label: t('gather.page.yes') },
          { value: 'maybe', label: t('gather.page.maybe') },
          { value: 'no', label: t('gather.page.no') },
        ]}
        value={g.my}
        onChange={answer}
      />
    </View>
  ) : (
    // The one filled action for someone who was invited; "Kann nicht" is the quiet one below the page.
    <>
      <Button icon="check" label={t('gather.page.yes')} style={{ flex: 1 }} busy={busy} onPress={() => answer('yes')} />
      <Button variant="tonal" label={t('gather.page.maybe')} disabled={busy} onPress={() => answer('maybe')} />
    </>
  );

  const w = g.where;
  const whenTitle = `${formatDayDate(g.startsAt)} · ${formatTime(g.startsAt)}`;
  const hostName = g.mine ? t('gather.page.you') : (g.hostName ?? '');
  // The group's tier: the highest one the people who are in reach.
  const tiers = g.deal?.tiers ?? [];
  const reached = g.going === null ? undefined : [...tiers].reverse().find((tier) => tier.minGroupSize <= g.going!);
  const nextTier = g.going === null ? undefined : tiers.find((tier) => tier.minGroupSize > g.going!);
  const dealFooter = g.going === null ? undefined : nextTier ? t('gather.page.dealShort', { going: g.going, count: nextTier.minGroupSize - g.going, perk: nextTier.perk }) : tiers.length ? t('gather.page.dealTop', { going: g.going }) : undefined;
  const yes = g.replies ? g.replies.filter((r) => r.answer === 'yes') : (g.people?.yes ?? []).map((n, i) => ({ id: `${i}` as Id<'gatheringReplies'>, name: n, answer: 'yes' as const }));
  // The host's list names maybe and no in rows of their own.
  const others = g.replies ? '' : [g.people?.maybe.length ? t('gather.page.maybeLine', { names: g.people.maybe.join(', ') }) : null, g.people?.no.length ? t('gather.page.noLine', { names: g.people.no.join(', ') }) : null].filter(Boolean).join(' · ');

  return (
    <DetailPage
      title={g.title}
      {...heroOf('event', { _id: token, title: g.title, image: w.kind === 'place' ? w.image : null, credit: w.kind === 'place' ? w.credit : null, crop: w.kind === 'place' ? w.crop : null, noImage: false, categories: [g.category] })}
      tint={categoryColor([g.category]).soft}
      // A guest's one entry is the report: what a host wrote is theirs, and a guest has no other way to flag it.
      menu={g.mine ? (web || !live ? undefined : hostMenu) : [reportItem('gathering', token, g.title)]}
      bar={bar}
      head={
        <PageTitle
          title={g.title}
          titleStyle={live ? undefined : { textDecorationLine: 'line-through' }}
          eyebrow={
            <>
              {/* Brand art is the same in both schemes: on it the ink wordmark, as on the vote page's poster. */}
              <WebHomeMark scheme={w.kind === 'place' && w.image ? undefined : 'light'} spaced />
              <DetailEyebrow badge={g.my && live ? t(YOU[g.my]) : null} words={[g.mine ? t('gather.page.mine') : g.hostName ? t('gather.page.from', { name: g.hostName }) : t('gather.page.anon')]} />
              {live ? null : <CancelledLine />}
            </>
          }>
          <DecisionLine parts={[whenTitle, whereLine(g)]} />
        </PageTitle>
      }>
      {g.note ? <ThemedText>{g.note}</ThemedText> : null}
      {past && live ? <ThemedText tone="secondaryLabel">{t('gather.page.over', { date: formatDayDate(g.startsAt) })}</ThemedText> : null}
      {g.removed ? <ThemedText tone="secondaryLabel">{t('gather.page.closed')}</ThemedText> : null}

      {/* The host's line on "In Entdecken zeigen": the way into the request, then where it stands (a tap changes it or asks again). */}
      {g.mine && live && !past ? (
        <Section tiles>
          {g.publish ? (
            <ListRow
              icon={g.publish === 'public' ? 'eye' : g.publish === 'asked' ? 'time' : 'eyeOff'}
              title={t(`gather.ask.state.${g.publish}`)}
              // Our own words when we said no.
              subtitle={(g.publish === 'declined' && g.publishReply) || t(`gather.ask.stateBody.${g.publish}`)}
              titleLines={2}
              accessibilityLabel={`${t(`gather.ask.state.${g.publish}`)}, ${t(g.publish === 'declined' ? 'gather.ask.again' : 'gather.ask.change')}`}
              accessory={late ? null : 'chevron'}
              onPress={late ? undefined : askPublish}
            />
          ) : late ? (
            <ListRow icon="eyeOff" title={t('gather.ask.late')} subtitle={t('gather.ask.lateBody')} accessory={null} />
          ) : (
            <ListRow icon="eye" title={t('gather.ask.entry')} subtitle={t('gather.ask.entryBody')} onPress={askPublish} />
          )}
        </Section>
      ) : null}

      <Section tiles>
        <ListRow key="when" icon="calendar" title={whenTitle} accessory={g.mine && live ? 'chevron' : null} onPress={g.mine && live ? () => edit('when') : undefined} />
        {/* What the listing in Entdecken promised a stranger. */}
        {g.publish === 'public' && g.adultsOnly ? <ListRow key="adults" icon="shield" title={t('gather.ask.adultsOnly')} accessory={null} /> : null}
        {g.publish === 'public' && g.seats ? <ListRow key="seats" icon="crew" title={t('gather.ask.seats', { count: g.seats })} accessory={null} /> : null}
        {w.kind === 'place' ? (
          <ListRow key="where" icon="place" title={w.name ?? ''} subtitle={w.address ?? undefined} accessibilityRole="link" href={`/p/${w.placeId}` as Href} />
        ) : w.kind === 'spot' ? (
          <ListRow key="where" icon="where" title={w.label} accessory={g.mine && live ? 'chevron' : 'external'} accessibilityRole={g.mine && live ? 'button' : 'link'} onPress={g.mine && live ? () => edit('where') : () => openInMaps(w.label)} />
        ) : w.address ? (
          <ListRow
            key="where"
            icon="home"
            title={w.address}
            subtitle={g.mine ? t('gather.where.private') : undefined}
            accessory={g.mine && live ? 'chevron' : 'external'}
            accessibilityRole={g.mine && live ? 'button' : 'link'}
            onPress={g.mine && live ? () => edit('where') : () => openInMaps(w.address!)}
            longPress={g.mine ? { label: t('gather.page.route'), onPress: () => openInMaps(w.address!) } : undefined}
          />
        ) : (
          // Not said yes (yet), or the address is deleted: who it is at, never where.
          <ListRow key="where" icon="home" title={whereLine(g)} subtitle={live && !past && !g.mine ? t('gather.page.addressLater') : g.mine || g.my === 'yes' ? t('gather.page.addressGone') : undefined} accessory={null} />
        )}
      </Section>

      {tiers.length > 0 && w.kind === 'place' ? (
        <Section title={t('gather.page.dealHeading')} footer={dealFooter}>
          {tiers.map((tier) => (
            <ListRow
              key={tier.minGroupSize}
              title={tier.perk}
              meta={t('gather.page.dealFrom', { count: tier.minGroupSize })}
              badge={tier === reached ? { label: t('gather.page.dealYours'), tone: 'default' } : undefined}
              accessory={null}
            />
          ))}
        </Section>
      ) : null}

      {g.people ? (
        <Section title={t('gather.page.whoHeading')} footer={others || (g.mine && yes.length === 0 ? t('gather.page.nobody') : undefined)}>
          <ListRow key="host" leading={<AvatarStack names={[g.hostName ?? '?']} />} title={hostName} meta={t('gather.page.host')} accessory={null} />
          {yes.map((r) => (
            <ListRow
              key={r.id}
              leading={<AvatarStack names={[r.name]} />}
              title={r.name}
              // On a guest's row the host can take them out.
              accessory={g.mine ? 'more' : null}
              onPress={g.mine ? () => takeOut(r) : undefined}
              accessibilityLabel={g.mine ? `${r.name}, ${t('gather.page.kickLabel', { name: r.name })}` : undefined}
            />
          ))}
          {/* Maybe and no can be taken out too: the host's list names them in rows of their own. */}
          {(g.replies ?? [])
            .filter((r) => r.answer !== 'yes')
            .map((r) => (
              <ListRow key={r.id} leading={<AvatarStack names={[r.name]} />} title={r.name} meta={t(r.answer === 'maybe' ? 'gather.page.maybe' : 'gather.page.no')} accessory="more" onPress={() => takeOut(r)} accessibilityLabel={`${r.name}, ${t('gather.page.kickLabel', { name: r.name })}`} />
            ))}
        </Section>
      ) : (
        <Section title={t('gather.page.whoHeading')} footer={open ? t('gather.page.whoLocked') : undefined}>
          <ListRow leading={<AvatarStack names={[g.hostName ?? '?']} />} title={g.hostName ?? t('gather.page.anon')} meta={t('gather.page.host')} accessory={null} />
        </Section>
      )}

      {/* The quiet ways out, last. A section above that grows pushes them: they glide. */}
      <Animated.View layout={slide} style={{ alignItems: 'flex-start', gap: space.sm }}>
        {web && g.mine && live ? hostMenu.map((item) => <Button key={item.title} variant="plain" icon={item.icon} label={item.title} onPress={item.onPress} />) : null}
        {open && !g.mine && !g.my ? <Button variant="plain" label={t('gather.page.no')} disabled={busy} onPress={() => answer('no')} /> : null}
        {g.mine && live && !past ? <Button variant="plain" tone="destructive" label={t('gather.page.cancel')} disabled={busy} onPress={callOff} /> : null}
        {!g.mine ? <Button variant="plain" tone="secondaryLabel" label={t('gather.page.leave')} disabled={busy} onPress={forget} /> : null}
      </Animated.View>
    </DetailPage>
  );
}

/**
 * `/gather-name?token=<token>&answer=<yes|maybe|no>`: "Wie heißt du?", the one thing a guest without a name is asked,
 * and only after their first tap. The name is kept on the device (as on the vote page) and the answer goes out with it.
 */
export function GatherNameSheet() {
  const { token, answer } = useLocalSearchParams<{ token: string; answer: string }>();
  const back = useGoBack();
  const reply = useMutation(api.gatherings.reply);
  const { run, busy, error } = useRun(gatherError);
  const [name, setName] = useState('');
  const a: Answer = answer === 'maybe' || answer === 'no' ? answer : 'yes';
  const send = async () => {
    const displayName = name.trim();
    if (!displayName) return;
    if (await run(() => reply({ token, guestToken: guestToken(), displayName, answer: a }), t(SAID[a]))) {
      saveName(displayName);
      back();
    }
  };
  return (
    <Sheet title={t('gather.page.askName')} status={{ text: error, error: true }} actions={<Button label={t(`gather.page.${a}`)} busy={busy} disabled={!name.trim()} onPress={send} />}>
      <Swap id="name">
        <Section>
          <Field label={t('account.name')} value={name} onChangeText={setName} onSubmit={send} placeholder={t('vote.namePlaceholder')} autoCapitalize="words" autoComplete="given-name" maxLength={30} />
        </Section>
      </Swap>
    </Sheet>
  );
}
