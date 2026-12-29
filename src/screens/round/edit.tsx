import { useQuery } from 'convex/react';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { MEET_LEAD_DEFAULT, MEET_LEADS, ROUND_TAGS_MAX, SAYS, SIGNS, tagsFor } from '@convex/lib/social';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { Appear } from '@/components/motion';
import { Sheet, useGoBack } from '@/components/sheet';
import { Skeleton } from '@/components/skeleton';
import { control, radius } from '@/constants/theme';
import { t } from '@/i18n';
import { useSayHome } from '@/hooks/use-say-home';
import { roundArgs } from '@/utils/entry';
import { formatDistance } from '@/utils/format';
import { chips, Group } from '@/screens/feed/filter-sheet';

import { useRoundAction } from './action';
import { leadText, spotTitle, tagWords, useRoundUpdate, useSay } from './parts';

type What = 'spot' | 'time' | 'sign' | 'tags' | 'say';

/**
 * The quick messages that fit now. "Bin daheim" from the meeting on; once the evening winds down (`homeFirst`) it
 * leads, and the ones about getting there step back.
 */
const saysNow = (r: { canSay: boolean; canHome: boolean; homeFirst: boolean }) => {
  const open = SAYS.filter((s) => (s === 'home' ? r.canHome : r.canSay));
  return r.homeFirst ? (['home', 'here', 'where'] as const).filter((s) => open.includes(s)) : open;
};
const titles: Record<What, [string, string?]> = {
  spot: ['social.rounds.edit.spot', 'social.rounds.edit.spotBody'],
  time: ['social.rounds.edit.time', 'social.rounds.edit.spotBody'],
  sign: ['social.rounds.edit.sign', 'social.rounds.edit.signBody'],
  tags: ['social.rounds.edit.tags', 'social.rounds.edit.tagsBody'],
  say: ['social.rounds.saySheet', 'social.rounds.saySheetBody'],
};

/**
 * One small `ask` sheet per thing on the round page (/round/edit?id=<round>&what=…): the host's meeting point (spot
 * with nearby pre-drink places, time, sign) and tags, and anyone's quick message on the night. A chip picks, saves
 * and closes; the page underneath already shows it (optimistic), the toast confirms. Tags pick up to three, then save.
 */
export function RoundEditSheet() {
  const { id, what: raw } = useLocalSearchParams<{ id?: string; what?: string }>();
  const what: What = raw && Object.hasOwn(titles, raw) ? (raw as What) : 'say';
  const close = useGoBack();
  const round = useQuery(api.rounds.get, id ? roundArgs(id) : 'skip');
  // No bars to pre-drink in for a round of under-18s (the server offers and takes none either).
  const places = useQuery(api.rounds.meetPlaces, what === 'spot' && round?.my === 'host' && round.adult ? { roundId: round._id } : 'skip');
  const update = useRoundUpdate();
  const say = useSay();
  const sayHome = useSayHome();
  const { run, busy, error } = useRoundAction();
  const [tags, setTags] = useState<string[]>();
  const [title, body] = titles[what];

  if (round === undefined && id) {
    // Usually cached from the page underneath; otherwise one chip row's room.
    return (
      <Sheet title={t(title)} body={body && t(body)}>
        <View style={chips}>
          {[104, 132, 88].map((width, i) => (
            <Skeleton key={width} width={width} height={control.sm} corner={radius.full} row={i} />
          ))}
        </View>
      </Sheet>
    );
  }
  const allowed = what === 'say' ? round?.canSay || round?.canHome : round?.my === 'host';
  if (!round || !round.meet || !allowed) return <Sheet title={t('social.rounds.gone')} />;
  const { meet } = round;

  type Patch = Omit<Parameters<typeof update>[0], 'roundId'>;
  const pick = async (patch: Patch, done: string, same: boolean) => {
    if (same) return close();
    if (await run(() => update({ roundId: round._id, ...patch }), { done, quiet: true })) close();
  };
  const moved = t('social.rounds.done.meet');
  const saved = t('social.rounds.done.saved');

  if (what === 'tags') {
    const picked = tags ?? round.tags;
    // A fourth pick lets the oldest go, so a tap always shows a change.
    const toggle = (tag: string) => setTags(picked.includes(tag) ? picked.filter((x) => x !== tag) : [...picked, tag].slice(-ROUND_TAGS_MAX));
    return (
      <Sheet
        title={t(title)}
        body={body && t(body)}
        status={{ text: error, error: true }}
        actions={
          <Button
            label={t('common.save')}
            busy={busy}
            disabled={!tags}
            onPress={async () => {
              if (await run(() => update({ roundId: round._id, tags: picked }), { done: saved })) close();
            }}
          />
        }>
        <View style={chips}>
          {tagsFor(round.adult).map((tag) => (
            <Chip key={tag} label={tagWords([tag])[0]} selected={picked.includes(tag)} onPress={() => toggle(tag)} />
          ))}
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet title={t(title)} body={body && t(body)} status={{ text: error, error: true }}>
      {what === 'spot' ? (
        <>
          <View style={chips}>
            {(['entrance', 'bar'] as const).map((spot) => (
              <Chip key={spot} label={spotTitle(spot)} selected={meet.spot === spot} onPress={() => pick({ meet: spot }, moved, meet.spot === spot)} />
            ))}
          </View>
          {/* The nearby places arrive after the sheet: they fade in and the sheet grows. */}
          {places?.length ? (
            <Appear>
              <Group title={t('social.rounds.edit.preDrinks')}>
                <View style={chips}>
                  {places.map((p) => {
                    const on = meet.spot === 'place' && meet.place?._id === p._id;
                    return <Chip key={p._id} label={`${p.name} · ${formatDistance(p.m)}`} selected={on} onPress={() => pick({ meet: 'place', meetPlaceId: p._id }, moved, on)} />;
                  })}
                </View>
              </Group>
            </Appear>
          ) : null}
        </>
      ) : what === 'time' ? (
        <View style={chips}>
          {MEET_LEADS.map((lead) => {
            const on = (meet.lead ?? MEET_LEAD_DEFAULT) === lead;
            return <Chip key={lead} label={leadText(lead, 'leadChip')} selected={on} onPress={() => pick({ meetLead: lead }, moved, on)} />;
          })}
        </View>
      ) : what === 'sign' ? (
        <View style={chips}>
          {[...SIGNS, null].map((sign) => (
            <Chip
              key={sign ?? 'none'}
              label={t(`social.rounds.signChip.${sign ?? 'none'}`)}
              selected={meet.sign === sign}
              onPress={() => pick({ sign }, saved, meet.sign === sign)}
            />
          ))}
        </View>
      ) : (
        <View style={chips}>
          {saysNow(round).map((s) => {
            const on = round.who.find((w) => w.me)?.say === s;
            return (
              <Chip
                key={s}
                label={t(`social.rounds.say.${s}`)}
                selected={on}
                onPress={async () => {
                  if (on) return close();
                  // "Bin daheim" tells the crew too, and its toast says who knows.
                  const done = s === 'home' ? await run(sayHome, { quiet: true }) : await run(() => say({ roundId: round._id, say: s }), { done: t('social.rounds.done.said'), quiet: true });
                  if (done) close();
                }}
              />
            );
          })}
        </View>
      )}
    </Sheet>
  );
}
