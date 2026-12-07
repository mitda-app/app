// One file per area so parallel work never collides in de.ts / en.ts. Keys: t('social.<area>.<key>').
import * as crew from './crew';
import * as home from './home';
import * as lists from './lists';
import * as names from './names';
import * as rounds from './rounds';

export const de = { rounds: rounds.de, crew: crew.de, lists: lists.de, home: home.de, names: names.de };
export const en: typeof de = { rounds: rounds.en, crew: crew.en, lists: lists.en, home: home.en, names: names.en };
