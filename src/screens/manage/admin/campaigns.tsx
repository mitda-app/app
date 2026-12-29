// "Kampagnen" in the admin area (docs/tech/CAMPAIGNS.md): the rounds a brand pays for. A list of campaigns, each opening
// its editor beside it (desk) or as a page (phone), like the curated lists (guides.tsx).
import { useQuery } from 'convex/react';
import type { FunctionReturnType } from 'convex/server';

import { api } from '@convex/_generated/api';
import { CampaignLogo } from '@/components/campaign';
import { Message } from '@/components/screen-state';

import { CampaignPane, g, roundText, statusBadge } from './campaign-editor';
import { ItemList } from './list';
import { AdminScreen, dots, ListOrDetail, ListSkeleton, useSelection } from './panes';

const path = (id: string) => `/manage/admin/campaigns/${id}`;

function List({ initial }: { initial?: string }) {
  const { selected, open, swap, done } = useSelection(initial, path);
  const campaigns = useQuery(api.campaigns.adminList, {});
  return (
    <AdminScreen
      title={g('title')}
      section="campaigns"
      add={{ label: g('new'), onPress: () => open('new') }}
      thing={selected ? { kind: 'campaign', id: selected } : undefined}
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
  return (
    <ItemList
      filters={(['open', 'draft', 'closed'] as const).map((s) => ({ tag: s, label: statusBadge(s).label }))}
      selected={selected}
      empty={<Message icon="calm-blob" title={g('empty')} body={g('emptyBody')} action={{ label: g('new'), onPress: () => open('new') }} />}
      items={campaigns.map((c) => ({
        key: c._id,
        lead: (small) => <CampaignLogo look={c.look} size={small ? 'sm' : 'lg'} />,
        title: c.look.name,
        line: dots(roundText(c), g('places', { count: c.joined, max: c.placesMax }), g('rounds', { count: c.given, max: c.rounds })),
        with: c.first,
        more: c.joined - c.first.length,
        badge: statusBadge(c.status),
        tags: [c.status],
        onPress: () => open(c._id),
      }))}
    />
  );
}

/** /manage/admin/campaigns (+ /manage/admin/campaigns/<id|new>): the campaigns and their editor. */
export function AdminCampaigns({ selected }: { selected?: string }) {
  return <ListOrDetail selected={selected} path={path} section="campaigns" kind="campaign" title={g(selected === 'new' ? 'new' : 'edit')} pane={CampaignPane} list={<List initial={selected} />} />;
}
