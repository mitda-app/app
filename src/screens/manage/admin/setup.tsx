import { useMutation, useQuery } from 'convex/react';

import { api } from '@convex/_generated/api';
import { Button } from '@/components/button';
import { Section } from '@/components/form';
import { space } from '@/constants/theme';
import { useCity } from '@/hooks/use-city';
import { t } from '@/i18n';

import { Actions } from '../page';
import { useRowAction } from './actions';
import { OsmHours } from './osm-hours';
import { AdminScreen } from './panes';

/** /manage/admin/setup ("Einrichtung"): the tools a new city needs once. */
export function AdminSetup() {
  const { slug } = useCity();
  const house = useQuery(api.adminContent.houseOrganizer, { citySlug: slug });
  return (
    <AdminScreen title={t('manage.frame.more.setup')} section="setup" line={t('manage.frame.more.setupHint')}>
      <House missing={house === null} />
      <OsmHours />
    </AdminScreen>
  );
}

/** Curated content needs an owner: without the house organizer admins can't open it in the venue forms. */
function House({ missing }: { missing: boolean }) {
  const run = useRowAction();
  const ensureHouse = useMutation(api.adminContent.ensureHouse);
  const adoptCurated = useMutation(api.adminContent.adoptCurated);
  const { slug } = useCity();
  const adoptAll = async () => {
    const sum = { places: 0, events: 0 };
    // Each call moves up to 200 places and 200 events; the cap only guards against a server that never finishes.
    for (let i = 0; i < 50; i++) {
      const batch = await adoptCurated({ citySlug: slug });
      sum.places += batch.places;
      sum.events += batch.events;
      if (!batch.more) break;
    }
    return sum;
  };
  return (
    <Section title={t('manage.admin.houseTitle')} footer={t('manage.admin.houseHint')}>
      <Actions style={{ padding: space.lg }}>
        {missing ? <Button variant="tonal" icon="add" label={t('manage.admin.houseCreate')} onPress={() => run(() => ensureHouse({ citySlug: slug }), t('manage.admin.houseCreated'))} /> : null}
        <Button variant="tonal" label={t('manage.admin.adopt')} onPress={() => run(adoptAll, (sum) => t('manage.admin.adopted', sum))} />
      </Actions>
    </Section>
  );
}
