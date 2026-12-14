import { useMutation, useQuery } from 'convex/react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import type { Id } from '@convex/_generated/dataModel';
import { isAdult, ROUND_MAX_GROUP, ROUND_MAX_SPOTS, ROUND_TAGS_MAX, tagsFor } from '@convex/lib/social';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
import { ListRow, Section } from '@/components/form';
import { Segmented } from '@/components/segmented';
import { Sheet, useGoBack } from '@/components/sheet';
import { Stepper } from '@/components/stepper';
import { t } from '@/i18n';
import { roundHref } from '@/utils/entry';
import { useAge } from '@/hooks/use-age';
import { useGate } from '@/hooks/use-nudge';
import { chips, Group } from '@/screens/feed/filter-sheet';

import { useRoundAction } from './action';
import { tagWords } from './parts';

/**
 * "Neue Runde" (/round/new?event=<id>, docs/tech/SOCIAL.md): how many you are, how many seats, who you are (up to
 * three tags), and, with a crew, whether only the crew sees it. Short enough to never scroll. Opened, it goes on to the
 * round page, where the host sees the meeting point and can change it.
 */
export function NewRoundSheet() {
  const { event } = useLocalSearchParams<{ event?: string }>();
  const router = useRouter();
  const close = useGoBack();
  const gate = useGate();
  const open = useMutation(api.rounds.open);
  const crew = useQuery(api.crew.list);
  const { run, busy, error } = useRoundAction();
  const [groupSize, setGroupSize] = useState(1);
  const [spots, setSpots] = useState(2);
  const [tags, setTags] = useState<string[]>([]);
  const [who, setWho] = useState<'all' | 'crew'>('all');
  const hasCrew = (crew?.members.length ?? 0) > 0;
  // The round lands in the host's age pool, and the under-18 one has no "Erst vorglühen" (the server refuses it too).
  const { age } = useAge();
  const tagList = tagsFor(age === undefined || isAdult(age));

  // Only a link without an event lands here: say so, and the way on.
  if (!event) {
    return (
      <Sheet
        title={t('social.rounds.missingTitle')}
        body={t('social.rounds.missing')}
        actions={<Button label={t('common.toFeed')} onPress={() => router.replace('/')} />}
      />
    );
  }

  // A guest's round is kept: it opens once they are signed in.
  const submit = () => {
    if (gate('round', undefined, send)) void send();
  };
  const send = async () => {
    let id: string | undefined;
    const ok = await run(async () => {
      id = await open({ eventId: event as Id<'events'>, groupSize, spots, tags, crewOnly: hasCrew && who === 'crew' });
    });
    if (ok && id) {
      close();
      router.push(roundHref(id));
    }
  };
  // A fourth pick lets the oldest go, so a tap always shows a change.
  const toggle = (tag: string) => setTags(tags.includes(tag) ? tags.filter((x) => x !== tag) : [...tags, tag].slice(-ROUND_TAGS_MAX));
  const stepper = (label: string, what: 'group' | 'spots', value: number, max: number, onChange: (value: number) => void) => (
    <Stepper
      value={value}
      max={max}
      onChange={onChange}
      label={label}
      fewer={t(`social.rounds.${what}Fewer`)}
      more={t(`social.rounds.${what}More`)}
      disabled={busy}
    />
  );

  return (
    <Sheet
      title={t('social.rounds.newTitle')}
      body={t('social.rounds.trust')}
      status={{ text: error, error: true }}
      actions={<Button label={t('social.rounds.open')} busy={busy} onPress={submit} />}>
      <Section>
        <ListRow
          title={t('social.rounds.weAre')}
          subtitle={t('social.rounds.weAreHint')}
          trailing={stepper(t('social.rounds.weAre'), 'group', groupSize, ROUND_MAX_GROUP, setGroupSize)}
        />
        <ListRow title={t('social.rounds.spotsFree')} trailing={stepper(t('social.rounds.spotsFree'), 'spots', spots, ROUND_MAX_SPOTS, setSpots)} />
      </Section>
      <Group title={t('social.rounds.whoWeAre')}>
        <View style={chips}>
          {tagList.map((tag) => (
            <Chip key={tag} label={tagWords([tag])[0]} selected={tags.includes(tag)} onPress={() => toggle(tag)} />
          ))}
        </View>
      </Group>
      {/* Only offered with a crew: without one, "Nur Crew" would be a round nobody sees. */}
      {hasCrew ? (
        <Segmented
          options={[
            { value: 'all', label: t('social.rounds.forAll') },
            { value: 'crew', label: t('social.rounds.crewOnly') },
          ]}
          value={who}
          onChange={setWho}
        />
      ) : null}
    </Sheet>
  );
}
