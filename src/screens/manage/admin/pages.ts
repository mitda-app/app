// Every page of the admin area once: the desk's sidebar, Mehr (at the desk "Alle Seiten") and the search read it (./side.tsx, ./more.tsx,
// ./search/). `label`: the page's own title. `routes`: the names of its routes under app/manage/admin, without the group.
import type { icons } from '@/constants/theme';

export const GROUPS = ['daily', 'out', 'in', 'people', 'system'] as const;
type Page = { key: string; group: (typeof GROUPS)[number]; path: string; icon: keyof typeof icons; label: string; routes: readonly string[] };

const at = (page = '') => `/manage/admin${page && `/${page}`}`;

export const PAGES = [
  { key: 'today', group: 'daily', path: at(), icon: 'home', label: 'manage.today.title', routes: [] },
  { key: 'inbox', group: 'daily', path: at('inbox'), icon: 'inbox', label: 'manage.inbox.title', routes: ['inbox', 'item', 'accept'] },
  { key: 'talk', group: 'daily', path: at('talk'), icon: 'replies', label: 'manage.talk.title', routes: ['talk', 'thread', 'mail'] },
  { key: 'program', group: 'daily', path: at('program'), icon: 'calendar', label: 'manage.program.title', routes: ['program', 'event', 'event-rank'] },
  { key: 'organizers', group: 'daily', path: at('organizers'), icon: 'store', label: 'manage.venues.title', routes: ['organizers', 'organizer', 'place', 'place-site'] },
  { key: 'drop', group: 'out', path: at('drop'), icon: 'drop', label: 'manage.frame.more.drop', routes: ['drop'] },
  { key: 'announcements', group: 'out', path: at('announcements'), icon: 'bell', label: 'manage.announce.title', routes: ['announcements'] },
  { key: 'guides', group: 'out', path: at('guides'), icon: 'list', label: 'manage.frame.more.guides', routes: ['guides'] },
  { key: 'links', group: 'out', path: at('links'), icon: 'link', label: 'manage.frame.more.links', routes: ['links'] },
  { key: 'campaigns', group: 'out', path: at('campaigns'), icon: 'catBar', label: 'campaign.admin.title', routes: ['campaigns'] },
  { key: 'sources', group: 'in', path: at('sources'), icon: 'language', label: 'manage.frame.more.sources', routes: ['sources', 'source'] },
  { key: 'misses', group: 'in', path: at('misses'), icon: 'empty', label: 'manage.watch.misses.title', routes: ['misses'] },
  { key: 'outreach', group: 'in', path: at('outreach'), icon: 'approachable', label: 'manage.outreach.title', routes: ['outreach'] },
  { key: 'numbers', group: 'people', path: at('numbers'), icon: 'chart', label: 'manage.admin.nav.numbers', routes: ['numbers'] },
  { key: 'users', group: 'people', path: at('users'), icon: 'group', label: 'manage.frame.more.users', routes: ['users'] },
  { key: 'audience', group: 'people', path: at('audience'), icon: 'eye', label: 'manage.audience.title', routes: ['audience'] },
  { key: 'replies', group: 'people', path: at('replies'), icon: 'feedback', label: 'manage.frame.more.repliesShort', routes: ['replies'] },
  { key: 'ai', group: 'system', path: at('ai'), icon: 'ai', label: 'manage.ai.title', routes: ['ai'] },
  { key: 'jobs', group: 'system', path: at('jobs'), icon: 'refresh', label: 'manage.watch.jobs.title', routes: ['jobs'] },
  { key: 'mails', group: 'system', path: at('mails'), icon: 'mail', label: 'manage.mails.title', routes: ['mails'] },
  { key: 'flags', group: 'system', path: at('flags'), icon: 'power', label: 'manage.flags.title', routes: ['flags'] },
  { key: 'legal', group: 'system', path: at('legal'), icon: 'terms', label: 'manage.legal.title', routes: ['legal'] },
  { key: 'log', group: 'system', path: at('log'), icon: 'history', label: 'manage.frame.more.log', routes: ['log'] },
  { key: 'bin', group: 'system', path: at('bin'), icon: 'trash', label: 'bin.title', routes: ['bin'] },
  { key: 'setup', group: 'system', path: at('setup'), icon: 'settings', label: 'manage.frame.more.setup', routes: ['setup'] },
] as const satisfies readonly Page[];
export type PageKey = (typeof PAGES)[number]['key'];

/** The page an address belongs to: `/manage/admin/source/x` is Quellen. The start page for anything unknown. */
export function pageAt(pathname: string): PageKey {
  const route = pathname.replace(/^\/manage\/admin\/?/, '').split('/')[0];
  return PAGES.find((p) => (p.routes as readonly string[]).includes(route))?.key ?? 'today';
}
