// One file per area so parallel work never collides in de.ts / en.ts. Keys: t('manage.<area>.<key>').
import * as admin from './admin';
import * as awareness from './awareness';
import * as content from './content';
import * as error from './error';
import * as requests from './requests';
import * as shell from './shell';
import * as team from './team';

export const de = { shell: shell.de, error: error.de, requests: requests.de, admin: admin.de, content: content.de, team: team.de, awareness: awareness.de };
export const en: typeof de = { shell: shell.en, error: error.en, requests: requests.en, admin: admin.en, content: content.en, team: team.en, awareness: awareness.en };
