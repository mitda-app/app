// One file per area so parallel work never collides in de.ts / en.ts. Keys: t('manage.<area>.<key>').
import * as admin from './admin';
import * as announce from './announce';
import * as awareness from './awareness';
import * as content from './content';
import * as costs from './costs';
import * as error from './error';
import * as facts from './facts';
import * as flags from './flags';
import * as frame from './frame';
import * as guide from './guide';
import * as inbox from './inbox';
import * as link from './link';
import * as more from './more';
import * as outreach from './outreach';
import * as program from './program';
import * as requests from './requests';
import * as search from './search';
import * as shell from './shell';
import * as sign from './sign';
import * as talk from './talk';
import * as team from './team';
import * as threads from './threads';
import * as venues from './venues';

export const de = { shell: shell.de, error: error.de, requests: requests.de, admin: admin.de, content: content.de, team: team.de, awareness: awareness.de, guide: guide.de, inbox: inbox.de, venues: venues.de, threads: threads.de, search: search.de, facts: facts.de, frame: frame.de, more: more.de, program: program.de, costs: costs.de, talk: talk.de, flags: flags.de, sign: sign.de, announce: announce.de, link: link.de, outreach: outreach.de };
export const en: typeof de = { shell: shell.en, error: error.en, requests: requests.en, admin: admin.en, content: content.en, team: team.en, awareness: awareness.en, guide: guide.en, inbox: inbox.en, venues: venues.en, threads: threads.en, search: search.en, facts: facts.en, frame: frame.en, more: more.en, program: program.en, costs: costs.en, talk: talk.en, flags: flags.en, sign: sign.en, announce: announce.en, link: link.en, outreach: outreach.en };
