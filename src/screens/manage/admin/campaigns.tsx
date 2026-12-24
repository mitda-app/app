// "Kampagnen" in the admin area (docs/tech/CAMPAIGNS.md): the rounds a brand pays for. A list of campaigns, each opening
// its editor beside it (desk) or as a page (phone), like the curated lists (guides.tsx).
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';

import { api } from '@convex/_generated/api';
import { CampaignLogo } from '@/components/campaign';
import { Message } from '@/components/screen-state';

import { CampaignPane, g, roundText, statusBadge } from './campaign-editor';
import { cols, ItemList } from './list';
import { AdminScreen, dots, ListOrDetail, ListSkeleton, useRoomy, useSelection } from './panes';

const path = (id: string) => `/manage/admin/campaigns/${id}`;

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
      ) : (
        <Rows campaigns={campaigns} selected={selected} open={open} />
      )}
    </AdminScreen>
  );
}

type Row = FunctionReturnType<typeof api.campaigns.adminList>[number];

function Rows({ campaigns, selected, open }: { campaigns: Row[]; selected?: string; open: (id: string) => void }) {
  const roomy = useRoomy();
  return (
    <ItemList
      columns={cols(['name', 3], ['what', 4], ['places', 2], ['rounds', 2])}
      selected={selected}
      empty={<Message icon="calm-blob" title={g('empty')} body={g('emptyBody')} action={{ label: g('new'), onPress: () => open('new') }} />}
      items={campaigns.map((c) => {
        const [places, rounds] = [g('places', { count: c.joined, max: c.placesMax }), g('rounds', { count: c.given, max: c.rounds })];
        return {
          key: c._id,
          lead: () => <CampaignLogo look={c.look} size="lg" />,
          title: c.look.name,
          // The table has its own columns for the two counts.
          line: roomy ? roundText(c) : dots(roundText(c), places, rounds),
          cells: [places, rounds],
          sort: [undefined, undefined, c.joined, c.given],
          badge: statusBadge(c.status),
          onPress: () => open(c._id),
        };
      })}
    />
  );
}

/** /manage/admin/campaigns (+ /manage/admin/campaigns/<id|new>): the campaigns and their editor. */
export function AdminCampaigns({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="campaigns" title={g(selected === 'new' ? 'new' : 'edit')} pane={CampaignPane} list={<List initial={selected} />} />;
}
