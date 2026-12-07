import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';
import { useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { MEET_MIN_AGE } from '@convex/lib/social';
import { AvatarStack } from '@/components/avatar-stack';
import { Button } from '@/components/button';
import { CancelledLine, DecisionLine, DetailEyebrow, DetailFooter, DetailPage, DetailSkeleton, heroOf } from '@/components/detail';
import { ListRow, Section, type BadgeSpec } from '@/components/form';
import { IconButton } from '@/components/icon-button';
import { PhotoCredit } from '@/components/media';
import { slide, Swap } from '@/components/motion';
import { Page, PageTitle } from '@/components/page';
import type { PageMenuItem } from '@/components/page-menu';
import { ScreenMessage } from '@/components/screen-state';
import { ShareButton } from '@/components/share-button';
import { SignIn } from '@/components/sign-in';
import { useToast } from '@/components/toast';
import { WebHomeMark } from '@/components/web-home-mark';
import { categoryColor, space } from '@/constants/theme';
import { useAge } from '@/hooks/use-age';
import { useMe } from '@/hooks/use-me';
import { shareHome, useSayHome } from '@/hooks/use-say-home';
import { t } from '@/i18n';
import { roundArgs } from '@/utils/entry';
import { confirm } from '@/utils/confirm';
import { formatShort, formatTime } from '@/utils/format';
import { openInMaps } from '@/utils/share';

import { useRoundAction } from './action';
import { leadText, SignDot, spotTitle, statusText, tagWords, useRoundUpdate, useSay } from './parts';

type Round = NonNullable<FunctionReturnType<typeof api.rounds.get>>;
const web = process.env.EXPO_OS === 'web';

/**
 * The round page (/r/<id>, docs/tech/SOCIAL.md): the event's own skeleton (picture, title block on the category colour,
 * the line that decides), so it reads as part of the event. People in it get where and when to meet and who comes,
 * with their quick messages on the night in the pinned bar; outsiders get who hosts, the tags and the seats.
 */
export function RoundPage({ id }: { id: string }) {

  const round = useQuery(api.rounds.get, roundArgs(id));
  // The host calls it off: the page goes back with the round it had, never a flash of "gone".
  const [leaving, setLeaving] = useState(false);
  const [kept, setKept] = useState(round);
  if (round && round !== kept) setKept(round);
  const shown = round === null && leaving ? kept : round;
  const { isAuthenticated, isLoading } = useConvexAuth();
  const me = useMe();
  const { age } = useAge();
  // A shared or pushed link opened signed out: the round exists, it just shows itself to accounts only.
  if (!isLoading && !isAuthenticated) return <SignedOut />;
  // Nothing for this viewer: usually the round is gone. But rounds show themselves only to people who said their age
  // (and are 14 or older), so someone who signed in from a round link gets the question, not "gone". Answered, the
  // round appears by itself.
  // The account's answer decides, as on the server; one given on this device as a guest is on its way there (`useAge`).
  const onAccount = !!(me?.birthYear && me.birthMonth);
  const why = me === undefined ? undefined : !me ? 'gone' : !onAccount ? (age === undefined ? 'age' : undefined) : age !== undefined && age < MEET_MIN_AGE ? 'young' : 'gone';
  const state = shown ? 'round' : shown === undefined || !why ? 'loading' : why;
  return (
    <Swap id={state} style={{ flex: 1 }}>
      {shown ? <Content round={shown} setLeaving={setLeaving} /> : state === 'loading' || state === 'round' ? <DetailSkeleton /> : <Gone why={state} />}
    </Swap>
  );
}

/** A page that needs an account explains itself and carries the sign-in (`SignIn` usage card). */
function SignedOut() {
  return (
    <Page>
      <PageTitle eyebrow={<WebHomeMark spaced />} title={t('social.rounds.signInTitle')} />
      <SignIn intro={t('social.rounds.signInBody')} />
    </Page>
  );
}

function Gone({ why }: { why: 'age' | 'young' | 'gone' }) {
  const router = useRouter();
  const toFeed = { label: t('common.toFeed'), onPress: () => router.replace('/') };
  if (why === 'age') return <ScreenMessage link icon="group" title={t('social.rounds.ageTitle')} body={t('social.rounds.ageBody')} action={{ label: t('social.rounds.ageAction'), onPress: () => router.push('/age?from=round' as Href) }} />;
  if (why === 'young') return <ScreenMessage link icon="group" title={t('social.rounds.young')} body={t('social.rounds.youngBody')} action={toFeed} />;
  return <ScreenMessage link icon="empty" title={t('social.rounds.gone')} body={t('social.rounds.goneBody')} action={toFeed} />;
}

function Content({ round, setLeaving }: { round: Round; setLeaving: (leaving: boolean) => void }) {
  const router = useRouter();
  const toast = useToast();
  const { run, busy, error } = useRoundAction();
  const join = useMutation(api.rounds.join);
  const leave = useMutation(api.rounds.leave);
  const answer = useMutation(api.rounds.answer);
  const kick = useMutation(api.rounds.kick);
  const say = useSay();
  const sayHome = useSayHome();
  const update = useRoundUpdate();
  // Actions here have no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);

  const { event, my, meet } = round;
  const host = my === 'host';
  const inside = host || my === 'accepted';
  const live = !event.cancelled;
  const others = round.people - 1;
  const tags: BadgeSpec[] = tagWords(round.tags).map((label) => ({ label, tone: 'muted' }));
  const me = round.who.find((w) => w.me);
  const edit = (what: 'spot' | 'time' | 'sign' | 'tags' | 'say') => router.push(`/round/edit?id=${round._id}&what=${what}` as Href);
  const report = (name: string, about?: string) =>
    router.push(`/report?kind=round&id=${round._id}&name=${encodeURIComponent(name)}${about ? `&about=${about}` : ''}` as Href);

  // Where the round meets, for Route: the pre-drink place, else the event's place.
  const target =
    meet?.spot === 'place' && meet.place ? { name: `${meet.place.name}, ${meet.place.address}`, at: meet.place } : event.lat != null && event.lng != null ? { name: event.placeName ?? event.title, at: { lat: event.lat, lng: event.lng } } : null;
  const route = target ? () => void openInMaps(target.name, target.at) : undefined;

  // "Melden" for each other person: the ··· menu, so no row carries a flag. Without an id it is the host (rounds.report).
  const reportable = inside ? [...round.who.filter((w) => !w.me).map((w) => ({ name: w.name, about: w._id as string })), ...round.requests.map((r) => ({ name: r.name, about: r.userId as string }))] : [{ name: round.host, about: undefined }];
  const menu: PageMenuItem[] = [
    { title: t('social.rounds.toEvent'), icon: 'calendar', onPress: () => router.push({ pathname: '/e/[id]', params: { id: event._id } }) },
    ...reportable.filter((p) => p.name).map((p) => ({ title: t('social.rounds.reportPerson', { name: p.name }), icon: 'flag' as const, onPress: () => report(p.name, p.about) })),
  ];

  const cancel = () =>
    confirm({
      title: t('social.rounds.cancel'),
      body: t('social.rounds.cancelConfirm'),
      action: t('social.rounds.cancel'),
      cancel: t('common.cancel'),
      onConfirm: async () => {
        setLeaving(true);
        if (await run(() => leave({ roundId: round._id }), { done: t('social.rounds.done.cancelled') })) router.back();
        else setLeaving(false);
      },
    });

  // The host takes someone out who is already in: one neutral notice to them, the seat is free again.
  const takeOut = (who: { _id: Id<'users'>; name: string }) =>
    confirm({
      title: t('social.rounds.kickTitle'),
      body: t('social.rounds.kickConfirm', { name: who.name }),
      action: t('social.rounds.kick'),
      cancel: t('common.cancel'),
      onConfirm: () => void run(() => kick({ roundId: round._id, userId: who._id }), { done: t('social.rounds.done.kicked', { name: who.name }) }),
    });
  // A yes can come back as "gone" (`false`): the person took the request back, or may not be in this round.
  const accept = (r: { _id: Id<'roundMembers'>; name: string }) => {
    let ok: unknown;
    return run(async () => {
      ok = await answer({ memberId: r._id, accept: true });
    }).then((ran) => ran && toast.show(t(ok === false ? 'social.rounds.error.unknownRequest' : 'social.rounds.done.accepted', { name: r.name })));
  };

  const mine = me?.say ?? null;
  const here = mine === 'here';
  // "Bin daheim" leads once the evening winds down, and stays when the other messages are over.
  const homeNow = inside && round.canHome && (round.homeFirst || !round.canSay);
  const bar =
    live && my === null ? (
      // The one filled action for an outsider.
      <Button
        label={t('social.rounds.join')}
        accessibilityLabel={t('social.rounds.joinLabel', { name: round.host })}
        style={{ flex: 1 }}
        busy={busy}
        disabled={round.spotsLeft <= 0}
        onPress={() => run(() => join({ roundId: round._id }), { done: t('social.rounds.done.joined', { name: round.host }) })}
      />
    ) : homeNow && mine === 'home' ? (
      // Said: the same news for the people who aren't in the app.
      <Button variant="tonal" icon="share" label={t('social.home.whatsapp')} style={{ flex: 1 }} onPress={() => void shareHome()} />
    ) : homeNow ? (
      <>
        <Button icon="home" label={t('social.home.say')} style={{ flex: 1 }} busy={busy} onPress={() => run(sayHome)} />
        {round.canSay ? <IconButton icon="more" label={t('social.rounds.sayMore')} iconSize="body" onPress={() => edit('say')} /> : null}
      </>
    ) : inside && round.canSay ? (
      // On the night: "Bin da" is the one tap that matters; the other messages sit behind the icon (and, once there, the button).
      <>
        <Button
          icon={here ? 'check' : undefined}
          label={t(here ? 'social.rounds.youHere' : 'social.rounds.say.here')}
          accessibilityState={{ checked: here }}
          style={{ flex: 1 }}
          busy={busy}
          onPress={here ? () => edit('say') : () => run(() => say({ roundId: round._id, say: 'here' }), { done: t('social.rounds.done.said') })}
        />
        <IconButton icon="more" label={t('social.rounds.sayMore')} iconSize="body" onPress={() => edit('say')} />
      </>
    ) : inside && live && !round.crewOnly && round.spotsLeft > 0 ? (
      // Before the night, seats to fill: the link, or the round in an Instagram story (docs/tech/SHARING.md "Story").
      <ShareButton path={`/r/${round._id}`} title={event.title} story={{ kind: 'r', id: round._id }} />
    ) : undefined;

  return (
    <DetailPage
      title={event.title}
      {...heroOf('event', event, true)}
      tint={categoryColor(event.categories).soft}
      // Web has no bar for the ··· (a page opened from a shared link): its entries are the quiet buttons at the end.
      menu={web ? undefined : menu}
      bar={bar}
      head={
        <PageTitle
          title={event.title}
          titleStyle={live ? undefined : { textDecorationLine: 'line-through' }}
          eyebrow={
            <>
              <WebHomeMark spaced />
              <DetailEyebrow
                badge={my === 'accepted' ? t('social.rounds.accepted') : my === 'pending' ? t('social.rounds.pending') : null}
                words={[host ? t('social.rounds.yours') : t('social.rounds.eyebrow', { name: round.host }), round.crewOnly ? t('social.rounds.crewOnly') : ''].filter(Boolean)}
              />
              {live ? null : <CancelledLine />}
            </>
          }>
          <DecisionLine parts={[formatShort(event.startsAt), event.placeName]} />
        </PageTitle>
      }>
      {/* The host's open requests first: the push that brought them here was about one. */}
      {host && round.requests.length ? (
        <Section title={t('social.rounds.requestsHeading')}>
          {round.requests.map((r) => (
            <ListRow
              key={r._id}
              leading={<AvatarStack names={[r.name]} />}
              title={r.name}
              subtitle={t('social.rounds.wants')}
              trailing={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
                  <Button variant="plain" label={t('social.rounds.no')} accessibilityLabel={t('social.rounds.noLabel', { name: r.name })} disabled={busy} onPress={() => run(() => answer({ memberId: r._id, accept: false }))} />
                  <Button
                    variant="tonal"
                    label={t('social.rounds.yes')}
                    accessibilityLabel={t('social.rounds.yesLabel', { name: r.name })}
                    disabled={busy}
                    onPress={() => void accept(r)}
                  />
                </View>
              }
            />
          ))}
        </Section>
      ) : null}

      {inside && meet ? (
        // Each fact has one action: Route for people in it; the host changes it (Route stays on a long press).
        <Section title={t('social.rounds.meetHeading')}>
          <ListRow
            key="spot"
            icon="place"
            title={spotTitle(meet.spot, meet.place?.name)}
            subtitle={(meet.spot === 'place' ? meet.place?.address : event.placeName) ?? undefined}
            accessibilityRole={host ? 'button' : 'link'}
            accessory={host ? 'chevron' : 'external'}
            onPress={host ? () => edit('spot') : route}
            longPress={host && route ? { label: t('social.rounds.routeLabel'), onPress: route } : undefined}
          />
          <ListRow key="time" icon="time" title={formatTime(meet.at)} subtitle={leadText(meet.lead)} onPress={host ? () => edit('time') : undefined} />
          {meet.sign ? (
            <ListRow key="sign" leading={<SignDot sign={meet.sign} />} title={t(`social.rounds.sign.${meet.sign}`)} subtitle={t('social.rounds.signLabel')} onPress={host ? () => edit('sign') : undefined} />
          ) : host ? (
            <ListRow key="sign" icon="eye" title={t('social.rounds.signAdd')} accessory="add" onPress={() => edit('sign')} />
          ) : null}
        </Section>
      ) : null}

      {inside ? (
        <Section title={t('social.rounds.whoHeading')} footer={host && round.crewOnly ? t('social.rounds.crewHint') : undefined}>
          {round.who.map((w) => {
            const name = w.me ? t('social.rounds.me') : w.name;
            return (
              <ListRow
                key={w._id}
                leading={<AvatarStack names={[w.name]} />}
                meta={w.host && !w.me ? t('social.rounds.hostMeta') : undefined}
                title={w.plus > 0 ? t('social.rounds.title', { name, count: w.plus }) : name}
                // The latest quick message: it cross-fades in place when it changes.
                subtitle={statusText(w.say, w.sayAt)}
                badges={w.host ? tags : undefined}
                // The host's own row is where the tags change; on someone else's the host can take them out.
                onPress={!host ? undefined : w.me ? () => edit('tags') : () => takeOut(w)}
                accessory={host && !w.me ? 'more' : undefined}
                accessibilityLabel={host && !w.me ? [w.name, statusText(w.say, w.sayAt), t('social.rounds.kickLabel', { name: w.name })].filter(Boolean).join(', ') : undefined}
              />
            );
          })}
        </Section>
      ) : (
        <Section title={t('social.rounds.roundHeading')} footer={my === 'pending' ? t('social.rounds.waiting', { name: round.host }) : t('social.rounds.locked', { name: round.host })}>
          <ListRow
            leading={<AvatarStack names={[round.host]} />}
            title={others > 0 ? t('social.rounds.title', { name: round.host, count: others }) : round.host}
            subtitle={round.spotsLeft > 0 ? t('social.rounds.spots', { count: round.spotsLeft }) : t('social.rounds.full')}
            badges={tags}
          />
        </Section>
      )}

      {/* "Hilfe": who to turn to on site and the numbers that answer at night. Quiet, for people in the round. */}
      {inside ? (
        <Section>
          <ListRow accessibilityRole="button" icon="help" title={t('social.rounds.help.row')} subtitle={t('social.rounds.help.rowHint')} onPress={() => router.push(`/round/help?id=${round._id}` as Href)} />
        </Section>
      ) : null}

      {/* The quiet ways out, last. A section above that grows pushes them: they glide. */}
      <Animated.View layout={slide} style={{ alignItems: 'flex-start', gap: space.sm }}>
        {web ? menu.map((item) => <Button key={item.title} variant="plain" icon={item.icon} label={item.title} onPress={item.onPress} />) : null}
        {host && round.crewOnly && live ? (
          <Button
            variant="tonal"
            icon="group"
            label={t('social.rounds.openAll')}
            disabled={busy}
            onPress={() => run(() => update({ roundId: round._id, crewOnly: false }), { done: t('social.rounds.done.opened') })}
          />
        ) : null}
        {host ? (
          <Button variant="plain" tone="destructive" label={t('social.rounds.cancel')} disabled={busy} onPress={cancel} />
        ) : my ? (
          <Button
            variant="plain"
            label={t(my === 'pending' ? 'social.rounds.withdraw' : 'social.rounds.leave')}
            disabled={busy}
            onPress={() => run(() => leave({ roundId: round._id }), { done: t(my === 'pending' ? 'social.rounds.done.withdrawn' : 'social.rounds.done.left') })}
          />
        ) : null}
      </Animated.View>
      {/* The photo's full credit in the small print, as on the event page (the corner tag would sit under the fade). */}
      {event.credit && !event.noImage ? <DetailFooter rows={[]} notes={<PhotoCredit credit={event.credit} />} /> : null}
    </DetailPage>
  );
}
