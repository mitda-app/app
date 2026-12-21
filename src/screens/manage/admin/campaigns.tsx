// "Kampagnen" in the admin area (docs/tech/CAMPAIGNS.md): the rounds a brand pays for. A list of campaigns, each opening
// its editor beside it (desk) or as a page (phone), like the curated lists (guides.tsx).
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';

import { api } from '@convex/_generated/api';
import { CampaignLogo } from '@/components/campaign';
import { Section } from '@/components/form';
import { Message } from '@/components/screen-state';

import { CampaignPane, g, roundText, statusBadge } from './campaign-editor';
import { AdminScreen, dots, ItemRow, ListOrDetail, ListSkeleton, MoreRow, StaggerRow, useSelection, useShown } from './panes';

type Row = FunctionReturnType<typeof api.campaigns.adminList>[number];

const path = (id: string) => `/manage/admin/campaigns/${id}`;

function Rows({ campaigns, selected, open }: { campaigns: Row[]; selected?: string; open: (id: string) => void }) {
  const { shown, rest, more } = useShown(campaigns);
  return (
    <Section>
      {shown.map((c, i) => (
        <StaggerRow key={c._id} index={i}>
          <ItemRow
            thumb={<CampaignLogo look={c.look} size="lg" />}
            title={c.look.name}
            subtitle={dots(roundText(c), g('places', { count: c.joined, max: c.placesMax }), g('rounds', { count: c.given, max: c.rounds }))}
            badges={[statusBadge(c.status)]}
            selected={c._id === selected}
            onPress={() => open(c._id)}
          />
        </StaggerRow>
      ))}
      {/* Only while rows wait: an empty child would still get the section's hairline. */}
      {rest > 0 ? <MoreRow key="more" rest={rest} onPress={more} /> : null}
    </Section>
  );
}

function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const campaigns = useQuery(api.campaigns.adminList, {});
  return (
    <AdminScreen
      title={g('title')}
      section="campaigns"
      add={{ label: g('new'), onPress: () => open('new') }}
      detail={selected ? <CampaignPane key={selected} id={selected} swap={swap} done={done} /> : null}>
      {!campaigns ? (
        <ListSkeleton rows={4} />
      ) : campaigns.length === 0 ? (
        <Message icon="calm-blob" title={g('empty')} body={g('emptyBody')} action={{ label: g('new'), onPress: () => open('new') }} />
      ) : (
        <Rows campaigns={campaigns} selected={selected} open={open} />
      )}
    </AdminScreen>
  );
}

/** /manage/admin/campaigns (+ /manage/admin/campaigns/<id|new>): the campaigns and their editor. */
export function AdminCampaigns({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="campaigns" title={g(selected === 'new' ? 'new' : 'edit')} pane={CampaignPane} list={<List initial={selected} />} />;
}
