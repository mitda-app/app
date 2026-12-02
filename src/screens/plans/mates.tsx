// "Gerne wieder?" (docs/tech/SOCIAL.md, convex/crew.ts `again`): what a "Wie war's?" card asks after a round night.
import { useMutation } from 'convex/react';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Appear } from '@/components/motion';
import { ThemedText } from '@/components/themed-text';
import { useToast } from '@/components/toast';
import { space } from '@/constants/theme';
import { useRun } from '@/hooks/use-run';
import { t } from '@/i18n';
import { people } from '@/utils/people';
import { haptic } from '@/utils/haptics';
import { noteReview } from '@/utils/store-review';

import type { Visit } from './visit-card';

/**
 * One toggle per person of the round, then "Fertig" sends a yes for each picked one; the others stay unanswered (no
 * "no" is ever sent, so nobody is turned down by a slip). Both said yes: "Du und Lena seid jetzt Crew".
 */
export function MatesAgain({ visit, done }: { visit: Visit; done: () => void }) {
  const toast = useToast();
  const again = useMutation(api.crew.again);
  const { run, busy, error } = useRun();
  const [yes, setYes] = useState<string[]>([]);
  // A card has no form to carry a status line: the reason shows as a toast (COMPONENTS.md "Feedback").
  useEffect(() => {
    if (error) toast.show(error);
  }, [error, toast]);

  const picked = visit.mates.filter((m) => yes.includes(m._id));
  const finish = async () => {
    const eventId = visit.eventId;
    if (!picked.length || !eventId) return done();
    // A retry after an error sends some yeses twice: harmless, the server only sets it again.
    const sent = await run(
      async () => {
        const results = await Promise.all(picked.map((m) => again({ mateId: m._id, eventId, yes: true })));
        const crew = picked.filter((_, i) => results[i].crew).map((m) => m.name);
        if (crew.length) noteReview('crew');
        return crew;
      },
      (crew) =>
        crew.length
          ? t('visits.mates.crewNow', { who: people(crew), count: crew.length })
          : t('visits.mates.noted', { who: people(picked.map((m) => m.name)), count: picked.length }),
    );
    if (sent) done();
  };

  return (
    <Appear style={{ gap: space.sm }}>
      <View style={{ gap: space.xxs }}>
        <ThemedText variant="headline">{t('visits.mates.title', { who: people(visit.mates.map((m) => m.name)) })}</ThemedText>
        <ThemedText variant="subhead" tone="secondaryLabel">
          {t('visits.mates.body')}
        </ThemedText>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {visit.mates.map((m) => {
          const on = yes.includes(m._id);
          return (
            <Button
              key={m._id}
              variant="tonal"
              // Same size either way, so the name never moves.
              icon={on ? 'check' : 'add'}
              label={m.name}
              accessibilityLabel={t('visits.mates.label', { name: m.name })}
              accessibilityState={{ checked: on }}
              onPress={() => {
                haptic.toggle(!on);
                setYes((list) => (on ? list.filter((id) => id !== m._id) : [...list, m._id]));
              }}
              style={{ flexGrow: 1 }}
            />
          );
        })}
      </View>
      {/* Plain has no capsule, so no capsule padding: it lines up with the text above. */}
      <Button variant="plain" label={t('visits.mates.done')} busy={busy} onPress={finish} style={{ alignSelf: 'flex-start', paddingHorizontal: 0 }} />
    </Appear>
  );
}
