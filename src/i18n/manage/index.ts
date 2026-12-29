// One file per area so parallel work never collides in de.ts / en.ts. Keys: t('manage.<area>.<key>').
// Loaded with the manage area only (../manage-texts.tsx). What guest pages read too is in ./base.ts.
import * as admin from './admin';
import * as ai from './ai';
import * as announce from './announce';
import * as legal from './legal';
import * as audience from './audience';
import * as awareness from './awareness';
import * as content from './content';
import * as costs from './costs';
import * as facts from './facts';
import * as flags from './flags';
import * as frame from './frame';
import * as giveaway from './giveaway';
import * as guide from './guide';
import * as guided from './guided';
import * as inbox from './inbox';
import * as link from './link';
import * as mails from './mails';
import * as more from './more';
import * as outreach from './outreach';
import * as program from './program';
import * as requests from './requests';
import * as search from './search';
import * as shell from './shell';
import * as sign from './sign';
import * as talk from './talk';
import * as threads from './threads';
import * as thing from './thing';
import * as today from './today';
import * as venues from './venues';
import * as watch from './watch';

export const de = { shell: shell.de, requests: requests.de, admin: admin.de, content: content.de, awareness: awareness.de, guide: guide.de, guided: guided.de, inbox: inbox.de, venues: venues.de, threads: threads.de, search: search.de, facts: facts.de, frame: frame.de, more: more.de, program: program.de, costs: costs.de, talk: talk.de, flags: flags.de, sign: sign.de, announce: announce.de, legal: legal.de, link: link.de, outreach: outreach.de, ai: ai.de, audience: audience.de, watch: watch.de, mails: mails.de, today: today.de, thing: thing.de, giveaway: giveaway.de };
export const en: typeof de = { shell: shell.en, requests: requests.en, admin: admin.en, content: content.en, awareness: awareness.en, guide: guide.en, guided: guided.en, inbox: inbox.en, venues: venues.en, threads: threads.en, search: search.en, facts: facts.en, frame: frame.en, more: more.en, program: program.en, costs: costs.en, talk: talk.en, flags: flags.en, sign: sign.en, announce: announce.en, legal: legal.en, link: link.en, outreach: outreach.en, ai: ai.en, audience: audience.en, watch: watch.en, mails: mails.en, today: today.en, thing: thing.en, giveaway: giveaway.en };
