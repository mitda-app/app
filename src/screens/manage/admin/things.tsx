// Any thing of the admin area by its kind (docs/tech/ADMIN.md "Rework v6"): what a relation opens, in the panel at the
// desk (handed to the frame through `ThingHost`, because every panel imports the frame) and as a page on a phone.
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { ComponentType } from 'react';

import { t } from '@/i18n';

import { NotFound } from '../page';
import { AdminAnnouncementPane } from './announcements';
import { DropPane } from './drop';
import { FlagPane } from './flags';
import { GuidesPane } from './guides';
import { CampaignPane } from './campaign-editor';
import { LegalPane } from './legal';
import { MailPane } from './mails';
import { DealPane, LinkPane, SeriesPane } from './panels';
import { AdminScreen, type AnyThing, type PaneProps } from './panes';
import { PlacePane } from './place';
import { EventPane } from './program/pane';
import { SourcePane } from './sources';
import { TalkPane } from './talk';
import { kindName, parseTrail, type RelKind } from './thing';
import { PersonPane } from './users';
import { VenuePane } from './venues/venue';
import { JobPane, MissPane } from './watch';

const PANES: Partial<Record<RelKind, ComponentType<PaneProps>>> = {
  event: EventPane, place: PlacePane, venue: VenuePane, deal: DealPane, series: SeriesPane, source: SourcePane, user: PersonPane, guide: GuidesPane, drop: DropPane, link: LinkPane, campaign: CampaignPane, thread: TalkPane, job: JobPane, flag: FlagPane, mail: MailPane,
  announcement: AdminAnnouncementPane, legal: LegalPane, miss: MissPane,
};

/** `key`: another thing is another panel, with its own state. */
export const showThing: AnyThing = ({ kind, ...props }) => {
  const Pane = PANES[kind];
  return Pane ? <Pane key={props.id} {...props} /> : <NotFound back={t('common.goBack')} onBack={() => props.done(true)} />;
};

/** /manage/admin/thing?at=<kind>:<id>: a relation opened on a phone, in the stack of the tab it was opened from. */
export function AdminThing() {
  const router = useRouter();
  const [at] = parseTrail(useLocalSearchParams<{ at?: string }>().at);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/manage/admin' as Href));
  if (!at) {
    return (
      <AdminScreen title={t('manage.frame.nav.today')} section="today">
        <NotFound back={t('common.goBack')} onBack={back} />
      </AdminScreen>
    );
  }
  return (
    <AdminScreen title={kindName(at.kind)} section="more" opened thing={at} fill={at.kind === 'thread'}>
      {showThing({ kind: at.kind, id: at.id, swap: (id) => router.setParams({ at: `${at.kind}:${encodeURIComponent(id)}` }), done: (gone) => gone && back() })}
    </AdminScreen>
  );
}
